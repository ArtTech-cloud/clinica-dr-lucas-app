import { useEffect, useState } from 'react';
import { idbDelete, idbGet, idbGetAll, idbPut } from './db';
import { uid } from './procedures';
import { cloud } from './cloud';
import { fileToBlob, fileToDataUrl } from './photos';

/**
 * Fotos dos pacientes.
 * Cada foto é gravada no aparelho no momento em que é escolhida (antes mesmo de salvar o atendimento)
 * e os registros guardam só a referência "photo:<id>". Assim uma ligação, a troca de app ou o fechamento
 * do app não perdem a foto, e o envio para a nuvem pode acontecer depois, em fila.
 */
export const PHOTO_PREFIX = 'photo:';

export interface StoredPhoto {
  id: string;
  blob: Blob;
  createdAt: string;
  /** Já enviada para a nuvem. Sem nuvem contratada, fica false e a foto existe só no aparelho. */
  uploaded: boolean;
  remoteUrl?: string;
  /** Tentativas de envio que falharam, para espaçar as próximas. */
  attempts?: number;
}

export const isPhotoRef = (src: string) => src.startsWith(PHOTO_PREFIX);
const idOf = (src: string) => src.slice(PHOTO_PREFIX.length);

type Listener = () => void;
const listeners = new Set<Listener>();
export function onPhotosChanged(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const notify = () => listeners.forEach((listener) => listener());

/** Grava um arquivo de imagem no aparelho e devolve a referência. Sem IndexedDB, devolve a imagem embutida. */
export async function savePhotoFile(file: File): Promise<string> {
  try {
    const blob = await fileToBlob(file);
    return await savePhotoBlob(blob);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Não foi possível')) throw error;
    return fileToDataUrl(file);
  }
}

export async function savePhotoBlob(blob: Blob): Promise<string> {
  const photo: StoredPhoto = { id: uid(), blob, createdAt: new Date().toISOString(), uploaded: false };
  await idbPut('photos', photo);
  notify();
  return PHOTO_PREFIX + photo.id;
}

/** Converte uma foto antiga embutida (data URL) em foto gravada no banco do aparelho. */
export async function importDataUrl(src: string): Promise<string> {
  const blob = await (await fetch(src)).blob();
  return savePhotoBlob(blob);
}

export const getStoredPhoto = (src: string) => idbGet<StoredPhoto>('photos', idOf(src));
export const allStoredPhotos = () => idbGetAll<StoredPhoto>('photos');

export async function updateStoredPhoto(photo: StoredPhoto) {
  await idbPut('photos', photo);
  notify();
}

/** Apaga uma foto que não chegou a ser usada (por exemplo, de um rascunho descartado). */
export async function deleteStoredPhoto(src: string) {
  if (!isPhotoRef(src)) return;
  urlCache.delete(src);
  await idbDelete('photos', idOf(src));
  notify();
}

const urlCache = new Map<string, string>();

async function resolveUrl(src: string): Promise<string> {
  if (!isPhotoRef(src)) return src;
  const cached = urlCache.get(src);
  if (cached) return cached;
  const photo = await getStoredPhoto(src);
  if (!photo) {
    // Foto tirada em outro aparelho: vem da nuvem.
    if (cloud.kind === 'local') return '';
    const remote = await cloud.photoUrl(idOf(src));
    urlCache.set(src, remote);
    return remote;
  }
  const url = photo.blob ? URL.createObjectURL(photo.blob) : (photo.remoteUrl ?? '');
  urlCache.set(src, url);
  return url;
}

/** Endereço exibível de uma foto: data URL, endereço comum ou referência gravada no aparelho. */
export function usePhotoUrl(src: string): string {
  const [url, setUrl] = useState(() => (isPhotoRef(src) ? (urlCache.get(src) ?? '') : src));
  useEffect(() => {
    let alive = true;
    if (!isPhotoRef(src)) {
      setUrl(src);
      return;
    }
    resolveUrl(src)
      .then((value) => alive && setUrl(value))
      .catch(() => alive && setUrl(''));
    return () => {
      alive = false;
    };
  }, [src]);
  return url;
}
