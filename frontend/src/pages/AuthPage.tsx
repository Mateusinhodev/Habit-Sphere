import { PeakBanner } from '../components/PeakBanner';
import { FormEvent, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { User } from '../api/types';
import { LogoMark } from '../components/Logo';
import { btnPrimary, ErrorNote, Field, inputCls } from '../components/ui';
import { useAuth } from '../store/auth';

export function AuthPage() {
  const { token, setSession } = useAuth();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>(params.get('modo') === 'criar' ? 'register' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState(false);

  if (token) return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (forgot) {
        await api('/auth/forgot', { method: 'POST', body: { email } });
        setSent(true);
        return;
      }
      const body =
        mode === 'register'
          ? { name, email, password, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }
          : { email, password };
      const r = await api<{ token: string; user: User }>(`/auth/${mode}`, { method: 'POST', body });
      setSession(r.token, r.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível continuar. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <PeakBanner />
    <div className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-md flex-col justify-center px-6 py-12">
      <Link to="/" className="mb-6 text-sm text-muted underline hover:text-ink">← Voltar ao início</Link>
      <div className="mb-8 flex items-center gap-3">
        <LogoMark size={56} />
        <div>
          <h1 className="font-display text-2xl font-bold">Habit Sphere</h1>
          <p className="text-sm text-muted">Cada hábito vira uma esfera. Quanto mais você investe, mais ela cresce.</p>
        </div>
      </div>

      {forgot ? (
        <form onSubmit={submit} className="rounded-2xl border border-line bg-panel p-6">
          <h2 className="mb-2 font-display text-lg font-semibold">Recuperar senha</h2>
          {sent ? (
            <p className="mb-4 text-sm text-muted">Se esse e-mail tiver uma conta, enviamos um link para criar uma nova senha. Ele vale por 1 hora. Confira também a caixa de spam.</p>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted">Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.</p>
              {error && <ErrorNote>{error}</ErrorNote>}
              <Field label="E-mail"><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></Field>
              <button className={`${btnPrimary} w-full`} disabled={busy}>{busy ? 'Enviando…' : 'Enviar link'}</button>
            </>
          )}
          <button type="button" className="mt-4 text-sm underline" onClick={() => { setForgot(false); setSent(false); setError(''); }}>Voltar ao login</button>
        </form>
      ) : (
      <form onSubmit={submit} className="rounded-2xl border border-line bg-panel p-6">
        <div className="mb-5 flex gap-1 rounded-lg bg-panel2 p-1" role="tablist">
          {(['login', 'register'] as const).map((m) => (
            <button type="button" key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(''); }} className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold ${mode === m ? 'bg-panel3 text-ink' : 'text-muted'}`}>
              {m === 'login' ? 'Entrar' : 'Criar conta'}
            </button>
          ))}
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        {mode === 'register' && (
          <Field label="Nome">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={60} />
          </Field>
        )}
        <Field label="E-mail">
          <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </Field>
        <Field label="Senha" hint={mode === 'register' ? 'Use pelo menos 8 caracteres.' : undefined}>
          <input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 8 : 1} />
        </Field>
        <button className={`${btnPrimary} w-full`} disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
        </button>
        {mode === 'login' && <button type="button" className="mt-3 w-full text-center text-sm text-muted underline hover:text-ink" onClick={() => { setForgot(true); setError(''); }}>Esqueci minha senha</button>}
      </form>
      )}
    </div>
    </>
  );
}
