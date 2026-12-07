import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, EmptyState, Field, IconButton, ListRow, PageHeader, Sheet, useToast } from '../components/ui';
import { StatusBadge, TypeBadge } from '../components/domain';
import { Icon } from '../components/icons';
import { useStore } from '../lib/store';
import { useMediaQuery } from '../lib/useMediaQuery';
import { APPOINTMENT_LABELS, STATUS_LABELS, uid } from '../lib/procedures';
import { addDays, fmtBRL, fmtFull, fmtWeekRange, fromKey, startOfWeek, todayKey, waLink, weekDays, weekdayIndex, WEEKDAYS_SHORT } from '../lib/dates';
import { appointmentById, appointmentsOn, patientById } from '../lib/selectors';
import type { Appointment, AppointmentStatus, AppointmentType } from '../lib/types';

/** Agenda semanal (RF05): lista por dia, sem duração fixa nem horário comercial. */
export default function AgendaScreen() {
  const { data } = useStore();
  const [weekStart, setWeekStart] = useState(startOfWeek(todayKey()));
  const [day, setDay] = useState(todayKey());
  const [open, setOpen] = useState<null | 'new' | string>(null);
  const isPhone = useMediaQuery('(max-width: 699px)');
  const today = todayKey();
  const days = weekDays(weekStart);
  const nameOf = (id: string) => data.patients.find((p) => p.id === id)?.name ?? 'Paciente';

  function shiftWeek(delta: number) {
    const next = addDays(weekStart, 7 * delta);
    setWeekStart(next);
    setDay(next);
  }

  function goToday() {
    setWeekStart(startOfWeek(today));
    setDay(today);
  }

  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle={isPhone ? fmtFull(day) : `Semana de ${fmtWeekRange(weekStart)}`}
        actions={
          <Button icon="plus" onClick={() => setOpen('new')}>
            Novo agendamento
          </Button>
        }
      />

      <div className="toolbar">
        <IconButton label="Semana anterior" icon="chevronLeft" onClick={() => shiftWeek(-1)} />
        {isPhone ? (
          <div className="chips grow">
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
                    onClick={() => setOpen(appointment.id)}
                  >
                    <div className="appt-time">{appointment.time}</div>
                    <div className="appt-name">{nameOf(appointment.patientId)}</div>
                    <div className="appt-type">{APPOINTMENT_LABELS[appointment.type]}</div>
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
                  onClick={() => setOpen(appointment.id)}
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

      <AppointmentSheet id={typeof open === 'string' ? open : undefined} onClose={() => setOpen(null)} />
      <NewAppointmentSheet open={open === 'new'} defaultDate={day} onClose={() => setOpen(null)} />
    </>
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
            <Button onClick={() => setStatus('done')}>Realizado</Button>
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
      {patient && appointment && (
        <Link
          className="btn btn-secondary btn-full"
          to={`/pacientes/${patient.id}/procedimento?agendamento=${appointment.id}`}
          onClick={onClose}
        >
          <Icon name="plus" size={18} />
          Registrar procedimento deste atendimento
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

function NewAppointmentSheet({ open, defaultDate, onClose }: { open: boolean; defaultDate: string; onClose: () => void }) {
  const { data, dispatch } = useStore();
  const toast = useToast();
  const [form, setForm] = useState({ patientId: '', date: defaultDate, time: '14:00', type: 'evaluation' as AppointmentType, notes: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm({ patientId: '', date: defaultDate, time: '14:00', type: 'evaluation', notes: '' });
      setError('');
    }
  }, [open, defaultDate]);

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
