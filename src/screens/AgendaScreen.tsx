import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Field, IconButton, ListRow, PageHeader, Sheet, useToast } from '../components/ui';
import { StatusBadge, TypeBadge } from '../components/domain';
import { Icon } from '../components/icons';
import { ClosePackageSheet } from '../components/ClosePackageSheet';
import { useStore } from '../lib/store';
import { fmtSavedAt, hasDraft, useDraft } from '../lib/drafts';
import { useMediaQuery } from '../lib/useMediaQuery';
import { APPOINTMENT_LABELS, STATUS_LABELS, uid } from '../lib/procedures';
import {
  addDays,
  fmtBRL,
  fmtFull,
  fmtSmart,
  fmtWeekRange,
  fromKey,
  startOfWeek,
  todayKey,
  waLink,
  weekDays,
  weekdayIndex,
  WEEKDAYS_SHORT,
} from '../lib/dates';
import { appointmentById, appointmentsOn, openPackages, patientById, type PackageInfo } from '../lib/selectors';
import type { Appointment, AppointmentStatus, AppointmentType } from '../lib/types';

interface AppointmentPreset {
  patientId: string;
  type: AppointmentType;
  notes: string;
}

type SheetState = null | { kind: 'view'; id: string } | { kind: 'new'; preset?: AppointmentPreset };

/**
 * Agenda semanal (RF05), com os avisos de pacotes em andamento:
 * enquanto houver sessões por fazer, o paciente aparece aqui até a próxima sessão ser agendada.
 */
