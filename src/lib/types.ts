export type ImageAuthorization = 'study' | 'public';
export type PatientStatus = 'active' | 'inactive';
export type PatientOrigin = 'new' | 'paper';
export type MaritalStatus = 'single' | 'married' | 'stable_union' | 'divorced' | 'widowed';

/** Anamnese, com os campos pedidos pelo Dr. Lucas. */
export interface Anamnese {
  /** Queixa principal. */
  complaint: string;
  /** Histórico alérgico. */
  allergies: string;
  /** Uso de medicamentos. */
  medications: string;
  /** Já fez algum procedimento? Se sim, qual. */
  previousProcedures: string;
  /** Alimentação. */
  diet: string;
  /** Horas de sono. */
  sleep: string;
  /** Ingestão de água. */
  water: string;
  notes: string;
  updatedAt?: string;
}

export type PhotoKind = 'before' | 'after' | 'montage';

export interface Photo {
  id: string;
  kind: PhotoKind;
  /** Data a que a foto se refere (informada manualmente nas fotos antigas). */
  date: string;
  src: string;
}

export interface Patient {
  id: string;
  name: string;
  /** AAAA-MM-DD, ou vazio quando desconhecida. */
  birthDate: string;
  whatsapp: string;
  /** Outro telefone para contato, além do WhatsApp. */
  phone: string;
  maritalStatus: MaritalStatus | '';
  imageAuthorization: ImageAuthorization;
  status: PatientStatus;
  /** "paper" = lançado a partir de ficha manuscrita. */
  origin: PatientOrigin;
  anamnese?: Anamnese;
  /** Fotos avulsas, sem atendimento registrado (fotos antigas importadas). */
  photos: Photo[];
  createdAt: string;
}

/** Ponto marcado no mapa de aplicação (coordenadas no desenho do rosto, 200 x 260). */
export interface ApplicationPoint {
  id: string;
  x: number;
  y: number;
  /** Unidades aplicadas no ponto. */
  units: number;
}

export type PaymentMethod = 'credit' | 'debit' | 'pix' | 'promissory';
export type PaymentStatus = 'paid' | 'pending';

export interface Payment {
  /** Valor cobrado. */
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  /** Valor de entrada, apenas na duplicata. */
  downPayment: number;
}

export interface Procedure {
  id: string;
  patientId: string;
  date: string;
  /** Procedimento realizado, em texto livre (pode reunir mais de um). */
  name: string;
  complaint: string;
  /** Marca do produto. */
  product: string;
  /** Número do lote. */
  lot: string;
  dilutionMl: number;
  /** Data da diluição. */
  dilutionDate: string;
  /** Data de validade. */
  expiry: string;
  /** Total de unidades aplicadas. */
  units: number;
  /** Quantidade aplicada, em ml. */
  quantityMl: number;
  /** Pontos marcados no mapa de aplicação. */
  points: ApplicationPoint[];
  notes: string;
  photos: Photo[];
  payment: Payment;
  /** Sessão avulsa ou pacote (por exemplo, "sessão 2 de 4"). */
  sessionInfo: string;
  returnDays: 15 | 20;
  returnAppointmentId?: string;
  /** Histórico lançado de ficha de papel, sem dados de pagamento. */
  historic: boolean;
  createdAt: string;
}

export type AppointmentType = 'evaluation' | 'procedure' | 'return';
export type AppointmentStatus = 'scheduled' | 'done' | 'cancelled' | 'no_show';

export interface Appointment {
  id: string;
  patientId: string;
  /** AAAA-MM-DD */
  date: string;
  /** HH:mm */
  time: string;
  type: AppointmentType;
  status: AppointmentStatus;
  notes: string;
  /** Procedimento registrado a partir deste agendamento, ou que gerou o retorno. */
  procedureId?: string;
}

export interface StoreData {
  patients: Patient[];
  procedures: Procedure[];
  appointments: Appointment[];
}
