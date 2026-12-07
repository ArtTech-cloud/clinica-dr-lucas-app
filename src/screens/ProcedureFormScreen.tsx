import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, EmptyState, Field, Segmented, useToast } from '../components/ui';
import { PhotoSlot } from '../components/PhotoSlot';
import { useStore } from '../lib/store';
import { patientById } from '../lib/selectors';
import { addDays, fmtBRL, fmtDay, todayKey } from '../lib/dates';
import { PAYMENT_LABELS, PROCEDURE_INFO, kindLabel, uid } from '../lib/procedures';
import type { Appointment, PaymentMethod, Procedure, ProcedureKind } from '../lib/types';

const num = (value: string) => Number(value.replace(',', '.')) || 0;

const KIND_OPTIONS: { value: ProcedureKind; label: string }[] = [
  { value: 'botox', label: 'Botox' },
  { value: 'lip', label: 'Lábios' },
  { value: 'harmonization', label: 'Harmonização' },
  { value: 'other', label: 'Outro' },
];

/** Intervalo de retorno: 15 dias, ou 20 dias nas etapas escalonadas (seção 2.1 do documento). */
const INTERVAL_OPTIONS: { value: '15' | '20'; label: string }[] = [
  { value: '15', label: '15 dias' },
  { value: '20', label: '20 dias' },
];

