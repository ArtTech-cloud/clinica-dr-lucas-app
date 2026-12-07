import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Field, Sheet, useToast } from '../components/ui';
import { useStore } from '../lib/store';
import { MARITAL_LABELS, uid } from '../lib/procedures';
import type { ImageAuthorization, MaritalStatus, Patient } from '../lib/types';

const EMPTY = {
  name: '',
  whatsapp: '',
  phone: '',
  birthDate: '',
  maritalStatus: '' as MaritalStatus | '',
  imageAuthorization: 'study' as ImageAuthorization,
  paper: false,
};

interface PatientSheetProps {
  open: boolean;
  onClose: () => void;
  /** Informado para editar um cadastro existente; sem ele, cria um paciente novo. */
  patient?: Patient;
}

/** Cadastro com os dados básicos (RF01), usado também para lançar as fichas manuscritas. */
export function PatientSheet({ open, onClose, patient }: PatientSheetProps) {
  const { dispatch } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(
      patient
        ? {
            name: patient.name,
            whatsapp: patient.whatsapp,
            phone: patient.phone ?? '',
            birthDate: patient.birthDate,
            maritalStatus: patient.maritalStatus ?? '',
            imageAuthorization: patient.imageAuthorization,
            paper: patient.origin === 'paper',
          }
        : EMPTY,
    );
    setError('');
  }, [open, patient]);

  function save() {
    if (!form.name.trim()) {
      setError('Informe o nome do paciente.');
      return;
    }
    const data = {
      name: form.name.trim(),
      whatsapp: form.whatsapp.trim(),
      phone: form.phone.trim(),
      birthDate: form.birthDate,
      maritalStatus: form.maritalStatus,
      imageAuthorization: form.imageAuthorization,
    };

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
      navigate(`/pacientes/${created.id}`);
    }
    onClose();
  }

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
      <div className="form">
        <Field label="Nome completo">
          <input
            className="input"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            placeholder="Nome do paciente"
            autoComplete="off"
          />
        </Field>
        <div className="form-grid">
          <Field label="WhatsApp">
            <input
              className="input"
              type="tel"
              inputMode="tel"
              value={form.whatsapp}
              onChange={(event) => setForm({ ...form, whatsapp: event.target.value })}
              placeholder="(66) 99999-0000"
              autoComplete="off"
            />
          </Field>
          <Field label="Outro telefone para contato" hint="Opcional.">
            <input
              className="input"
              type="tel"
              inputMode="tel"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              placeholder="(66) 0000-0000"
              autoComplete="off"
            />
          </Field>
          <Field label="Data de nascimento">
            <input
              className="input"
              type="date"
              value={form.birthDate}
              onChange={(event) => setForm({ ...form, birthDate: event.target.value })}
            />
          </Field>
          <Field label="Estado civil">
            <select
              className="select"
              value={form.maritalStatus}
              onChange={(event) => setForm({ ...form, maritalStatus: event.target.value as MaritalStatus | '' })}
            >
              <option value="">Não informado</option>
              {(Object.keys(MARITAL_LABELS) as MaritalStatus[]).map((status) => (
                <option key={status} value={status}>
                  {MARITAL_LABELS[status]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Autorização de uso de imagem" hint="Conforme o termo assinado pelo paciente.">
          <select
            className="select"
            value={form.imageAuthorization}
            onChange={(event) => setForm({ ...form, imageAuthorization: event.target.value as ImageAuthorization })}
          >
            <option value="study">Somente uso interno (estudo)</option>
            <option value="public">Autoriza publicação</option>
          </select>
        </Field>
        {!patient && (
          <label className="check">
            <input type="checkbox" checked={form.paper} onChange={(event) => setForm({ ...form, paper: event.target.checked })} />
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
