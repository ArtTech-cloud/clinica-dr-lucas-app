import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Avatar, Badge, Button, Card, EmptyState, Field, Segmented, Sheet, Tabs, useToast } from '../components/ui';
import { Icon } from '../components/icons';
import { PaymentBadge } from '../components/domain';
import { PhotoSlot } from '../components/PhotoSlot';
import { useStore } from '../lib/store';
import { age, fmtBRL, fmtSmart, todayKey, waLink } from '../lib/dates';
import { kindLabel, uid } from '../lib/procedures';
import { patientById, proceduresFor, timeline, type TimelineEntry } from '../lib/selectors';
import type { Anamnese, ImageAuthorization, PhotoKind } from '../lib/types';

type TabId = 'timeline' | 'anamnese' | 'procedures';

const TABS: { id: TabId; label: string }[] = [
  { id: 'timeline', label: 'Linha do tempo' },
  { id: 'anamnese', label: 'Anamnese' },
  { id: 'procedures', label: 'Procedimentos' },
];

const EMPTY_ANAMNESE: Anamnese = { complaint: '', allergies: '', medications: '', history: '', notes: '' };

/** Indica se o registro da linha do tempo tem foto. */
const hasPhoto = (entry: TimelineEntry) => (entry.kind === 'photo' ? true : entry.procedure.photos.length > 0);

/** Prontuário do paciente: linha do tempo com fotos, anamnese e procedimentos (RF02 e RF03). */
export default function PatientScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data, dispatch } = useStore();
  const [tab, setTab] = useState<TabId>('timeline');
  const [importOpen, setImportOpen] = useState(false);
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
            {patient.whatsapp && (
              <a href={waLink(patient.whatsapp)} target="_blank" rel="noreferrer">
                {patient.whatsapp}
              </a>
            )}
            {patient.origin === 'paper' && <Badge tone="neutral">Lançado de ficha de papel</Badge>}
            {patient.status === 'inactive' && <Badge tone="neutral">Inativo</Badge>}
            {pendingTotal > 0 && <Badge tone="amber">Saldo em aberto: {fmtBRL(pendingTotal)}</Badge>}
          </div>
        </div>
        <div className="patient-actions">
          <Button variant="secondary" icon="upload" onClick={() => setImportOpen(true)}>
            Importar foto
          </Button>
          <Button icon="plus" onClick={() => navigate(`/pacientes/${patient.id}/procedimento`)}>
            Registrar procedimento
          </Button>
        </div>
      </header>

      <Card>
        <div className="auth-row">
          <div className="grow">
            <div className="field-label">Autorização de uso de imagem</div>
            <div className="small muted">Conforme o termo assinado pelo paciente.</div>
          </div>
          <Segmented<ImageAuthorization>
            ariaLabel="Autorização de uso de imagem"
            options={[
              { value: 'study', label: 'Somente uso interno' },
              { value: 'public', label: 'Pode publicar' },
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
                dispatch({ type: 'UPDATE_PATIENT', id: patient.id, patch: { status: patient.status === 'active' ? 'inactive' : 'active' } })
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
      {tab === 'anamnese' && <AnamneseTab patientId={patient.id} anamnese={patient.anamnese} />}
      {tab === 'procedures' && <ProceduresTab procedures={procedures} />}

      <ImportPhotoSheet open={importOpen} onClose={() => setImportOpen(false)} patientId={patient.id} />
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
        <TimelineItem key={entry.kind === 'procedure' ? `p-${entry.procedure.id}` : `f-${entry.photo.id}`} entry={entry} onCompare={() => navigate(`/pacientes/${patientId}/comparar`)} />
      ))}
    </div>
  );
}

