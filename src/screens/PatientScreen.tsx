import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Avatar, Badge, Button, Card, EmptyState, Field, Segmented, Sheet, Tabs, useToast } from '../components/ui';
import { Icon } from '../components/icons';
import { PaymentBadge } from '../components/domain';
import { ApplicationMap } from '../components/ApplicationMap';
import { PhotoImg, PhotoSlot } from '../components/PhotoSlot';
import { useStore } from '../lib/store';
import { fmtSavedAt, hasDraft, useDraft } from '../lib/drafts';
import { addDays, age, diffDays, fmtBRL, fmtSmart, todayKey, waLink } from '../lib/dates';
import { HEALTH_CONDITIONS, HEALTH_QUESTIONS, MARITAL_LABELS, PAYMENT_LABELS, anamneseHighlights, uid } from '../lib/procedures';
import { patientById, proceduresFor, timeline, type TimelineEntry } from '../lib/selectors';
import type { Address, Anamnese, HealthCondition, HealthQuestion, ImageAuthorization, Patient, PaymentMethod, PhotoKind, Procedure, YesNo } from '../lib/types';
import { PatientSheet } from './PatientSheet';

type TabId = 'timeline' | 'record' | 'anamnese' | 'procedures';

const TABS: { id: TabId; label: string }[] = [
  { id: 'timeline', label: 'Linha do tempo' },
  { id: 'anamnese', label: 'Anamnese' },
  { id: 'record', label: 'Cadastro' },
  { id: 'procedures', label: 'Procedimentos' },
];

const EMPTY_ANAMNESE: Anamnese = {
  answers: {},
  disease: '',
  previousToxin: '',
  adverseReaction: '',
  recentFacial: '',
  consentSignedAt: '',
  complaint: '',
  allergies: '',
  medications: '',
  previousProcedures: '',
  diet: '',
  sleep: '',
  water: '',
  notes: '',
};

const YES_NO: { value: YesNo; label: string }[] = [
  { value: 'no', label: 'Não' },
  { value: 'yes', label: 'Sim' },
];

const EMPTY_ADDRESS: Address = { cep: '', street: '', number: '', complement: '', district: '', city: '', state: '' };

/** Indica se o registro da linha do tempo tem foto. */
const hasPhoto = (entry: TimelineEntry) => (entry.kind === 'photo' ? true : entry.procedure.photos.length > 0);

const decimal = (value: number) => String(value).replace('.', ',');

