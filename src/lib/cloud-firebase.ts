import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  serverTimestamp,
  writeBatch,
  type DocumentData,
  type Firestore,
} from 'firebase/firestore';
import { connectStorageEmulator, getDownloadURL, getStorage, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage';
import type { CloudAdapter, CloudSession, CollectionName } from './cloud';
import type { Appointment, MessageSettings, Patient, Procedure, StoreData, WaitlistEntry } from './types';

/**
 * Adaptador do Firebase (Firestore, Storage e Authentication), com dados em São Paulo.
 *
 * Estrutura no Firestore:
 *   clinica/principal/pacientes/{id}
 *   clinica/principal/procedimentos/{id}
 *   clinica/principal/agendamentos/{id}
 *   clinica/principal/configuracoes/principal   (WhatsApp e modelos de mensagem)
 *   clinica/principal/espera/{id}               (lista de espera do WhatsApp)
 * Fotos no Storage: clinica/principal/fotos/{id}.jpg
 *
 * O Firestore guarda uma cópia no aparelho (IndexedDB). Se a internet cair no meio de um atendimento,
 * o que foi registrado fica na fila e é enviado sozinho quando a conexão volta.
 */
const ROOT = 'clinica/principal';
const PATHS: Record<CollectionName, string> = {
  patients: `${ROOT}/pacientes`,
  procedures: `${ROOT}/procedimentos`,
  appointments: `${ROOT}/agendamentos`,
  settings: `${ROOT}/configuracoes`,
  waitlist: `${ROOT}/espera`,
};

/** Campos de controle gravados junto com cada registro. Não fazem parte do modelo do app. */
const META_PREFIX = '_';

function stripMeta<T>(data: DocumentData): T {
  const out: DocumentData = {};
  for (const [key, value] of Object.entries(data)) if (!key.startsWith(META_PREFIX)) out[key] = value;
  return out as T;
}

/** Mensagens do login em português, para o Dr. Lucas. */
function authMessage(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found'))
    return 'E-mail ou senha incorretos.';
  if (code.includes('too-many-requests')) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
  if (code.includes('network-request-failed')) return 'Sem internet. Conecte-se para entrar.';
  if (code.includes('user-disabled')) return 'Esta conta está desativada.';
  if (code.includes('invalid-email')) return 'Informe um e-mail válido.';
  return 'Não foi possível entrar. Tente de novo.';
}

export function createFirebaseAdapter(config: FirebaseOptions): CloudAdapter {
  // Tudo é criado na primeira chamada, para não pesar na abertura da demonstração.
  let services: { auth: Auth; db: Firestore; storage: FirebaseStorage } | null = null;
  const get = () => {
    if (services) return services;
    const app = initializeApp(config);
    const auth = getAuth(app);
    void setPersistence(auth, browserLocalPersistence);
    const db = initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
    const storage = getStorage(app);
    // Testes locais: VITE_FIREBASE_EMULATOR=1 liga o app ao emulador do Firebase em vez da nuvem.
    if (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATOR === '1') {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
      connectStorageEmulator(storage, '127.0.0.1', 9199);
    }
    services = { auth, db, storage };
    return services;
  };

  return {
    kind: 'remote',

    async signIn(email, password) {
      try {
        const { user } = await signInWithEmailAndPassword(get().auth, email, password);
        return { email: user.email ?? email, uid: user.uid };
      } catch (error) {
        throw new Error(authMessage(error));
      }
    },

    async signOut() {
      await signOut(get().auth);
    },

    async resetPassword(email) {
      try {
        get().auth.languageCode = 'pt-BR';
        await sendPasswordResetEmail(get().auth, email);
      } catch (error) {
        const code = (error as { code?: string })?.code ?? '';
        // Não revela se o e-mail tem conta: a mensagem de sucesso aparece do mesmo jeito.
        if (code.includes('user-not-found')) return;
        throw new Error(code.includes('network') ? 'Sem internet. Tente de novo.' : 'Não foi possível enviar o e-mail.');
      }
    },

    onSession(listener) {
      return onAuthStateChanged(get().auth, (user) => {
        const session: CloudSession | null = user ? { email: user.email ?? '', uid: user.uid } : null;
        listener(session);
      });
    },

    subscribe(listener, onError) {
      const { db } = get();
      const latest: Partial<StoreData> = {};
      const emit = () => {
        if (!latest.patients || !latest.procedures || !latest.appointments || !latest.settings || !latest.waitlist) return;
        listener({
          patients: [...latest.patients].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
          procedures: [...latest.procedures].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
          appointments: [...latest.appointments].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
          settings: latest.settings,
          waitlist: [...latest.waitlist].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
        });
      };
      const fail = (error: unknown) => {
        const code = (error as { code?: string })?.code ?? '';
        onError(
          code.includes('permission-denied')
            ? 'Esta conta não tem permissão para ver os dados da clínica.'
            : 'Não foi possível carregar os dados da nuvem.',
        );
      };
      const offs = [
        onSnapshot(collection(db, PATHS.patients), (snap) => {
          latest.patients = snap.docs.map((d) => stripMeta<Patient>(d.data()));
          emit();
        }, fail),
        onSnapshot(collection(db, PATHS.procedures), (snap) => {
          latest.procedures = snap.docs.map((d) => stripMeta<Procedure>(d.data()));
          emit();
        }, fail),
        onSnapshot(collection(db, PATHS.appointments), (snap) => {
          latest.appointments = snap.docs.map((d) => stripMeta<Appointment>(d.data()));
          emit();
        }, fail),
        onSnapshot(collection(db, PATHS.settings), (snap) => {
          latest.settings = snap.docs.map((d) => stripMeta<MessageSettings>(d.data()));
          emit();
        }, fail),
        onSnapshot(collection(db, PATHS.waitlist), (snap) => {
          latest.waitlist = snap.docs.map((d) => stripMeta<WaitlistEntry>(d.data()));
          emit();
        }, fail),
      ];
      return () => offs.forEach((off) => off());
    },

    async saveRecords(changes) {
      if (changes.length === 0) return;
      const { db, auth } = get();
      // Lotes de até 400 gravações (o limite do Firestore é 500).
      for (let i = 0; i < changes.length; i += 400) {
        const batch = writeBatch(db);
        for (const change of changes.slice(i, i + 400)) {
          batch.set(doc(db, PATHS[change.collection], change.id), {
            ...change.value,
            _savedAt: serverTimestamp(),
            _savedBy: auth.currentUser?.uid ?? '',
          });
        }
        // Sem internet, a promessa só termina quando a gravação chega à nuvem; a cópia local já está feita.
        await batch.commit();
      }
    },

    async uploadPhoto(id, blob) {
      const target = ref(get().storage, `${ROOT}/fotos/${id}.jpg`);
      await uploadBytes(target, blob, { contentType: blob.type || 'image/jpeg' });
      return getDownloadURL(target);
    },

    async photoUrl(id) {
      return getDownloadURL(ref(get().storage, `${ROOT}/fotos/${id}.jpg`));
    },
  };
}
