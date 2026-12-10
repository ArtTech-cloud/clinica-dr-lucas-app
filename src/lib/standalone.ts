/**
 * No iPad e no iPhone o app deve ser usado instalado na Tela de Início, como um aplicativo.
 * No computador (e em outros aparelhos) continua abrindo no navegador.
 */
export function isAppleMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  // O iPadOS se apresenta como Mac; o que o diferencia é a tela de toque.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

export function isInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

/** Verdadeiro quando o app está aberto no Safari do iPad ou do iPhone, sem estar instalado. */
export const mustInstall = (): boolean => isAppleMobile() && !isInstalled();
