import type { StoreData } from './types';
import { FIREBASE_CONFIG } from './firebase-config';
import { createFirebaseAdapter } from './cloud-firebase';
import { IS_DEMO } from './mode';

/**
 * Ponto único de ligação com a nuvem. As telas não sabem qual adaptador está em uso.
 * - "local": sem nuvem, tudo fica no aparelho (demonstração).
 * - "remote": Firebase em São Paulo, com login real e os dados sincronizados entre iPad e iPhone.
 */
export interface CloudSession {
  email: string;
  uid?: string;
}

export type CollectionName = 'patients' | 'procedures' | 'appointments' | 'settings' | 'waitlist';

export interface RecordChange {
  collection: CollectionName;
  id: string;
  value: object;
}

export interface CloudAdapter {
  kind: 'local' | 'remote';
  /** Confere e-mail e senha. Devolve a sessão ou lança um erro com a mensagem para o Dr. Lucas. */
  signIn(email: string, password: string): Promise<CloudSession>;
  signOut(): Promise<void>;
  /** Envia o e-mail de troca de senha. */
  resetPassword(email: string): Promise<void>;
  /** Avisa quando a sessão muda (login, saída, sessão expirada). Só no modo "remote". */
  onSession(listener: (session: CloudSession | null) => void): () => void;
  /** Recebe os dados da clínica e cada alteração feita em qualquer aparelho. */
  subscribe(listener: (data: StoreData) => void, onError: (message: string) => void): () => void;
  /** Grava os registros novos ou alterados. Nunca apaga (RNF05). */
  saveRecords(changes: RecordChange[]): Promise<void>;
  /** Envia uma foto e devolve o endereço dela na nuvem. */
  uploadPhoto(id: string, blob: Blob): Promise<string>;
  /** Endereço de uma foto enviada por outro aparelho. */
  photoUrl(id: string): Promise<string>;
}

/**
 * Senha de acesso da demonstração publicada. É definida apenas no build (VITE_DEMO_KEY).
 * Sem ela, o acesso local continua aberto: qualquer e-mail e senha de 4 caracteres.
 */
const ACCESS_KEY = import.meta.env.VITE_DEMO_KEY as string | undefined;

const localAdapter: CloudAdapter = {
  kind: 'local',
  async signIn(email, password) {
    if (ACCESS_KEY ? password !== ACCESS_KEY : password.length < 4) {
      throw new Error(ACCESS_KEY ? 'Senha incorreta.' : 'A senha precisa ter pelo menos 4 caracteres.');
    }
    return { email };
  },
  async signOut() {},
  async resetPassword() {
    throw new Error('Na demonstração não há troca de senha.');
  },
  onSession() {
    return () => {};
  },
  subscribe() {
    return () => {};
  },
  async saveRecords() {},
  async uploadPhoto() {
    throw new Error('Sem nuvem configurada.');
  },
  async photoUrl() {
    return '';
  },
};

/** A nuvem só entra no build de produção. A demonstração publicada nunca grava no Firebase da clínica. */
export const cloud: CloudAdapter = FIREBASE_CONFIG && !IS_DEMO ? createFirebaseAdapter(FIREBASE_CONFIG) : localAdapter;
