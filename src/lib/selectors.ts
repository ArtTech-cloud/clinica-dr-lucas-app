import type { Appointment, Patient, Photo, Procedure, StoreData } from './types';
import { addDays, birthdayInYear, weekDays } from './dates';

export const appointmentsOn = (data: StoreData, key: string): Appointment[] =>
  data.appointments.filter((a) => a.date === key).sort((a, b) => a.time.localeCompare(b.time));

export const activeAppointments = (list: Appointment[]) => list.filter((a) => a.status === 'scheduled');

export const patientById = (data: StoreData, id?: string): Patient | undefined =>
  data.patients.find((p) => p.id === id);

export const appointmentById = (data: StoreData, id?: string): Appointment | undefined =>
  data.appointments.find((a) => a.id === id);

export const proceduresFor = (data: StoreData, patientId: string): Procedure[] =>
  data.procedures.filter((p) => p.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date));

export interface Balance {
  procedure: Procedure;
  patient: Patient;
  amount: number;
  dueDate: string;
}

/** Saldo a receber de procedimentos pagos por duplicata (vence 15 dias depois). */
export function pendingBalances(data: StoreData): Balance[] {
  const list: Balance[] = [];
  for (const procedure of data.procedures) {
    if (procedure.historic || procedure.payment.status !== 'pending') continue;
    const patient = data.patients.find((p) => p.id === procedure.patientId);
    if (!patient) continue;
    list.push({ procedure, patient, amount: procedure.payment.amount - procedure.payment.downPayment, dueDate: addDays(procedure.date, 15) });
  }
  return list.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export interface ReturnItem {
  appointment: Appointment;
  patient: Patient;
  procedure?: Procedure;
  /** Saldo em aberto do procedimento que gerou o retorno. */
  balance?: number;
}

/** Retornos agendados entre "from" e "from + days". */
export function upcomingReturns(data: StoreData, from: string, days: number): ReturnItem[] {
  const until = addDays(from, days);
  const balances = pendingBalances(data);
  const items: ReturnItem[] = [];
  for (const appointment of data.appointments) {
    if (appointment.type !== 'return' || appointment.status !== 'scheduled') continue;
    if (appointment.date < from || appointment.date > until) continue;
    const patient = data.patients.find((p) => p.id === appointment.patientId);
    if (!patient) continue;
    items.push({
      appointment,
      patient,
      procedure: data.procedures.find((p) => p.id === appointment.procedureId),
      balance: balances.find((b) => b.procedure.id === appointment.procedureId)?.amount,
    });
  }
  return items.sort((a, b) => (a.appointment.date + a.appointment.time).localeCompare(b.appointment.date + b.appointment.time));
}

export interface Birthday {
  patient: Patient;
  date: string;
  age: number;
}

function birthdays(data: StoreData, ref: string, match: (key: string) => boolean): Birthday[] {
  const year = Number(ref.slice(0, 4));
  return data.patients
    .filter((p) => p.status === 'active' && p.birthDate)
    .map((p) => ({ patient: p, date: birthdayInYear(p.birthDate, year), age: year - Number(p.birthDate.slice(0, 4)) }))
    .filter((b) => match(b.date))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function birthdaysInWeek(data: StoreData, ref: string): Birthday[] {
  const days = new Set(weekDays(ref));
  return birthdays(data, ref, (key) => days.has(key));
}

/** Aniversariantes do mês de "ref", a partir de "ref". */
export function birthdaysInMonth(data: StoreData, ref: string): Birthday[] {
  return birthdays(data, ref, (key) => key.slice(5, 7) === ref.slice(5, 7) && key >= ref);
}

export type TimelineEntry =
  | { kind: 'procedure'; date: string; procedure: Procedure }
  | { kind: 'photo'; date: string; photo: Photo };

/** Histórico do paciente: procedimentos e fotos avulsas, do mais recente ao mais antigo. */
export function timeline(data: StoreData, patient: Patient): TimelineEntry[] {
  const entries: TimelineEntry[] = [
    ...proceduresFor(data, patient.id).map((procedure): TimelineEntry => ({ kind: 'procedure', date: procedure.date, procedure })),
    ...patient.photos.map((photo): TimelineEntry => ({ kind: 'photo', date: photo.date, photo })),
  ];
  return entries.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return a.kind === b.kind ? 0 : a.kind === 'procedure' ? -1 : 1;
  });
}
