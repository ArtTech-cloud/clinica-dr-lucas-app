import { Link } from 'react-router-dom';
import { discardDraft, fmtSavedAt, hasDraft, useDrafts } from '../lib/drafts';
import { Badge, Button, Card, EmptyState, ListRow, PageHeader } from '../components/ui';
import { Icon } from '../components/icons';
import { TypeBadge } from '../components/domain';
import { APPOINTMENT_LABELS } from '../lib/procedures';
import { addDays, diffDays, fmtBRL, fmtDay, fmtFull, fmtSmart, greeting, todayKey, toKey, waLink, WEEKDAYS_SHORT, weekdayIndex } from '../lib/dates';
import {
  activeAppointments,
  appointmentsOn,
  birthdaysInMonth,
  birthdaysInWeek,
  openPackages,
  pendingBalances,
  upcomingReturns,
} from '../lib/selectors';
import { useStore } from '../lib/store';
import { notificationsBetween, type ClinicNotification } from '../lib/notifications';
import { birthdayMessage, messageSettings } from '../lib/messages';
import type { Appointment, Patient, StoreData } from '../lib/types';

function dueLabel(due: string, ref: string): string {
  const n = diffDays(ref, due);
  if (n < 0) return `venceu há ${-n} ${n === -1 ? 'dia' : 'dias'}`;
  if (n === 0) return 'vence hoje';
  if (n === 1) return 'vence amanhã';
  return `vence em ${n} dias`;
}

