import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Field, Sheet, useToast } from '../components/ui';
import { useStore } from '../lib/store';
import { Icon } from '../components/icons';
import { fmtSavedAt, useDraft } from '../lib/drafts';
import { cepDigits, lookupCep, maskCep, maskCpf, maskPhone } from '../lib/cep';
import { MARITAL_LABELS, uid } from '../lib/procedures';
import type { ImageAuthorization, MaritalStatus, Patient } from '../lib/types';

const STATES = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

const EMPTY = {
  name: '',
  birthDate: '',
  maritalStatus: '' as MaritalStatus | '',
  occupation: '',
  cpf: '',
  rg: '',
  whatsapp: '',
  phone: '',
  email: '',
  cep: '',
  street: '',
  number: '',
  complement: '',
  district: '',
  city: '',
  state: '',
  imageAuthorization: 'study' as ImageAuthorization,
  paper: false,
};

interface PatientSheetProps {
  open: boolean;
  onClose: () => void;
  /** Informado para editar um cadastro existente; sem ele, cria um paciente novo. */
  patient?: Patient;
}

type Form = typeof EMPTY;

type CepStatus = 'idle' | 'loading' | 'found' | 'general' | 'not-found' | 'offline';

const CEP_HINTS: Record<CepStatus, string> = {
  idle: 'Digite o CEP para preencher rua, setor, cidade e estado.',
  loading: 'Buscando endereço...',
  found: 'Endereço preenchido. Confira e informe o número.',
  general: 'CEP geral da cidade: informe rua e setor.',
  'not-found': 'CEP não encontrado. Confira o número ou preencha o endereço à mão.',
  offline: 'Sem conexão para buscar o CEP. Preencha o endereço à mão.',
};

