import type { Address, Anamnese, Appointment, ApplicationPoint, Patient, Photo, Procedure, StoreData, WaitlistEntry } from './types';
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
 * para que lembretes de retorno, saldos, pacotes e aniversários tenham sempre exemplos.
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

  const emptyAddress = (values: Partial<Address> = {}): Address => ({
    cep: '',
    street: '',
    number: '',
    complement: '',
    district: '',
    city: 'São Félix do Araguaia',
    state: 'MT',
    ...values,
  });

  const base: Pick<
    Patient,
    'whatsapp' | 'phone' | 'email' | 'cpf' | 'rg' | 'occupation' | 'address' | 'maritalStatus' | 'imageAuthorization' | 'status' | 'origin' | 'createdAt' | 'photos'
  > = {
    whatsapp: '',
    phone: '',
    email: '',
    cpf: '',
    rg: '',
    occupation: '',
    address: emptyAddress(),
    maritalStatus: '',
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

  const anamnese = (values: Partial<Anamnese>): Anamnese => ({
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
    updatedAt: iso,
    ...values,
  });

  const patients: Patient[] = [
    patient('p1', 'Mariana Duarte', '1984-03-14', '(66) 99991-0001', {
      imageAuthorization: 'public',
      maritalStatus: 'married',
      occupation: 'Professora',
      cpf: '123.456.789-09',
      rg: 'MG-12.345.678',
      phone: '(66) 3426-0000',
      email: 'mariana@exemplo.com',
      address: emptyAddress({ cep: '78670-000', street: 'Rua das Mangueiras', number: '250', district: 'Centro' }),
      anamnese: anamnese({
        answers: {
          disease: 'no',
          medications: 'no',
          allergies: 'no',
          previousToxin: 'yes',
          adverseReaction: 'no',
          recentFacial: 'no',
          diabetes: 'no',
          hypertension: 'no',
          neurological: 'no',
          autoimmune: 'no',
          coagulation: 'no',
          pregnancy: 'no',
          breastfeeding: 'no',
        },
        previousToxin: 'Há um ano',
        consentSignedAt: addDays(t, -400),
        complaint: 'Linhas na testa e ao redor dos olhos',
        allergies: '',
        medications: '',
        previousProcedures: 'Botox há um ano',
        diet: 'Equilibrada',
        sleep: '7 horas por noite',
        water: '1,5 litro por dia',
      }),
      photos: [photo('ph1', 'montage', addDays(t, -400), 1)],
    }),
    patient('p2', 'Rafael Nogueira', '1979-07-02', '(66) 99991-0002', {
      maritalStatus: 'single',
      occupation: 'Motorista',
      cpf: '987.654.321-00',
      rg: 'MT-98.765.432',
      email: 'rafael@exemplo.com',
      address: emptyAddress({ street: 'Av. Brasil', number: '1180', complement: 'casa 2', district: 'Vila Nova' }),
      anamnese: anamnese({
        answers: {
          disease: 'yes',
          medications: 'yes',
          allergies: 'yes',
          previousToxin: 'no',
          adverseReaction: 'no',
          recentFacial: 'no',
          diabetes: 'no',
          hypertension: 'yes',
          neurological: 'no',
          autoimmune: 'no',
          coagulation: 'no',
        },
        disease: 'Hipertensão controlada',
        complaint: 'Rugas entre as sobrancelhas',
        allergies: 'Dipirona',
        medications: 'Losartana 50 mg',
        previousProcedures: 'Nenhum',
        diet: 'Equilibrada',
        sleep: '6 horas por noite',
        water: '1 litro por dia',
      }),
    }),
    patient('p3', 'Camila Ferreira', '1992-09-21', '(66) 99991-0003', {
      imageAuthorization: 'public',
      maritalStatus: 'stable_union',
      occupation: 'Farmacêutica',
    }),
    patient('p4', 'Bruno Santana', '1988-01-30', '(66) 99991-0004', { maritalStatus: 'married', occupation: 'Comerciante' }),
    patient('p5', 'Letícia Almeida', '1996-05-08', '(66) 99991-0005', { occupation: 'Estudante' }),
    patient('p6', 'Thiago Moreira', birth(weekBirth, 37), '(66) 99991-0006', {
      imageAuthorization: 'public',
      maritalStatus: 'single',
      occupation: 'Agronomo',
    }),
    patient('p7', 'Paula Ribeiro', birth(monthBirth, 45), '(66) 99991-0007', { maritalStatus: 'divorced', occupation: 'Dona de casa' }),
    patient('p8', 'Diego Martins', '1990-11-11', '(66) 99991-0008'),
    patient('p9', 'Fernanda Costa', '1986-02-19', '(66) 99991-0009', {
      imageAuthorization: 'public',
      origin: 'paper',
      maritalStatus: 'married',
      photos: [photo('ph9a', 'montage', addDays(t, -1095), 3), photo('ph9b', 'montage', addDays(t, -730), 5)],
    }),
    patient('p10', 'Júlia Navarro', '2001-04-25', '(66) 99991-0010', { origin: 'paper', status: 'inactive' }),
  ];

  const proc = (
    p: Pick<Procedure, 'id' | 'patientId' | 'date' | 'name' | 'payment' | 'returnDays'> & Partial<Procedure>,
  ): Procedure => ({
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
    consentSigned: true,
    notes: '',
    photos: [],
    packageTotal: 0,
    packageSession: 0,
    historic: false,
    createdAt: iso,
    ...p,
  });
  const pair = (id: string, date: string, seed: number): Photo[] => [
    photo(`${id}b`, 'before', date, seed),
    photo(`${id}a`, 'after', date, seed + 1),
  ];
  const paid = (amount: number, method: 'pix' | 'credit' | 'debit') => ({
    amount,
    method,
    status: 'paid' as const,
    downPayment: 0,
  });

  // Pontos de aplicação sobre a ilustração anatômica: testa, glabela e pés de galinha.
  const botoxPoints = (prefix: string): ApplicationPoint[] => [
    { id: `${prefix}1`, x: 75, y: 76, units: 8 },
    { id: `${prefix}2`, x: 100, y: 66, units: 8 },
    { id: `${prefix}3`, x: 125, y: 76, units: 8 },
    { id: `${prefix}4`, x: 92, y: 108, units: 6 },
    { id: `${prefix}5`, x: 108, y: 108, units: 6 },
    { id: `${prefix}6`, x: 34, y: 130, units: 6 },
    { id: `${prefix}7`, x: 166, y: 130, units: 6 },
  ];
  const botox = (
    id: string,
    patientId: string,
    date: string,
    payment: Procedure['payment'],
    extra: Partial<Procedure> = {},
  ): Procedure =>
    proc({
      id,
      patientId,
      date,
      name: 'Botox',
      product: 'Toxina botulínica A 100 UI',
      lot: 'AB1234',
      dilutionMl: 2.5,
      dilutionDate: date,
      expiry: '2028-05-31',
      units: 48,
      points: botoxPoints(id),
      regions: ['Testa', 'Glabela', 'Pés de galinha'],
      payment,
      returnDays: 15,
      ...extra,
    });

  const procedures: Procedure[] = [
    botox('pr1', 'p2', addDays(t, -12), paid(800, 'pix'), {
      complaint: 'Rugas na glabela',
      returnAppointmentId: 'a3',
      photos: pair('ph2', addDays(t, -12), 2),
    }),
    proc({
      id: 'pr2',
      patientId: 'p5',
      date: addDays(t, -10),
      name: 'Harmonização facial',
      complaint: 'Volume no mento',
      product: 'Preenchedor com lidocaína',
      lot: 'XY8871',
      quantityMl: 1,
      expiry: '2027-08-31',
      payment: { amount: 800, method: 'promissory', status: 'pending', downPayment: 400 },
      returnDays: 15,
      returnAppointmentId: 'a4',
      photos: pair('ph3', addDays(t, -10), 4),
    }),
    // Pacote misto de três sessões, pago por sessão: a próxima (2) já está agendada para amanhã.
    proc({
      id: 'pr3',
      patientId: 'p3',
      date: addDays(t, -20),
      name: 'Preenchimento labial',
      product: 'Preenchedor labial',
      lot: 'KT5520',
      quantityMl: 1,
      expiry: '2027-03-31',
      packageTotal: 3,
      packageSession: 1,
      packageName: '2 sessões de preenchimento labial + 1 de botox',
      packageSessionPrice: 700,
      payment: paid(700, 'credit'),
      returnDays: 20,
      returnAppointmentId: 'a2',
      photos: pair('ph4', addDays(t, -20), 6),
    }),
    botox('pr4', 'p7', addDays(t, -16), paid(960, 'credit'), { returnAppointmentId: 'a5', lot: 'MN9987' }),
    botox('pr5', 'p4', addDays(t, -3), paid(800, 'debit'), {
      returnAppointmentId: 'a6',
      photos: pair('ph5', addDays(t, -3), 8),
    }),
    proc({
      id: 'pr6',
      patientId: 'p1',
      date: addDays(t, -240),
      name: 'Harmonização facial',
      product: 'Preenchedor de volume',
      lot: 'VQ2210',
      quantityMl: 1,
      payment: paid(1100, 'pix'),
      returnDays: 15,
      photos: pair('ph6', addDays(t, -240), 10),
    }),
    proc({
      id: 'pr7',
      patientId: 'p6',
      date: addDays(t, -39),
      name: 'Preenchimento labial',
      product: 'Preenchedor labial',
      lot: 'KT5520',
      quantityMl: 1,
      payment: paid(800, 'pix'),
      returnDays: 15,
      returnAppointmentId: 'a9',
      photos: pair('ph7', addDays(t, -39), 12),
    }),
    proc({
      id: 'pr8',
      patientId: 'p9',
      date: addDays(t, -730),
      name: 'Harmonização facial',
      quantityMl: 1,
      payment: paid(0, 'pix'),
      returnDays: 15,
      historic: true,
    }),
    proc({
      id: 'pr10',
      patientId: 'p10',
      date: addDays(t, -300),
      name: 'Intradermoterapia capilar',
      payment: paid(0, 'pix'),
      returnDays: 15,
      historic: true,
    }),
    // Pacote de quatro sessões, pago por sessão, com a sessão 3 ainda sem data: aparece como aviso na agenda.
    proc({
      id: 'pr11',
      patientId: 'p1',
      date: addDays(t, -21),
      name: 'Intradermoterapia capilar',
      product: 'Solução para intradermoterapia',
      lot: 'ID7710',
      packageTotal: 4,
      packageSession: 1,
      packageSessionPrice: 300,
      payment: paid(300, 'pix'),
      returnDays: 15,
    }),
    proc({
      id: 'pr12',
      patientId: 'p1',
      date: addDays(t, -7),
      name: 'Intradermoterapia capilar',
      product: 'Solução para intradermoterapia',
      lot: 'ID7710',
      packageId: 'pr11',
      packageTotal: 4,
      packageSession: 2,
      payment: paid(300, 'pix'),
      returnDays: 15,
    }),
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
    appt('a2', 'p3', addDays(t, 1), '14:00', 'procedure', 'scheduled', { notes: 'Sessão 2 de 3 do pacote', procedureId: 'pr3' }),
    appt('a7', 'p1', addDays(t, 2), '16:00', 'evaluation'),
    appt('a3', 'p2', addDays(t, 3), '10:00', 'return', 'scheduled', { procedureId: 'pr1' }),
    appt('a4', 'p5', addDays(t, 5), '15:30', 'return', 'scheduled', { procedureId: 'pr2' }),
    appt('a8', 'p6', addDays(t, 6), '10:00', 'procedure'),
    appt('a5', 'p7', addDays(t, -1), '11:00', 'return', 'done', { procedureId: 'pr4' }),
    appt('a6', 'p4', addDays(t, 12), '09:00', 'return', 'scheduled', { procedureId: 'pr5' }),
    appt('a9', 'p6', addDays(t, -9), '14:00', 'return', 'done', { procedureId: 'pr7' }),
  ];

  // Lista de espera do WhatsApp: pessoas que responderam à mensagem de ausência numa semana de promoção.
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
  const waitlist: WaitlistEntry[] = [
    { id: 'w1', name: 'Bianca Moreira', whatsapp: '(66) 99812-4410', procedure: 'Botox', notes: 'Quer saber o valor da promoção', status: 'waiting', createdAt: hoursAgo(2) },
    { id: 'w2', name: 'Letícia Prado', whatsapp: '(66) 99704-2288', procedure: 'Preenchimento labial', message: 'Olá, Dr. Lucas! Meu nome é Letícia Prado e tenho interesse em preenchimento labial.', notes: 'Primeira vez', status: 'waiting', createdAt: hoursAgo(5) },
    { id: 'w3', name: 'Rafael Antunes', whatsapp: '(66) 99655-0193', procedure: 'Botox', notes: '', status: 'replied', repliedAt: hoursAgo(20), createdAt: hoursAgo(26) },
  ];

  return { patients, procedures, appointments, settings: [], waitlist };
}