const METHOD_OPTIONS = (Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((value) => ({ value, label: PAYMENT_LABELS[value] }));

/** Registro do procedimento com fotos, pagamento e retorno vinculado (RF02, RF03, RF05 e RF11). */
export default function ProcedureFormScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data, dispatch } = useStore();
  const toast = useToast();
  const patient = patientById(data, id);

  const [form, setForm] = useState(() => ({
    date: todayKey(),
    time: '14:00',
    kind: 'botox' as ProcedureKind,
    custom: '',
    complaint: '',
    product: '',
    quantityMl: '',
    notes: '',
    amount: String(PROCEDURE_INFO.botox.promo),
    method: 'pix' as PaymentMethod,
    status: 'paid' as 'paid' | 'pending',
    downPayment: '',
    interval: '15' as '15' | '20',
    scheduleReturn: true,
  }));
  const [before, setBefore] = useState('');
  const [after, setAfter] = useState('');
  const [error, setError] = useState('');

  if (!patient) return <EmptyState icon="alert" title="Paciente não encontrado" />;

  const amount = num(form.amount);
  const down = form.method === 'promissory' ? num(form.downPayment) : 0;
  const balance = form.status === 'pending' ? Math.max(amount - down, 0) : 0;
  const info = form.kind === 'other' ? null : PROCEDURE_INFO[form.kind];
  const returnDate = addDays(form.date || todayKey(), Number(form.interval));

  function save() {
    if (!patient) return;
    if (!form.date || !form.time) {
      setError('Informe a data e o horário do procedimento.');
      return;
    }
    if (amount <= 0) {
      setError('Informe o valor cobrado.');
      return;
    }
    if (form.kind === 'other' && !form.custom.trim()) {
      setError('Informe o nome do procedimento.');
      return;
    }
    if (form.method === 'promissory' && form.status === 'pending' && down >= amount) {
      setError('O saldo pendente não pode ser zero: confira a entrada.');
      return;
    }

    const procedure: Procedure = {
      id: uid(),
      patientId: patient.id,
      date: form.date,
      kind: form.kind,
      kindLabel: form.custom.trim(),
      complaint: form.complaint.trim(),
      product: form.product.trim(),
      quantityMl: num(form.quantityMl),
      notes: form.notes.trim(),
      photos: [
        { kind: 'before', src: before },
        { kind: 'after', src: after },
      ]
        .filter((photo) => photo.src)
        .map((photo) => ({ id: uid(), kind: photo.kind as 'before' | 'after', date: form.date, src: photo.src })),
      payment: { amount, method: form.method, status: form.status, downPayment: down },
      returnDays: form.interval === '20' ? 20 : 15,
      historic: false,
      createdAt: new Date().toISOString(),
    };

    let appointment: Appointment | undefined;
    if (form.scheduleReturn) {
      appointment = {
        id: uid(),
        patientId: patient.id,
        date: returnDate,
        time: form.time,
        type: 'return',
        status: 'scheduled',
        notes: `Retorno de ${kindLabel(form.kind, form.custom).toLowerCase()}`,
        procedureId: procedure.id,
      };
      procedure.returnAppointmentId = appointment.id;
    }

    dispatch({ type: 'ADD_PROCEDURE', procedure, appointment });
    toast(appointment ? `Procedimento registrado, com retorno em ${fmtDay(appointment.date)}.` : 'Procedimento registrado.');
    navigate(`/pacientes/${patient.id}`);
  }

  return (
    <>
      <header className="page-head">
        <div className="grow">
          <h1 className="page-title display">Registrar procedimento</h1>
          <p className="page-sub">{patient.name}</p>
        </div>
      </header>

      <div className="stack">
        <Card className="form-section">
          <h2 className="form-section-title">Procedimento</h2>
          <Segmented<ProcedureKind>
            ariaLabel="Tipo de procedimento"
            options={KIND_OPTIONS}
            value={form.kind}
            onChange={(kind) =>
              setForm((current) => ({
                ...current,
                kind,
                amount: kind === 'other' ? current.amount : String(PROCEDURE_INFO[kind].promo),
              }))
            }
          />
          {form.kind === 'other' && (
            <Field label="Nome do procedimento">
              <input className="input" value={form.custom} onChange={(event) => setForm({ ...form, custom: event.target.value })} />
            </Field>
          )}
          <div className="form-grid">
            <Field label="Data">
              <input className="input" type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
            </Field>
            <Field label="Horário">
              <input className="input" type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} />
            </Field>
          </div>
          <Field label="Queixa principal">
            <textarea
              className="textarea"
              style={{ minHeight: 72 }}
              value={form.complaint}
              onChange={(event) => setForm({ ...form, complaint: event.target.value })}
              placeholder="O que motivou o procedimento"
            />
          </Field>
          <div className="form-grid">
            <Field label="Produto" hint="Marca, lote e dosagem.">
              <input
                className="input"
                value={form.product}
                onChange={(event) => setForm({ ...form, product: event.target.value })}
                placeholder="Ex.: preenchedor 1 ml · lote KT5520"
              />
            </Field>
            <Field label="Quantidade aplicada (ml)">
              <input
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.1"
                value={form.quantityMl}
                onChange={(event) => setForm({ ...form, quantityMl: event.target.value })}
                placeholder="0"
              />
            </Field>
          </div>
          <Field label="Observações técnicas">
            <textarea className="textarea" style={{ minHeight: 72 }} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </Field>
        </Card>

        <Card className="form-section">
          <h2 className="form-section-title">Fotos de antes e depois</h2>
          <div className="slots">
            <PhotoSlot label="Foto antes" src={before} onChange={setBefore} onError={setError} />
            <PhotoSlot label="Foto depois" src={after} onChange={setAfter} onError={setError} />
          </div>
        </Card>

        <Card className="form-section">
          <h2 className="form-section-title">Pagamento</h2>
          <div className="form-grid">
            <Field
              label="Valor cobrado"
              hint={
                info
                  ? `Promocional ${fmtBRL(info.promo)} · regular de ${fmtBRL(info.regular[0])} a ${fmtBRL(info.regular[1])} por ${info.unit}`
                  : undefined
              }
            >
              <input
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
              />
            </Field>
            <Field label="Forma de pagamento">
              <select
                className="select"
                value={form.method}
                onChange={(event) => setForm({ ...form, method: event.target.value as PaymentMethod, downPayment: '' })}
              >
                {METHOD_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {form.method === 'promissory' && (
            <Field label="Entrada" hint="O restante é pago 15 dias depois do atendimento.">
              <input
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={form.downPayment}
                onChange={(event) => setForm({ ...form, downPayment: event.target.value })}
              />
            </Field>
          )}
          <Segmented<'paid' | 'pending'>
            ariaLabel="Situação do pagamento"
            options={[
              { value: 'paid', label: 'Pago' },
              { value: 'pending', label: 'Pendente' },
            ]}
            value={form.status}
            onChange={(status) => setForm({ ...form, status })}
          />
          <div className="amount-line">
            <span>Saldo a receber</span>
            <strong>{fmtBRL(balance)}</strong>
          </div>
        </Card>

        <Card className="form-section">
          <h2 className="form-section-title">Retorno</h2>
          <Segmented<'15' | '20'>
            ariaLabel="Intervalo de retorno"
            options={INTERVAL_OPTIONS}
            value={form.interval}
            onChange={(interval) => setForm({ ...form, interval })}
          />
          <p className="small muted">
            Retorno sugerido para <strong>{fmtDay(returnDate)}</strong>. Use 20 dias quando o preenchimento labial for feito em etapas
            de 1 ml.
          </p>
          <div className="form-grid">
            <label className="check">
              <input
                type="checkbox"
                checked={form.scheduleReturn}
                onChange={(event) => setForm({ ...form, scheduleReturn: event.target.checked })}
              />
              Deixar o retorno já agendado
            </label>
            {form.scheduleReturn && (
              <Field label="Horário do retorno">
                <input className="input" type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} />
              </Field>
            )}
          </div>
        </Card>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="page-actions">
          <Button size="lg" onClick={save}>
            Registrar procedimento
          </Button>
          <Button size="lg" variant="secondary" onClick={() => navigate(`/pacientes/${patient.id}`)}>
            Cancelar
          </Button>
        </div>
      </div>
    </>
  );
}