/** Painel de lembretes (RF06): amanhã, retornos, saldos em aberto e aniversariantes. */
export default function HomeScreen() {
  const { data } = useStore();
  const today = todayKey();
  const tomorrow = addDays(today, 1);
  const tomorrowList = activeAppointments(appointmentsOn(data, tomorrow));
  const returns = upcomingReturns(data, today, 5);
  const balances = pendingBalances(data);
  const totalBalance = balances.reduce((sum, item) => sum + item.amount, 0);
  const week = birthdaysInWeek(data, today);
  const weekIds = new Set(week.map((item) => item.patient.id));
  const month = birthdaysInMonth(data, today).filter((item) => !weekIds.has(item.patient.id));
  const nameOf = (id: string) => data.patients.find((p) => p.id === id)?.name ?? 'Paciente';
  const packages = openPackages(data);

  return (
    <>
      <PageHeader
        title={`${greeting()}, Dr. Lucas`}
        subtitle={`${fmtFull(today)} · ${todayCountLabel(data, today)}`}
        actions={
          <Link className="btn btn-secondary home-agenda" to="/agenda">
            <Icon name="calendar" size={18} />
            Ver agenda
          </Link>
        }
      />

      <DraftsCard />
      <TodayCard />
      <WaitlistNotice />

      <div className="tiles">
        <Card className="tile">
          <div className="tile-value">{tomorrowList.length}</div>
          <div className="tile-label">Atendimentos amanhã</div>
        </Card>
        <Card className="tile">
          <div className="tile-value">{returns.length}</div>
          <div className="tile-label">Retornos em até 5 dias</div>
        </Card>
        <Card className="tile">
          <div className={`tile-value ${balances.length > 0 ? 'tile-value-sm' : ''}`}>{fmtBRL(totalBalance)}</div>
          <div className="tile-label">Saldo em aberto</div>
        </Card>
        <Card className="tile">
          <div className="tile-value">{week.length + month.length}</div>
          <div className="tile-label">Aniversariantes do mês</div>
        </Card>
      </div>

      <div className="home-grid">
        <div className="stack">
          <Card>
            <div className="card-head">
              <h2 className="card-title">Amanhã · {fmtDay(tomorrow)}</h2>
              <Link className="link" to="/agenda">
                Agenda completa
              </Link>
            </div>
            {tomorrowList.length > 0 ? (
              <div className="list">
                {tomorrowList.map((appointment) => (
                  <ListRow
                    key={appointment.id}
                    to={`/pacientes/${appointment.patientId}`}
                    leading={
                      <span className="time-lead">
                        <strong>{appointment.time}</strong>
                      </span>
                    }
                    title={nameOf(appointment.patientId)}
                    subtitle={APPOINTMENT_LABELS[appointment.type]}
                    trailing={<TypeBadge type={appointment.type} />}
                  />
                ))}
              </div>
            ) : (
              <EmptyState icon="calendar" title="Nenhum atendimento amanhã" text="O dia está livre para novos agendamentos." />
            )}
          </Card>

          <Card>
            <div className="card-head">
              <h2 className="card-title">Retornos em até 5 dias</h2>
              <Link className="link" to="/agenda">
                Agenda
              </Link>
            </div>
            {returns.length > 0 ? (
              <div className="list">
                {returns.map((item) => (
                  <ListRow
                    key={item.appointment.id}
                    to={`/pacientes/${item.patient.id}`}
                    leading={
                      <span className="time-lead">
                        <strong>{item.appointment.time}</strong>
                        <span>{fmtSmart(item.appointment.date)}</span>
                      </span>
                    }
                    title={item.patient.name}
                    subtitle={item.procedure ? `Retorno · ${item.procedure.name}` : 'Retorno'}
                    trailing={
                      item.balance ? (
                        <Badge tone="amber">Saldo {fmtBRL(item.balance)}</Badge>
                      ) : (
                        <Icon name="chevronRight" size={18} />
                      )
                    }
                  />
                ))}
              </div>
            ) : (
              <EmptyState icon="bell" title="Nenhum retorno nos próximos 5 dias" />
            )}
          </Card>
          <NotificationsCard />
        </div>

        <div className="stack">
          <Card>
            <div className="card-head">
              <h2 className="card-title">Saldo em aberto</h2>
            </div>
            {balances.length > 0 ? (
              <div className="list">
                {balances.map((item) => (
                  <ListRow
                    key={item.procedure.id}
                    to={`/pacientes/${item.patient.id}`}
                    leading={<Icon name="wallet" size={20} />}
                    title={`${item.patient.name} · ${fmtBRL(item.amount)}`}
                    subtitle={`${dueLabel(item.dueDate, today)} (${fmtDay(item.dueDate)})`}
                  />
                ))}
              </div>
            ) : (
              <EmptyState icon="check" title="Nenhum saldo em aberto" />
            )}
          </Card>

          <Card>
            <div className="card-head">
              <h2 className="card-title">Pacotes em andamento</h2>
              <Link className="link" to="/agenda">
                Agenda
              </Link>
            </div>
            {packages.length > 0 ? (
              <div className="list">
                {packages.map((item) => (
                  <ListRow
                    key={item.procedure.id}
                    to={`/pacientes/${item.patient.id}`}
                    leading={<Icon name="clock" size={20} />}
                    title={item.patient.name}
                    subtitle={
                      item.nextAppointment
                        ? `Sessão ${item.nextSession} de ${item.total} agendada em ${fmtSmart(item.nextAppointment.date)}`
                        : `Sessão ${item.nextSession} de ${item.total} sem data · ${item.remaining} ${item.remaining === 1 ? 'restante' : 'restantes'}`
                    }
                    trailing={item.nextAppointment ? <Badge tone="green">Na agenda</Badge> : <Badge tone="amber">Agendar</Badge>}
                  />
                ))}
              </div>
            ) : (
              <EmptyState icon="check" title="Nenhum pacote em andamento" />
            )}
          </Card>

          <Card>
            <div className="card-head">
              <h2 className="card-title">Aniversariantes</h2>
            </div>
            {week.length + month.length > 0 ? (
              <div className="list">
                {week.map((item) => (
                  <BirthdayRow key={item.patient.id} item={item} group="Esta semana" />
                ))}
                {month.map((item) => (
                  <BirthdayRow key={item.patient.id} item={item} group="Este mês" />
                ))}
              </div>
            ) : (
              <EmptyState icon="gift" title="Nenhum aniversariante neste mês" />
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function BirthdayRow({ item, group }: { item: { patient: Patient; date: string }; group: string }) {
  const { data, dispatch } = useStore();
  const today = todayKey();
  const patient = item.patient;
  const firstName = patient.name.split(' ')[0];
  // No dia, a mensagem de aniversário; antes disso, a mensagem do mês (modelos editáveis em Mensagens).
  const onTheDay = item.date === today;
  const message = birthdayMessage(messageSettings(data), patient, onTheDay);
  // Já enviada: no dia, só conta a mensagem do dia; antes, qualquer envio desde o começo do mês do aniversário.
  const greetedAt = patient.birthdayGreetedAt ?? '';
  const greeted = onTheDay ? greetedAt === today : greetedAt >= `${item.date.slice(0, 8)}01` && greetedAt <= item.date;
  return (
    <ListRow
      leading={<Icon name="gift" size={20} />}
      title={<Link className="birthday-name" to={`/pacientes/${patient.id}`}>{patient.name}</Link>}
      subtitle={`${group} · ${fmtSmart(item.date)}${greeted ? ' · mensagem enviada' : ''}`}
      trailing={
        patient.whatsapp ? (
          <a
            className={`btn btn-sm ${greeted ? 'btn-ghost' : 'btn-secondary'} wa-btn`}
            href={waLink(patient.whatsapp, message)}
            target="_blank"
            rel="noreferrer"
            aria-label={`${greeted ? 'Enviar de novo' : 'Parabenizar'} ${firstName} pelo WhatsApp`}
            onClick={() => dispatch({ type: 'UPDATE_PATIENT', id: patient.id, patch: { birthdayGreetedAt: today } })}
          >
            <Icon name={greeted ? 'check' : 'chat'} size={18} />
            {greeted ? 'Enviada' : 'Parabenizar'}
          </a>
        ) : (
          <Badge tone="neutral">Sem WhatsApp</Badge>
        )
      }
    />
  );
}

/** Aviso de quem está na lista de espera do WhatsApp, só quando há alguém aguardando. */
function WaitlistNotice() {
  const { data } = useStore();
  const waiting = data.waitlist.filter((w) => w.status === 'waiting');
  if (waiting.length === 0) return null;
  const names = waiting.map((w) => w.name.split(' ')[0]);
  return (
    <Link className="notice waitlist-notice" to="/mensagens">
      <Icon name="chat" size={18} />
      <span className="grow">
        <strong>
          {waiting.length} {waiting.length === 1 ? 'pessoa aguardando' : 'pessoas aguardando'} resposta no WhatsApp
        </strong>
        <span className="small muted"> · {names.slice(0, 3).join(', ')}{names.length > 3 ? ` e mais ${names.length - 3}` : ''}</span>
      </span>
      <span className="link">Responder</span>
    </Link>
  );
}

const NOTIFICATION_ICONS: Record<ClinicNotification['kind'], 'calendar' | 'clock' | 'bell' | 'gift'> = {
  return: 'calendar',
  summary: 'bell',
  prep: 'clock',
  birthdayMonth: 'gift',
  birthdayDay: 'gift',
};

/** "Hoje, 20:00", "Amanhã, 08:00" ou "qua, 9 dez, 12:00". */
function fmtWhen(date: Date): string {
  const key = toKey(date);
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const today = todayKey();
  if (key === today) return `Hoje, ${time}`;
  if (key === addDays(today, 1)) return `Amanhã, ${time}`;
  return `${WEEKDAYS_SHORT[weekdayIndex(key)]}, ${fmtDay(key)}, ${time}`;
}

/**
 * Próximos avisos no celular, conforme a regra das notificações (lib/notifications.ts).
 * Nesta demonstração a lista mostra o que será enviado; a entrega real depende do servidor na nuvem.
 */
function NotificationsCard() {
  const { data } = useStore();
  const now = new Date();
  const until = new Date(now);
  until.setDate(until.getDate() + 7);
  const items = notificationsBetween(data, now, until).slice(0, 8);

  return (
    <Card>
      <div className="card-head">
        <h2 className="card-title">Próximos avisos no celular</h2>
        <span className="small muted">7 dias</span>
      </div>
      {items.length > 0 ? (
        <div className="list">
          {items.map((item) => (
            <ListRow
              key={item.id}
              to={item.patientId ? `/pacientes/${item.patientId}` : '/agenda'}
              leading={<Icon name={NOTIFICATION_ICONS[item.kind]} size={20} />}
              title={item.title}
              subtitle={`${fmtWhen(item.at)} · ${item.body}`}
            />
          ))}
        </div>
      ) : (
        <EmptyState icon="bell" title="Nenhum aviso nos próximos 7 dias" />
      )}
    </Card>
  );
}

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

function todayCountLabel(data: StoreData, today: string): string {
  const n = activeAppointments(appointmentsOn(data, today)).length;
  return n === 0 ? 'nenhum atendimento hoje' : n === 1 ? '1 atendimento hoje' : `${n} atendimentos hoje`;
}

/** "agora", "em 25 min", "em 2 h", "atrasado 10 min". */
function untilLabel(time: string, now: Date): string {
  const diff = toMinutes(time) - (now.getHours() * 60 + now.getMinutes());
  if (diff < -5) return `atrasado ${-diff} min`;
  if (diff <= 5) return 'agora';
  if (diff < 60) return `em ${diff} min`;
  return `às ${time}`;
}

const visitLink = (appointment: Appointment) => `/pacientes/${appointment.patientId}/procedimento?agendamento=${appointment.id}`;

/**
 * Tela "Hoje": o próximo paciente em destaque, com o botão para iniciar o atendimento guiado,
 * e os demais horários do dia logo abaixo.
 */
function TodayCard() {
  const { data } = useStore();
  const today = todayKey();
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const list = activeAppointments(appointmentsOn(data, today));
  // O próximo é o primeiro que ainda não passou (com 45 minutos de tolerância); se todos passaram, o primeiro em aberto.
  const next = list.find((a) => toMinutes(a.time) >= nowMin - 45) ?? list[0];
  const later = list.filter((a) => a !== next);
  const patientOf = (id: string) => data.patients.find((p) => p.id === id);
  const upcoming = !next
    ? data.appointments
        .filter((a) => a.status === 'scheduled' && a.date > today)
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0]
    : undefined;

  if (!next) {
    const patient = upcoming && patientOf(upcoming.patientId);
    return (
      <Card className="today-card today-empty">
        <div className="today-kicker">Hoje</div>
        <div className="today-name">Nenhum atendimento marcado</div>
        {upcoming && patient && (
          <div className="today-sub">
            Próximo: {patient.name}, {fmtSmart(upcoming.date)} às {upcoming.time}
          </div>
        )}
        <div className="today-actions">
          <Link className="btn btn-secondary" to="/agenda?novo=1">
            <Icon name="plus" size={18} />
            Novo agendamento
          </Link>
        </div>
      </Card>
    );
  }

  const patient = patientOf(next.patientId);
  const pkg = openPackages(data).find((item) => item.patient.id === next.patientId);
  const balance = pendingBalances(data)
    .filter((item) => item.patient.id === next.patientId)
    .reduce((sum, item) => sum + item.amount, 0);
  const resuming = hasDraft(`procedure:${next.patientId}:${next.id}`);

  return (
    <section className="today-wrap">
      <div className="today-card">
        <div className="today-kicker">Próximo · {untilLabel(next.time, now)}</div>
        <div className="today-time">{next.time}</div>
        <div className="today-name">{patient?.name ?? 'Paciente'}</div>
        <div className="today-sub">
          {next.notes && next.notes.startsWith('Sessão') ? next.notes : APPOINTMENT_LABELS[next.type]}
          {pkg && !next.notes.startsWith('Sessão') && ` · pacote, sessão ${pkg.nextSession} de ${pkg.total}`}
          {balance > 0 && ` · saldo em aberto ${fmtBRL(balance)}`}
        </div>
        <div className="today-actions">
          <Link className="btn btn-lg today-start" to={visitLink(next)}>
            <Icon name="check" size={18} />
            {resuming ? 'Continuar atendimento' : 'Iniciar atendimento'}
          </Link>
          <Link className="btn btn-lg today-secondary" to={`/pacientes/${next.patientId}`}>
            Prontuário
          </Link>
        </div>
      </div>
      {later.length > 0 && (
        <Card>
          <div className="card-head">
            <h2 className="card-title">Depois, hoje</h2>
          </div>
          <div className="list">
            {later.map((appointment) => (
              <ListRow
                key={appointment.id}
                to={visitLink(appointment)}
                leading={
                  <span className="time-lead">
                    <strong>{appointment.time}</strong>
                  </span>
                }
                title={patientOf(appointment.patientId)?.name ?? 'Paciente'}
                subtitle={APPOINTMENT_LABELS[appointment.type]}
                trailing={<Icon name="chevronRight" size={18} />}
              />
            ))}
          </div>
        </Card>
      )}
    </section>
  );
}

const DRAFT_ICONS = { procedure: 'check', patient: 'user', anamnese: 'clipboard', appointment: 'calendar' } as const;

/** Rascunhos em aberto: o que ficou pela metade por uma ligação, um alarme ou o app fechado. */
function DraftsCard() {
  const drafts = useDrafts();
  if (drafts.length === 0) return null;
  return (
    <Card className="drafts">
      <div className="card-head">
        <h2 className="card-title">Continuar de onde parou</h2>
      </div>
      <div className="list">
        {drafts.map((draft) => (
          <div className="row" key={draft.key}>
            <div className="row-lead">
              <Icon name={DRAFT_ICONS[draft.kind]} size={20} />
            </div>
            <Link className="row-main" to={draft.resumeTo}>
              <div className="row-title">{draft.title}</div>
              <div className="row-sub">Salvo {fmtSavedAt(draft.updatedAt)}</div>
            </Link>
            <div className="row-trail hstack">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (window.confirm(`Descartar "${draft.title}"? O que foi preenchido será apagado.`)) discardDraft(draft.key);
                }}
              >
                Descartar
              </Button>
              <Link className="btn btn-primary btn-sm" to={draft.resumeTo}>
                Continuar
              </Link>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
