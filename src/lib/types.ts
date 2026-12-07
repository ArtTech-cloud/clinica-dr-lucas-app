export type ImageAuthorization = 'study' | 'public';
export type PatientStatus = 'active' | 'inactive';
export type PatientOrigin = 'new' | 'paper';

/** Campos provisórios até a coleta do formulário de anamnese impresso. */
export interface Anamnese {
  complaint: string;
  allergies: string;
  medications: string;
  history: string;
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
  imageAuthorization: ImageAuthorization;
  status: PatientStatus;
  /** "paper" = lançado a partir de ficha manuscrita. */
  origin: PatientOrigin;
  anamnese?: Anamnese;
  /** Fotos avulsas, sem atendimento registrado (fotos antigas importadas). */
  photos: Photo[];
  createdAt: string;
}

export type ProcedureKind = 'botox' | 'lip' | 'harmonization' | 'other';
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
  kind: ProcedureKind;
  /** Nome do procedimento quando "kind" é "other". */
  kindLabel: string;
  complaint: string;
  /** Marca, lote e dosagem. */
  product: string;
  quantityMl: number;
  notes: string;
  photos: Photo[];
  payment: Payment;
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
  /** Procedimento que gerou o retorno. */
  procedureId?: string;
}

export interface StoreData {
  patients: Patient[];
  procedures: Procedure[];
  appointments: Appointment[];
}
