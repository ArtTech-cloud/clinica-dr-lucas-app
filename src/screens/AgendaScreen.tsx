import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Field, IconButton, ListRow, PageHeader, Segmented, Sheet, useToast } from '../components/ui';
import { holidayOn, holidaysOf } from '../lib/holidays';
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
  fmtDay,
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
  MONTHS_LONG,
  MONTHS_SHORT,
  toKey,
} from '../lib/dates';
import { appointmentById, appointmentsOn, openPackages, patientById, type PackageInfo } from '../lib/selectors';
import type { Appointment, AppointmentStatus, AppointmentType } from '../lib/types';

interface AppointmentPreset {
  patientId: string;
  type: AppointmentType;
  notes: string;
}

type View = 'week' | 'month' | 'year';

/** Período navegável da agenda: de janeiro de 2026 até dezembro de 2027. Para ampliar, basta mudar estas datas. */
const RANGE_FIRST = '2026-01-01';
const RANGE_LAST = '2027-12-31';

const VIEW_OPTIONS: { value: View; label: string }[] = [
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
  { value: 'year', label: 'Ano' },
];

/** Dias do mês em grade de semanas (segunda a domingo), com os dias de fora em branco. */
function monthCells(year: number, month: number): (string | null)[] {
  const first = toKey(new Date(year, month, 1));
  const total = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: weekdayIndex(first) }, () => null);
  for (let d = 1; d <= total; d += 1) cells.push(toKey(new Date(year, month, d)));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const chunkWeeks = (cells: (string | null)[]) =>
  Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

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
  const [view, setView] = useState<View>('week');
  // Mês exibido nas visões Mês e Ano (dia 1 do mês).
  const [monthKey, setMonthKey] = useState(() => todayKey().slice(0, 8) + '01');
  const isPhone = useMediaQuery('(max-width: 699px)');
  const today = todayKey();
  const days = weekDays(weekStart);
  const packages = openPackages(data);
  const nameOf = (id: string) => data.patients.find((p) => p.id === id)?.name ?? 'Paciente';

  const clampKey = (key: string) => (key < RANGE_FIRST ? RANGE_FIRST : key > RANGE_LAST ? RANGE_LAST : key);

  function shiftWeek(delta: number) {
    const next = addDays(weekStart, 7 * delta);
    if (addDays(next, 6) < RANGE_FIRST || next > RANGE_LAST) return;
    setWeekStart(next);
    setDay(clampKey(next));
  }

  function shiftMonth(delta: number) {
    const d = fromKey(monthKey);
    const next = toKey(new Date(d.getFullYear(), d.getMonth() + delta, 1));
    if (next < RANGE_FIRST.slice(0, 8) + '01' || next > RANGE_LAST) return;
    setMonthKey(next);
  }

  function shiftYear(delta: number) {
    const year = fromKey(monthKey).getFullYear() + delta;
    if (year < Number(RANGE_FIRST.slice(0, 4)) || year > Number(RANGE_LAST.slice(0, 4))) return;
    setMonthKey(`${year}-${monthKey.slice(5, 7)}-01`);
  }

  /** Toque num dia do mês ou do ano: abre a semana desse dia (no celular, a lista do dia). */
  function openDay(key: string) {
    setWeekStart(startOfWeek(key));
    setDay(key);
    setView('week');
  }

  function openMonth(key: string) {
    setMonthKey(key.slice(0, 8) + '01');
    setView('month');
  }

  function changeView(next: View) {
    // Ao trocar de visão, parte do dia ou do mês que estava na tela.
    if (next !== 'week') setMonthKey(day.slice(0, 8) + '01');
    else if (view !== 'week') {
      const key = monthKey.slice(0, 7) === today.slice(0, 7) ? today : monthKey;
      setWeekStart(startOfWeek(key));
      setDay(key);
    }
    setView(next);
  }

  const counts = new Map<string, number>();
  for (const appointment of data.appointments) {
    if (appointment.status === 'cancelled') continue;
    counts.set(appointment.date, (counts.get(appointment.date) ?? 0) + 1);
  }
  /** Atendimentos do mês, sem os cancelados. */
  const monthTotal = (year: number, month: number) => {
    const prefix = toKey(new Date(year, month, 1)).slice(0, 7);
    let total = 0;
    counts.forEach((n, key) => {
      if (key.startsWith(prefix)) total += n;
    });
    return total;
  };
  const shownMonth = fromKey(monthKey);
  const shownYear = shownMonth.getFullYear();
  const canPrev =
    view === 'week' ? addDays(weekStart, -1) >= RANGE_FIRST : view === 'month' ? monthKey > RANGE_FIRST : shownYear > Number(RANGE_FIRST.slice(0, 4));
  const canNext =
    view === 'week' ? addDays(weekStart, 7) <= RANGE_LAST : view === 'month' ? monthKey < RANGE_LAST.slice(0, 8) + '01' : shownYear < Number(RANGE_LAST.slice(0, 4));
  const shift = (delta: number) => (view === 'week' ? shiftWeek(delta) : view === 'month' ? shiftMonth(delta) : shiftYear(delta));
  const periodLabel =
    view === 'week' ? fmtWeekRange(weekStart) : view === 'month' ? `${MONTHS_LONG[shownMonth.getMonth()]} de ${shownYear}` : String(shownYear);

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
    setMonthKey(today.slice(0, 8) + '01');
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
        subtitle={view !== 'week' ? 'Toque num dia para ver os horários' : isPhone ? fmtFull(day) : `Semana de ${fmtWeekRange(weekStart)}`}
        actions={
          <Button icon="plus" onClick={() => setOpen({ kind: 'new' })}>
            Novo agendamento
          </Button>
        }
      />

      {!isPhone && packagesCard}

      <div className="agenda-views">
        <Segmented<View> ariaLabel="Visão da agenda" options={VIEW_OPTIONS} value={view} onChange={changeView} />
      </div>

      <div className="toolbar">
        <IconButton
          label={view === 'week' ? 'Semana anterior' : view === 'month' ? 'Mês anterior' : 'Ano anterior'}
          icon="chevronLeft"
          onClick={() => shift(-1)}
          disabled={!canPrev}
        />
        {isPhone && view === 'week' ? (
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
                className={`chip ${key === day ? 'active' : ''} ${holidayOn(key) ? 'chip-holiday' : ''}`}
                onClick={() => setDay(key)}
              >
                {WEEKDAYS_SHORT[weekdayIndex(key)]} {fromKey(key).getDate()}
              </button>
            ))}
          </div>
        ) : (
          <>
            <strong className={isPhone ? 'grow' : ''}>{periodLabel}</strong>
            <Button size="sm" variant="secondary" onClick={goToday}>
              Hoje
            </Button>
          </>
        )}
        <IconButton
          label={view === 'week' ? 'Próxima semana' : view === 'month' ? 'Próximo mês' : 'Próximo ano'}
          icon="chevronRight"
          onClick={() => shift(1)}
          disabled={!canNext}
        />
      </div>

      {view === 'month' && (
        <div className="month-grid" role="grid" aria-label={periodLabel}>
          {WEEKDAYS_SHORT.map((dow) => (
            <div key={dow} className="month-dow">
              {dow}
            </div>
          ))}
          <div className="month-dow">Semana</div>
          {chunkWeeks(monthCells(shownYear, shownMonth.getMonth())).map((week, row) => {
            const firstDay = week.find(Boolean)!;
            const weekTotal = week.reduce((sum, key) => sum + (key ? (counts.get(key) ?? 0) : 0), 0);
            return [
              ...week.map((key, index) => {
                if (!key) return <div key={`b${row}-${index}`} className="month-cell blank" />;
                const holiday = holidayOn(key);
                const list = appointmentsOn(data, key).filter((a) => a.status !== 'cancelled');
                return (
                  <button
                    key={key}
                    type="button"
                    className={`month-cell ${key === today ? 'is-today' : ''} ${holiday ? `holiday holiday-${holiday.kind}` : ''} ${weekdayIndex(key) === 6 ? 'sunday' : ''}`}
                    onClick={() => openDay(key)}
                    aria-label={`${fmtFull(key)}${holiday ? `, ${holiday.name}` : ''}, ${list.length} atendimentos`}
                  >
                    <span className="month-num">{fromKey(key).getDate()}</span>
                    {holiday && <span className="month-holiday">{holiday.name}</span>}
                    {isPhone
                      ? list.length > 0 && <span className="month-count">{list.length}</span>
                      : list.slice(0, 3).map((a) => (
                          <span key={a.id} className={`month-appt type-${a.type}`}>
                            {a.time} {nameOf(a.patientId).split(' ')[0]}
                          </span>
                        ))}
                    {!isPhone && list.length > 3 && <span className="month-more">+{list.length - 3}</span>}
                  </button>
                );
              }),
              <button
                key={`w${row}`}
                type="button"
                className={`week-total ${weekTotal === 0 ? 'free' : ''}`}
                onClick={() => openDay(firstDay)}
                aria-label={`Semana de ${fmtDay(startOfWeek(firstDay))}: ${weekTotal} atendimentos`}
              >
                <strong>{weekTotal}</strong>
                <span>{isPhone ? 'atend.' : weekTotal === 1 ? 'atendimento' : 'atendimentos'}</span>
              </button>,
            ];
          })}
        </div>
      )}

      {view === 'month' && (
        <p className="small muted month-summary">
          Total do mês: <strong>{monthTotal(shownYear, shownMonth.getMonth())}</strong> atendimentos. Toque num dia ou numa semana para ver os horários.
        </p>
      )}

      {view === 'year' && (
        <div className="year-grid">
          {MONTHS_LONG.map((name, month) => {
            const first = toKey(new Date(shownYear, month, 1));
            const cells = monthCells(shownYear, month).filter((key): key is string => !!key);
            // Dias de atendimento: segunda a sábado, fora feriados nacionais.
            const workDays = cells.filter((key) => weekdayIndex(key) < 6 && holidayOn(key)?.kind !== 'national');
            const busyDays = workDays.filter((key) => (counts.get(key) ?? 0) > 0).length;
            const total = monthTotal(shownYear, month);
            const freeDays = workDays.length - busyDays;
            const isPast = first.slice(0, 7) < today.slice(0, 7);
            const isCurrent = first.slice(0, 7) === today.slice(0, 7);
            return (
              <button
                key={name}
                type="button"
                className={`month-card ${isCurrent ? 'is-today' : ''} ${isPast ? 'past' : ''}`}
                onClick={() => openMonth(first)}
              >
                <span className="month-card-name">{name}</span>
                <span className="month-card-total">
                  <strong>{total}</strong> {total === 1 ? 'atendimento' : 'atendimentos'}
                </span>
                <span className="month-card-bar" aria-hidden="true">
                  <i style={{ width: `${workDays.length ? Math.round((busyDays / workDays.length) * 100) : 0}%` }} />
                </span>
                <span className="month-card-free">
                  {isPast ? `${busyDays} dias com atendimento` : `${freeDays} de ${workDays.length} dias livres`}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {view === 'year' && (
        <p className="small muted month-summary">
          Total de {shownYear}: <strong>{Array.from({ length: 12 }, (_, m) => monthTotal(shownYear, m)).reduce((a, b) => a + b, 0)}</strong>{' '}
          atendimentos. Dias livres contam de segunda a sábado, sem os feriados nacionais.
        </p>
      )}

      {view === 'month' && (
        <div className="agenda-legend small muted">
          <span>
            <i className="lg-holiday" /> feriado ou ponto facultativo
          </span>
          <span>
            <i className="lg-today" /> hoje
          </span>
        </div>
      )}

      {view === 'year' && <HolidayList year={shownYear} />}

      {view === 'week' && !isPhone && (
        <div className="week-grid">
          {days.map((key) => (
            <div key={key} className={`day-col ${key === today ? 'today' : ''}`}>
              <div className="day-head">
                <div className="day-dow">{WEEKDAYS_SHORT[weekdayIndex(key)]}</div>
                <div className="day-num">{fromKey(key).getDate()}</div>
                {holidayOn(key) && <div className="day-holiday">{holidayOn(key)!.name}</div>}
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

      {view === 'week' && isPhone && (
        <Card>
          {holidayOn(day) && (
            <div className="notice notice-amber" style={{ marginBottom: 8 }}>
              <Icon name="calendar" size={18} />
              <span>
                {holidayOn(day)!.name}
                {holidayOn(day)!.kind === 'optional' ? ' (ponto facultativo)' : ' (feriado nacional)'}
              </span>
            </div>
          )}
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

      {isPhone && view === 'week' && packagesCard && <div style={{ marginTop: 16 }}>{packagesCard}</div>}

      <AppointmentSheet id={open?.kind === 'view' ? open.id : undefined} onClose={closeSheet} />
      <ClosePackageSheet item={closing} onClose={() => setClosing(null)} />
      <NewAppointmentSheet open={open?.kind === 'new'} preset={open?.kind === 'new' ? open.preset : undefined} defaultDate={day} onClose={closeSheet} />
    </>
  );
}

/** Lista dos feriados do ano exibido na visão Ano. */
function HolidayList({ year }: { year: number }) {
  const list = holidaysOf(year);
  return (
    <Card className="holiday-list">
      <div className="card-head">
        <h2 className="card-title">Feriados de {year}</h2>
        <span className="small muted">Nacionais e pontos facultativos</span>
      </div>
      <div className="list">
        {list.map((h) => (
          <div className="row" key={h.date + h.name}>
            <div className="row-lead time-lead">
              <strong>{fromKey(h.date).getDate()}</strong>
              <span>{MONTHS_SHORT[fromKey(h.date).getMonth()]}</span>
            </div>
            <div className="row-main">
              <div className="row-title">{h.name}</div>
              <div className="row-sub">
                {WEEKDAYS_SHORT[weekdayIndex(h.date)]} · {h.kind === 'optional' ? 'ponto facultativo' : 'feriado nacional'}
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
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
            <input className="input" type="date" max={RANGE_LAST} value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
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
