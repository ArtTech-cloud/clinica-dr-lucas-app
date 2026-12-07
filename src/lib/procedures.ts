import type { AppointmentStatus, AppointmentType, PaymentMethod, ProcedureKind } from './types';

interface ProcedureInfo {
  label: string;
  promo: number;
  regular: [number, number];
  unit: string;
}

/** Catálogo com preços promocional e regular (Documento de Requisitos, seção 2.1). */
export const PROCEDURE_INFO: Record<Exclude<ProcedureKind, 'other'>, ProcedureInfo> = {
  botox: { label: 'Toxina botulínica', promo: 800, regular: [960, 1100], unit: 'aplicação' },
  lip: { label: 'Preenchimento labial', promo: 800, regular: [960, 1100], unit: 'ml' },
  harmonization: { label: 'Harmonização facial', promo: 800, regular: [960, 1100], unit: 'ml' },
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  credit: 'Cartão de crédito',
  debit: 'Cartão de débito',
  pix: 'Pix',
  promissory: 'Duplicata',
};

export const APPOINTMENT_LABELS: Record<AppointmentType, string> = {
  evaluation: 'Avaliação',
  procedure: 'Procedimento',
  return: 'Retorno',
};

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: 'Agendado',
  done: 'Realizado',
  cancelled: 'Cancelado',
  no_show: 'Não compareceu',
};

export function kindLabel(kind: ProcedureKind, custom: string): string {
  if (kind === 'other') return custom.trim() || 'Outro procedimento';
  return PROCEDURE_INFO[kind].label;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
