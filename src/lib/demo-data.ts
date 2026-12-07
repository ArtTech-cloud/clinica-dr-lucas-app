import type { Appointment, Patient, Photo, Procedure, StoreData } from './types';
import { addDays, startOfWeek, todayKey } from './dates';
import { placeholder } from './placeholders';

const photo = (id: string, kind: Photo['kind'], date: string, seed: number): Photo => ({
  id,
  kind,
  date,
  src: placeholder(kind, seed),
});

/**
 * Dados fictícios para a demonstração. As datas são relativas a hoje,
 * para que lembretes de retorno, saldos e aniversários tenham sempre exemplos.
 */
export function createDemoData(): StoreData {
  const t = todayKey();
  const year = Number(t.slice(0, 4));
  const iso = new Date().toISOString();

  // Aniversário no mês atual, fora da semana corrente.
  let monthBirth = '';
  for (let n = 8; n < 28 && !monthBirth; n++) {
    for (const sign of [1, -1]) {
      const key = addDays(t, sign * n);
      if (key.slice(5, 7) === t.slice(5, 7)) {
        monthBirth = key.slice(5);
        break;
      }
    }
  }
  const weekBirth = addDays(startOfWeek(t), 2).slice(5);
  const birth = (monthDay: string, age: number) => (monthDay ? `${year - age}-${monthDay}` : '');

  const base: Pick<Patient, 'whatsapp' | 'imageAuthorization' | 'status' | 'origin' | 'createdAt' | 'photos'> = {
    whatsapp: '',
    imageAuthorization: 'study',
    status: 'active',
    origin: 'new',
    createdAt: iso,
    photos: [],
  };
  const patient = (
    id: string,
    name: string,
    birthDate: string,
    whatsapp: string,
    extra: Partial<Patient> = {},
  ): Patient => ({ ...base, id, name, birthDate, whatsapp, ...extra });

  const patients: Patient[] = [
    patient('p1', 'Mariana Duarte', '1984-03-14', '(66) 99991-0001', {
      imageAuthorization: 'public',
      photos: [photo('ph1', 'montage', addDays(t, -400), 1)],
    }),
    patient('p2', 'Rafael Nogueira', '1979-07-02', '(66) 99991-0002'),
    patient('p3', 'Camila Ferreira', '1992-09-21', '(66) 99991-0003', { imageAuthorization: 'public' }),
    patient('p4', 'Bruno Santana', '1988-01-30', '(66) 99991-0004'),
    patient('p5', 'Letícia Almeida', '1996-05-08', '(66) 99991-0005'),
    patient('p6', 'Thiago Moreira', birth(weekBirth, 37), '(66) 99991-0006', { imageAuthorization: 'public' }),
    patient('p7', 'Paula Ribeiro', birth(monthBirth, 45), '(66) 99991-0007'),
    patient('p8', 'Diego Martins', '1990-11-11', '(66) 99991-0008'),
    patient('p9', 'Fernanda Costa', '1986-02-19', '(66) 99991-0009', {
      imageAuthorization: 'public',
      origin: 'paper',
      photos: [photo('ph9a', 'montage', addDays(t, -1095), 3), photo('ph9b', 'montage', addDays(t, -730), 5)],
    }),
    patient('p10', 'Júlia Navarro', '2001-04-25', '(66) 99991-0010', { origin: 'paper', status: 'inactive' }),
  ];

  const proc = (
    p: Pick<Procedure, 'id' | 'patientId' | 'date' | 'kind' | 'payment' | 'returnDays'> & Partial<Procedure>,
  ): Procedure => ({
    kindLabel: '',
    complaint: '',
    product: '',
    quantityMl: 0,
    notes: '',
    photos: [],
    historic: false,
    createdAt: iso,
    ...p,
  });
  const pair = (id: string, date: string, seed: number): Photo[] => [
    photo(`${id}b`, 'before', date, seed),
    photo(`${id}a`, 'after', date, seed + 1),
  ];
  const paid = (amount: number, method: 'pix' | 'credit' | 'debit') => ({ amount, method, status: 'paid' as const, downPayment: 0 });

  const procedures: Procedure[] = [
    proc({ id: 'pr1', patientId: 'p2', date: addDays(t, -12), kind: 'botox', product: 'Toxina botulínica 50 UI · lote AB1234', payment: paid(800, 'pix'), returnDays: 15, returnAppointmentId: 'a3', photos: pair('ph2', addDays(t, -12), 2) }),
    proc({ id: 'pr2', patientId: 'p5', date: addDays(t, -10), kind: 'harmonization', product: 'Preenchedor com lidocaína 1 ml · lote XY8871', quantityMl: 1, payment: { amount: 800, method: 'promissory', status: 'pending', downPayment: 400 }, returnDays: 15, returnAppointmentId: 'a4', photos: pair('ph3', addDays(t, -10), 4) }),
    proc({ id: 'pr3', patientId: 'p3', date: addDays(t, -20), kind: 'lip', product: 'Preenchedor labial 1 ml · lote KT5520', quantityMl: 1, payment: paid(800, 'credit'), returnDays: 20, returnAppointmentId: 'a2', photos: pair('ph4', addDays(t, -20), 6) }),
    proc({ id: 'pr4', patientId: 'p7', date: addDays(t, -16), kind: 'botox', product: 'Toxina botulínica 50 UI · lote MN9987', payment: paid(960, 'credit'), returnDays: 15, returnAppointmentId: 'a5' }),
    proc({ id: 'pr5', patientId: 'p4', date: addDays(t, -3), kind: 'botox', product: 'Toxina botulínica 50 UI · lote AB1234', payment: paid(800, 'debit'), returnDays: 15, returnAppointmentId: 'a6', photos: pair('ph5', addDays(t, -3), 8) }),
    proc({ id: 'pr6', patientId: 'p1', date: addDays(t, -240), kind: 'harmonization', product: 'Preenchedor 1 ml · lote VQ2210', quantityMl: 1, payment: paid(1100, 'pix'), returnDays: 15, photos: pair('ph6', addDays(t, -240), 10) }),
    proc({ id: 'pr7', patientId: 'p6', date: addDays(t, -39), kind: 'lip', product: 'Preenchedor labial 1 ml · lote KT5520', quantityMl: 1, payment: paid(800, 'pix'), returnDays: 15, returnAppointmentId: 'a9', photos: pair('ph7', addDays(t, -39), 12) }),
    proc({ id: 'pr8', patientId: 'p9', date: addDays(t, -730), kind: 'harmonization', product: 'Lançado da ficha de papel', quantityMl: 1, payment: paid(0, 'pix'), returnDays: 15, historic: true }),
  ];

  const appt = (
    id: string,
    patientId: string,
    date: string,
    time: string,
    type: Appointment['type'],
    status: Appointment['status'] = 'scheduled',
    extra: Partial<Appointment> = {},
  ): Appointment => ({ id, patientId, date, time, type, status, notes: '', ...extra });

  const appointments: Appointment[] = [
    appt('a1', 'p8', addDays(t, 1), '09:30', 'evaluation'),
    appt('a2', 'p3', addDays(t, 1), '14:00', 'procedure', 'scheduled', { notes: '2ª etapa do preenchimento labial', procedureId: 'pr3' }),
    appt('a7', 'p1', addDays(t, 2), '16:00', 'evaluation'),
    appt('a3', 'p2', addDays(t, 3), '10:00', 'return', 'scheduled', { procedureId: 'pr1' }),
    appt('a4', 'p5', addDays(t, 5), '15:30', 'return', 'scheduled', { procedureId: 'pr2' }),
    appt('a8', 'p6', addDays(t, 6), '10:00', 'procedure'),
    appt('a5', 'p7', addDays(t, -1), '11:00', 'return', 'done', { procedureId: 'pr4' }),
    appt('a6', 'p4', addDays(t, 12), '09:00', 'return', 'scheduled', { procedureId: 'pr5' }),
    appt('a9', 'p6', addDays(t, -9), '14:00', 'return', 'done', { procedureId: 'pr7' }),
  ];

  return { patients, procedures, appointments };
}
