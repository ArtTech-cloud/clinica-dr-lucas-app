import { useEffect, useState } from 'react';
import { cloud } from './cloud';
import { allStoredPhotos, onPhotosChanged, updateStoredPhoto } from './photoStore';

/**
 * Fila de envio das fotos para a nuvem.
 * A foto já está segura no aparelho desde que foi escolhida; a fila só cuida da cópia na nuvem.
 * No iPhone e no iPad, o app instalado pelo Safari pausa quando vai para segundo plano, então a fila
 * recomeça sozinha quando o app volta a ficar visível, quando a internet volta e ao abrir o app.
 */
let running = false;

export async function processPhotoQueue(): Promise<void> {
  if (cloud.kind === 'local' || running) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  running = true;
  try {
    const pending = (await allStoredPhotos()).filter((photo) => !photo.uploaded);
    for (const photo of pending) {
      if (document.visibilityState === 'hidden') break;
      try {
        const remoteUrl = await cloud.uploadPhoto(photo.id, photo.blob);
        await updateStoredPhoto({ ...photo, uploaded: true, remoteUrl });
      } catch {
        await updateStoredPhoto({ ...photo, attempts: (photo.attempts ?? 0) + 1 });
      }
    }
  } finally {
    running = false;
  }
}

/** Liga a fila aos momentos em que o app volta: abrir, voltar para a tela e reconectar. */
export function startPhotoQueue() {
  const kick = () => {
    if (document.visibilityState === 'visible') void processPhotoQueue();
  };
  document.addEventListener('visibilitychange', kick);
  window.addEventListener('online', kick);
  window.addEventListener('focus', kick);
  const off = onPhotosChanged(kick);
  kick();
  return () => {
    document.removeEventListener('visibilitychange', kick);
    window.removeEventListener('online', kick);
    window.removeEventListener('focus', kick);
    off();
  };
}

/** Quantas fotos ainda aguardam envio. Sem nuvem, sempre 0 (nada a enviar). */
export function usePendingUploads(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (cloud.kind === 'local') return;
    const refresh = () =>
      void allStoredPhotos()
        .then((list) => setCount(list.filter((photo) => !photo.uploaded).length))
        .catch(() => setCount(0));
    refresh();
    return onPhotosChanged(refresh);
  }, []);
  return count;
}
