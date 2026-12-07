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
import type { Appointment, AppointmentStatus, Patient, Photo, Procedure, StoreData } from './types';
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
  | { type: 'RESET' };

export interface Session {
  email: string;
}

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
      return {
        ...state,
        appointments: state.appointments.map((a) => (a.id === action.id ? { ...a, status: action.status } : a)),
      };
    case 'RESET':
      return createDemoData();
    default:
      return state;
  }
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
      if (isStoreData(parsed)) return parsed;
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
