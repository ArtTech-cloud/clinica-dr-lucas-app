import type { FirebaseOptions } from 'firebase/app';

/**
 * Configuração do projeto Firebase da clínica (região São Paulo).
 * Estes valores não são segredo: identificam o projeto, e quem protege os dados são as regras de acesso
 * (firebase/firestore.rules e firebase/storage.rules), que só liberam a conta do Dr. Lucas.
 *
 * Enquanto estiver null, o app funciona só no aparelho (modo demonstração).
 */
const PROJECT_CONFIG: FirebaseOptions | null = null;

/** Para testes locais com o emulador do Firebase: VITE_FIREBASE_CONFIG com o JSON da configuração. */
const fromEnv = import.meta.env.VITE_FIREBASE_CONFIG as string | undefined;

export const FIREBASE_CONFIG: FirebaseOptions | null = fromEnv ? (JSON.parse(fromEnv) as FirebaseOptions) : PROJECT_CONFIG;