/** Regiões, produto, lote, diluição, validade, quantidades e pacote em uma linha. */
function procedureDetails(procedure: Procedure): string {
  return [
    procedure.regions.length > 0 && procedure.regions.join(', '),
    procedure.product,
    procedure.lot && `lote ${procedure.lot}`,
    procedure.dilutionMl > 0 && `diluição em ${decimal(procedure.dilutionMl)} ml`,
    procedure.dilutionDate && `diluído em ${fmtSmart(procedure.dilutionDate)}`,
    procedure.expiry && `validade ${fmtSmart(procedure.expiry)}`,
    procedure.units > 0 && `${procedure.units} UI`,
    procedure.quantityMl > 0 && `${decimal(procedure.quantityMl)} ml`,
    procedure.packageTotal > 1 && `pacote: sessão ${procedure.packageSession} de ${procedure.packageTotal}`,
    procedure.complaint,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Prontuário do paciente: linha do tempo com fotos e mapas, cadastro, anamnese e procedimentos. */
export default function PatientScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data, dispatch } = useStore();
  const [params, setParams] = useSearchParams();
  const initialTab = params.get('aba') as TabId | null;
  const [tab, setTab] = useState<TabId>(initialTab && TABS.some((t) => t.id === initialTab) ? initialTab : 'timeline');
  const [importOpen, setImportOpen] = useState(false);
  // "?editar=1" reabre o cadastro (por exemplo, ao continuar um rascunho pela tela Início).
  const [editOpen, setEditOpen] = useState(params.get('editar') === '1');
  /** Endereço do atendimento que abriu a anamnese, para voltar a ele depois de salvar. */
  const backTo = params.get('voltar');
  const patient = patientById(data, id);

  if (!patient) {
    return (
      <>
        <Link className="back-link" to="/pacientes">
          <Icon name="arrowLeft" size={16} />
          Pacientes
        </Link>
        <EmptyState icon="alert" title="Paciente não encontrado" />
      </>
    );
  }

  const procedures = proceduresFor(data, patient.id);
  const entries = timeline(data, patient);
  const pendingTotal = procedures
    .filter((p) => !p.historic && p.payment.status === 'pending')
    .reduce((sum, p) => sum + p.payment.amount - p.payment.downPayment, 0);
  const years = age(patient.birthDate);

  return (
    <>
      <Link className="back-link" to="/pacientes">
        <Icon name="arrowLeft" size={16} />
        Pacientes
      </Link>

      <header className="patient-head">
        <Avatar name={patient.name} size={64} />
        <div className="grow">
          <h1 className="patient-name display">{patient.name}</h1>
          <div className="patient-meta">
            {years !== null && <span>{years} anos</span>}
            {patient.maritalStatus && <span>{MARITAL_LABELS[patient.maritalStatus]}</span>}
            {patient.whatsapp && (
              <a href={waLink(patient.whatsapp)} target="_blank" rel="noreferrer">
                {patient.whatsapp}
              </a>
            )}
            {patient.origin === 'paper' && <Badge tone="neutral">Lançado de ficha de papel</Badge>}
            {patient.status === 'inactive' && <Badge tone="neutral">Inativo</Badge>}
            {pendingTotal > 0 && <Badge tone="amber">Saldo em aberto: {fmtBRL(pendingTotal)}</Badge>}
            {anamneseHighlights(patient.anamnese).length > 0 && (
              <Badge tone="amber">
                Anamnese: {anamneseHighlights(patient.anamnese).length}{' '}
                {anamneseHighlights(patient.anamnese).length === 1 ? 'resposta a observar' : 'respostas a observar'}
              </Badge>
            )}
          </div>
        </div>
        <div className="patient-actions">
          <Button variant="ghost" icon="clipboard" onClick={() => setEditOpen(true)}>
            Editar cadastro
          </Button>
          <Button variant="secondary" icon="upload" onClick={() => setImportOpen(true)}>
            Importar foto
          </Button>
          <Button icon="plus" onClick={() => navigate(`/pacientes/${patient.id}/procedimento`)}>
            {hasDraft(`procedure:${patient.id}:avulso`) ? 'Continuar atendimento' : 'Iniciar atendimento'}
          </Button>
        </div>
      </header>

      <PendingPaymentsCard procedures={procedures} />

      <Card>
        <div className="auth-row">
          <div className="grow">
            <div className="field-label">Autorização de uso de imagem</div>
            <div className="small muted">Autorização de imagem do termo de consentimento: uso para fins educativos e de divulgação profissional.</div>
          </div>
          <Segmented<ImageAuthorization>
            ariaLabel="Autorização de uso de imagem"
            options={[
              { value: 'study', label: 'Não autoriza' },
              { value: 'public', label: 'Autoriza' },
            ]}
            value={patient.imageAuthorization}
            onChange={(value) => dispatch({ type: 'UPDATE_PATIENT', id: patient.id, patch: { imageAuthorization: value } })}
          />
        </div>
        <div className="auth-row">
          <span className="small muted">Cadastro</span>
          <div className="hstack">
            <Badge tone={patient.status === 'active' ? 'green' : 'neutral'}>{patient.status === 'active' ? 'Ativo' : 'Inativo'}</Badge>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                dispatch({
                  type: 'UPDATE_PATIENT',
                  id: patient.id,
                  patch: { status: patient.status === 'active' ? 'inactive' : 'active' },
                })
              }
            >
              {patient.status === 'active' ? 'Marcar como inativo' : 'Marcar como ativo'}
            </Button>
          </div>
        </div>
      </Card>

      <div className="toolbar" style={{ marginTop: 16 }}>
        <Tabs<TabId> tabs={TABS} value={tab} onChange={setTab} />
        {tab === 'timeline' && entries.some(hasPhoto) && (
          <>
            <div className="grow" />
            <Button size="sm" variant="secondary" icon="eye" onClick={() => navigate(`/pacientes/${patient.id}/comparar`)}>
              Comparar antes e depois
            </Button>
          </>
        )}
      </div>

      {tab === 'timeline' && <TimelineTab entries={entries} patientId={patient.id} />}
      {tab === 'record' && <RecordTab patient={patient} />}
      {tab === 'anamnese' && (
        <AnamneseTab
          patientId={patient.id}
          patientName={patient.name}
          anamnese={patient.anamnese}
          backTo={backTo}
          onSaved={() => {
            if (backTo) navigate(backTo, { replace: true });
          }}
        />
      )}
      {tab === 'procedures' && <ProceduresTab procedures={procedures} />}

      <ImportPhotoSheet open={importOpen} onClose={() => setImportOpen(false)} patientId={patient.id} />
      <PatientSheet
        open={editOpen}
        onClose={() => {
          setEditOpen(false);
          if (params.has('editar')) {
            params.delete('editar');
            setParams(params, { replace: true });
          }
        }}
        patient={patient}
      />
    </>
  );
}

