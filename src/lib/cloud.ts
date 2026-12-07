import type { StoreData } from './types';

/**
 * Ponto único de ligação com a nuvem.
 * Hoje o app funciona só no aparelho ("local"). Quando a nuvem for contratada, basta escrever
 * outro adaptador com estas mesmas funções e trocá-lo em "cloud" abaixo; as telas não mudam.
 */
export interface CloudSession {
  email: string;
  /** Token da nuvem, quando houver. */
  token?: string;
}

export interface CloudAdapter {
  /** "local" = sem nuvem: dados e fotos ficam só no aparelho. */
  kind: 'local' | 'remote';
  /** Confere e-mail e senha. Devolve a sessão ou lança um erro com a mensagem para o Dr. Lucas. */
  signIn(email: string, password: string): Promise<CloudSession>;
  signOut(): Promise<void>;
  /** Envia uma foto e devolve o endereço dela na nuvem. */
  uploadPhoto(id: string, blob: Blob): Promise<string>;
  /** Cópia de segurança dos dados (sem as fotos, que vão pela fila). */
  pushData(data: StoreData): Promise<void>;
  /** Dados mais recentes da nuvem, para um aparelho novo ou depois de reinstalar o app. */
  pullData(): Promise<StoreData | null>;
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
  async uploadPhoto() {
    throw new Error('Sem nuvem configurada.');
  },
  async pushData() {},
  async pullData() {
    return null;
  },
};

export const cloud: CloudAdapter = localAdapter;
