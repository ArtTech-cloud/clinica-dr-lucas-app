import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Field, Sheet, useToast } from '../components/ui';
import { useStore } from '../lib/store';
import { uid } from '../lib/procedures';
import type { ImageAuthorization, Patient } from '../lib/types';

const EMPTY = { name: '', whatsapp: '', birthDate: '', imageAuthorization: 'study' as ImageAuthorization, paper: false };

/** Cadastro simplificado, usado também para lançar as fichas manuscritas (RF01). */
export function PatientSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { dispatch } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(EMPTY);
      setError('');
    }
  }, [open]);

  function save() {
    if (!form.name.trim()) {
      setError('Informe o nome do paciente.');
      return;
    }
    const patient: Patient = {
      id: uid(),
      name: form.name.trim(),
      birthDate: form.birthDate,
      whatsapp: form.whatsapp.trim(),
      imageAuthorization: form.imageAuthorization,
      status: 'active',
      origin: form.paper ? 'paper' : 'new',
      photos: [],
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_PATIENT', patient });
    toast('Paciente cadastrado.');
    onClose();
    navigate(`/pacientes/${patient.id}`);
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Novo paciente"
      subtitle="Os demais dados podem ser completados depois, no prontuário"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button onClick={save}>Cadastrar</Button>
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
          <Field label="Data de nascimento">
            <input
              className="input"
              type="date"
              value={form.birthDate}
              onChange={(event) => setForm({ ...form, birthDate: event.target.value })}
            />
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
        <label className="check">
          <input type="checkbox" checked={form.paper} onChange={(event) => setForm({ ...form, paper: event.target.checked })} />
          Lançado de ficha de papel (atendimento antigo)
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
