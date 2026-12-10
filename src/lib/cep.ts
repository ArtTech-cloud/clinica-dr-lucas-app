/** Endereço devolvido pela busca do CEP. Rua e setor vêm vazios em CEP geral de cidade pequena. */
export interface CepAddress {
  street: string;
  district: string;
  city: string;
  state: string;
}

export type CepResult = { ok: true; address: CepAddress } | { ok: false; reason: 'not-found' | 'offline' };

/** Só os 8 dígitos do CEP. */
export const cepDigits = (value: string) => value.replace(/\D/g, '').slice(0, 8);

/** "74115-030" enquanto a pessoa digita. */
export function maskCep(value: string): string {
  const d = cepDigits(value);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

/** Busca rua, setor (bairro), cidade e estado na ViaCEP, gratuita e sem cadastro. */
export async function lookupCep(cep: string, signal?: AbortSignal): Promise<CepResult> {
  const digits = cepDigits(cep);
  if (digits.length !== 8) return { ok: false, reason: 'not-found' };
  try {
    const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`, { signal });
    if (!response.ok) return { ok: false, reason: response.status === 400 ? 'not-found' : 'offline' };
    const data = (await response.json()) as { erro?: boolean | string; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
    if (data.erro) return { ok: false, reason: 'not-found' };
    return {
      ok: true,
      address: {
        street: data.logradouro ?? '',
        district: data.bairro ?? '',
        city: data.localidade ?? '',
        state: data.uf ?? '',
      },
    };
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    return { ok: false, reason: 'offline' };
  }
}

/** CPF no formato 000.000.000-00 enquanto a pessoa digita. */
export function maskCpf(value: string): string {
  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length > 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length > 6) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  if (d.length > 3) return `${d.slice(0, 3)}.${d.slice(3)}`;
  return d;
}

/** Telefone no formato (66) 99999-0000 enquanto a pessoa digita. Com +55 ou outro DDI, deixa como está. */
export function maskPhone(value: string): string {
  if (value.trim().startsWith('+')) return value;
  const d = value.replace(/\D/g, '');
  if (d.length === 0) return '';
  if (d.length > 11) return value;
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
