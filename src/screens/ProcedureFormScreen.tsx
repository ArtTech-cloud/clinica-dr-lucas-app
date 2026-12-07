import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, Field, IconButton, Segmented, useToast } from '../components/ui';
import { ApplicationMap } from '../components/ApplicationMap';
import { PhotoSlot } from '../components/PhotoSlot';
import { ConsentTermSheet } from '../components/ConsentTermSheet';
import { Icon } from '../components/icons';
import { useStore } from '../lib/store';
import { appointmentById, openPackages, patientById } from '../lib/selectors';
import { addDays, fmtBRL, fmtDay, fmtFull, todayKey } from '../lib/dates';
import {
  PAYMENT_LABELS,
  PROCEDURE_SUGGESTIONS,
  TREATMENT_REGIONS,
  anamneseHighlights,
  hasProcedureName,
  toggleProcedureName,
  uid,
} from '../lib/procedures';
import type { Appointment, ApplicationPoint, PaymentMethod, Procedure } from '../lib/types';

const num = (value: string) => Number(value.replace(',', '.')) || 0;

/** Intervalo de retorno: 15 dias, ou 20 dias nas etapas escalonadas (seção 2.1 do documento). */
const INTERVAL_OPTIONS: { value: '15' | '20'; label: string }[] = [
  { value: '15', label: '15 dias' },
  { value: '20', label: '20 dias' },
];

/** Formas de cobrança: sessão avulsa, pacote novo ou sessão de um pacote já aberto. */
type Billing = 'single' | 'package' | 'fromPackage';

