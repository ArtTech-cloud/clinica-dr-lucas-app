import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react';
import type {
  Anamnese,
  Appointment,
  AppointmentStatus,
  MessageSettings,
  Patient,
  PaymentMethod,
  Photo,
  Procedure,
  StoreData,
  WaitlistEntry,
} from './types';
import { createDemoData } from './demo-data';
import { idbGet, idbPut } from './db';
import { importDataUrl } from './photoStore';
import { cloud, type CollectionName, type RecordChange } from './cloud';
import { IS_DEMO } from './mode';

const DATA_KEY = 'clinica-dr-lucas:data:v1';
const SESSION_KEY = 'clinica-dr-lucas:session:v1';

export type Action =
  | { type: 'ADD_PATIENT'; patient: Patient }
  | { type: 'UPDATE_PATIENT'; id: string; patch: Partial<Patient> }
  | { type: 'ADD_PHOTO'; patientId: string; photo: Photo }
  | { type: 'ADD_PROCEDURE'; procedure: Procedure; appointment?: Appointment }
  | { type: 'ADD_APPOINTMENT'; appointment: Appointment }
  | { type: 'SET_APPOINTMENT_STATUS'; id: string; status: AppointmentStatus }
  /** Encerra um pacote antes do fim (por exemplo, desistência). As sessões já feitas continuam registradas. */
  | { type: 'CLOSE_PACKAGE'; id: string; date: string }
  /** Vincula o procedimento registrado ao agendamento e marca o atendimento como realizado. */
  | { type: 'COMPLETE_APPOINTMENT'; id: string; procedureId: string }
  /** Quita o saldo pendente de um procedimento ("Pagamento realizado"). */
  | { type: 'SETTLE_PAYMENT'; id: string; date: string; method: PaymentMethod }
  /** Número do WhatsApp e modelos de mensagem pronta. */
  | { type: 'SAVE_SETTINGS'; settings: MessageSettings }
  | { type: 'ADD_WAITLIST'; entry: WaitlistEntry }
  | { type: 'UPDATE_WAITLIST'; id: string; patch: Partial<WaitlistEntry> }
  | { type: 'RESET' }
  /** Dados lidos do banco do aparelho ao abrir o app. */
  | { type: 'LOAD'; data: StoreData };

export interface Session {
  email: string;
}

const patchAppointment = (state: StoreData, id: string, patch: Partial<Appointment>): StoreData => ({
  ...state,
  appointments: state.appointments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
});

function reducer(state: StoreData, action: Action): StoreData {
  switch (action.type) {
    case 'ADD_PATIENT':
      return { ...state, patients: [action.patient, ...state.patients] };
    case 'UPDATE_PATIENT':
      return { ...state, patients: state.patients.map((p) => (p.id === action.id ? { ...p, ...action.patch } : p)) };
    case 'ADD_PHOTO':
      return {
        ...state,
        patients: state.patients.map((p) => (p.id === action.patientId ? { ...p, photos: [...p.photos, action.photo] } : p)),
      };
    case 'ADD_PROCEDURE':
      return {
        ...state,
        procedures: [...state.procedures, action.procedure],
        appointments: action.appointment ? [...state.appointments, action.appointment] : state.appointments,
      };
    case 'ADD_APPOINTMENT':
      return { ...state, appointments: [...state.appointments, action.appointment] };
    case 'SET_APPOINTMENT_STATUS':
      return patchAppointment(state, action.id, { status: action.status });
    case 'CLOSE_PACKAGE':
      return {
        ...state,
        procedures: state.procedures.map((p) => (p.id === action.id ? { ...p, packageClosedAt: action.date } : p)),
      };
    case 'COMPLETE_APPOINTMENT':
      return patchAppointment(state, action.id, { status: 'done', procedureId: action.procedureId });
    case 'SETTLE_PAYMENT':
      return {
        ...state,
        procedures: state.procedures.map((p) =>
          p.id === action.id
            ? { ...p, payment: { ...p.payment, status: 'paid', settledAt: action.date, settledMethod: action.method } }
            : p,
        ),
      };
    case 'SAVE_SETTINGS':
      return { ...state, settings: [action.settings, ...state.settings.filter((s) => s.id !== action.settings.id)] };
    case 'ADD_WAITLIST':
      return { ...state, waitlist: [action.entry, ...state.waitlist] };
    case 'UPDATE_WAITLIST':
      return { ...state, waitlist: state.waitlist.map((w) => (w.id === action.id ? { ...w, ...action.patch } : w)) };
    case 'RESET':
      return createDemoData();
    case 'LOAD':
      return action.data;
    default:
      return state;
  }
}

const PROCEDURE_DEFAULTS = {
  complaint: '',
  product: '',
  lot: '',
  dilutionMl: 0,
  dilutionDate: '',
  expiry: '',
  units: 0,
  quantityMl: 0,
  points: [],
  regions: [],
  consentSigned: false,
  notes: '',
  photos: [],
  packageTotal: 0,
  packageSession: 0,
};

const EMPTY_ADDRESS: Patient['address'] = { cep: '', street: '', number: '', complement: '', district: '', city: '', state: '' };