export default function AgendaScreen() {
  const { data } = useStore();
  const [weekStart, setWeekStart] = useState(startOfWeek(todayKey()));
  const [day, setDay] = useState(todayKey());
  const [params, setParams] = useSearchParams();
  // "?novo=1" abre o novo agendamento (atalho da barra inferior e retomada de rascunho).
  const [open, setOpen] = useState<SheetState>(() =>
    params.get('novo') === '1' ? { kind: 'new', preset: params.get('paciente') ? { patientId: params.get('paciente')!, type: 'procedure', notes: params.get('obs') ?? '' } : undefined } : null,
  );
  const [closing, setClosing] = useState<PackageInfo | null>(null);
  const isPhone = useMediaQuery('(max-width: 699px)');
  const today = todayKey();
  const days = weekDays(weekStart);
  const packages = openPackages(data);
  const nameOf = (id: string) => data.patients.find((p) => p.id === id)?.name ?? 'Paciente';

  function shiftWeek(delta: number) {
    const next = addDays(weekStart, 7 * delta);
    setWeekStart(next);
    setDay(next);
  }

  // Atalho "Novo" usado com a agenda já aberta.
  useEffect(() => {
    if (params.get('novo') === '1') setOpen((current) => current ?? { kind: 'new' });
  }, [params]);

  function closeSheet() {
    setOpen(null);
    if (params.has('novo')) setParams({}, { replace: true });
  }

  function goToday() {
    setWeekStart(startOfWeek(today));
    setDay(today);
  }

  const packagesCard = packages.length > 0 && (
        <Card className="packages">
          <div className="card-head">
            <h2 className="card-title">Pacotes em andamento</h2>
            <span className="small muted">Avisos de sessões a agendar</span>
          </div>
          <div className="list">
            {packages.map((item) => (
              <PackageRow
                key={item.procedure.id}
                item={item}
                onSchedule={() =>
                  setOpen({
                    kind: 'new',
                    preset: { patientId: item.patient.id, type: 'procedure', notes: `Sessão ${item.nextSession} de ${item.total} do pacote` },
                  })
                }
                onCloseRequest={() => setClosing(item)}
              />
            ))}
          </div>
        </Card>
      );

  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle={isPhone ? fmtFull(day) : `Semana de ${fmtWeekRange(weekStart)}`}
        actions={
          <Button icon="plus" onClick={() => setOpen({ kind: 'new' })}>
            Novo agendamento
          </Button>
        }
      />

      {!isPhone && packagesCard}

      <div className="toolbar">
        <IconButton label="Semana anterior" icon="chevronLeft" onClick={() => shiftWeek(-1)} />
        {isPhone ? (
          <div className="chips grow">
            {!days.includes(today) && (
              <button type="button" className="chip" onClick={goToday}>
                Hoje
              </button>
            )}
            {days.map((key) => (
              <button
                key={key}
                type="button"
                className={`chip ${key === day ? 'active' : ''}`}
                onClick={() => setDay(key)}
              >
                {WEEKDAYS_SHORT[weekdayIndex(key)]} {fromKey(key).getDate()}
              </button>
            ))}
          </div>
        ) : (
          <>
            <strong>{fmtWeekRange(weekStart)}</strong>
            <Button size="sm" variant="secondary" onClick={goToday}>
              Hoje
            </Button>
          </>
        )}
        <IconButton label="Próxima semana" icon="chevronRight" onClick={() => shiftWeek(1)} />
      </div>

      {!isPhone && (
        <div className="week-grid">
          {days.map((key) => (
            <div key={key} className={`day-col ${key === today ? 'today' : ''}`}>
              <div className="day-head">
                <div className="day-dow">{WEEKDAYS_SHORT[weekdayIndex(key)]}</div>
                <div className="day-num">{fromKey(key).getDate()}</div>
              </div>
              <div className="day-list">
                {appointmentsOn(data, key).map((appointment) => (
                  <button
                    key={appointment.id}
                    type="button"
                    className={`appt type-${appointment.type} ${appointment.status}`}
                    onClick={() => setOpen({ kind: 'view', id: appointment.id })}
                  >
                    <div className="appt-time">{appointment.time}</div>
                    <div className="appt-name">{nameOf(appointment.patientId)}</div>
                    <div className="appt-type">
                      {appointment.notes && appointment.notes.startsWith('Sessão')
                        ? appointment.notes.replace(' do pacote', '')
                        : APPOINTMENT_LABELS[appointment.type]}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {isPhone && (
        <Card>
          {appointmentsOn(data, day).length > 0 ? (
            <div className="list">
              {appointmentsOn(data, day).map((appointment) => (
                <ListRow
                  key={appointment.id}
                  onClick={() => setOpen({ kind: 'view', id: appointment.id })}
                  leading={
                    <span className="time-lead">
                      <strong>{appointment.time}</strong>
                    </span>
                  }
                  title={nameOf(appointment.patientId)}
                  subtitle={appointment.status === 'scheduled' ? APPOINTMENT_LABELS[appointment.type] : STATUS_LABELS[appointment.status]}
                  trailing={<TypeBadge type={appointment.type} />}
                />
              ))}
            </div>
          ) : (
            <EmptyState icon="calendar" title="Nenhum atendimento neste dia" />
          )}
        </Card>
      )}

      {isPhone && packagesCard && <div style={{ marginTop: 16 }}>{packagesCard}</div>}

      <AppointmentSheet id={open?.kind === 'view' ? open.id : undefined} onClose={closeSheet} />
      <ClosePackageSheet item={closing} onClose={() => setClosing(null)} />
      <NewAppointmentSheet open={open?.kind === 'new'} preset={open?.kind === 'new' ? open.preset : undefined} defaultDate={day} onClose={closeSheet} />
    </>
  );
}

function PackageRow({ item, onSchedule, onCloseRequest }: { item: PackageInfo; onSchedule: () => void; onCloseRequest: () => void }) {
  const next = item.nextAppointment;
  return (
    <div className="row">
      <div className="row-lead">
        <Icon name="clock" size={20} />
      </div>
      <div className="row-main">
        <div className="row-title">
          {item.patient.name} · {item.name}
        </div>
        <div className="row-sub">
          {next
            ? `Sessão ${item.nextSession} de ${item.total} agendada para ${fmtSmart(next.date)} às ${next.time}`
            : `Sessão ${item.nextSession} de ${item.total} ainda sem data · ${item.remaining} ${item.remaining === 1 ? 'sessão restante' : 'sessões restantes'}`}
        </div>
      </div>
      <div className="row-trail">
        {next ? (
          <Badge tone="green">Na agenda</Badge>
        ) : (
          <Button size="sm" onClick={onSchedule}>
            Agendar sessão {item.nextSession}
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={onCloseRequest}>
          Encerrar
        </Button>
      </div>
    </div>
  );
}

function AppointmentSheet({ id, onClose }: { id?: string; onClose: () => void }) {
  const { data, dispatch } = useStore();
  const toast = useToast();
  const appointment = appointmentById(data, id);
  const patient = patientById(data, appointment?.patientId);
  const procedure = data.procedures.find((p) => p.id === appointment?.procedureId);
  const balance =
    procedure && !procedure.historic && procedure.payment.status === 'pending'
      ? procedure.payment.amount - procedure.payment.downPayment
      : 0;

  function setStatus(status: AppointmentStatus) {
    if (!appointment) return;
    dispatch({ type: 'SET_APPOINTMENT_STATUS', id: appointment.id, status });
    toast(
      status === 'done'
        ? 'Atendimento marcado como realizado.'
        : status === 'no_show'
          ? 'Registrado que o paciente não compareceu.'
          : status === 'cancelled'
            ? 'Agendamento cancelado.'
            : 'Agendamento reativado.',
    );
    onClose();
  }

  return (
    <Sheet
      open={!!appointment}
      onClose={onClose}
      title={appointment ? fmtFull(appointment.date) : ''}
      subtitle={appointment ? `${appointment.time} · ${APPOINTMENT_LABELS[appointment.type]}` : undefined}
      footer={
        appointment?.status === 'scheduled' ? (
          <>
            <Button variant="danger" onClick={() => setStatus('cancelled')}>
              Cancelar
            </Button>
            <Button variant="secondary" onClick={() => setStatus('no_show')}>
              Não compareceu
            </Button>
            {/* O caminho principal é "Iniciar atendimento", que registra o procedimento e já marca como realizado. */}
            <Button variant="ghost" onClick={() => setStatus('done')}>
              Só marcar realizado
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={() => setStatus('scheduled')}>
            Voltar para agendado
          </Button>
        )
      }
    >
      {appointment && (
        <dl style={{ margin: 0 }}>
          <div className="kv">
            <dt>Paciente</dt>
            <dd>{patient?.name}</dd>
          </div>
          <div className="kv">
            <dt>Situação</dt>
            <dd>
              <StatusBadge status={appointment.status} />
            </dd>
          </div>
          {procedure && (
            <div className="kv">
              <dt>Procedimento</dt>
              <dd>{procedure.name}</dd>
            </div>
          )}
          {balance > 0 && (
            <div className="kv">
              <dt>Saldo em aberto</dt>
              <dd>{fmtBRL(balance)}</dd>
            </div>
          )}
          {appointment.notes && (
            <div className="kv">
              <dt>Observação</dt>
              <dd>{appointment.notes}</dd>
            </div>
          )}
        </dl>
      )}
      {patient && appointment && appointment.status === 'scheduled' && (
        <Link
          className="btn btn-primary btn-lg btn-full"
          to={`/pacientes/${patient.id}/procedimento?agendamento=${appointment.id}`}
          onClick={onClose}
        >
          <Icon name="check" size={18} />
          {hasDraft(`procedure:${patient.id}:${appointment.id}`) ? 'Continuar atendimento' : 'Iniciar atendimento'}
        </Link>
      )}
      {patient && (
        <div className="hstack wrap">
          <Link className="btn btn-secondary grow" to={`/pacientes/${patient.id}`}>
            Abrir prontuário
          </Link>
          {patient.whatsapp && (
            <a
              className="btn btn-secondary"
              style={{ background: 'var(--green-soft)', borderColor: 'transparent', color: 'var(--green)' }}
              href={waLink(patient.whatsapp)}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="chat" size={18} />
              WhatsApp
            </a>
          )}
        </div>
      )}
    </Sheet>
  );
}

function NewAppointmentSheet({
  open,
  defaultDate,
  preset,
  onClose,
}: {
  open: boolean;
  defaultDate: string;
  preset?: AppointmentPreset;
  onClose: () => void;
}) {
  const { data, dispatch } = useStore();
  const toast = useToast();
  // Rascunho salvo a cada campo, para não perder o agendamento numa ligação ou troca de app.
  const [form, setForm, draft] = useDraft(
    open ? `appointment:new:${preset?.patientId ?? 'livre'}` : null,
    () => ({
      patientId: preset?.patientId ?? '',
      date: defaultDate,
      time: '14:00',
      type: (preset?.type ?? 'evaluation') as AppointmentType,
      notes: preset?.notes ?? '',
    }),
    {
      kind: 'appointment',
      title: 'Novo agendamento',
      resumeTo: preset
        ? `/agenda?novo=1&paciente=${preset.patientId}&obs=${encodeURIComponent(preset.notes)}`
        : '/agenda?novo=1',
      patientId: preset?.patientId,
    },
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) setError('');
  }, [open]);

  function save() {
    if (!form.patientId) {
      setError('Escolha o paciente.');
      return;
    }
    if (!form.date || !form.time) {
      setError('Informe data e horário.');
      return;
    }
    const appointment: Appointment = {
      id: uid(),
      patientId: form.patientId,
      date: form.date,
      time: form.time,
      type: form.type,
      status: 'scheduled',
      notes: form.notes.trim(),
    };
    dispatch({ type: 'ADD_APPOINTMENT', appointment });
    draft.clear();
    toast(`Agendamento incluído em ${fmtFull(appointment.date)}.`);
    onClose();
  }

  const patients = data.patients.filter((p) => p.status === 'active');

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Novo agendamento"
      subtitle="Avaliação, procedimento ou retorno"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button onClick={save}>Agendar</Button>
        </>
      }
    >
      <div className="form">
        {draft.restoredAt && (
          <div className="notice">
            <Icon name="refresh" size={18} />
            <span className="grow">Agendamento ainda não salvo, recuperado de {fmtSavedAt(draft.restoredAt)}.</span>
            <button type="button" className="link" onClick={draft.discard}>
              Descartar
            </button>
          </div>
        )}
        <Field label="Paciente">
          <select className="select" value={form.patientId} onChange={(event) => setForm({ ...form, patientId: event.target.value })}>
            <option value="">Selecione</option>
            {patients.map((patient) => (
              <option key={patient.id} value={patient.id}>
                {patient.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="form-grid">
          <Field label="Data">
            <input className="input" type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
          </Field>
          <Field label="Horário">
            <input className="input" type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} />
          </Field>
        </div>
        <Field label="Tipo de atendimento">
          <select
            className="select"
            value={form.type}
            onChange={(event) => setForm({ ...form, type: event.target.value as AppointmentType })}
          >
            <option value="evaluation">Avaliação</option>
            <option value="procedure">Procedimento</option>
            <option value="return">Retorno</option>
          </select>
        </Field>
        <Field label="Observação">
          <textarea
            className="textarea"
            style={{ minHeight: 72 }}
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
            placeholder="Opcional"
          />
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
