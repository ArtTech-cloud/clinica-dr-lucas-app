import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react';
import type { Anamnese, Appointment, AppointmentStatus, Patient, Photo, Procedure, StoreData } from './types';
import { createDemoData } from './demo-data';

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
  | { type: 'RESET' };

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
    case 'RESET':
      return createDemoData();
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
  };
}

function isStoreData(value: unknown): value is StoreData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return Array.isArray(v.patients) && Array.isArray(v.procedures) && Array.isArray(v.appointments);
}

function loadData(): StoreData {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isStoreData(parsed)) return migrate(parsed);
    }
  } catch {
    // Armazenamento indisponível: usa os dados de demonstração.
  }
  return createDemoData();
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
  login: (email: string) => void;
  logout: () => void;
  resetDemo: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

/**
 * Estado único da aplicação.
 * Nesta etapa os dados ficam no próprio aparelho (localStorage), com dados fictícios.
 * A troca para a nuvem substitui apenas este provedor.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  const [data, dispatch] = useReducer(reducer, undefined, loadData);
  const [session, setSession] = useState<Session | null>(loadSession);

  useEffect(() => {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(data));
    } catch {
      // Armazenamento cheio: mantém os dados em memória.
    }
  }, [data]);

  useEffect(() => {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignora falha de armazenamento.
    }
  }, [session]);

  const login = useCallback((email: string) => setSession({ email }), []);
  const logout = useCallback(() => setSession(null), []);
  const resetDemo = useCallback(() => dispatch({ type: 'RESET' }), []);

  const value = useMemo<StoreValue>(
    () => ({ data, dispatch, session, login, logout, resetDemo }),
    [data, session, login, logout, resetDemo],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore precisa estar dentro de AppProviders.');
  return ctx;
}