const METHOD_OPTIONS = (Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((value) => ({ value, label: PAYMENT_LABELS[value] }));

/**
 * Registro do atendimento (RF02, RF03, RF05, RF11 e RF12).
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
  // Retoque (registro feito a partir de um retorno) não conta como sessão de pacote.
  const isTouchUp = appointment?.type === 'return';
  // Pacote do paciente que ainda tem sessões por fazer.
  const openPackage = isTouchUp ? undefined : openPackages(data).find((item) => item.patient.id === id);
  const sessionPrice = openPackage?.procedure.packageSessionPrice ?? 0;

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
    billing: (openPackage ? 'fromPackage' : 'single') as Billing,
    packageTotal: '',
    packageName: '',
    packageSessionPrice: '',
    // O pacote é pago por sessão: a sessão de um pacote já vem com o valor combinado, que pode ser alterado.
    amount: openPackage && sessionPrice > 0 ? String(sessionPrice) : '',
    method: 'pix' as PaymentMethod,
    status: 'paid' as 'paid' | 'pending',
    downPayment: '',
    interval: '15' as '15' | '20',
    scheduleReturn: true,
  }));
  const [points, setPoints] = useState<ApplicationPoint[]>([]);
  const [regions, setRegions] = useState<string[]>([]);
  const [consentSigned, setConsentSigned] = useState(false);
  const [termOpen, setTermOpen] = useState(false);
  const [otherRegions, setOtherRegions] = useState('');
  const [before, setBefore] = useState('');
  const [after, setAfter] = useState('');
  const [error, setError] = useState('');

  const totalUnits = points.reduce((sum, point) => sum + (point.units || 0), 0);

  // A soma dos pontos do mapa alimenta o total de unidades.
  useEffect(() => {
    setForm((current) => (points.length === 0 ? current : { ...current, units: String(totalUnits) }));
  }, [points, totalUnits]);

  const highlights = anamneseHighlights(patient?.anamnese);

  if (!patient) return <EmptyState icon="alert" title="Paciente não encontrado" />;

  const amount = num(form.amount);
  const down = form.method === 'promissory' ? num(form.downPayment) : 0;
  const balance = amount > 0 && form.status === 'pending' ? Math.max(amount - down, 0) : 0;
  const returnDate = addDays(form.date || todayKey(), Number(form.interval));
  const inPackage = form.billing === 'fromPackage' && openPackage;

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
    const packageTotal = form.billing === 'package' ? Math.round(num(form.packageTotal)) : inPackage ? openPackage.total : 0;
    if (form.billing === 'package' && packageTotal < 2) {
      setError('Informe o número de sessões do pacote (pelo menos 2).');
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
      consentSigned,
      regions: [
        ...regions,
        ...otherRegions
          .split(',')
          .map((region) => region.trim())
          .filter((region) => region && !regions.includes(region)),
      ],
      notes: form.notes.trim(),
      photos: [
        { kind: 'before', src: before },
        { kind: 'after', src: after },
      ]
        .filter((photo) => photo.src)
        .map((photo) => ({ id: uid(), kind: photo.kind as 'before' | 'after', date: form.date, src: photo.src })),
      // Sem valor, não há cobrança nesta sessão.
      payment: { amount, method: form.method, status: amount > 0 ? form.status : 'paid', downPayment: down },
      packageTotal,
      packageSession: form.billing === 'package' ? 1 : inPackage ? openPackage.nextSession : 0,
      packageId: inPackage ? openPackage.procedure.id : undefined,
      ...(form.billing === 'package'
        ? { packageName: form.packageName.trim(), packageSessionPrice: num(form.packageSessionPrice) }
        : {}),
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

    let message = 'Procedimento registrado';
    if (form.billing === 'package') message += `. As sessões do pacote passam a aparecer na agenda`;
    else if (inPackage) message += ` como sessão ${procedure.packageSession} de ${inPackage.total} do pacote`;
    toast(`${message}${returnAppointment ? `, com retorno em ${fmtDay(returnAppointment.date)}` : ''}.`);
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
        {highlights.length > 0 && (
          <div className="notice notice-amber">
            <Icon name="alert" size={18} />
            <span>Anamnese: {highlights.join(' · ')}.</span>
          </div>
        )}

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
          {/* Fora de <label>: botões dentro de um rótulo repassam o toque para o primeiro botão. */}
          <div className="field">
            <span className="field-label">Regiões tratadas</span>
            <div className="chips">
              {TREATMENT_REGIONS.map((region) => (
                <button
                  key={region}
                  type="button"
                  className={`chip ${regions.includes(region) ? 'active' : ''}`}
                  onClick={() => setRegions((current) => (current.includes(region) ? current.filter((r) => r !== region) : [...current, region]))}
                >
                  {region}
                </button>
              ))}
            </div>
          </div>
          <Field label="Outras regiões" hint="Separe por vírgula.">
            <input
              className="input"
              value={otherRegions}
              onChange={(event) => setOtherRegions(event.target.value)}
              placeholder="Ex.: nariz, mandíbula"
              autoComplete="off"
            />
          </Field>
          <Field label="Queixa principal ou objetivo do procedimento">
            <textarea
              className="textarea"
              style={{ minHeight: 72 }}
              value={form.complaint}
              onChange={(event) => set('complaint', event.target.value)}
              placeholder="O que motivou o atendimento e o resultado esperado"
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
          <p className="small muted">
            Toque no rosto para marcar cada ponto de aplicação e informe as unidades de cada um.{' '}
            <a className="link" href="https://commons.wikimedia.org/wiki/File:1106_Front_Views_of_the_Muscles_of_Facial_Expressions.jpg" target="_blank" rel="noreferrer">
              Ilustração: OpenStax, CC BY 4.0 (recortada e editada)
            </a>
            .
          </p>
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
          <h2 className="form-section-title">Pagamento e pacote</h2>
          {openPackage ? (
            <>
              <div className="notice">
                <Icon name="clock" size={18} />
                <span>
                  Este paciente tem um pacote em andamento ({openPackage.name}): {openPackage.used} de {openPackage.total}{' '}
                  sessões realizadas, {openPackage.remaining} por fazer. O pacote é pago por sessão.
                </span>
              </div>
              <Segmented<'fromPackage' | 'single'>
                ariaLabel="Esta sessão"
                options={[
                  { value: 'fromPackage', label: `Sessão ${openPackage.nextSession} do pacote` },
                  { value: 'single', label: 'Sessão avulsa' },
                ]}
                value={form.billing === 'single' ? 'single' : 'fromPackage'}
                onChange={(billing) =>
                  setForm((current) => ({
                    ...current,
                    billing,
                    amount: billing === 'fromPackage' && sessionPrice > 0 ? String(sessionPrice) : current.amount,
                  }))
                }
              />
            </>
          ) : (
            <Segmented<'single' | 'package'>
              ariaLabel="Forma de cobrança"
              options={[
                { value: 'single', label: 'Sessão avulsa' },
                { value: 'package', label: 'Pacote com sessões' },
              ]}
              value={form.billing === 'package' ? 'package' : 'single'}
              onChange={(billing) => set('billing', billing)}
            />
          )}
          {isTouchUp && (
            <div className="notice">
              <Icon name="clock" size={18} />
              <span>Registro de retorno: o retoque não conta como sessão de pacote.</span>
            </div>
          )}
          {form.billing === 'package' && (
            <>
              <Field
                label="Descrição do pacote"
                hint="Opcional. O pacote pode reunir procedimentos diferentes. Em branco, usa o procedimento deste atendimento."
              >
                <input
                  className="input"
                  value={form.packageName}
                  onChange={(event) => set('packageName', event.target.value)}
                  placeholder="Ex.: 2 sessões de botox + 2 de preenchimento labial"
                  autoComplete="off"
                />
              </Field>
              <div className="form-grid">
                <Field label="Número de sessões do pacote" hint="Enquanto houver sessões por fazer, o app avisa na agenda.">
                  <input
                    className="input"
                    type="number"
                    inputMode="numeric"
                    min="2"
                    value={form.packageTotal}
                    onChange={(event) => set('packageTotal', event.target.value)}
                    placeholder="Ex.: 4"
                  />
                </Field>
                <Field label="Valor combinado por sessão" hint="Opcional. Vem preenchido ao registrar as próximas sessões.">
                  <input
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={form.packageSessionPrice}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        packageSessionPrice: event.target.value,
                        // Na primeira sessão, o valor cobrado acompanha o valor por sessão enquanto não for alterado.
                        amount: current.amount === current.packageSessionPrice ? event.target.value : current.amount,
                      }))
                    }
                    placeholder="0,00"
                  />
                </Field>
              </div>
            </>
          )}
          <div className="form-grid">
            <Field
              label={form.billing === 'single' ? 'Valor cobrado' : 'Valor desta sessão'}
              hint={
                form.billing === 'single'
                  ? 'O valor é livre. Deixe em branco se não houver cobrança nesta sessão.'
                  : 'O pacote é pago por sessão: informe o que foi cobrado hoje.'
              }
            >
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
          <h2 className="form-section-title">Termo de consentimento</h2>
          <p className="small muted">
            O termo é assinado no papel. Aqui fica registrado que foi assinado, e o texto já sai preenchido para conferir ou imprimir.
          </p>
          <label className="check">
            <input type="checkbox" checked={consentSigned} onChange={(event) => setConsentSigned(event.target.checked)} />
            Termo de consentimento assinado
          </label>
          <div>
            <Button variant="secondary" size="sm" icon="clipboard" onClick={() => setTermOpen(true)}>
              Ver termo preenchido
            </Button>
          </div>
        </Card>
        <ConsentTermSheet open={termOpen} onClose={() => setTermOpen(false)} patient={patient} procedureName={form.name} date={form.date} />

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
