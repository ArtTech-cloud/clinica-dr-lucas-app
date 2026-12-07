import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, Field, IconButton, Segmented, useToast } from '../components/ui';
import { ApplicationMap } from '../components/ApplicationMap';
import { PhotoSlot } from '../components/PhotoSlot';
import { Icon } from '../components/icons';
import { useStore } from '../lib/store';
import { appointmentById, patientById } from '../lib/selectors';
import { addDays, fmtBRL, fmtDay, fmtFull, todayKey } from '../lib/dates';
import { PAYMENT_LABELS, PROCEDURE_SUGGESTIONS, hasProcedureName, toggleProcedureName, uid } from '../lib/procedures';
import type { Appointment, ApplicationPoint, PaymentMethod, Procedure } from '../lib/types';

const num = (value: string) => Number(value.replace(',', '.')) || 0;

/** Intervalo de retorno: 15 dias, ou 20 dias nas etapas escalonadas (seção 2.1 do documento). */
const INTERVAL_OPTIONS: { value: '15' | '20'; label: string }[] = [
  { value: '15', label: '15 dias' },
  { value: '20', label: '20 dias' },
];

const METHOD_OPTIONS = (Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((value) => ({ value, label: PAYMENT_LABELS[value] }));

/**
 * Registro do procedimento (RF02, RF03, RF05, RF11 e RF12).
 * O procedimento é descrito em texto livre e o valor cobrado é digitado pelo Dr. Lucas.
 */
export default function ProcedureFormScreen() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data, dispatch } = useStore();
  const toast = useToast();
  const patient = patientById(data, id);
  const linked = appointmentById(data, params.get('agendamento') ?? undefined);
  // O agendamento só é aproveitado quando é do mesmo paciente.
  const appointment = linked && linked.patientId === id ? linked : undefined;

  const [form, setForm] = useState(() => ({
    date: appointment?.date ?? todayKey(),
    time: appointment?.time ?? '14:00',
    name: '',
    complaint: '',
    notes: '',
    product: '',
    lot: '',
    dilutionMl: '',
    dilutionDate: '',
    expiry: '',
    units: '',
    quantityMl: '',
    amount: '',
    sessionInfo: '',
    method: 'pix' as PaymentMethod,
    status: 'paid' as 'paid' | 'pending',
    downPayment: '',
    interval: '15' as '15' | '20',
    scheduleReturn: true,
  }));
  const [points, setPoints] = useState<ApplicationPoint[]>([]);
  const [before, setBefore] = useState('');
  const [after, setAfter] = useState('');
  const [error, setError] = useState('');

  const totalUnits = points.reduce((sum, point) => sum + (point.units || 0), 0);

  // A soma dos pontos do mapa alimenta o total de unidades.
  useEffect(() => {
    setForm((current) => (points.length === 0 ? current : { ...current, units: String(totalUnits) }));
  }, [points, totalUnits]);

  if (!patient) return <EmptyState icon="alert" title="Paciente não encontrado" />;

  const amount = num(form.amount);
  const down = form.method === 'promissory' ? num(form.downPayment) : 0;
  const balance = amount > 0 && form.status === 'pending' ? Math.max(amount - down, 0) : 0;
  const returnDate = addDays(form.date || todayKey(), Number(form.interval));

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updatePoint(pointId: string, patch: Partial<ApplicationPoint>) {
    setPoints((current) => current.map((point) => (point.id === pointId ? { ...point, ...patch } : point)));
  }

  function save() {
    if (!patient) return;
    if (!form.date || !form.time) {
      setError('Informe a data e o horário do atendimento.');
      return;
    }
    if (!form.name.trim()) {
      setError('Descreva o procedimento realizado.');
      return;
    }
    if (form.method === 'promissory' && amount > 0 && form.status === 'pending' && down >= amount) {
      setError('O saldo pendente não pode ser zero: confira a entrada.');
      return;
    }

    const procedure: Procedure = {
      id: uid(),
      patientId: patient.id,
      date: form.date,
      name: form.name.trim(),
      complaint: form.complaint.trim(),
      product: form.product.trim(),
      lot: form.lot.trim(),
      dilutionMl: num(form.dilutionMl),
      dilutionDate: form.dilutionDate,
      expiry: form.expiry,
      units: num(form.units),
      quantityMl: num(form.quantityMl),
      points,
      notes: form.notes.trim(),
      photos: [
        { kind: 'before', src: before },
        { kind: 'after', src: after },
      ]
        .filter((photo) => photo.src)
        .map((photo) => ({ id: uid(), kind: photo.kind as 'before' | 'after', date: form.date, src: photo.src })),
      // Sem valor, não há cobrança nesta sessão (por exemplo, sessão de pacote já paga).
      payment: { amount, method: form.method, status: amount > 0 ? form.status : 'paid', downPayment: down },
      sessionInfo: form.sessionInfo.trim(),
      returnDays: form.interval === '20' ? 20 : 15,
      historic: false,
      createdAt: new Date().toISOString(),
    };

    let returnAppointment: Appointment | undefined;
    if (form.scheduleReturn) {
      returnAppointment = {
        id: uid(),
        patientId: patient.id,
        date: returnDate,
        time: form.time,
        type: 'return',
        status: 'scheduled',
        notes: `Retorno de ${procedure.name.toLowerCase()}`,
        procedureId: procedure.id,
      };
      procedure.returnAppointmentId = returnAppointment.id;
    }

    dispatch({ type: 'ADD_PROCEDURE', procedure, appointment: returnAppointment });
    if (appointment) dispatch({ type: 'COMPLETE_APPOINTMENT', id: appointment.id, procedureId: procedure.id });
    toast(returnAppointment ? `Procedimento registrado, com retorno em ${fmtDay(returnAppointment.date)}.` : 'Procedimento registrado.');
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
        {appointment && (
          <div className="notice">
            <Icon name="calendar" size={18} />
            <span>
              Agendamento de {fmtFull(appointment.date)} às {appointment.time}. Ao registrar, o atendimento fica marcado como realizado.
            </span>
          </div>
        )}

        <Card className="form-section">
          <h2 className="form-section-title">Atendimento</h2>
          <Field label="Procedimento realizado" hint="Descreva o que foi feito. Pode reunir mais de um, como “Botox + Preenchimento labial”.">
            <input
              className="input"
              value={form.name}
              onChange={(event) => set('name', event.target.value)}
              placeholder="Ex.: Botox, intradermoterapia capilar..."
              autoComplete="off"
            />
          </Field>
          <div className="chips">
            {PROCEDURE_SUGGESTIONS.map((name) => (
              <button
                key={name}
                type="button"
                className={`chip ${hasProcedureName(form.name, name) ? 'active' : ''}`}
                onClick={() => set('name', toggleProcedureName(form.name, name))}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="form-grid">
            <Field label="Data">
              <input className="input" type="date" value={form.date} onChange={(event) => set('date', event.target.value)} />
            </Field>
            <Field label="Horário">
              <input className="input" type="time" value={form.time} onChange={(event) => set('time', event.target.value)} />
            </Field>
          </div>
          <Field label="Queixa principal">
            <textarea
              className="textarea"
              style={{ minHeight: 72 }}
              value={form.complaint}
              onChange={(event) => set('complaint', event.target.value)}
              placeholder="O que motivou o atendimento"
            />
          </Field>
        </Card>

        <Card className="form-section">
          <h2 className="form-section-title">Produto</h2>
          <p className="small muted">Preencha o que se aplicar. Assim fica registrado qual foi o último produto usado em cada paciente.</p>
          <div className="form-grid">
            <Field label="Marca do produto">
              <input
                className="input"
                value={form.product}
                onChange={(event) => set('product', event.target.value)}
                placeholder="Ex.: toxina botulínica 100 UI"
                autoComplete="off"
              />
            </Field>
            <Field label="Número do lote">
              <input className="input" value={form.lot} onChange={(event) => set('lot', event.target.value)} placeholder="Lote" autoComplete="off" />
            </Field>
            <Field label="Diluição (ml)">
              <input
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.1"
                value={form.dilutionMl}
                onChange={(event) => set('dilutionMl', event.target.value)}
                placeholder="0"
              />
            </Field>
            <Field label="Data da diluição">
              <input className="input" type="date" value={form.dilutionDate} onChange={(event) => set('dilutionDate', event.target.value)} />
            </Field>
            <Field label="Validade">
              <input className="input" type="date" value={form.expiry} onChange={(event) => set('expiry', event.target.value)} />
            </Field>
            <Field label="Unidades aplicadas (UI)" hint="Preenchido pela soma dos pontos do mapa.">
              <input
                className="input"
                type="number"
                inputMode="numeric"
                min="0"
                value={form.units}
                onChange={(event) => set('units', event.target.value)}
                placeholder="0"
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
                onChange={(event) => set('quantityMl', event.target.value)}
                placeholder="0"
              />
            </Field>
          </div>
        </Card>

        <Card className="form-section">
          <h2 className="form-section-title">Mapa de aplicação</h2>
          <p className="small muted">Toque no rosto para marcar cada ponto de aplicação e informe as unidades de cada um.</p>
          <div className="map-wrap">
            <ApplicationMap points={points} onChange={setPoints} />
            <div className="point-list">
              {points.length === 0 && <p className="map-hint">Nenhum ponto marcado ainda. Toque no desenho para começar.</p>}
              {points.map((point, index) => (
                <div className="point-row" key={point.id}>
                  <span className="point-num">{index + 1}</span>
                  <input
                    className="input"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={point.units || ''}
                    placeholder="Unidades (UI)"
                    aria-label={`Unidades do ponto ${index + 1}`}
                    onChange={(event) => updatePoint(point.id, { units: Number(event.target.value) || 0 })}
                  />
                  <IconButton label={`Remover ponto ${index + 1}`} icon="x" onClick={() => setPoints((current) => current.filter((p) => p.id !== point.id))} />
                </div>
              ))}
              {points.length > 0 && (
                <div className="amount-line">
                  <span>Total de unidades</span>
                  <strong>{totalUnits} UI</strong>
                </div>
              )}
            </div>
          </div>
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
            <Field label="Valor cobrado" hint="O valor é livre: muda conforme a sessão avulsa ou o pacote. Deixe em branco se não houver cobrança nesta sessão.">
              <input
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(event) => set('amount', event.target.value)}
                placeholder="0,00"
              />
            </Field>
            <Field label="Sessão ou pacote" hint="Opcional.">
              <input
                className="input"
                value={form.sessionInfo}
                onChange={(event) => set('sessionInfo', event.target.value)}
                placeholder="Ex.: sessão avulsa ou sessão 2 de 4"
                autoComplete="off"
              />
            </Field>
          </div>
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
          {amount > 0 && form.method === 'promissory' && (
            <Field label="Entrada" hint="O restante é pago 15 dias depois do atendimento.">
              <input
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={form.downPayment}
                onChange={(event) => set('downPayment', event.target.value)}
              />
            </Field>
          )}
          {amount > 0 && (
            <>
              <Segmented<'paid' | 'pending'>
                ariaLabel="Situação do pagamento"
                options={[
                  { value: 'paid', label: 'Pago' },
                  { value: 'pending', label: 'Pendente' },
                ]}
                value={form.status}
                onChange={(status) => set('status', status)}
              />
              <div className="amount-line">
                <span>Saldo a receber</span>
                <strong>{fmtBRL(balance)}</strong>
              </div>
            </>
          )}
        </Card>

        <Card className="form-section">
          <h2 className="form-section-title">Observação</h2>
          <Field label="Observação do atendimento">
            <textarea
              className="textarea"
              style={{ minHeight: 88 }}
              value={form.notes}
              onChange={(event) => set('notes', event.target.value)}
              placeholder="Anotações sobre este atendimento"
            />
          </Field>
        </Card>

        <Card className="form-section">
          <h2 className="form-section-title">Retorno</h2>
          <Segmented<'15' | '20'>
            ariaLabel="Intervalo de retorno"
            options={INTERVAL_OPTIONS}
            value={form.interval}
            onChange={(interval) => set('interval', interval)}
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
                onChange={(event) => set('scheduleReturn', event.target.checked)}
              />
              Deixar o retorno já agendado
            </label>
            {form.scheduleReturn && (
              <Field label="Horário do retorno">
                <input className="input" type="time" value={form.time} onChange={(event) => set('time', event.target.value)} />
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
