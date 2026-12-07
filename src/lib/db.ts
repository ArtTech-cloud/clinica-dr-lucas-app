/**
 * Banco do próprio aparelho (IndexedDB).
 * Guarda os dados da clínica e as fotos sem o limite de 5 MB do localStorage,
 * que no Safari se esgota com poucas fotos.
 */
const DB_NAME = 'clinica-dr-lucas';
const DB_VERSION = 1;

export type StoreName = 'kv' | 'photos';

let opening: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      // Se outra aba atualizar o banco, fecha esta conexão para não travar a atualização.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('IndexedDB bloqueado'));
  }).catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
}

function run<T>(store: StoreName, mode: IDBTransactionMode, body: (os: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const request = body(tx.objectStore(store));
        // Só confirma quando a transação termina: aí o dado já está gravado no aparelho.
        tx.oncomplete = () => resolve(request ? request.result : (undefined as T));
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export const idbGet = <T>(store: StoreName, key: IDBValidKey) => run<T | undefined>(store, 'readonly', (os) => os.get(key));
export const idbGetAll = <T>(store: StoreName) => run<T[]>(store, 'readonly', (os) => os.getAll());
export const idbPut = (store: StoreName, value: unknown, key?: IDBValidKey) =>
  run<IDBValidKey>(store, 'readwrite', (os) => (key === undefined ? os.put(value) : os.put(value, key)));
export const idbDelete = (store: StoreName, key: IDBValidKey) => run<undefined>(store, 'readwrite', (os) => os.delete(key));
