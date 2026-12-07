import type { Appointment, Patient, Photo, Procedure, StoreData } from './types';
import { addDays, birthdayInYear, todayKey, weekDays } from './dates';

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

export interface PackageInfo {
  /** Atendimento que abriu o pacote. */
  procedure: Procedure;
  patient: Patient;
  total: number;
  /** Sessões já realizadas, contando a que abriu o pacote. */
  used: number;
  remaining: number;
  /** Número da próxima sessão a fazer. */
  nextSession: number;
  /** Próximo agendamento do paciente, se houver. */
  nextAppointment?: Appointment;
  /** Descrição do pacote (pode reunir procedimentos diferentes). */
  name: string;
  /** Valor recebido até agora, somando as sessões já feitas. */
  paid: number;
}

/** Descrição do pacote: a informada ao abri-lo ou, sem ela, o procedimento da primeira sessão. */
export const packageLabel = (root: Procedure) => root.packageName?.trim() || root.name;

/** Pacotes com sessões ainda não realizadas, para avisar na agenda. */
export function openPackages(data: StoreData): PackageInfo[] {
  const today = todayKey();
  const list: PackageInfo[] = [];
  for (const root of data.procedures) {
    if (root.packageTotal <= 1 || root.packageId || root.historic || root.packageClosedAt) continue;
    const patient = data.patients.find((p) => p.id === root.patientId);
    if (!patient) continue;
    const sessions = [root, ...data.procedures.filter((p) => p.packageId === root.id)];
    const used = sessions.length;
    const paid = sessions.reduce((sum, p) => sum + (p.payment.status === 'paid' ? p.payment.amount : p.payment.downPayment), 0);
    const remaining = root.packageTotal - used;
    if (remaining <= 0) continue;
    // Conta como sessão do pacote apenas o agendamento criado a partir deste aviso.
    const nextAppointment = data.appointments
      .filter((a) => a.patientId === root.patientId && a.status === 'scheduled' && a.date >= today && a.notes.startsWith('Sessão'))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
    list.push({
      procedure: root,
      patient,
      total: root.packageTotal,
      used,
      remaining,
      nextSession: used + 1,
      nextAppointment,
      name: packageLabel(root),
      paid,
    });
  }
  return list.sort((a, b) => a.patient.name.localeCompare(b.patient.name, 'pt-BR'));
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
