import type { FirebaseOptions } from 'firebase/app';

/**
 * Configuração do projeto Firebase da clínica (região São Paulo).
 * Estes valores não são segredo: identificam o projeto, e quem protege os dados são as regras de acesso
 * (firebase/firestore.rules e firebase/storage.rules), que só liberam a conta do Dr. Lucas.
 * Só é usada no build de produção (VITE_APP_MODE=producao); a demonstração continua no aparelho.
 */
const PROJECT_CONFIG: FirebaseOptions | null = {
  apiKey: 'AIzaSyBK-FI22TqjqzeJIdYAaBH3p60syo2PPyw',
  authDomain: 'clinica-dr-lucas.firebaseapp.com',
  projectId: 'clinica-dr-lucas',
  storageBucket: 'clinica-dr-lucas.firebasestorage.app',
  messagingSenderId: '53577085553',
  appId: '1:53577085553:web:02d9bb56fabf2f12de21d0',
};

/** Para testes locais com o emulador do Firebase: VITE_FIREBASE_CONFIG com o JSON da configuração. */
const fromEnv = import.meta.env.VITE_FIREBASE_CONFIG as string | undefined;

export const FIREBASE_CONFIG: FirebaseOptions | null = fromEnv ? (JSON.parse(fromEnv) as FirebaseOptions) : PROJECT_CONFIG;
