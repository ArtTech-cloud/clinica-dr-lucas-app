import type { Appointment, Patient, StoreData } from './types';
import { addDays, fmtBRL, fmtDay, fromKey, MONTHS_LONG, toKey, WEEKDAYS_LONG, waLink } from './dates';
import { pendingBalances } from './selectors';
import { APPOINTMENT_LABELS } from './procedures';

/**
 * Regra das notificações no celular do Dr. Lucas (definida em 7 de dezembro de 2026):
 * - retorno: aviso 5 dias antes, às MORNING_TIME;
 * - resumo do dia seguinte: às 20h da véspera de cada dia com atendimento (retornos incluídos);
 * - preparo: 2 horas antes de cada agendamento;
 * - aniversário: no primeiro dia do mês do aniversário e no próprio dia, às MORNING_TIME,
 *   cada um com uma mensagem pronta para enviar pelo WhatsApp (sem conteúdo clínico).
 * O envio das mensagens aos pacientes continua manual.
 */
export const MORNING_TIME = '08:00';
export const EVE_SUMMARY_TIME = '20:00';
export const RETURN_NOTICE_DAYS = 5;
export const PREP_NOTICE_HOURS = 2;

export type NotificationKind = 'return' | 'summary' | 'prep' | 'birthdayMonth' | 'birthdayDay';

export interface ClinicNotification {
  id: string;
  kind: NotificationKind;
  /** Momento em que o aviso chega ao celular. */
  at: Date;
  title: string;
  body: string;
  /** Paciente relacionado, quando o aviso é sobre uma pessoa. */
  patientId?: string;
  /** Mensagem pronta para o paciente, nos avisos de aniversário. */
  message?: string;
  /** Link do WhatsApp com a mensagem pronta. */
  whatsappUrl?: string;
}

const at = (key: string, time: string) => {
  const [h, m] = time.split(':').map(Number);
  const d = fromKey(key);
  d.setHours(h || 0, m || 0, 0, 0);
  return d;
};

const firstName = (patient: Patient) => patient.name.split(' ')[0];

export const birthdayMonthMessage = (patient: Patient) =>
  `Olá, ${firstName(patient)}! Este mês é o mês do seu aniversário e não poderíamos deixar passar: desejamos um novo ciclo cheio de saúde, alegria e conquistas. Um abraço, Dr. Lucas Barbosa.`;

export const birthdayDayMessage = (patient: Patient) =>
  `Olá, ${firstName(patient)}! Feliz aniversário! Que o seu dia seja especial e o novo ano venha repleto de saúde e alegria. Um grande abraço, Dr. Lucas Barbosa.`;

/**
 * Avisos que chegam ao celular entre "from" e "until" (inclusive), em ordem de horário.
 * Calculados a partir da agenda e dos cadastros; a entrega real (Web Push) depende do servidor na nuvem.
 */
export function notificationsBetween(data: StoreData, from: Date, until: Date): ClinicNotification[] {
  const list: ClinicNotification[] = [];
  const scheduled = data.appointments.filter((a) => a.status === 'scheduled');
  const patientOf = (a: Appointment) => data.patients.find((p) => p.id === a.patientId);
  const balances = pendingBalances(data);

  // Retorno: 5 dias antes, pela manhã.
  for (const appointment of scheduled) {
    if (appointment.type !== 'return') continue;
    const patient = patientOf(appointment);
    if (!patient) continue;
    const balance = balances.find((b) => b.procedure.returnAppointmentId === appointment.id || b.procedure.id === appointment.procedureId);
    list.push({
      id: `return-${appointment.id}`,
      kind: 'return',
      at: at(addDays(appointment.date, -RETURN_NOTICE_DAYS), MORNING_TIME),
      title: `Retorno em ${RETURN_NOTICE_DAYS} dias`,
      body: `${patient.name} · ${fmtDay(appointment.date)} às ${appointment.time}${balance ? ` · saldo de ${fmtBRL(balance.amount)}` : ''}`,
      patientId: patient.id,
    });
  }

  // Resumo do dia seguinte: às 20h da véspera de cada dia com atendimento.
  const byDay = new Map<string, Appointment[]>();
  for (const appointment of scheduled) byDay.set(appointment.date, [...(byDay.get(appointment.date) ?? []), appointment]);
  for (const [day, items] of byDay) {
    items.sort((a, b) => a.time.localeCompare(b.time));
    const weekday = WEEKDAYS_LONG[fromKey(day).getDay()];
    list.push({
      id: `summary-${day}`,
      kind: 'summary',
      at: at(addDays(day, -1), EVE_SUMMARY_TIME),
      title: `${items.length} ${items.length === 1 ? 'agendamento' : 'agendamentos'} para ${weekday}`,
      body: items.map((a) => `${a.time} ${patientOf(a)?.name ?? 'Paciente'} (${APPOINTMENT_LABELS[a.type].toLowerCase()})`).join(' · '),
    });
  }

  // Preparo: 2 horas antes de cada agendamento.
  for (const appointment of scheduled) {
    const patient = patientOf(appointment);
    if (!patient) continue;
    const when = at(appointment.date, appointment.time);
    when.setHours(when.getHours() - PREP_NOTICE_HOURS);
    list.push({
      id: `prep-${appointment.id}`,
      kind: 'prep',
      at: when,
      title: `Atendimento às ${appointment.time}`,
      body: `${patient.name} · ${APPOINTMENT_LABELS[appointment.type]}${appointment.notes ? ` · ${appointment.notes}` : ''}`,
      patientId: patient.id,
    });
  }

  // Aniversários: no primeiro dia do mês e no dia, pela manhã, com a mensagem pronta.
  const years = new Set([from.getFullYear(), until.getFullYear()]);
  for (const patient of data.patients) {
    if (patient.status !== 'active' || !patient.birthDate) continue;
    for (const year of years) {
      const day = toKey(new Date(year, Number(patient.birthDate.slice(5, 7)) - 1, Number(patient.birthDate.slice(8, 10))));
      const monthStart = `${day.slice(0, 8)}01`;
      const age = year - Number(patient.birthDate.slice(0, 4));
      const monthMessage = birthdayMonthMessage(patient);
      const dayMessage = birthdayDayMessage(patient);
      list.push({
        id: `bmonth-${patient.id}-${year}`,
        kind: 'birthdayMonth',
        at: at(monthStart, MORNING_TIME),
        title: `Aniversariante de ${MONTHS_LONG[fromKey(day).getMonth()]}`,
        body: `${patient.name} faz ${age} anos em ${fmtDay(day)}. Mensagem do mês pronta para enviar.`,
        patientId: patient.id,
        message: monthMessage,
        whatsappUrl: patient.whatsapp ? waLink(patient.whatsapp, monthMessage) : undefined,
      });
      list.push({
        id: `bday-${patient.id}-${year}`,
        kind: 'birthdayDay',
        at: at(day, MORNING_TIME),
        title: 'Aniversário hoje',
        body: `${patient.name} está fazendo ${age} anos. Mensagem do dia pronta para enviar.`,
        patientId: patient.id,
        message: dayMessage,
        whatsappUrl: patient.whatsapp ? waLink(patient.whatsapp, dayMessage) : undefined,
      });
    }
  }

  return list.filter((n) => n.at >= from && n.at <= until).sort((a, b) => a.at.getTime() - b.at.getTime());
}
