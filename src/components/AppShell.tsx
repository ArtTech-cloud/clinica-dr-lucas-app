import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from './icons';
import { useStore } from '../lib/store';

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Início', icon: 'home', end: true },
  { to: '/agenda', label: 'Agenda', icon: 'calendar' },
  { to: '/pacientes', label: 'Pacientes', icon: 'users' },
];

/**
 * Estrutura das telas: menu lateral no iPad (barra estreita entre 700 e 1099 px)
 * e barra de abas na parte inferior no celular.
 */
export function AppShell() {
  const { session, logout, resetDemo } = useStore();
  const navigate = useNavigate();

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
          <button type="button" className="btn btn-ghost btn-sm side-logout" onClick={handleLogout}>
            <Icon name="logout" size={18} />
            <span className="nav-label">Sair</span>
          </button>
        </div>
      </aside>

      <header className="topbar">
        <img src="apple-touch-icon.png" alt="" className="topbar-mark" />
        <span className="topbar-title">Clínica Dr. Lucas</span>
      </header>

      <main className="content">
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Navegação principal">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
            <Icon name={item.icon} size={22} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
