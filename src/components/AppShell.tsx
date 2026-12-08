import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from './icons';
import { Sheet, useToast } from './ui';
import { useStore } from '../lib/store';
import { IS_DEMO } from '../lib/mode';
import { exportBackup } from '../lib/backup';
import { StatusBanner } from './StatusBanner';

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Início', icon: 'home', end: true },
  { to: '/agenda', label: 'Agenda', icon: 'calendar' },
  { to: '/pacientes', label: 'Pacientes', icon: 'users' },
  { to: '/mensagens', label: 'Mensagens', icon: 'chat' },
];

/**
 * Estrutura das telas: menu lateral no iPad (barra estreita entre 700 e 1099 px)
 * e barra de abas na parte inferior no celular.
 */
export function AppShell() {
  const { session, logout, resetDemo, data } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const [newOpen, setNewOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  async function handleExport() {
    try {
      const result = await exportBackup(data);
      if (result === 'downloaded') toast('Cópia dos dados baixada.');
      if (result === 'shared') toast('Cópia dos dados pronta.');
    } catch {
      toast('Não foi possível gerar a cópia.');
    }
  }

  function go(to: string) {
    setNewOpen(false);
    navigate(to);
  }

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="Início">
          <img className="brand-full" src="brand/logo-black.png" alt="Dr. Lucas Barbosa" />
          <img className="brand-mark" src="apple-touch-icon.png" alt="" />
        </Link>
        <nav className="nav" aria-label="Navegação principal">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon name={item.icon} size={22} />
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          {session && (
            <div className="side-user" title={session.email}>
              <Icon name="user" size={18} />
              <span>{session.email}</span>
            </div>
          )}
          {IS_DEMO ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm side-reset"
              onClick={() => {
                if (window.confirm('Restaurar os dados de exemplo? Os dados cadastrados nesta demonstração serão substituídos.')) {
                  resetDemo();
                }
              }}
            >
              <Icon name="refresh" size={18} />
              <span className="nav-label">Restaurar dados de exemplo</span>
            </button>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm side-reset" onClick={() => void handleExport()}>
              <Icon name="upload" size={18} />
              <span className="nav-label">Exportar cópia dos dados</span>
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm side-logout" onClick={handleLogout}>
            <Icon name="logout" size={18} />
            <span className="nav-label">Sair</span>
          </button>
        </div>
      </aside>

      <header className="topbar">
        <img src="apple-touch-icon.png" alt="" className="topbar-mark" />
        <span className="topbar-title">Clínica Dr. Lucas</span>
        <button type="button" className="topbar-account" aria-label="Conta" onClick={() => setAccountOpen(true)}>
          <Icon name="user" size={22} />
        </button>
      </header>

      <main className="content">
        <StatusBanner />
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Navegação principal">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
            <Icon name={item.icon} size={22} />
            <span>{item.label}</span>
          </NavLink>
        ))}
        <button type="button" className="tab" onClick={() => setNewOpen(true)}>
          <Icon name="plus" size={22} />
          <span>Novo</span>
        </button>
      </nav>

      <Sheet open={accountOpen} onClose={() => setAccountOpen(false)} title="Conta" subtitle={session?.email}>
        <div className="new-menu">
          {!IS_DEMO && (
            <button
              type="button"
              className="new-option"
              onClick={() => {
                setAccountOpen(false);
                void handleExport();
              }}
            >
              <Icon name="upload" size={22} />
              <span>
                <strong>Exportar cópia dos dados</strong>
                <small>Arquivo com pacientes, atendimentos e agenda, para guardar em Arquivos</small>
              </span>
            </button>
          )}
          {IS_DEMO && (
            <button
              type="button"
              className="new-option"
              onClick={() => {
                if (window.confirm('Restaurar os dados de exemplo? Os dados cadastrados nesta demonstração serão substituídos.')) {
                  resetDemo();
                  setAccountOpen(false);
                }
              }}
            >
              <Icon name="refresh" size={22} />
              <span>
                <strong>Restaurar dados de exemplo</strong>
                <small>Volta a demonstração ao começo</small>
              </span>
            </button>
          )}
          <button
            type="button"
            className="new-option"
            onClick={() => {
              setAccountOpen(false);
              handleLogout();
            }}
          >
            <Icon name="logout" size={22} />
            <span>
              <strong>Sair</strong>
              <small>Encerra a sessão neste aparelho</small>
            </span>
          </button>
        </div>
      </Sheet>

      <Sheet open={newOpen} onClose={() => setNewOpen(false)} title="Novo">
        <div className="new-menu">
          <button type="button" className="new-option" onClick={() => go('/agenda?novo=1')}>
            <Icon name="calendar" size={22} />
            <span>
              <strong>Agendamento</strong>
              <small>Avaliação, procedimento ou retorno</small>
            </span>
          </button>
          <button type="button" className="new-option" onClick={() => go('/pacientes?novo=1')}>
            <Icon name="user" size={22} />
            <span>
              <strong>Paciente</strong>
              <small>Cadastro com os dados básicos</small>
            </span>
          </button>
          <button type="button" className="new-option" onClick={() => go('/mensagens?novo=1')}>
            <Icon name="chat" size={22} />
            <span>
              <strong>Pessoa na lista de espera</strong>
              <small>Quem escreveu no WhatsApp e aguarda resposta</small>
            </span>
          </button>
          <button type="button" className="new-option" onClick={() => go('/pacientes')}>
            <Icon name="check" size={22} />
            <span>
              <strong>Atendimento sem agendamento</strong>
              <small>Escolha o paciente e toque em Iniciar atendimento</small>
            </span>
          </button>
        </div>
      </Sheet>
    </div>
  );
}
