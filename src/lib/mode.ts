/**
 * Modo do aplicativo, definido no build.
 * - "demo" (padrão): dados fictícios e botão para restaurá-los, como na versão mostrada ao Dr. Lucas.
 * - "producao" (VITE_APP_MODE=producao): começa vazio, sem dados fictícios e sem o botão de restaurar.
 */
export const IS_DEMO = import.meta.env.VITE_APP_MODE !== 'producao';
