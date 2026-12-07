import { Link } from 'react-router-dom';
import { Badge, Card, EmptyState, ListRow, PageHeader } from '../components/ui';
import { Icon } from '../components/icons';
import { TypeBadge } from '../components/domain';
import { APPOINTMENT_LABELS } from '../lib/procedures';
import { addDays, diffDays, fmtBRL, fmtDay, fmtFull, fmtSmart, greeting, todayKey, waLink } from '../lib/dates';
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
        subtitle={fmtFull(today)}
        actions={
          <Link className="btn btn-secondary" to="/agenda">
            <Icon name="calendar" size={18} />
            Ver agenda
          </Link>
        }
      />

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

function BirthdayRow({ item, group }: { item: { patient: { name: string; whatsapp: string }; date: string }; group: string }) {
  const firstName = item.patient.name.split(' ')[0];
  return (
    <ListRow
      leading={<Icon name="gift" size={20} />}
      title={item.patient.name}
      subtitle={`${group} · ${fmtSmart(item.date)}`}
      trailing={
        item.patient.whatsapp ? (
          <a
            className="icon-btn"
            href={waLink(item.patient.whatsapp, `Olá, ${firstName}! Feliz aniversário!`)}
            target="_blank"
            rel="noreferrer"
            aria-label={`Parabenizar ${firstName} pelo WhatsApp`}
            title="Escrever no WhatsApp"
          >
            <Icon name="chat" size={20} />
          </a>
        ) : undefined
      }
    />
  );
}