const ANAMNESE_DEFAULTS: Anamnese = {
  answers: {},
  disease: '',
  previousToxin: '',
  adverseReaction: '',
  recentFacial: '',
  consentSignedAt: '',
  complaint: '',
  allergies: '',
  medications: '',
  previousProcedures: '',
  diet: '',
  sleep: '',
  water: '',
  notes: '',
};

/** Nomes dos procedimentos nas versões anteriores, em que o tipo era fixo. */
const OLD_KIND_LABELS: Record<string, string> = {
  botox: 'Botox',
  lip: 'Preenchimento labial',
  harmonization: 'Harmonização facial',
};

/**
 * Completa registros gravados por versões anteriores do aplicativo,
 * para que nada digitado no aparelho se perca quando os campos mudam.
 */
function migrate(data: StoreData): StoreData {
  return {
    patients: data.patients.map((patient) => {
      const anamnese = patient.anamnese as (Partial<Anamnese> & { history?: string }) | undefined;
      return {
        ...patient,
        phone: patient.phone ?? '',
        maritalStatus: patient.maritalStatus ?? '',
        cpf: patient.cpf ?? '',
        rg: patient.rg ?? '',
        occupation: patient.occupation ?? '',
        email: patient.email ?? '',
        address: patient.address ?? EMPTY_ADDRESS,
        anamnese: anamnese
          ? { ...ANAMNESE_DEFAULTS, ...anamnese, previousProcedures: anamnese.previousProcedures ?? anamnese.history ?? '' }
          : anamnese,
      };
    }),
    procedures: data.procedures.map((procedure) => {
      const old = procedure as unknown as { kind?: string; kindLabel?: string; name?: string };
      const name = old.name ?? (old.kind ? (OLD_KIND_LABELS[old.kind] ?? old.kindLabel ?? '') : '');
      return { ...PROCEDURE_DEFAULTS, ...procedure, name };
    }),
    appointments: data.appointments,
    // Coleções criadas depois: dados de versões anteriores chegam sem elas.
    settings: data.settings ?? [],
    waitlist: data.waitlist ?? [],
  };
}

function isStoreData(value: unknown): value is StoreData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return Array.isArray(v.patients) && Array.isArray(v.procedures) && Array.isArray(v.appointments);
}

interface Saved {
  savedAt: string;
  data: StoreData;
}

/** Cópia rápida no localStorage: é a primeira leitura e serve de reserva se o IndexedDB falhar. */
function loadLocal(): Saved | null {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    // Versões anteriores gravavam os dados sem o envelope com a data.
    if (isStoreData(parsed)) return { savedAt: '', data: parsed };
    const saved = parsed as Saved;
    if (saved && isStoreData(saved.data)) return saved;
  } catch {
    // Armazenamento indisponível ou corrompido.
  }
  return null;
}

async function loadIdb(): Promise<Saved | null> {
  try {
    const saved = await idbGet<Saved>('kv', 'data');
    return saved && isStoreData(saved.data) ? saved : null;
  } catch {
    return null;
  }
}

/**
 * Fotos embutidas no texto (versões anteriores) passam para o banco de fotos do aparelho.
 * As ilustrações dos dados de exemplo (SVG) continuam como estão.
 */
async function extractEmbeddedPhotos(data: StoreData): Promise<StoreData> {
  const convert = async <P extends { src: string }>(photo: P): Promise<P> => {
    if (!/^data:image\/(jpeg|png|webp)/.test(photo.src)) return photo;
    try {
      return { ...photo, src: await importDataUrl(photo.src) };
    } catch {
      return photo;
    }
  };
  return {
    ...data,
    patients: await Promise.all(data.patients.map(async (p) => ({ ...p, photos: await Promise.all(p.photos.map(convert)) }))),
    procedures: await Promise.all(data.procedures.map(async (p) => ({ ...p, photos: await Promise.all(p.photos.map(convert)) }))),
  };
}

/** Lê a cópia mais recente entre o IndexedDB e o localStorage. Sem nenhuma, usa os dados de exemplo. */
async function loadData(): Promise<StoreData> {
  const [local, idb] = await Promise.all([loadLocal(), loadIdb()]);
  const newest = !idb ? local : !local ? idb : local.savedAt > idb.savedAt ? local : idb;
  if (!newest) return IS_DEMO ? createDemoData() : emptyData();
  return extractEmbeddedPhotos(migrate(newest.data));
}

/** Grava nos dois lugares. O IndexedDB não tem o limite de 5 MB; o localStorage grava na hora. */
function saveData(data: StoreData) {
  const saved: Saved = { savedAt: new Date().toISOString(), data };
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(saved));
  } catch {
    // Cheio: o IndexedDB continua guardando.
  }
  void idbPut('kv', saved, 'data').catch(() => {
    // Sem IndexedDB: fica a cópia do localStorage.
  });
}

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Session | null;
      if (parsed && typeof parsed.email === 'string') return parsed;
    }
  } catch {
    // Ignora sessão corrompida.
  }
  return null;
}