/** Cadastro com os dados básicos (RF01), usado também para lançar as fichas manuscritas. */
export function PatientSheet({ open, onClose, patient }: PatientSheetProps) {
  const { dispatch } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  // Rascunho salvo a cada campo: uma ligação, a troca de app ou o fechamento do app não perdem o cadastro.
  const [form, setForm, draft] = useDraft<Form>(
    open ? `patient:${patient?.id ?? 'new'}` : null,
    () => {
      if (!patient) return EMPTY;
      const address = patient.address;
      return {
        name: patient.name,
        birthDate: patient.birthDate,
        maritalStatus: patient.maritalStatus ?? '',
        occupation: patient.occupation ?? '',
        cpf: patient.cpf ?? '',
        rg: patient.rg ?? '',
        whatsapp: patient.whatsapp,
        phone: patient.phone ?? '',
        email: patient.email ?? '',
        cep: address?.cep ?? '',
        street: address?.street ?? '',
        number: address?.number ?? '',
        complement: address?.complement ?? '',
        district: address?.district ?? '',
        city: address?.city ?? '',
        state: address?.state ?? '',
        imageAuthorization: patient.imageAuthorization,
        paper: patient.origin === 'paper',
      };
    },
    {
      kind: 'patient',
      title: patient ? `Cadastro de ${patient.name}` : 'Novo paciente',
      resumeTo: patient ? `/pacientes/${patient.id}?editar=1` : '/pacientes?novo=1',
      patientId: patient?.id,
    },
  );
  const [error, setError] = useState('');
  const [cepStatus, setCepStatus] = useState<CepStatus>('idle');
  const cepRequest = useRef<AbortController | null>(null);
  const streetRef = useRef<HTMLInputElement>(null);
  const numberRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setError('');
      setCepStatus('idle');
    }
    return () => cepRequest.current?.abort();
  }, [open]);

  /** Ao completar os 8 dígitos do CEP, busca e preenche rua, setor, cidade e estado. */
  async function changeCep(value: string) {
    const masked = maskCep(value);
    const previous = cepDigits(form.cep);
    set('cep', masked);
    const digits = cepDigits(masked);
    if (digits.length !== 8) {
      cepRequest.current?.abort();
      setCepStatus('idle');
      return;
    }
    if (digits === previous) return;
    cepRequest.current?.abort();
    const controller = new AbortController();
    cepRequest.current = controller;
    setCepStatus('loading');
    try {
      const result = await lookupCep(digits, controller.signal);
      if (controller.signal.aborted) return;
      if (!result.ok) {
        setCepStatus(result.reason);
        return;
      }
      const { street, district, city, state } = result.address;
      // CEP geral de cidade pequena vem sem rua e setor: mantém o que já foi digitado, se for a mesma cidade.
      setForm((current) => {
        const sameCity = current.city.trim().toLowerCase() === city.toLowerCase();
        return {
          ...current,
          street: street || (sameCity ? current.street : ''),
          district: district || (sameCity ? current.district : ''),
          city: city || current.city,
          state: STATES.includes(state) ? state : current.state,
        };
      });
      setCepStatus(street ? 'found' : 'general');
      (street ? numberRef : streetRef).current?.focus();
    } catch {
      // Busca cancelada por um CEP novo ou pelo fechamento do cadastro.
    }
  }

  function save() {
    if (!form.name.trim()) {
      setError('Informe o nome do paciente.');
      return;
    }
    const data = {
      name: form.name.trim(),
      birthDate: form.birthDate,
      maritalStatus: form.maritalStatus,
      occupation: form.occupation.trim(),
      cpf: form.cpf.trim(),
      rg: form.rg.trim(),
      whatsapp: form.whatsapp.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: {
        cep: form.cep.trim(),
        street: form.street.trim(),
        number: form.number.trim(),
        complement: form.complement.trim(),
        district: form.district.trim(),
        city: form.city.trim(),
        state: form.state,
      },
      imageAuthorization: form.imageAuthorization,
    };

    draft.clear();
    if (patient) {
      dispatch({ type: 'UPDATE_PATIENT', id: patient.id, patch: data });
      toast('Cadastro atualizado.');
    } else {
      const created: Patient = {
        id: uid(),
        ...data,
        status: 'active',
        origin: form.paper ? 'paper' : 'new',
        photos: [],
        createdAt: new Date().toISOString(),
      };
      dispatch({ type: 'ADD_PATIENT', patient: created });
      toast('Paciente cadastrado.');
      onClose();
      navigate(`/pacientes/${created.id}`);
      return;
    }
    onClose();
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={patient ? 'Editar cadastro' : 'Novo paciente'}
      subtitle={patient ? undefined : 'A anamnese e os procedimentos podem ser preenchidos depois, no prontuário'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button onClick={save}>{patient ? 'Salvar alterações' : 'Cadastrar'}</Button>
        </>
      }
    >
      {draft.restoredAt && (
        <div className="notice" style={{ marginBottom: 14 }}>
          <Icon name="refresh" size={18} />
          <span className="grow">Cadastro ainda não salvo, recuperado de {fmtSavedAt(draft.restoredAt)}.</span>
          <button type="button" className="link" onClick={draft.discard}>
            Descartar
          </button>
        </div>
      )}
      <div className="form">
        <h3 className="sheet-section">Dados pessoais</h3>
        <Field label="Nome completo">
          <input className="input" value={form.name} onChange={(event) => set('name', event.target.value)} placeholder="Nome do paciente" autoComplete="off" autoCapitalize="words" />
        </Field>
        <div className="form-grid">
          <Field label="Data de nascimento">
            <input className="input" type="date" value={form.birthDate} onChange={(event) => set('birthDate', event.target.value)} />
          </Field>
          <Field label="Estado civil">
            <select className="select" value={form.maritalStatus} onChange={(event) => set('maritalStatus', event.target.value as MaritalStatus | '')}>
              <option value="">Não informado</option>
              {(Object.keys(MARITAL_LABELS) as MaritalStatus[]).map((status) => (
                <option key={status} value={status}>
                  {MARITAL_LABELS[status]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Profissão" hint="Opcional.">
          <input className="input" value={form.occupation} onChange={(event) => set('occupation', event.target.value)} placeholder="Opcional" autoComplete="off" />
        </Field>

        <h3 className="sheet-section">Documentos</h3>
        <div className="form-grid">
          <Field label="CPF">
            <input className="input" type="tel" inputMode="numeric" value={form.cpf} onChange={(event) => set('cpf', maskCpf(event.target.value))} placeholder="000.000.000-00" autoComplete="off" />
          </Field>
          <Field label="RG">
            <input className="input" type="tel" value={form.rg} onChange={(event) => set('rg', event.target.value)} placeholder="Número do RG" autoComplete="off" />
          </Field>
        </div>

        <h3 className="sheet-section">Contato</h3>
        <div className="form-grid">
          <Field label="WhatsApp">
            <input className="input" type="tel" inputMode="tel" value={form.whatsapp} onChange={(event) => set('whatsapp', maskPhone(event.target.value))} placeholder="(66) 99999-0000" autoComplete="off" />
          </Field>
          <Field label="Outro telefone" hint="Opcional.">
            <input className="input" type="tel" inputMode="tel" value={form.phone} onChange={(event) => set('phone', maskPhone(event.target.value))} placeholder="(66) 0000-0000" autoComplete="off" />
          </Field>
        </div>
        <Field label="E-mail" hint="Opcional.">
          <input className="input" type="email" inputMode="email" value={form.email} onChange={(event) => set('email', event.target.value)} placeholder="nome@exemplo.com" autoComplete="off" />
        </Field>

        <h3 className="sheet-section">Endereço residencial</h3>
        <Field label="CEP" hint={CEP_HINTS[cepStatus]}>
          <input className="input" type="tel" inputMode="numeric" value={form.cep} onChange={(event) => void changeCep(event.target.value)} placeholder="00000-000" autoComplete="off" maxLength={9} />
        </Field>
        <div className="form-grid">
          <Field label="Rua ou avenida">
            <input ref={streetRef} className="input" value={form.street} onChange={(event) => set('street', event.target.value)} placeholder="Nome da rua" autoComplete="off" />
          </Field>
          <Field label="Número">
            <input ref={numberRef} className="input" type="tel" inputMode="numeric" value={form.number} onChange={(event) => set('number', event.target.value)} placeholder="Número" autoComplete="off" />
          </Field>
          <Field label="Complemento" hint="Opcional.">
            <input className="input" value={form.complement} onChange={(event) => set('complement', event.target.value)} placeholder="Casa, apartamento, bloco..." autoComplete="off" />
          </Field>
          <Field label="Setor (bairro)">
            <input className="input" value={form.district} onChange={(event) => set('district', event.target.value)} placeholder="Setor" autoComplete="off" />
          </Field>
          <Field label="Cidade">
            <input className="input" value={form.city} onChange={(event) => set('city', event.target.value)} placeholder="Cidade" autoComplete="off" />
          </Field>
          <Field label="Estado">
            <select className="select" value={form.state} onChange={(event) => set('state', event.target.value)}>
              <option value="">Selecione</option>
              {STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <h3 className="sheet-section">Uso de imagem</h3>
        <Field label="Autorização de uso de imagem" hint="Autorização de imagem do termo de consentimento: uso para fins educativos e de divulgação profissional.">
          <select className="select" value={form.imageAuthorization} onChange={(event) => set('imageAuthorization', event.target.value as ImageAuthorization)}>
            <option value="study">Não autoriza (fotos só no prontuário)</option>
            <option value="public">Autoriza</option>
          </select>
        </Field>
        {!patient && (
          <label className="check">
            <input type="checkbox" checked={form.paper} onChange={(event) => set('paper', event.target.checked)} />
            Lançado de ficha de papel (atendimento antigo)
          </label>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
