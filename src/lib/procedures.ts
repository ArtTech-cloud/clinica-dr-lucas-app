import type { Anamnese, AppointmentStatus, AppointmentType, HealthCondition, HealthQuestion, MaritalStatus, PaymentMethod } from './types';

/** Perguntas de Sim ou Não da ficha de anamnese de toxina botulínica, na ordem do papel. */
export const HEALTH_QUESTIONS: { key: HealthQuestion; label: string; detail: keyof Anamnese; detailLabel: string }[] = [
  { key: 'disease', label: 'Possui alguma doença?', detail: 'disease', detailLabel: 'Qual?' },
  { key: 'medications', label: 'Faz uso contínuo de medicamentos?', detail: 'medications', detailLabel: 'Quais?' },
  { key: 'allergies', label: 'Possui alergias?', detail: 'allergies', detailLabel: 'Quais?' },
  { key: 'previousToxin', label: 'Já realizou aplicação de toxina botulínica anteriormente?', detail: 'previousToxin', detailLabel: 'Quando?' },
  { key: 'adverseReaction', label: 'Já apresentou reação adversa a procedimentos estéticos?', detail: 'adverseReaction', detailLabel: 'Qual?' },
  { key: 'recentFacial', label: 'Realizou algum procedimento facial recente?', detail: 'recentFacial', detailLabel: 'Qual?' },
];

export const HEALTH_CONDITIONS: { key: HealthCondition; label: string }[] = [
  { key: 'diabetes', label: 'Diabetes' },
  { key: 'hypertension', label: 'Hipertensão' },
  { key: 'neurological', label: 'Problemas neurológicos' },
  { key: 'autoimmune', label: 'Doença autoimune' },
  { key: 'coagulation', label: 'Distúrbios de coagulação' },
  { key: 'pregnancy', label: 'Gestação' },
  { key: 'breastfeeding', label: 'Amamentação' },
];

/** Regiões da ficha de toxina botulínica. Outras regiões podem ser digitadas. */
export const TREATMENT_REGIONS = ['Testa', 'Glabela', 'Pés de galinha', 'Sorriso gengival', 'Queixo', 'Pescoço'];

/**
 * Respostas "Sim" da anamnese que o Dr. Lucas quer ver antes de aplicar: doença, alergia, reação adversa
 * e o histórico de saúde. O app apenas mostra as respostas; a avaliação é dele.
 */
export function anamneseHighlights(anamnese?: Anamnese): string[] {
  if (!anamnese?.answers) return [];
  const list: string[] = [];
  const yes = (key: HealthQuestion | HealthCondition) => anamnese.answers[key] === 'yes';
  if (yes('disease')) list.push(anamnese.disease ? `Doença: ${anamnese.disease}` : 'Possui doença');
  if (yes('allergies')) list.push(anamnese.allergies ? `Alergia: ${anamnese.allergies}` : 'Possui alergia');
  if (yes('adverseReaction')) list.push(anamnese.adverseReaction ? `Reação adversa: ${anamnese.adverseReaction}` : 'Já teve reação adversa');
  for (const condition of HEALTH_CONDITIONS) if (yes(condition.key)) list.push(condition.label);
  return list;
}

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
  cash: 'Dinheiro',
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
