import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { LogoMark } from '../components/Logo';
import { PeakBanner } from '../components/PeakBanner';
import { btnPrimary, ErrorNote, Field, inputCls } from '../components/ui';

/** Página aberta pelo link do e-mail de recuperação: define uma nova senha. */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== again) return setError('A confirmação não é igual à nova senha.');
    setBusy(true);
    try {
      await api('/auth/reset', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível redefinir a senha.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PeakBanner />
      <div className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-md flex-col justify-center px-6 py-12">
        <div className="mb-6 flex items-center gap-3"><LogoMark size={48} /><h1 className="font-display text-2xl font-bold">Nova senha</h1></div>
        <div className="rounded-2xl border border-line bg-panel p-6">
          {done ? (
            <>
              <p className="mb-4 text-sm">Senha alterada. Todos os aparelhos foram desconectados; entre de novo com a nova senha.</p>
              <Link to="/entrar" className={`${btnPrimary} block text-center`}>Ir para o login</Link>
            </>
          ) : !token ? (
            <>
              <p className="mb-4 text-sm text-muted">Este link está incompleto. Peça um novo na tela de login, em “Esqueci minha senha”.</p>
              <Link to="/entrar" className="text-sm underline">Voltar ao login</Link>
            </>
          ) : (
            <form onSubmit={submit} autoComplete="off">
              {error && <ErrorNote>{error}</ErrorNote>}
              <Field label="Nova senha" hint="Pelo menos 8 caracteres."><input type="password" autoComplete="new-password" minLength={8} maxLength={72} className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
              <Field label="Repetir a nova senha"><input type="password" autoComplete="new-password" className={inputCls} value={again} onChange={(e) => setAgain(e.target.value)} required /></Field>
              <button className={`${btnPrimary} w-full`} disabled={busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
