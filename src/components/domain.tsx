import type { AppointmentStatus, AppointmentType, ImageAuthorization, PaymentMethod, PaymentStatus } from '../lib/types';
import { fmtSmart } from '../lib/dates';
import { APPOINTMENT_LABELS, PAYMENT_LABELS, STATUS_LABELS } from '../lib/procedures';
import { Badge } from './ui';

export function TypeBadge({ type }: { type: AppointmentType }) {
  const tone = type === 'evaluation' ? 'neutral' : type === 'procedure' ? 'bronze' : 'green';
  return <Badge tone={tone}>{APPOINTMENT_LABELS[type]}</Badge>;
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const tone = status === 'done' ? 'green' : status === 'no_show' ? 'red' : status === 'cancelled' ? 'neutral' : 'outline';
  return <Badge tone={tone}>{STATUS_LABELS[status]}</Badge>;
}

export function PaymentBadge({ method, status, settledAt }: { method: PaymentMethod; status: PaymentStatus; settledAt?: string }) {
  if (status === 'pending') return <Badge tone="amber">Pagamento pendente</Badge>;
  if (settledAt) return <Badge tone="green">Quitado em {fmtSmart(settledAt)}</Badge>;
  return <Badge tone="neutral">{PAYMENT_LABELS[method]}</Badge>;
}

/** RF04: autorização de imagem do termo de consentimento (fins educativos e divulgação profissional). */
export function AuthorizationBadge({ value }: { value: ImageAuthorization }) {
  return value === 'public' ? (
    <Badge tone="bronze">Uso de imagem autorizado</Badge>
  ) : (
    <Badge tone="outline">Imagem não autorizada</Badge>
  );
}