/* ---------- Linha do tempo ---------- */

function TimelineTab({ entries, patientId }: { entries: TimelineEntry[]; patientId: string }) {
  const navigate = useNavigate();
  if (entries.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="clock"
          title="Nenhum registro ainda"
          text="Registre um procedimento ou importe uma foto antiga para começar a linha do tempo."
        />
      </Card>
    );
  }
  return (
    <div className="timeline">
      {entries.map((entry) => (
        <TimelineItem
          key={entry.kind === 'procedure' ? `p-${entry.procedure.id}` : `f-${entry.photo.id}`}
          entry={entry}
          onCompare={() => navigate(`/pacientes/${patientId}/comparar`)}
        />
      ))}
    </div>
  );
}

function TimelineItem({ entry, onCompare }: { entry: TimelineEntry; onCompare: () => void }) {
  const procedure = entry.kind === 'procedure' ? entry.procedure : undefined;
  const photos = entry.kind === 'procedure' ? entry.procedure.photos : [entry.photo];
  const [day, ...rest] = fmtSmart(entry.date).split(' ');
  const details = procedure ? procedureDetails(procedure) : '';
  const pointsTotal = procedure ? procedure.points.reduce((sum, point) => sum + (point.units || 0), 0) : 0;

  return (
    <div className="tl-item">
      <div className="tl-date">
        <b>{day}</b>
        <span>{rest.join(' ')}</span>
      </div>
      <div className="card tl-card">
        <div className="tl-head">
          <span className="tl-title">{procedure ? procedure.name : 'Foto importada'}</span>
          {procedure && procedure.packageTotal > 1 && <Badge tone="bronze">Sessão {procedure.packageSession} de {procedure.packageTotal}</Badge>}
          {procedure &&
            (procedure.historic ? (
              <Badge tone="neutral">Histórico</Badge>
            ) : procedure.payment.amount > 0 ? (
              <PaymentBadge method={procedure.payment.method} status={procedure.payment.status} settledAt={procedure.payment.settledAt} />
            ) : (
              <Badge tone="outline">Sem cobrança nesta sessão</Badge>
            ))}
        </div>
        {details && <p className="tl-sub">{details}</p>}
        {procedure && procedure.notes && <p className="tl-sub">Observação: {procedure.notes}</p>}
        {procedure && procedure.points.length > 0 && (
          <div className="map-read">
            <ApplicationMap points={procedure.points} />
            <div className="grow">
              <div className="field-label">Pontos de aplicação</div>
              <ol className="point-list-read">
                {procedure.points.map((point, index) => (
                  <li key={point.id}>
                    Ponto {index + 1}: <strong>{point.units} UI</strong>
                  </li>
                ))}
              </ol>
              <p className="small muted">Total: {pointsTotal} UI</p>
            </div>
          </div>
        )}
        {photos.length > 0 && (
          <div className="photo-row">
            {photos.map((photo) => (
              <button key={photo.id} type="button" className="photo" onClick={onCompare} aria-label="Comparar antes e depois">
                <PhotoImg src={photo.src} alt="" />
              </button>
            ))}
          </div>
        )}
        {procedure && !procedure.historic && procedure.payment.amount > 0 && (
          <div className="tl-actions">
            <span className="small muted">{fmtBRL(procedure.payment.amount)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Pagamento pendente ---------- */

/** Formas aceitas para quitar o saldo (a duplicata é a própria pendência). */
const SETTLE_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'pix', label: 'Pix' },
  { value: 'cash', label: 'Dinheiro' },
  { value: 'debit', label: 'Débito' },
  { value: 'credit', label: 'Crédito' },
];

function dueText(due: string): string {
  const n = diffDays(todayKey(), due);
  if (n < 0) return `venceu há ${-n} ${n === -1 ? 'dia' : 'dias'} (${fmtSmart(due)})`;
  if (n === 0) return 'vence hoje';
  if (n === 1) return 'vence amanhã';
  return `vence em ${fmtSmart(due)}`;
}

/** Saldos em aberto do paciente, cada um com o botão "Pagamento realizado". */
function PendingPaymentsCard({ procedures }: { procedures: Procedure[] }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [settling, setSettling] = useState<Procedure | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('pix');
  const [date, setDate] = useState(todayKey());
  const pending = procedures.filter((p) => !p.historic && p.payment.status === 'pending');
  if (pending.length === 0) return null;

  const balanceOf = (p: Procedure) => p.payment.amount - p.payment.downPayment;
  const open = (p: Procedure) => {
    setMethod('pix');
    setDate(todayKey());
    setSettling(p);
  };
  const confirm = () => {
    if (!settling) return;
    dispatch({ type: 'SETTLE_PAYMENT', id: settling.id, date: date || todayKey(), method });
    toast(`Pagamento de ${fmtBRL(balanceOf(settling))} registrado.`);
    setSettling(null);
  };

  return (
    <>
      <Card className="pending-pay">
        <div className="card-head">
          <h2 className="card-title">Pagamento pendente</h2>
          <Badge tone="amber">{fmtBRL(pending.reduce((sum, p) => sum + balanceOf(p), 0))}</Badge>
        </div>
        <div className="list">
          {pending.map((p) => (
            <div key={p.id} className="row pending-pay-row">
              <div className="row-lead">
                <Icon name="wallet" size={20} />
              </div>
              <div className="row-main">
                <div className="row-title">
                  {fmtBRL(balanceOf(p))} · {p.name}
                </div>
                <div className="row-sub">
                  {fmtSmart(p.date)} · {PAYMENT_LABELS[p.payment.method]}
                  {p.payment.downPayment > 0 && ` · total ${fmtBRL(p.payment.amount)}, entrada ${fmtBRL(p.payment.downPayment)}`}
                  {' · '}
                  {dueText(addDays(p.date, 15))}
                </div>
              </div>
              <div className="row-trail">
                <Button size="sm" icon="check" onClick={() => open(p)}>
                  Pagamento realizado
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Sheet
        open={settling !== null}
        onClose={() => setSettling(null)}
        title="Confirmar pagamento"
        subtitle={settling ? `${settling.name} de ${fmtSmart(settling.date)} · saldo de ${fmtBRL(balanceOf(settling))}` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setSettling(null)}>
              Cancelar
            </Button>
            <Button icon="check" onClick={confirm}>
              Confirmar pagamento
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Forma de pagamento">
            <Segmented<PaymentMethod> ariaLabel="Forma de pagamento" options={SETTLE_METHODS} value={method} onChange={setMethod} />
          </Field>
          <Field label="Data do pagamento">
            <input className="input" type="date" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
      </Sheet>
    </>
  );
}

/* ---------- Cadastro ---------- */

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="kv">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function RecordTab({ patient }: { patient: Patient }) {
  const address = patient.address ?? EMPTY_ADDRESS;
  const years = age(patient.birthDate);
  const fullAddress = [
    address.street && `${address.street}${address.number ? `, ${address.number}` : ''}`,
    address.complement,
    address.district,
    address.city && `${address.city}${address.state ? ` (${address.state})` : ''}`,
    address.cep && `CEP ${address.cep}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="data-grid">
      <Card className="data-card">
        <h2 className="card-title">Dados pessoais</h2>
        <dl>
          <Row
            label="Nascimento"
            value={patient.birthDate ? `${fmtSmart(patient.birthDate)}${years !== null ? ` · ${years} anos` : ''}` : 'Não informado'}
          />
          <Row label="Estado civil" value={patient.maritalStatus ? MARITAL_LABELS[patient.maritalStatus] : 'Não informado'} />
          <Row label="Profissão" value={patient.occupation || 'Não informado'} />
        </dl>
      </Card>
      <Card className="data-card">
        <h2 className="card-title">Documentos</h2>
        <dl>
          <Row label="CPF" value={patient.cpf || 'Não informado'} />
          <Row label="RG" value={patient.rg || 'Não informado'} />
        </dl>
      </Card>
      <Card className="data-card">
        <h2 className="card-title">Contato</h2>
        <dl>
          <Row
            label="WhatsApp"
            value={patient.whatsapp ? <a href={waLink(patient.whatsapp)} target="_blank" rel="noreferrer">{patient.whatsapp}</a> : 'Não informado'}
          />
          <Row label="Outro telefone" value={patient.phone || 'Não informado'} />
          <Row label="E-mail" value={patient.email || 'Não informado'} />
        </dl>
      </Card>
      <Card className="data-card">
        <h2 className="card-title">Endereço residencial</h2>
        <dl>
          <Row label="Endereço" value={fullAddress || 'Não informado'} />
        </dl>
      </Card>
    </div>
  );
}

/* ---------- Anamnese ---------- */

function AnamneseTab({
  patientId,
  patientName,
  anamnese,
  backTo,
  onSaved,
}: {
  patientId: string;
  patientName: string;
  anamnese?: Anamnese;
  backTo: string | null;
  onSaved: () => void;
}) {
  const { dispatch } = useStore();
  const toast = useToast();
  // Rascunho salvo a cada resposta: uma ligação ou a troca de app não perdem o que já foi preenchido.
  const [form, setForm, draft] = useDraft<Anamnese>(`anamnese:${patientId}`, () => ({ ...EMPTY_ANAMNESE, ...anamnese }), {
    kind: 'anamnese',
    title: `Anamnese de ${patientName}`,
    resumeTo: `/pacientes/${patientId}?aba=anamnese${backTo ? `&voltar=${encodeURIComponent(backTo)}` : ''}`,
    patientId,
  });

  function save() {
    dispatch({ type: 'UPDATE_PATIENT', id: patientId, patch: { anamnese: { ...form, updatedAt: new Date().toISOString() } } });
    draft.clear();
    toast(backTo ? 'Anamnese salva. Voltando ao atendimento.' : 'Anamnese salva.');
    onSaved();
  }

  type TextKey = Exclude<keyof Anamnese, 'answers' | 'updatedAt'>;
  const bind = (key: TextKey) => ({
    value: form[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((current) => ({ ...current, [key]: event.target.value })),
  });
  const answer = (key: HealthQuestion | HealthCondition) => form.answers?.[key] ?? '';
  const setAnswer = (key: HealthQuestion | HealthCondition, value: YesNo) =>
    setForm((current) => ({ ...current, answers: { ...current.answers, [key]: value } }));
  const highlights = anamneseHighlights(form);

  return (
    <Card className="card-pad">
      <div className="form">
        {draft.restoredAt && (
          <div className="notice">
            <Icon name="refresh" size={18} />
            <span className="grow">Anamnese ainda não salva, recuperada de {fmtSavedAt(draft.restoredAt)}.</span>
            <button type="button" className="link" onClick={draft.discard}>
              Descartar
            </button>
          </div>
        )}
        {highlights.length > 0 && (
          <div className="notice notice-amber">
            <Icon name="alert" size={18} />
            <span>Respostas a observar: {highlights.join(' · ')}.</span>
          </div>
        )}
        <Field label="Queixa principal">
          <textarea className="textarea" style={{ minHeight: 72 }} {...bind('complaint')} placeholder="O que motivou a procura" />
        </Field>

        <h2 className="form-section-title">Histórico de saúde</h2>
        {HEALTH_QUESTIONS.map((question) => {
          const detail = question.detail as TextKey;
          const showDetail = answer(question.key) === 'yes' || (answer(question.key) === '' && !!form[detail]);
          return (
            <div key={question.key} className="yesno">
              <div className="yesno-head">
                <span className="field-label">{question.label}</span>
                <Segmented<YesNo>
                  ariaLabel={question.label}
                  options={YES_NO}
                  value={answer(question.key)}
                  onChange={(value) => setAnswer(question.key, value)}
                />
              </div>
              {showDetail && (
                <input className="input" {...bind(detail)} placeholder={question.detailLabel} autoComplete="off" aria-label={`${question.label} ${question.detailLabel}`} />
              )}
            </div>
          );
        })}

        <div className="field-label">Possui histórico de:</div>
        <div className="yesno-grid">
          {HEALTH_CONDITIONS.map((condition) => (
            <div key={condition.key} className="yesno-head">
              <span>{condition.label}</span>
              <Segmented<YesNo>
                ariaLabel={condition.label}
                options={YES_NO}
                value={answer(condition.key)}
                onChange={(value) => setAnswer(condition.key, value)}
              />
            </div>
          ))}
        </div>

        <Field label="Procedimentos estéticos já realizados">
          <textarea className="textarea" style={{ minHeight: 64 }} {...bind('previousProcedures')} placeholder="Nenhum" />
        </Field>

        <h2 className="form-section-title">Hábitos</h2>
        <div className="form-grid">
          <Field label="Alimentação">
            <textarea className="textarea" style={{ minHeight: 84 }} {...bind('diet')} placeholder="Como é a alimentação" />
          </Field>
          <div className="form">
            <Field label="Horas de sono">
              <input className="input" {...bind('sleep')} placeholder="Ex.: 7 horas por noite" autoComplete="off" />
            </Field>
            <Field label="Ingestão de água">
              <input className="input" {...bind('water')} placeholder="Ex.: 1,5 litro por dia" autoComplete="off" />
            </Field>
          </div>
        </div>
        <Field label="Observações">
          <textarea className="textarea" {...bind('notes')} />
        </Field>

        <h2 className="form-section-title">Termo de ciência</h2>
        <Field label="Data em que o termo foi assinado" hint="O termo continua no papel. A assinatura no iPad está prevista para a Fase 2.">
          <input className="input" type="date" {...bind('consentSignedAt')} />
        </Field>

        <div className="hstack wrap form-savebar">
          <Button onClick={save}>{backTo ? 'Salvar e voltar ao atendimento' : 'Salvar anamnese'}</Button>
          {form.updatedAt && <span className="small muted">Última alteração em {fmtSmart(form.updatedAt.slice(0, 10))}</span>}
        </div>
      </div>
    </Card>
  );
}

/* ---------- Procedimentos ---------- */

function ProceduresTab({ procedures }: { procedures: Procedure[] }) {
  if (procedures.length === 0) {
    return (
      <Card>
        <EmptyState icon="sparkle" title="Nenhum procedimento registrado" text="Use o botão “Registrar procedimento” para lançar o primeiro atendimento." />
      </Card>
    );
  }
  return (
    <Card>
      <div className="list">
        {procedures.map((procedure) => (
          <div className="row" key={procedure.id}>
            <div className="row-lead">
              <span className="time-lead">
                <strong>{fmtSmart(procedure.date)}</strong>
              </span>
            </div>
            <div className="row-main">
              <div className="row-title">
                {procedure.name}
                {procedure.packageTotal > 1 && ` · sessão ${procedure.packageSession} de ${procedure.packageTotal}`}
              </div>
              <div className="row-sub">{procedureDetails(procedure)}</div>
            </div>
            <div className="row-trail">
              {procedure.historic ? (
                <Badge tone="neutral">Histórico</Badge>
              ) : procedure.payment.amount > 0 ? (
                <>
                  <span className="small">{fmtBRL(procedure.payment.amount)}</span>
                  <PaymentBadge method={procedure.payment.method} status={procedure.payment.status} settledAt={procedure.payment.settledAt} />
                </>
              ) : (
                <Badge tone="outline">Sem cobrança</Badge>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ---------- Importação de fotos antigas ---------- */

function ImportPhotoSheet({ open, onClose, patientId }: { open: boolean; onClose: () => void; patientId: string }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [src, setSrc] = useState('');
  const [date, setDate] = useState(todayKey());
  const [kind, setKind] = useState<PhotoKind>('montage');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setSrc('');
      setDate(todayKey());
      setKind('montage');
      setError('');
    }
  }, [open]);

  function save() {
    if (!src) {
      setError('Escolha a foto para importar.');
      return;
    }
    if (!date) {
      setError('Informe a data a que a foto se refere.');
      return;
    }
    dispatch({ type: 'ADD_PHOTO', patientId, photo: { id: uid(), kind, date, src } });
    toast('Foto adicionada à linha do tempo.');
    onClose();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Importar foto antiga"
      subtitle="Fotos que já estão na galeria do iPad"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button onClick={save}>Adicionar à linha do tempo</Button>
        </>
      }
    >
      <div className="form">
        <PhotoSlot label="Escolher foto" src={src} onChange={(value) => setSrc(value)} onError={setError} />
        <Field label="Data da foto" hint="No caso de uma montagem de antes e depois, use a data do registro final.">
          <input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label="Tipo de foto">
          <select className="select" value={kind} onChange={(event) => setKind(event.target.value as PhotoKind)}>
            <option value="montage">Montagem com antes e depois</option>
            <option value="before">Somente o antes</option>
            <option value="after">Somente o depois</option>
          </select>
        </Field>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