function TimelineItem({ entry, onCompare }: { entry: TimelineEntry; onCompare: () => void }) {
  const photos = entry.kind === 'procedure' ? entry.procedure.photos : [entry.photo];
  const [day, ...rest] = fmtSmart(entry.date).split(' ');
  const procedure = entry.kind === 'procedure' ? entry.procedure : undefined;

  return (
    <div className="tl-item">
      <div className="tl-date">
        <b>{day}</b>
        <span>{rest.join(' ')}</span>
      </div>
      <div className="card tl-card">
        <div className="tl-head">
          <span className="tl-title">{procedure ? kindLabel(procedure.kind, procedure.kindLabel) : 'Foto importada'}</span>
          {procedure && (procedure.historic ? <Badge tone="neutral">Histórico</Badge> : <PaymentBadge method={procedure.payment.method} status={procedure.payment.status} />)}
        </div>
        {procedure && (
          <p className="tl-sub">
            {[procedure.product, procedure.quantityMl ? `${procedure.quantityMl} ml` : '', procedure.complaint].filter(Boolean).join(' · ')}
          </p>
        )}
        {photos.length > 0 && (
          <div className="photo-row">
            {photos.map((photo) => (
              <button key={photo.id} type="button" className="photo" onClick={onCompare} aria-label="Comparar antes e depois">
                <img src={photo.src} alt="" />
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

/* ---------- Anamnese ---------- */

function AnamneseTab({ patientId, anamnese }: { patientId: string; anamnese?: Anamnese }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [form, setForm] = useState<Anamnese>({ ...EMPTY_ANAMNESE, ...anamnese });

  useEffect(() => {
    setForm({ ...EMPTY_ANAMNESE, ...anamnese });
  }, [anamnese]);

  function save() {
    dispatch({ type: 'UPDATE_PATIENT', id: patientId, patch: { anamnese: { ...form, updatedAt: new Date().toISOString() } } });
    toast('Anamnese salva.');
  }

  const set = (key: keyof Anamnese, value: string) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <Card className="card-pad">
      <div className="form">
        <div className="notice">
          <Icon name="alert" size={18} />
          <span>Campos provisórios. A lista final acompanha o formulário de avaliação impresso usado na clínica.</span>
        </div>
        <Field label="Queixa principal">
          <textarea className="textarea" value={form.complaint} onChange={(event) => set('complaint', event.target.value)} placeholder="O que motivou a procura" />
        </Field>
        <div className="form-grid">
          <Field label="Alergias">
            <textarea className="textarea" style={{ minHeight: 76 }} value={form.allergies} onChange={(event) => set('allergies', event.target.value)} placeholder="Nenhuma informada" />
          </Field>
          <Field label="Medicamentos em uso">
            <textarea className="textarea" style={{ minHeight: 76 }} value={form.medications} onChange={(event) => set('medications', event.target.value)} placeholder="Nenhum informado" />
          </Field>
        </div>
        <Field label="Histórico e procedimentos anteriores">
          <textarea className="textarea" value={form.history} onChange={(event) => set('history', event.target.value)} />
        </Field>
        <Field label="Observações">
          <textarea className="textarea" value={form.notes} onChange={(event) => set('notes', event.target.value)} />
        </Field>
        <div className="hstack">
          <Button onClick={save}>Salvar anamnese</Button>
          {form.updatedAt && <span className="small muted">Última alteração em {fmtSmart(form.updatedAt.slice(0, 10))}</span>}
        </div>
      </div>
    </Card>
  );
}

/* ---------- Procedimentos ---------- */

function ProceduresTab({ procedures }: { procedures: ReturnType<typeof proceduresFor> }) {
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
                {kindLabel(procedure.kind, procedure.kindLabel)}
                {procedure.quantityMl > 0 && ` · ${procedure.quantityMl} ml`}
              </div>
              <div className="row-sub">{[procedure.product, procedure.complaint].filter(Boolean).join(' · ')}</div>
            </div>
            <div className="row-trail">
              {procedure.historic ? (
                <Badge tone="neutral">Histórico</Badge>
              ) : (
                <>
                  <span className="small">{fmtBRL(procedure.payment.amount)}</span>
                  <PaymentBadge method={procedure.payment.method} status={procedure.payment.status} />
                </>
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
        <PhotoSlot label="Escolher foto" src={src} onChange={(value) => { setSrc(value); setError(''); }} onError={setError} />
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
