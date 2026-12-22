import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { PlayerPage } from './pages/PlayerPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ReportsPage } from './pages/ReportsPage';
import { GoalsPage } from './pages/GoalsPage';
import { RoutinePage } from './pages/RoutinePage';
import { UniversePage } from './pages/UniversePage';
import { useAuth } from './store/auth';

function Protected() {
  const token = useAuth((s) => s.token);
  return token ? <Layout /> : <Navigate to="/entrar" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/entrar" element={<AuthPage />} />
      <Route element={<Protected />}>
        <Route index element={<DashboardPage />} />
        <Route path="missoes" element={<GoalsPage />} />
        <Route path="metas" element={<Navigate to="/missoes" replace />} />
        <Route path="rotina" element={<RoutinePage />} />
        <Route path="universo" element={<UniversePage />} />
        <Route path="relatorios" element={<ReportsPage />} />
        <Route path="conquistas" element={<AchievementsPage />} />
        <Route path="jogador" element={<PlayerPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
