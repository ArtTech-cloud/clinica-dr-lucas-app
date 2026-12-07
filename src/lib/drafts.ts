import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { deleteStoredPhoto, isPhotoRef } from './photoStore';

/**
 * Rascunhos salvos a cada alteração.
 * Ficam no localStorage, que grava na hora (sem espera), para que uma ligação, um alarme,
 * a troca de app ou o fechamento do app não percam nada do que estava sendo preenchido.
 */
const PREFIX = 'clinica-dr-lucas:draft:';
const EVENT = 'clinica-drafts-changed';

export type DraftKind = 'procedure' | 'patient' | 'anamnese' | 'appointment';

export interface DraftMeta {
  kind: DraftKind;
  /** Texto do cartão "Continuar", por exemplo "Atendimento de Camila Ferreira". */
  title: string;
  /** Endereço que reabre a tela com o rascunho. */
  resumeTo: string;
  patientId?: string;
}

interface StoredDraft<T> extends DraftMeta {
  key: string;
  value: T;
  updatedAt: string;
}

export type DraftSummary = Omit<StoredDraft<unknown>, 'value'>;

const announce = () => window.dispatchEvent(new Event(EVENT));

function read<T>(key: string): StoredDraft<T> | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as StoredDraft<T>) : null;
  } catch {
    return null;
  }
}

export function hasDraft(key: string): boolean {
  try {
    return localStorage.getItem(PREFIX + key) !== null;
  } catch {
    return false;
  }
}

export function clearDraft(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Ignora.
  }
  announce();
}

/** Descarta o rascunho e apaga as fotos que só existiam nele. */
export function discardDraft(key: string) {
  const draft = read<unknown>(key);
  clearDraft(key);
  if (draft) {
    for (const src of collectPhotoRefs(draft.value)) void deleteStoredPhoto(src);
  }
}

function collectPhotoRefs(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    if (isPhotoRef(value)) out.push(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => collectPhotoRefs(item, out));
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach((item) => collectPhotoRefs(item, out));
  }
  return out;
}

export function listDrafts(): DraftSummary[] {
  const list: DraftSummary[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const name = localStorage.key(i);
      if (!name?.startsWith(PREFIX)) continue;
      const draft = read<unknown>(name.slice(PREFIX.length));
      if (draft) {
        const { value: _value, ...summary } = draft;
        list.push(summary);
      }
    }
  } catch {
    // Ignora.
  }
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Lista de rascunhos que se atualiza sozinha. */
export function useDrafts(): DraftSummary[] {
  const [drafts, setDrafts] = useState(listDrafts);
  useEffect(() => {
    const refresh = () => setDrafts(listDrafts());
    window.addEventListener(EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  return drafts;
}

export interface DraftControl {
  /** Data e hora em que o rascunho recuperado foi salvo, quando a tela abriu com um rascunho. */
  restoredAt: string | null;
  /** Apaga o rascunho (depois de salvar de verdade). */
  clear: () => void;
  /** Descarta o rascunho e volta ao valor inicial. */
  discard: () => void;
}

/**
 * Estado de formulário com rascunho automático.
 * Com "key" nulo, funciona como um useState comum (por exemplo, com o painel fechado).
 * O rascunho só é gravado quando o conteúdo difere do valor inicial.
 */
export function useDraft<T>(key: string | null, initial: () => T, meta: DraftMeta): [T, Dispatch<SetStateAction<T>>, DraftControl] {
  const initialRef = useRef<{ key: string | null; json: string }>({ key: null, json: '' });
  const metaRef = useRef(meta);
  metaRef.current = meta;

  const load = useCallback((): { value: T; restoredAt: string | null } => {
    const base = initial();
    initialRef.current = { key, json: JSON.stringify(base) };
    const stored = key ? read<T>(key) : null;
    return stored ? { value: stored.value, restoredAt: stored.updatedAt } : { value: base, restoredAt: null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const [state, setState] = useState(load);
  const [loadedKey, setLoadedKey] = useState(key);

  // Troca de chave (outro paciente, painel reaberto): carrega o rascunho certo.
  if (loadedKey !== key) {
    setLoadedKey(key);
    setState(load());
  }

  const setValue: Dispatch<SetStateAction<T>> = useCallback((action) => {
    setState((current) => ({
      ...current,
      value: typeof action === 'function' ? (action as (prev: T) => T)(current.value) : action,
    }));
  }, []);

  useEffect(() => {
    if (!key || initialRef.current.key !== key) return;
    const json = JSON.stringify(state.value);
    try {
      if (json === initialRef.current.json) {
        if (localStorage.getItem(PREFIX + key) !== null) clearDraft(key);
        return;
      }
      const draft: StoredDraft<T> = { ...metaRef.current, key, value: state.value, updatedAt: new Date().toISOString() };
      const existed = localStorage.getItem(PREFIX + key) !== null;
      localStorage.setItem(PREFIX + key, JSON.stringify(draft));
      if (!existed) announce();
    } catch {
      // Armazenamento cheio ou indisponível: o formulário continua funcionando em memória.
    }
  }, [key, state.value]);

  const control: DraftControl = {
    restoredAt: state.restoredAt,
    clear: () => {
      if (key) clearDraft(key);
      initialRef.current = { key, json: JSON.stringify(state.value) };
    },
    discard: () => {
      if (key) discardDraft(key);
      const base = initial();
      initialRef.current = { key, json: JSON.stringify(base) };
      setState({ value: base, restoredAt: null });
    },
  };

  return [state.value, setValue, control];
}

/** "hoje às 19:42" ou "7/12 às 19:42". */
export function fmtSavedAt(iso: string): string {
  const date = new Date(iso);
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return `hoje às ${time}`;
  return `${date.getDate()}/${date.getMonth() + 1} às ${time}`;
}