interface StoreValue {
  data: StoreData;
  dispatch: Dispatch<Action>;
  session: Session | null;
  /** Confere e-mail e senha (no aparelho na demonstração; na nuvem em produção) e abre a sessão. */
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  resetDemo: () => void;
  /** Erro ao carregar os dados da nuvem, para mostrar ao Dr. Lucas. */
  syncError: string;
}

const StoreContext = createContext<StoreValue | null>(null);

export const emptyData = (): StoreData => ({ patients: [], procedures: [], appointments: [], settings: [], waitlist: [] });

/** JSON com as chaves em ordem, para comparar um registro do aparelho com a versão da nuvem. */
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

const COLLECTIONS: CollectionName[] = ['patients', 'procedures', 'appointments', 'settings', 'waitlist'];

export function AppProviders({ children }: { children: ReactNode }) {
  return cloud.kind === 'remote' ? <RemoteProvider>{children}</RemoteProvider> : <LocalProvider>{children}</LocalProvider>;
}

/**
 * Demonstração: os dados ficam no próprio aparelho (IndexedDB, com cópia no localStorage)
 * e as fotos num banco à parte.
 */
function LocalProvider({ children }: { children: ReactNode }) {
  const [data, dispatch] = useReducer(reducer, undefined, () => {
    const local = loadLocal();
    return local ? migrate(local.data) : IS_DEMO ? createDemoData() : emptyData();
  });
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(loadSession);

  useEffect(() => {
    let alive = true;
    void loadData().then((loaded) => {
      if (!alive) return;
      dispatch({ type: 'LOAD', data: loaded });
      setReady(true);
    });
    // Pede ao navegador para não apagar os dados do app por falta de espaço ou por dias sem uso.
    void navigator.storage?.persist?.().catch(() => false);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (ready) saveData(data);
  }, [data, ready]);

  useEffect(() => {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignora falha de armazenamento.
    }
  }, [session]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await cloud.signIn(email, password);
    setSession({ email: result.email });
  }, []);
  const logout = useCallback(() => {
    void cloud.signOut();
    setSession(null);
  }, []);
  const resetDemo = useCallback(() => {
    if (IS_DEMO) dispatch({ type: 'RESET' });
  }, []);

  const value = useMemo<StoreValue>(
    () => ({ data, dispatch, session, login, logout, resetDemo, syncError: '' }),
    [data, session, login, logout, resetDemo],
  );

  if (!ready) return <div className="boot" aria-busy="true" />;

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/**
 * Produção: login real e dados no Firebase (São Paulo), sincronizados entre o iPad e o iPhone.
 * Cada alteração grava só os registros que mudaram; nada é apagado (RNF05).
 */
function RemoteProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<StoreData>(emptyData);
  const dataRef = useRef(data);
  /** Última versão conhecida de cada registro na nuvem, para enviar só o que mudou. */
  const known = useRef(new Map<string, string>());
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataReady, setDataReady] = useState(false);
  const [syncError, setSyncError] = useState('');

  useEffect(() => {
    void navigator.storage?.persist?.().catch(() => false);
    return cloud.onSession((next) => {
      setSession(next ? { email: next.email } : null);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!session) {
      known.current.clear();
      dataRef.current = emptyData();
      setData(dataRef.current);
      setDataReady(false);
      return;
    }
    return cloud.subscribe(
      (remote) => {
        const migrated = migrate(remote);
        for (const name of COLLECTIONS) {
          for (const item of migrated[name]) known.current.set(`${name}/${item.id}`, stableJson(item));
        }
        dataRef.current = migrated;
        setData(migrated);
        setDataReady(true);
        setSyncError('');
      },
      (message) => {
        setSyncError(message);
        setDataReady(true);
      },
    );
  }, [session]);

  const dispatch = useCallback<Dispatch<Action>>((action) => {
    if (action.type === 'RESET' || action.type === 'LOAD') return;
    const next = reducer(dataRef.current, action);
    if (next === dataRef.current) return;
    const changes: RecordChange[] = [];
    for (const name of COLLECTIONS) {
      for (const item of next[name]) {
        const key = `${name}/${item.id}`;
        const json = stableJson(item);
        if (known.current.get(key) === json) continue;
        known.current.set(key, json);
        changes.push({ collection: name, id: item.id, value: JSON.parse(json) as object });
      }
    }
    dataRef.current = next;
    setData(next);
    void cloud.saveRecords(changes).catch(() => {
      setSyncError('Uma alteração não foi salva na nuvem. Confira a internet e tente de novo.');
      // Esquece a versão enviada para que a próxima alteração tente de novo.
      for (const change of changes) known.current.delete(`${change.collection}/${change.id}`);
    });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await cloud.signIn(email, password);
    setSession({ email: result.email });
  }, []);
  const logout = useCallback(() => {
    void cloud.signOut();
    setSession(null);
  }, []);
  const resetDemo = useCallback(() => {}, []);

  const value = useMemo<StoreValue>(
    () => ({ data, dispatch, session, login, logout, resetDemo, syncError }),
    [data, dispatch, session, login, logout, resetDemo, syncError],
  );

  if (!authReady || (session && !dataReady)) return <div className="boot" aria-busy="true" />;

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore precisa estar dentro de AppProviders.');
  return ctx;
}
