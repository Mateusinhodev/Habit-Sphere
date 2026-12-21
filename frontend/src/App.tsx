import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AchievementsPage } from './pages/AchievementsPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ReportsPage } from './pages/ReportsPage';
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
        <Route path="universo" element={<UniversePage />} />
        <Route path="relatorios" element={<ReportsPage />} />
        <Route path="conquistas" element={<AchievementsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
