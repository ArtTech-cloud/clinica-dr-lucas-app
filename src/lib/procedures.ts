import type { AppointmentStatus, AppointmentType, MaritalStatus, PaymentMethod } from './types';

/**
 * Sugestões de procedimento: ao tocar, o nome entra no campo "Procedimento realizado".
 * A lista é só um atalho; qualquer outro procedimento pode ser digitado.
 */
export const PROCEDURE_SUGGESTIONS = [
  'Botox',
  'Preenchimento labial',
  'Harmonização facial',
  'Intradermoterapia capilar',
  'Injeção de emagrecimento',
];

export const MARITAL_LABELS: Record<MaritalStatus, string> = {
  single: 'Solteiro(a)',
  married: 'Casado(a)',
  stable_union: 'União estável',
  divorced: 'Divorciado(a)',
  widowed: 'Viúvo(a)',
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

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Acrescenta ou remove um nome na descrição do procedimento, como em "Botox + Preenchimento labial". */
export function toggleProcedureName(text: string, name: string): string {
  const parts = text
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean);
  const present = parts.some((part) => part.toLowerCase() === name.toLowerCase());
  const next = present ? parts.filter((part) => part.toLowerCase() !== name.toLowerCase()) : [...parts, name];
  return next.join(' + ');
}

export const hasProcedureName = (text: string, name: string) =>
  text
    .split('+')
    .map((part) => part.trim().toLowerCase())
    .includes(name.toLowerCase());
