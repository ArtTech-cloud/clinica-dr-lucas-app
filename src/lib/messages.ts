import type { MessageSettings, Patient, StoreData, WaitlistEntry } from './types';
import { waLink } from './dates';

/**
 * Mensagens prontas para o WhatsApp. Nada é enviado sozinho: o app abre a conversa no WhatsApp do aparelho
 * com o texto já escrito, e o Dr. Lucas confere e toca em enviar. O Dr. Lucas usa o WhatsApp comum, que não responde
 * sozinho nem deixa o app ler as conversas: ele cola a mensagem recebida na lista de espera. O bot (API da Meta) fica para a Fase 2 (RF09).
 *
 * Nos modelos, {nome} vira o primeiro nome da pessoa e {procedimento} o procedimento desejado.
 */
export const SETTINGS_ID = 'principal';

export const DEFAULT_SETTINGS: MessageSettings = {
  id: SETTINGS_ID,
  // WhatsApp do Dr. Lucas (+55 66 98457-5353). Pode ser trocado na tela Mensagens.
  clinicWhatsapp: '5566984575353',
  birthdayDay:
    'Olá, {nome}! Feliz aniversário! Que o seu dia seja especial e o novo ano venha repleto de saúde e alegria. Um grande abraço, Dr. Lucas Barbosa.',
  birthdayMonth:
    'Olá, {nome}! Este mês é o mês do seu aniversário e não poderíamos deixar passar: desejamos um novo ciclo cheio de saúde, alegria e conquistas. Um abraço, Dr. Lucas Barbosa.',
  waitAway:
    'Olá! Obrigado pelo contato com o consultório do Dr. Lucas Barbosa. 😊\n\nEstamos com muita procura nesta semana e vou responder por ordem de chegada. Para agilizar, me envie por favor:\n\n1. Seu nome completo\n2. O procedimento que deseja fazer (botox, preenchimento labial, harmonização...)\n3. Se já é paciente\n\nAssim que possível eu retorno com os valores e horários. Obrigado pela paciência!',
  waitReply:
    'Olá, {nome}! Aqui é o Dr. Lucas. Obrigado por aguardar! Sobre {procedimento}: posso te passar os valores e os horários disponíveis. Qual dia e período ficam melhor para você?',
  contactLink: 'Olá, Dr. Lucas! Meu nome é ___ e tenho interesse em ___.',
  // Criado no bit.ly pelo Arthur em 10/12/2026; leva ao wa.me com o número e o texto padrão acima.
  shortLink: 'https://bit.ly/drlucas-whatsapp',
  updatedAt: '',
};

/** Configuração salva, completada com os textos padrão nos campos em branco. */
export function messageSettings(data: StoreData): MessageSettings {
  const saved = data.settings?.find((s) => s.id === SETTINGS_ID);
  if (!saved) return DEFAULT_SETTINGS;
  const merged = { ...DEFAULT_SETTINGS, ...saved };
  for (const key of ['birthdayDay', 'birthdayMonth', 'waitAway', 'waitReply', 'contactLink'] as const) {
    if (!merged[key]?.trim()) merged[key] = DEFAULT_SETTINGS[key];
  }
  return merged;
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

/** Troca {nome} e {procedimento} no modelo. Sem procedimento, usa "o procedimento". */
export function fillTemplate(template: string, values: { name?: string; procedure?: string }): string {
  return template
    .replace(/\{nome\}/gi, firstName(values.name ?? '') || '')
    .replace(/\{procedimento\}/gi, values.procedure?.trim() || 'o procedimento');
}

export function birthdayMessage(settings: MessageSettings, patient: Patient, onTheDay: boolean): string {
  return fillTemplate(onTheDay ? settings.birthdayDay : settings.birthdayMonth, { name: patient.name });
}

export function waitReplyMessage(settings: MessageSettings, entry: WaitlistEntry): string {
  return fillTemplate(settings.waitReply, { name: entry.name, procedure: entry.procedure.toLowerCase() });
}

/** Só os dígitos do número, com DDI 55 quando vier só com DDD. */
export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  return digits.length <= 11 ? `55${digits}` : digits;
}

/** Número válido para o WhatsApp: DDI + DDD + número (12 ou 13 dígitos). */
export const isValidPhone = (value: string) => /^\d{12,13}$/.test(normalizePhone(value));

/** "(66) 99999-0000", para mostrar na tela. */
export function fmtPhone(value: string): string {
  const d = normalizePhone(value).replace(/^55/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return value;
}

/** Link de contato do Dr. Lucas, para o Instagram e o site, com o texto já escrito. */
export function contactLink(settings: MessageSettings): string {
  return settings.clinicWhatsapp ? waLink(settings.clinicWhatsapp, settings.contactLink) : '';
}

/** Copia para a área de transferência; devolve false se o navegador não deixar. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export interface ParsedMessage {
  name: string;
  procedure: string;
  whatsapp: string;
}

/**
 * Lê uma mensagem recebida colada pelo Dr. Lucas, como a do link de contato:
 * "Olá, Dr. Lucas! Meu nome é Ana Souza e tenho interesse em botox." Campos não encontrados voltam vazios.
 */
export function parseIncoming(text: string): ParsedMessage {
  const clean = text.replace(/\s+/g, ' ').trim();
  const cut = (value: string) => value.replace(/[.!?;,]+$/, '').trim();
  const name =
    clean.match(/(?:meu nome (?:é|e)|me chamo|aqui (?:é|e) (?:a|o)?)\s+([^.,!?\n]+?)(?=\s+e\s+(?:tenho|gostaria|quero|queria)|\s*[.,!?]|$)/i)?.[1] ?? '';
  const procedure =
    clean.match(/(?:interesse (?:em|no|na|nos|nas)|gostaria de (?:fazer|saber (?:sobre|do valor d[eoa]))|quero fazer|queria fazer|valor d[oa]s?)\s+([^.!?\n]+)/i)?.[1] ?? '';
  const phone = clean.match(/(?:\+?55\s*)?\(?\d{2}\)?\s*9?\s*\d{4}[\s-]?\d{4}/)?.[0] ?? '';
  const ignore = (value: string) => (/^_+$/.test(value.trim()) ? '' : value);
  const proc = ignore(cut(procedure));
  return { name: ignore(cut(name)), procedure: proc.charAt(0).toUpperCase() + proc.slice(1), whatsapp: phone && isValidPhone(phone) ? fmtPhone(phone) : '' };
}
