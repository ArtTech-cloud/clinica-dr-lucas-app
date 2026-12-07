import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, Field, IconButton, Segmented, useToast } from '../components/ui';
import { ApplicationMap } from '../components/ApplicationMap';
import { PhotoSlot } from '../components/PhotoSlot';
import { ConsentTermSheet } from '../components/ConsentTermSheet';
import { Icon } from '../components/icons';
import { useStore } from '../lib/store';
import { appointmentById, openPackages, patientById, pendingBalances, proceduresFor } from '../lib/selectors';
import { addDays, fmtBRL, fmtDay, fmtFull, fmtSmart, todayKey } from '../lib/dates';
import { fmtSavedAt, useDraft } from '../lib/drafts';
import {
  APPOINTMENT_LABELS,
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

/** Etapas do atendimento, na ordem da consulta. A última é o resumo para conferir. */
const STEPS = [
  { id: 'anamnese', title: 'Conferir anamnese' },
  { id: 'procedure', title: 'Procedimento' },
  { id: 'regions', title: 'Regiões e mapa' },
  { id: 'product', title: 'Produto e lote' },
  { id: 'photos', title: 'Fotos' },
  { id: 'finish', title: 'Pagamento, termo e retorno' },
  { id: 'review', title: 'Resumo' },
] as const;

type StepId = (typeof STEPS)[number]['id'];

/** Tudo o que é preenchido no atendimento. Fica num só objeto para ser salvo como rascunho a cada toque. */
interface Visit {
  step: StepId;
  date: string;
  time: string;
  name: string;
  complaint: string;
  notes: string;
  product: string;
  lot: string;
  dilutionMl: string;
  dilutionDate: string;
  expiry: string;
  units: string;
  quantityMl: string;
  billing: Billing;
  packageTotal: string;
  packageName: string;
  packageSessionPrice: string;
  amount: string;
  method: PaymentMethod;
  status: 'paid' | 'pending';
  downPayment: string;
  interval: '15' | '20';
  scheduleReturn: boolean;
  points: ApplicationPoint[];
  regions: string[];
  otherRegions: string;
  consentSigned: boolean;
  before: string;
  after: string;
}

/**
 * Atendimento guiado (RF02, RF03, RF05, RF11 e RF12): uma etapa por vez, na ordem da consulta,
 * com rascunho salvo a cada alteração. Termina num resumo e no botão "Concluir atendimento".
 */
export default function ProcedureFormScreen() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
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
  const firstName = patient?.name.split(' ')[0] ?? '';

  const [visit, setVisit, draft] = useDraft<Visit>(
    patient ? `procedure:${id}:${appointment?.id ?? 'avulso'}` : null,
    () => ({
      step: 'anamnese',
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
      billing: openPackage ? 'fromPackage' : 'single',
      packageTotal: '',
      packageName: '',
      packageSessionPrice: '',
      // O pacote é pago por sessão: a sessão de um pacote já vem com o valor combinado, que pode ser alterado.
      amount: openPackage && sessionPrice > 0 ? String(sessionPrice) : '',
      method: 'pix',
      status: 'paid',
      downPayment: '',
      interval: '15',
      scheduleReturn: true,
      points: [],
      regions: [],
      otherRegions: '',
      consentSigned: false,
      before: '',
      after: '',
    }),
    {
      kind: 'procedure',
      title: `Atendimento de ${patient?.name ?? 'paciente'}`,
      resumeTo: location.pathname + location.search,
      patientId: id,
    },
  );
  const [termOpen, setTermOpen] = useState(false);
  const [error, setError] = useState('');

  const totalUnits = visit.points.reduce((sum, point) => sum + (point.units || 0), 0);

  // A soma dos pontos do mapa alimenta o total de unidades.
  useEffect(() => {
    setVisit((current) =>
      current.points.length === 0 || current.units === String(totalUnits) ? current : { ...current, units: String(totalUnits) },
    );
  }, [totalUnits, setVisit]);

  // Cada etapa começa do topo.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [visit.step]);

  if (!patient) return <EmptyState icon="alert" title="Paciente não encontrado" />;

  const highlights = anamneseHighlights(patient.anamnese);
  const amount = num(visit.amount);
  const down = visit.method === 'promissory' ? num(visit.downPayment) : 0;
  const balance = amount > 0 && visit.status === 'pending' ? Math.max(amount - down, 0) : 0;
  const returnDate = addDays(visit.date || todayKey(), Number(visit.interval));
  const inPackage = visit.billing === 'fromPackage' && openPackage;
  const stepIndex = Math.max(0, STEPS.findIndex((step) => step.id === visit.step));
  const step = STEPS[stepIndex];
  const nextStep = STEPS[stepIndex + 1];
  const previousProcedures = proceduresFor(data, patient.id).filter((p) => !p.historic);
  const lastProcedure = previousProcedures[0];
  const lastProduct = previousProcedures.find((p) => p.product || p.lot);
  const patientBalance = pendingBalances(data)
    .filter((item) => item.patient.id === patient.id)
    .reduce((sum, item) => sum + item.amount, 0);
  const allRegions = [
    ...visit.regions,
    ...visit.otherRegions
      .split(',')
      .map((region) => region.trim())
      .filter((region) => region && !visit.regions.includes(region)),
  ];

  function set<K extends keyof Visit>(key: K, value: Visit[K]) {
    setVisit((current) => ({ ...current, [key]: value }));
  }

  function goTo(target: StepId) {
    setError('');
    set('step', target);
  }

  function setPoints(update: (current: ApplicationPoint[]) => ApplicationPoint[]) {
    setVisit((current) => ({ ...current, points: update(current.points) }));
  }

  function updatePoint(pointId: string, patch: Partial<ApplicationPoint>) {
    setPoints((current) => current.map((point) => (point.id === pointId ? { ...point, ...patch } : point)));
  }

  /** Sai do atendimento sem perder nada: o rascunho continua salvo e aparece na tela Início. */
  function leave() {
    const canGoBack = (window.history.state as { idx?: number } | null)?.idx;
    if (canGoBack) navigate(-1);
    else navigate(`/pacientes/${patient!.id}`);
  }

  function openAnamnese() {
    navigate(`/pacientes/${patient!.id}?aba=anamnese&voltar=${encodeURIComponent(location.pathname + location.search)}`);
  }

  function fail(message: string, at: StepId) {
    setError(message);
    set('step', at);
  }

  function save() {
    if (!patient) return;
    if (!visit.date || !visit.time) return fail('Informe a data e o horário do atendimento.', 'procedure');
    if (!visit.name.trim()) return fail('Descreva o procedimento realizado.', 'procedure');
    const packageTotal = visit.billing === 'package' ? Math.round(num(visit.packageTotal)) : inPackage ? openPackage.total : 0;
    if (visit.billing === 'package' && packageTotal < 2) return fail('Informe o número de sessões do pacote (pelo menos 2).', 'procedure');
    if (visit.method === 'promissory' && amount > 0 && visit.status === 'pending' && down >= amount) {
      return fail('O saldo pendente não pode ser zero: confira a entrada.', 'finish');
    }

    const procedure: Procedure = {
      id: uid(),
      patientId: patient.id,
      date: visit.date,
      name: visit.name.trim(),
      complaint: visit.complaint.trim(),
      product: visit.product.trim(),
      lot: visit.lot.trim(),
      dilutionMl: num(visit.dilutionMl),
      dilutionDate: visit.dilutionDate,
      expiry: visit.expiry,
      units: num(visit.units),
      quantityMl: num(visit.quantityMl),
      points: visit.points,
      consentSigned: visit.consentSigned,
      regions: allRegions,
      notes: visit.notes.trim(),
      photos: [
        { kind: 'before', src: visit.before },
        { kind: 'after', src: visit.after },
      ]
        .filter((photo) => photo.src)
        .map((photo) => ({ id: uid(), kind: photo.kind as 'before' | 'after', date: visit.date, src: photo.src })),
      // Sem valor, não há cobrança nesta sessão.
      payment: { amount, method: visit.method, status: amount > 0 ? visit.status : 'paid', downPayment: down },
      packageTotal,
      packageSession: visit.billing === 'package' ? 1 : inPackage ? openPackage.nextSession : 0,
      packageId: inPackage ? openPackage.procedure.id : undefined,
      ...(visit.billing === 'package'
        ? { packageName: visit.packageName.trim(), packageSessionPrice: num(visit.packageSessionPrice) }
        : {}),
      returnDays: visit.interval === '20' ? 20 : 15,
      historic: false,
      createdAt: new Date().toISOString(),
    };

    let returnAppointment: Appointment | undefined;
    if (visit.scheduleReturn) {
      returnAppointment = {
        id: uid(),
        patientId: patient.id,
        date: returnDate,
        time: visit.time,
        type: 'return',
        status: 'scheduled',
        notes: `Retorno de ${procedure.name.toLowerCase()}`,
        procedureId: procedure.id,
      };
      procedure.returnAppointmentId = returnAppointment.id;
    }

    dispatch({ type: 'ADD_PROCEDURE', procedure, appointment: returnAppointment });
    if (appointment) dispatch({ type: 'COMPLETE_APPOINTMENT', id: appointment.id, procedureId: procedure.id });
    draft.clear();

    let message = 'Atendimento concluído';
    if (visit.billing === 'package') message += `. As sessões do pacote passam a aparecer na agenda`;
    else if (inPackage) message += ` como sessão ${procedure.packageSession} de ${inPackage.total} do pacote`;
    toast(`${message}${returnAppointment ? `, com retorno em ${fmtDay(returnAppointment.date)}` : ''}.`);
    navigate(`/pacientes/${patient.id}`, { replace: true });
  }

  /* ---------- Resumo (etapa final e painel lateral do iPad deitado) ---------- */

  const paymentText =
    amount > 0
      ? `${fmtBRL(amount)} · ${PAYMENT_LABELS[visit.method]} · ${visit.status === 'paid' ? 'pago' : `saldo ${fmtBRL(balance)}`}`
      : '';
  const summary: { label: string; value: string; step: StepId; required?: boolean; optional?: boolean }[] = [
    { label: 'Procedimento', value: visit.name.trim(), step: 'procedure', required: true },
    { label: 'Data', value: visit.date ? `${fmtSmart(visit.date)} às ${visit.time}` : '', step: 'procedure', required: true },
    {
      label: 'Pacote',
      value:
        visit.billing === 'package'
          ? `Novo, ${visit.packageTotal || '?'} sessões`
          : inPackage
            ? `Sessão ${openPackage.nextSession} de ${openPackage.total}`
            : isTouchUp
              ? 'Retoque'
              : 'Sessão avulsa',
      step: 'procedure',
    },
    { label: 'Regiões', value: allRegions.join(', '), step: 'regions' },
    { label: 'Unidades', value: num(visit.units) > 0 ? `${num(visit.units)} UI` : '', step: 'regions', optional: true },
    { label: 'Produto e lote', value: [visit.product, visit.lot && `lote ${visit.lot}`].filter(Boolean).join(' · '), step: 'product' },
    {
      label: 'Fotos',
      value: [visit.before && 'antes', visit.after && 'depois'].filter(Boolean).join(' e '),
      step: 'photos',
    },
    { label: 'Pagamento', value: paymentText, step: 'finish', optional: true },
    { label: 'Termo', value: visit.consentSigned ? 'assinado' : '', step: 'finish' },
    { label: 'Retorno', value: visit.scheduleReturn ? `${fmtSmart(returnDate)} às ${visit.time}` : 'sem retorno', step: 'finish' },
  ];

  const summaryList = (compact: boolean) => (
    <dl className={`flow-summary-list ${compact ? 'compact' : ''}`}>
      {summary.map((row) => (
        <button key={row.label} type="button" className="flow-sum-row" onClick={() => goTo(row.step)}>
          <dt>{row.label}</dt>
          <dd className={row.value ? '' : row.optional ? 'muted' : 'missing'}>
            {row.value || (row.optional ? 'não informado' : row.required ? 'obrigatório' : 'falta')}
          </dd>
        </button>
      ))}
    </dl>
  );

  /* ---------- Conteúdo de cada etapa ---------- */

  let content: ReactNode;
  switch (step.id) {
    case 'anamnese':
      content = (
        <>
          {appointment && (
            <div className="notice">
              <Icon name="calendar" size={18} />
              <span>
                {APPOINTMENT_LABELS[appointment.type]} de {fmtFull(appointment.date)} às {appointment.time}. Ao concluir, o atendimento fica
                marcado como realizado.
              </span>
            </div>
          )}
          <Card className="form-section">
            <h2 className="form-section-title">Anamnese</h2>
            {!patient.anamnese ? (
              <>
                <div className="notice notice-amber">
                  <Icon name="alert" size={18} />
                  <span>A anamnese de {firstName} ainda não foi preenchida.</span>
                </div>
                <Button icon="clipboard" onClick={openAnamnese}>
                  Preencher anamnese agora
                </Button>
                <p className="small muted">Depois de salvar a anamnese, o app volta para este atendimento.</p>
              </>
            ) : (
              <>
                {highlights.length > 0 ? (
                  <div className="notice notice-amber">
                    <Icon name="alert" size={18} />
                    <span>
                      <strong>Atenção:</strong> {highlights.join(' · ')}.
                    </span>
                  </div>
                ) : (
                  <div className="notice notice-green">
                    <Icon name="check" size={18} />
                    <span>Nenhuma resposta da anamnese a observar.</span>
                  </div>
                )}
                <dl className="flow-facts">
                  <div>
                    <dt>Última atualização</dt>
                    <dd>{patient.anamnese.updatedAt ? fmtSmart(patient.anamnese.updatedAt.slice(0, 10)) : 'sem data'}</dd>
                  </div>
                  <div>
                    <dt>Termo de ciência</dt>
                    <dd>{patient.anamnese.consentSignedAt ? `assinado em ${fmtSmart(patient.anamnese.consentSignedAt)}` : 'sem data registrada'}</dd>
                  </div>
                  <div>
                    <dt>Uso de imagem</dt>
                    <dd>{patient.imageAuthorization === 'public' ? 'Autoriza' : 'Não autoriza (só prontuário)'}</dd>
                  </div>
                </dl>
                <div>
                  <Button variant="secondary" icon="clipboard" onClick={openAnamnese}>
                    Ver ou atualizar anamnese
                  </Button>
                </div>
              </>
            )}
          </Card>
          {(openPackage || patientBalance > 0 || lastProcedure) && (
            <Card className="form-section">
              <h2 className="form-section-title">Antes de começar</h2>
              {openPackage && (
                <div className="notice">
                  <Icon name="clock" size={18} />
                  <span>
                    Pacote em andamento ({openPackage.name}): hoje é a sessão {openPackage.nextSession} de {openPackage.total}.
                  </span>
                </div>
              )}
              {patientBalance > 0 && (
                <div className="notice notice-amber">
                  <Icon name="wallet" size={18} />
                  <span>Saldo em aberto de {fmtBRL(patientBalance)} de atendimentos anteriores.</span>
                </div>
              )}
              {lastProcedure && (
                <p className="small">
                  <strong>Último atendimento:</strong> {lastProcedure.name} em {fmtSmart(lastProcedure.date)}
                  {lastProcedure.regions.length > 0 && ` · ${lastProcedure.regions.join(', ')}`}
                  {lastProcedure.units > 0 && ` · ${lastProcedure.units} UI`}
                </p>
              )}
            </Card>
          )}
        </>
      );
      break;

    case 'procedure':
      content = (
        <Card className="form-section">
          <Field label="O que será feito hoje" hint="Toque num atalho ou escreva. Pode reunir mais de um, como “Botox + Preenchimento labial”.">
            <input
              className="input"
              value={visit.name}
              onChange={(event) => set('name', event.target.value)}
              placeholder="Ex.: Botox, intradermoterapia capilar..."
              autoComplete="off"
            />
          </Field>
          <div className="chips chips-wrap">
            {PROCEDURE_SUGGESTIONS.map((name) => (
              <button
                key={name}
                type="button"
                className={`chip ${hasProcedureName(visit.name, name) ? 'active' : ''}`}
                onClick={() => set('name', toggleProcedureName(visit.name, name))}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="form-grid">
            <Field label="Data">
              <input className="input" type="date" value={visit.date} onChange={(event) => set('date', event.target.value)} />
            </Field>
            <Field label="Horário">
              <input className="input" type="time" value={visit.time} onChange={(event) => set('time', event.target.value)} />
            </Field>
          </div>

          <div className="field">
            <span className="field-label">Esta sessão é</span>
            {isTouchUp ? (
              <div className="notice">
                <Icon name="clock" size={18} />
                <span>Retoque (registro de retorno): não conta como sessão de pacote.</span>
              </div>
            ) : openPackage ? (
              <>
                <Segmented<'fromPackage' | 'single'>
                  ariaLabel="Esta sessão"
                  options={[
                    { value: 'fromPackage', label: `Sessão ${openPackage.nextSession} do pacote` },
                    { value: 'single', label: 'Sessão avulsa' },
                  ]}
                  value={visit.billing === 'single' ? 'single' : 'fromPackage'}
                  onChange={(billing) =>
                    setVisit((current) => ({
                      ...current,
                      billing,
                      amount: billing === 'fromPackage' && sessionPrice > 0 ? String(sessionPrice) : current.amount,
                    }))
                  }
                />
                <span className="field-hint">
                  Pacote {openPackage.name}: {openPackage.used} de {openPackage.total} sessões feitas. O pacote é pago por sessão.
                </span>
              </>
            ) : (
              <Segmented<'single' | 'package'>
                ariaLabel="Forma de cobrança"
                options={[
                  { value: 'single', label: 'Sessão avulsa' },
                  { value: 'package', label: 'Início de um pacote' },
                ]}
                value={visit.billing === 'package' ? 'package' : 'single'}
                onChange={(billing) => set('billing', billing)}
              />
            )}
          </div>
          {visit.billing === 'package' && (
            <>
              <Field
                label="Descrição do pacote"
                hint="Opcional. O pacote pode reunir procedimentos diferentes. Em branco, usa o procedimento deste atendimento."
              >
                <input
                  className="input"
                  value={visit.packageName}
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
                    value={visit.packageTotal}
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
                    value={visit.packageSessionPrice}
                    onChange={(event) =>
                      setVisit((current) => ({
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
          <Field label="Queixa principal ou objetivo">
            <textarea
              className="textarea"
              style={{ minHeight: 72 }}
              value={visit.complaint}
              onChange={(event) => set('complaint', event.target.value)}
              placeholder="O que motivou o atendimento e o resultado esperado"
            />
          </Field>
        </Card>
      );
      break;

    case 'regions':
      content = (
        <Card className="form-section">
          {/* Fora de <label>: botões dentro de um rótulo repassam o toque para o primeiro botão. */}
          <div className="field">
            <span className="field-label">Regiões tratadas</span>
            <div className="chips chips-wrap">
              {TREATMENT_REGIONS.map((region) => (
                <button
                  key={region}
                  type="button"
                  className={`chip ${visit.regions.includes(region) ? 'active' : ''}`}
                  onClick={() =>
                    set('regions', visit.regions.includes(region) ? visit.regions.filter((r) => r !== region) : [...visit.regions, region])
                  }
                >
                  {region}
                </button>
              ))}
            </div>
          </div>
          <Field label="Outras regiões" hint="Separe por vírgula.">
            <input
              className="input"
              value={visit.otherRegions}
              onChange={(event) => set('otherRegions', event.target.value)}
              placeholder="Ex.: nariz, mandíbula"
              autoComplete="off"
            />
          </Field>
          <div className="field">
            <span className="field-label">Mapa de aplicação</span>
            <span className="field-hint">
              Toque no rosto para marcar cada ponto e informe as unidades.{' '}
              <a className="link" href="https://commons.wikimedia.org/wiki/File:1106_Front_Views_of_the_Muscles_of_Facial_Expressions.jpg" target="_blank" rel="noreferrer">
                Ilustração: OpenStax, CC BY 4.0
              </a>
              .
            </span>
          </div>
          <div className="map-wrap">
            <ApplicationMap points={visit.points} onChange={setPoints} />
            <div className="point-list">
              {visit.points.length === 0 && <p className="map-hint">Nenhum ponto marcado ainda. Toque no desenho para começar.</p>}
              {visit.points.map((point, index) => (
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
                  <IconButton
                    label={`Remover ponto ${index + 1}`}
                    icon="x"
                    onClick={() => setPoints((current) => current.filter((p) => p.id !== point.id))}
                  />
                </div>
              ))}
              {visit.points.length > 0 && (
                <div className="amount-line">
                  <span>Total de unidades</span>
                  <strong>{totalUnits} UI</strong>
                </div>
              )}
            </div>
          </div>
        </Card>
      );
      break;

    case 'product':
      content = (
        <Card className="form-section">
          {lastProduct && (
            <button
              type="button"
              className="flow-repeat"
              onClick={() =>
                setVisit((current) => ({
                  ...current,
                  product: lastProduct.product,
                  lot: lastProduct.lot,
                  dilutionMl: lastProduct.dilutionMl ? String(lastProduct.dilutionMl) : '',
                  dilutionDate: lastProduct.dilutionDate,
                  expiry: lastProduct.expiry,
                }))
              }
            >
              <Icon name="refresh" size={18} />
              <span>
                <strong>Usar o mesmo de {fmtSmart(lastProduct.date)}</strong>
                <small>{[lastProduct.product, lastProduct.lot && `lote ${lastProduct.lot}`].filter(Boolean).join(' · ')}</small>
              </span>
            </button>
          )}
          <p className="small muted">Preencha o que se aplicar. Assim fica registrado qual foi o último produto usado em cada paciente.</p>
          <div className="form-grid">
            <Field label="Marca do produto">
              <input
                className="input"
                value={visit.product}
                onChange={(event) => set('product', event.target.value)}
                placeholder="Ex.: toxina botulínica 100 UI"
                autoComplete="off"
              />
            </Field>
            <Field label="Número do lote">
              <input className="input" value={visit.lot} onChange={(event) => set('lot', event.target.value)} placeholder="Lote" autoComplete="off" />
            </Field>
            <Field label="Diluição (ml)">
              <input
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.1"
                value={visit.dilutionMl}
                onChange={(event) => set('dilutionMl', event.target.value)}
                placeholder="0"
              />
            </Field>
            <Field label="Data da diluição">
              <input className="input" type="date" value={visit.dilutionDate} onChange={(event) => set('dilutionDate', event.target.value)} />
            </Field>
            <Field label="Validade">
              <input className="input" type="date" value={visit.expiry} onChange={(event) => set('expiry', event.target.value)} />
            </Field>
            <Field label="Unidades aplicadas (UI)" hint={visit.points.length > 0 ? 'Soma dos pontos do mapa.' : undefined}>
              <input
                className="input"
                type="number"
                inputMode="numeric"
                min="0"
                value={visit.units}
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
                value={visit.quantityMl}
                onChange={(event) => set('quantityMl', event.target.value)}
                placeholder="0"
              />
            </Field>
          </div>
        </Card>
      );
      break;

    case 'photos':
      content = (
        <Card className="form-section">
          <p className="small muted">
            Use a câmera ou escolha da galeria. A foto fica guardada no aparelho no momento em que é escolhida, mesmo que o app seja fechado
            antes de concluir.
          </p>
          <div className="slots">
            <PhotoSlot label="Foto antes" src={visit.before} onChange={(src) => set('before', src)} onError={setError} />
            <PhotoSlot label="Foto depois" src={visit.after} onChange={(src) => set('after', src)} onError={setError} />
          </div>
        </Card>
      );
      break;

    case 'finish':
      content = (
        <>
          <Card className="form-section">
            <h2 className="form-section-title">Pagamento</h2>
            <div className="form-grid">
              <Field
                label={visit.billing === 'single' ? 'Valor cobrado' : 'Valor desta sessão'}
                hint={
                  visit.billing === 'single'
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
                  value={visit.amount}
                  onChange={(event) => set('amount', event.target.value)}
                  placeholder="0,00"
                />
              </Field>
              <Field label="Forma de pagamento">
                <select
                  className="select"
                  value={visit.method}
                  onChange={(event) => setVisit((current) => ({ ...current, method: event.target.value as PaymentMethod, downPayment: '' }))}
                >
                  {METHOD_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {amount > 0 && visit.method === 'promissory' && (
              <Field label="Entrada" hint="O restante é pago 15 dias depois do atendimento.">
                <input
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={visit.downPayment}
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
                  value={visit.status}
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
            <p className="small muted">O termo é assinado no papel. Aqui fica registrado que foi assinado.</p>
            <label className="check">
              <input type="checkbox" checked={visit.consentSigned} onChange={(event) => set('consentSigned', event.target.checked)} />
              Termo de consentimento assinado
            </label>
            <div>
              <Button variant="secondary" icon="clipboard" onClick={() => setTermOpen(true)}>
                Ver termo preenchido
              </Button>
            </div>
          </Card>

          <Card className="form-section">
            <h2 className="form-section-title">Retorno</h2>
            <Segmented<'15' | '20'>
              ariaLabel="Intervalo de retorno"
              options={INTERVAL_OPTIONS}
              value={visit.interval}
              onChange={(interval) => set('interval', interval)}
            />
            <p className="small muted">
              Retorno sugerido para <strong>{fmtDay(returnDate)}</strong>. Use 20 dias quando o preenchimento labial for feito em etapas de 1
              ml.
            </p>
            <div className="form-grid">
              <label className="check">
                <input type="checkbox" checked={visit.scheduleReturn} onChange={(event) => set('scheduleReturn', event.target.checked)} />
                Deixar o retorno já agendado
              </label>
              {visit.scheduleReturn && (
                <Field label="Horário do retorno">
                  <input className="input" type="time" value={visit.time} onChange={(event) => set('time', event.target.value)} />
                </Field>
              )}
            </div>
          </Card>

          <Card className="form-section">
            <Field label="Observação do atendimento">
              <textarea
                className="textarea"
                style={{ minHeight: 88 }}
                value={visit.notes}
                onChange={(event) => set('notes', event.target.value)}
                placeholder="Anotações sobre este atendimento"
              />
            </Field>
          </Card>
        </>
      );
      break;

    case 'review':
      content = (
        <Card className="form-section">
          <p className="small muted">Confira antes de concluir. Toque numa linha para voltar à etapa e corrigir.</p>
          {summaryList(false)}
          <div>
            <Button
              variant="ghost"
              size="sm"
              icon="x"
              onClick={() => {
                if (window.confirm('Descartar este atendimento? O que foi preenchido será apagado.')) {
                  draft.discard();
                  leave();
                }
              }}
            >
              Descartar atendimento
            </Button>
          </div>
        </Card>
      );
      break;
  }

  return (
    <div className="flow">
      <header className="flow-top">
        <button type="button" className="flow-exit" onClick={leave}>
          <Icon name="x" size={18} />
          Sair
        </button>
        <div className="flow-who">
          <strong>{patient.name}</strong>
          <span>
            {inPackage ? `Sessão ${openPackage.nextSession} de ${openPackage.total}` : appointment ? APPOINTMENT_LABELS[appointment.type] : 'Atendimento'}
          </span>
        </div>
        <span className="flow-saved" aria-live="polite">
          <Icon name="check" size={14} />
          Salvo no aparelho
        </span>
      </header>

      <div className="flow-body">
        <nav className="flow-steps" aria-label="Etapas do atendimento">
          {STEPS.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={`flow-step ${index === stepIndex ? 'current' : index < stepIndex ? 'done' : ''}`}
              aria-current={index === stepIndex ? 'step' : undefined}
              onClick={() => goTo(item.id)}
            >
              <span className="flow-step-num">{index < stepIndex ? <Icon name="check" size={14} /> : index + 1}</span>
              {item.title}
            </button>
          ))}
        </nav>

        <main className="flow-main">
          <div className="flow-progress" aria-hidden="true">
            {STEPS.map((item, index) => (
              <i key={item.id} className={index <= stepIndex ? 'on' : ''} />
            ))}
          </div>
          <p className="flow-count">
            Etapa {stepIndex + 1} de {STEPS.length}
          </p>
          <h1 className="flow-title display">{step.title}</h1>

          <div className="stack">
            {draft.restoredAt && (
              <div className="notice">
                <Icon name="refresh" size={18} />
                <span className="grow">Continuando de onde parou ({fmtSavedAt(draft.restoredAt)}).</span>
              </div>
            )}
            {step.id !== 'anamnese' && highlights.length > 0 && (
              <div className="notice notice-amber flow-alert">
                <Icon name="alert" size={18} />
                <span>{highlights.join(' · ')}</span>
              </div>
            )}
            {content}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <footer className="flow-foot">
            {stepIndex > 0 ? (
              <Button size="lg" variant="secondary" onClick={() => goTo(STEPS[stepIndex - 1].id)}>
                Voltar
              </Button>
            ) : (
              <Button size="lg" variant="secondary" onClick={leave}>
                Sair
              </Button>
            )}
            {nextStep ? (
              <Button size="lg" className="grow" onClick={() => goTo(nextStep.id)}>
                {nextStep.id === 'review' ? 'Revisar e concluir' : `Próximo: ${nextStep.title}`}
                <Icon name="chevronRight" size={18} />
              </Button>
            ) : (
              <Button size="lg" className="grow" icon="check" onClick={save}>
                Concluir atendimento
              </Button>
            )}
          </footer>
        </main>

        <aside className="flow-summary" aria-label="Resumo do atendimento">
          <h2 className="card-title">Resumo</h2>
          {summaryList(true)}
        </aside>
      </div>

      <ConsentTermSheet open={termOpen} onClose={() => setTermOpen(false)} patient={patient} procedureName={visit.name} date={visit.date} />
    </div>
  );
}
