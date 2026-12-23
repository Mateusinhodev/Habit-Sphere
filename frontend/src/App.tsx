import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AboutPage } from './pages/AboutPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { HelpPage } from './pages/HelpPage';
import { SettingsPage } from './pages/SettingsPage';
import { PlayerPage } from './pages/PlayerPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { AuthPage } from './pages/AuthPage';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { ReportsPage } from './pages/ReportsPage';
import { GoalsPage } from './pages/GoalsPage';
import { RoutinePage } from './pages/RoutinePage';
import { UniversePage } from './pages/UniversePage';
import { useAuth } from './store/auth';

/** Quem está logado vê o app; visitante vê a página inicial em "/" e é levado ao login nas demais rotas. */
function Protected() {
  const token = useAuth((s) => s.token);
  const { pathname } = useLocation();
  if (token) return <Layout />;
  return pathname === '/' ? <LandingPage /> : <Navigate to="/entrar" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/entrar" element={<AuthPage />} />
      <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
      <Route element={<Protected />}>
        <Route index element={<DashboardPage />} />
        <Route path="missoes" element={<GoalsPage />} />
        <Route path="metas" element={<Navigate to="/missoes" replace />} />
        <Route path="rotina" element={<RoutinePage />} />
        <Route path="universo" element={<UniversePage />} />
        <Route path="relatorios" element={<ReportsPage />} />
        <Route path="conquistas" element={<AchievementsPage />} />
        <Route path="nivel" element={<PlayerPage />} />
        <Route path="jogador" element={<Navigate to="/nivel" replace />} />
        <Route path="personagem" element={<Navigate to="/nivel" replace />} />
        <Route path="configuracoes" element={<SettingsPage />} />
        <Route path="ajuda" element={<HelpPage />} />
        <Route path="sobre" element={<AboutPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
