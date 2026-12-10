import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ToastProvider } from './components/ui';
import { useStore } from './lib/store';
import AgendaScreen from './screens/AgendaScreen';
import CompareScreen from './screens/CompareScreen';
import HomeScreen from './screens/HomeScreen';
import LoginScreen from './screens/LoginScreen';
import MessagesScreen from './screens/MessagesScreen';
import PatientScreen from './screens/PatientScreen';
import PatientsScreen from './screens/PatientsScreen';
import ProcedureFormScreen from './screens/ProcedureFormScreen';
import InstallScreen from './screens/InstallScreen';
import { IS_DEMO } from './lib/mode';
import { mustInstall } from './lib/standalone';

/** Exige sessão iniciada; com "shell", envolve a tela no menu e na estrutura do app. */
function Protected({ shell = false }: { shell?: boolean }) {
  const { session } = useStore();
  if (!session) return <Navigate to="/login" replace />;
  return shell ? <AppShell /> : <Outlet />;
}

export default function App() {
  // Em produção, no iPad e no iPhone, só pelo app instalado. No computador, pelo navegador.
  if (!IS_DEMO && mustInstall()) return <InstallScreen />;
  return (
    <ToastProvider>
      <Routes>
        <Route path="/login" element={<LoginScreen />} />

        <Route element={<Protected />}>
          <Route element={<Protected shell />}>
            <Route path="/" element={<HomeScreen />} />
            <Route path="/agenda" element={<AgendaScreen />} />
            <Route path="/pacientes" element={<PatientsScreen />} />
            <Route path="/pacientes/:id" element={<PatientScreen />} />
            <Route path="/mensagens" element={<MessagesScreen />} />
          </Route>
          {/* Atendimento guiado em tela cheia, sem o menu, para aproveitar o espaço do iPad e do iPhone. */}
          <Route path="/pacientes/:id/procedimento" element={<ProcedureFormScreen />} />
          <Route path="/pacientes/:id/comparar" element={<CompareScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
