import { FormEvent, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useChangeEmail, useChangePassword, useDeleteAccount, useLogoutAll, useRemovePhoto, useSavePhoto, useUpdateProfile } from '../api/hooks';
import { api } from '../api/client';
import type { ColorKey } from '../api/types';
import { Avatar } from '../components/Avatar';
import { photoFromFile } from '../lib/photo';
import { ColorPicker } from '../components/ColorPicker';
import { IconPicker } from '../components/IconPicker';
import { useToasts } from '../store/toast';
import { ApiError } from '../api/client';
import { GoalsCard } from '../components/GoalsCard';
import { Icon } from '../components/Icon';
import { btnGhost, btnPrimary, ErrorNote, Field, inputCls } from '../components/ui';
import { useAuth } from '../store/auth';
import { useNotifyPrefs } from '../store/notifyPrefs';
import { useTheme } from '../store/theme';
import { useEffect } from 'react';

function Section({ id, title, icon, children, hint }: { id: string; title: string; icon: string; children: React.ReactNode; hint?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-4 rounded-2xl border border-line bg-panel p-5">
      <h2 id={`${id}-t`} className="font-display text-base font-semibold"><Icon name={icon} size={18} className="mr-1.5 inline align-text-bottom text-gold" />{title}</h2>
      {hint && <p className="mb-3 mt-1 text-xs text-muted">{hint}</p>}
      <div className={hint ? '' : 'mt-3'}>{children}</div>
    </section>
  );
}

function zones(): string[] {
  try {
    const list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone');
    if (list?.length) return list;
  } catch {
    /* navegador antigo */
  }
  return ['America/Sao_Paulo', 'America/Manaus', 'America/Belem', 'America/Fortaleza', 'America/Recife', 'America/Bahia', 'America/Cuiaba', 'America/Rio_Branco', 'America/Noronha', 'Europe/Lisbon', 'UTC'];
}

const clockIn = (tz: string) => {
  try {
    return new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit', weekday: 'short' }).format(new Date());
  } catch {
    return '—';
  }
};

function ProfileForm() {
  const user = useAuth((s) => s.user)!;
  const update = useUpdateProfile();
  const [name, setName] = useState(user.name);
  const dirty = name.trim() !== user.name && name.trim().length > 0;
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); update.mutate({ name: name.trim() }); }}>
      <Field label="Nome"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required /></Field>
      <button className={btnPrimary} disabled={!dirty || update.isPending}>{update.isPending ? 'Salvando…' : 'Salvar nome'}</button>
    </form>
  );
}

const AVATAR_ICONS = ['user', 'star', 'crown', 'flame', 'dumbbell', 'brain', 'book', 'music', 'game', 'sprout', 'trophy', 'mountain'];

function AvatarForm() {
  const user = useAuth((s) => s.user)!;
  const update = useUpdateProfile();
  const savePhoto = useSavePhoto();
  const removePhoto = useRemovePhoto();
  const file = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'photo' | 'icon'>(!user.avatarPhoto && (user.avatarIcon || user.avatarColor) ? 'icon' : 'photo');
  const [color, setColor] = useState<ColorKey | null>(user.avatarColor);
  const [icon, setIcon] = useState<string | null>(user.avatarIcon);
  const [pending, setPending] = useState<string | null>(null); // foto escolhida, ainda não salva
  const [photoError, setPhotoError] = useState('');
  const [reading, setReading] = useState(false);
  const dirty = color !== user.avatarColor || icon !== user.avatarIcon || !!user.avatarPhoto; // salvar ícone e cor troca a foto
  const preview = mode === 'photo' ? { name: user.name, avatarColor: color, avatarIcon: null, avatarPhoto: pending ?? user.avatarPhoto } : { name: user.name, avatarColor: color, avatarIcon: icon, avatarPhoto: null };
  const hasAny = !!(user.avatarPhoto || user.avatarIcon || user.avatarColor);
  const busy = update.isPending || savePhoto.isPending || removePhoto.isPending;

  async function pick(f: File | undefined) {
    if (!f) return;
    setPhotoError('');
    setReading(true);
    try {
      setPending(await photoFromFile(f));
    } catch (e) {
      setPending(null);
      setPhotoError(e instanceof Error ? e.message : 'Não foi possível usar essa imagem.');
    } finally {
      setReading(false);
      if (file.current) file.current.value = ''; // permite escolher o mesmo arquivo de novo
    }
  }

  return (
    <div className="mt-5 border-t border-line pt-4">
      <h3 className="mb-2 text-sm font-semibold">Avatar</h3>
      <div role="tablist" aria-label="Tipo de avatar" className="mb-4 flex gap-1 rounded-lg bg-panel2 p-1">
        {([['photo', 'Foto'], ['icon', 'Ícone e cor']] as const).map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold ${mode === k ? 'bg-panel3 text-ink' : 'text-muted'}`}>{label}</button>
        ))}
      </div>

      {mode === 'photo' ? (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <Avatar user={preview} size={112} />
            <div className="min-w-0 flex-1 text-sm text-muted">
              <p>Escolha uma imagem JPEG, PNG ou WebP. Ela é recortada em quadrado e reduzida aqui no navegador antes de ser salva na sua conta.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Escolher foto" onChange={(e) => void pick(e.target.files?.[0])} />
                <button type="button" className={btnGhost} disabled={busy || reading} onClick={() => file.current?.click()}>{reading ? 'Lendo…' : user.avatarPhoto || pending ? 'Trocar foto' : 'Escolher foto'}</button>
                {pending && <button type="button" className={btnPrimary} disabled={busy} onClick={() => savePhoto.mutate(pending, { onSuccess: () => setPending(null) })}>{savePhoto.isPending ? 'Salvando…' : 'Salvar foto'}</button>}
                {pending && <button type="button" className={btnGhost} disabled={busy} onClick={() => setPending(null)}>Cancelar</button>}
                {user.avatarPhoto && !pending && <button type="button" className={btnGhost} disabled={busy} onClick={() => removePhoto.mutate()}>Remover foto</button>}
              </div>
            </div>
          </div>
          {photoError && <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{photoError}</p>}
        </>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-3">
            <Avatar user={preview} size={56} />
            <div className="text-xs text-muted">Escolha uma cor e um ícone. Sem ícone, aparece a inicial do seu nome. Salvar aqui substitui a foto.</div>
          </div>
          <ColorPicker value={color ?? 'violet'} onChange={setColor} label="Cor do avatar" />
          <IconPicker value={icon ?? 'user'} onChange={setIcon} icons={AVATAR_ICONS} />
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} disabled={!dirty || busy} onClick={() => update.mutate({ avatarColor: color, avatarIcon: icon, avatarPhoto: null })}>{update.isPending ? 'Salvando…' : 'Salvar avatar'}</button>
          </div>
        </>
      )}

      <div className="mt-4">
        <button type="button" className={btnGhost} disabled={busy || !hasAny} onClick={() => { setColor(null); setIcon(null); setPending(null); setPhotoError(''); update.mutate({ avatarColor: null, avatarIcon: null, avatarPhoto: null }); }}>Voltar ao padrão</button>
      </div>
    </div>
  );
}

function EmailForm() {
  const user = useAuth((s) => s.user)!;
  const change = useChangeEmail();
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await change.mutateAsync({ email: email.trim(), password });
      setPassword('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível alterar o e-mail.');
    }
  }
  return (
    <form onSubmit={submit} className="mt-5 border-t border-line pt-4" autoComplete="off">
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label="E-mail de acesso"><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} maxLength={190} required /></Field>
      {email.trim().toLowerCase() !== user.email && (
        <Field label="Sua senha, para confirmar"><input type="password" autoComplete="current-password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
      )}
      <button className={btnPrimary} disabled={change.isPending || email.trim().toLowerCase() === user.email || !password}>{change.isPending ? 'Salvando…' : 'Alterar e-mail'}</button>
    </form>
  );
}

function DataSecurity() {
  const logout = useAuth((s) => s.logout);
  const push = useToasts((s) => s.push);
  const out = useLogoutAll();
  const del = useDeleteAccount();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function exportData() {
    setBusy(true);
    try {
      const data = await api<unknown>('/auth/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: `habit-sphere-meus-dados-${new Date().toISOString().slice(0, 10)}.json` });
      a.click();
      URL.revokeObjectURL(url);
      push('success', 'Cópia dos seus dados baixada.');
    } catch (err) {
      push('error', err instanceof ApiError ? err.message : 'Não foi possível exportar.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await del.mutateAsync(password);
      logout();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível excluir a conta.');
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold">Exportar meus dados</h3>
        <p className="mb-2 text-xs text-muted">Baixa um arquivo JSON com tudo o que você registrou: hábitos, sessões, tarefas, sono, água, remédios, tempo de tela, missões, XP e conquistas. A senha não vai no arquivo.</p>
        <button type="button" className={btnGhost} onClick={exportData} disabled={busy}>{busy ? 'Preparando…' : 'Baixar meus dados'}</button>
      </div>
      <div className="border-t border-line pt-4">
        <h3 className="text-sm font-semibold">Sair de todos os aparelhos</h3>
        <p className="mb-2 text-xs text-muted">Encerra a sessão em todos os outros aparelhos e navegadores. Este continua conectado. Use se perdeu um aparelho ou entrou num computador de outra pessoa.</p>
        <button type="button" className={btnGhost} onClick={() => out.mutate()} disabled={out.isPending}>{out.isPending ? 'Saindo…' : 'Sair dos outros aparelhos'}</button>
      </div>
      <div className="border-t border-line pt-4">
        <h3 className="text-sm font-semibold text-danger">Excluir minha conta</h3>
        <p className="mb-2 text-xs text-muted">Apaga para sempre a conta e todos os dados, sem como recuperar. Se quiser, baixe uma cópia antes.</p>
        {!confirming ? (
          <button type="button" className="rounded-lg border border-danger/60 px-4 py-2.5 text-sm font-semibold text-danger hover:bg-danger/10" onClick={() => setConfirming(true)}>Excluir minha conta…</button>
        ) : (
          <form onSubmit={remove} className="rounded-xl border border-danger/50 p-3" autoComplete="off">
            {error && <ErrorNote>{error}</ErrorNote>}
            <Field label="Digite sua senha para confirmar a exclusão"><input type="password" autoComplete="current-password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
            <div className="flex flex-wrap gap-2">
              <button className="rounded-lg bg-danger px-4 py-2.5 text-sm font-semibold text-on-danger disabled:opacity-50" disabled={!password || del.isPending}>{del.isPending ? 'Excluindo…' : 'Excluir tudo para sempre'}</button>
              <button type="button" className={btnGhost} onClick={() => { setConfirming(false); setPassword(''); setError(''); }}>Cancelar</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const opts = [
    { k: 'dark', label: 'Escuro', desc: 'Calabouço e ouro: fundo escuro, bom à noite.', icon: 'moon' },
    { k: 'light', label: 'Claro', desc: 'Pergaminho: fundo claro, bom de dia.', icon: 'sun' },
  ] as const;
  return (
    <div role="radiogroup" aria-label="Tema" className="grid gap-2 sm:grid-cols-2">
      {opts.map((o) => (
        <button key={o.k} type="button" role="radio" aria-checked={theme === o.k} onClick={() => setTheme(o.k)} className={`rounded-xl border p-3 text-left ${theme === o.k ? 'border-gold bg-gold/10' : 'border-line bg-panel2 hover:bg-panel3'}`}>
          <span className="flex items-center gap-2 font-semibold"><Icon name={o.icon} size={16} className="text-gold" />{o.label}{theme === o.k && <span className="ml-auto text-xs text-gold">em uso</span>}</span>
          <span className="mt-1 block text-xs text-muted">{o.desc}</span>
        </button>
      ))}
    </div>
  );
}

function TimezoneForm() {
  const user = useAuth((s) => s.user)!;
  const update = useUpdateProfile();
  const all = useMemo(zones, []);
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [tz, setTz] = useState(user.timezone);
  const [filter, setFilter] = useState('');
  const shown = all.filter((z) => z.toLowerCase().includes(filter.trim().toLowerCase().replace(/ /g, '_')) || z === tz);
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); update.mutate({ timezone: tz }); }}>
      <p className="mb-3 text-sm">Agora, em <strong>{tz}</strong>: <span className="font-mono text-gold">{clockIn(tz)}</span></p>
      <Field label="Buscar fuso"><input className={inputCls} value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Ex.: Sao_Paulo, Manaus, Lisbon" /></Field>
      <Field label="Fuso horário">
        <select className={inputCls} value={tz} onChange={(e) => setTz(e.target.value)}>
          {shown.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
        </select>
      </Field>
      <div className="flex flex-wrap gap-2">
        <button className={btnPrimary} disabled={tz === user.timezone || update.isPending}>{update.isPending ? 'Salvando…' : 'Salvar fuso'}</button>
        {device !== tz && <button type="button" className={btnGhost} onClick={() => setTz(device)}>Usar o fuso deste aparelho ({device})</button>}
      </div>
      <p className="mt-3 text-xs text-muted">O fuso define quando um dia começa e termina: hábitos, sequências, remédios, água e horários dos avisos. Dias já registrados não mudam.</p>
    </form>
  );
}

function PasswordForm() {
  const change = useChangePassword();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const mismatch = again.length > 0 && next !== again;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (next !== again) return setError('A confirmação não é igual à nova senha.');
    try {
      await change.mutateAsync({ currentPassword: cur, newPassword: next });
      setCur(''); setNext(''); setAgain('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível trocar a senha.');
    }
  }
  return (
    <form onSubmit={submit} autoComplete="off">
      {error && <ErrorNote>{error}</ErrorNote>}
      <Field label="Senha atual"><input type="password" autoComplete="current-password" className={inputCls} value={cur} onChange={(e) => setCur(e.target.value)} required /></Field>
      <Field label="Nova senha" hint="Pelo menos 8 caracteres."><input type="password" autoComplete="new-password" minLength={8} maxLength={72} className={inputCls} value={next} onChange={(e) => setNext(e.target.value)} required /></Field>
      <Field label="Repetir a nova senha"><input type="password" autoComplete="new-password" className={inputCls} value={again} onChange={(e) => setAgain(e.target.value)} required aria-invalid={mismatch} /></Field>
      {mismatch && <p className="-mt-2 mb-3 text-xs text-danger">As senhas não são iguais.</p>}
      <button className={btnPrimary} disabled={change.isPending || !cur || next.length < 8 || mismatch || !again}>{change.isPending ? 'Trocando…' : 'Trocar senha'}</button>
    </form>
  );
}

const supported = typeof Notification !== 'undefined';

function NotifySettings() {
  const { prefs, set } = useNotifyPrefs();
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(supported ? Notification.permission : 'unsupported');
  const rows = [
    ['habits', 'Hábitos', 'Na hora de cada vez e, se passar de 30 min, como atrasado (repete de hora em hora).'],
    ['meds', 'Medicamentos e vitaminas', 'Na hora da dose e atrasadas (repete de hora em hora).'],
    ['water', 'Beber água', 'Enquanto a meta do dia não for batida, entre 08:00 e 21:30.'],
    ['tasks', 'Tarefas de Trabalho, Pessoal e Casa', 'Atrasadas a cada 3 h; as de hoje de manhã e às 18h; as de amanhã à noite.'],
  ] as const;
  return (
    <div className="space-y-2">
      {rows.map(([k, label, desc]) => (
        <label key={k} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-panel2 p-3">
          <input type="checkbox" className="mt-1" checked={prefs[k]} onChange={(e) => set(k, e.target.checked)} />
          <span><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-muted">{desc}</span></span>
        </label>
      ))}
      {prefs.water && (
        <label className="flex items-center gap-2 pl-1 text-sm">
          Lembrar de água a cada
          <select value={prefs.waterEvery} onChange={(e) => set('waterEvery', Number(e.target.value))} className={`${inputCls} !w-auto`}>
            <option value={60}>1 hora</option><option value={90}>1h30</option><option value={120}>2 horas</option><option value={180}>3 horas</option>
          </select>
        </label>
      )}
      <div className="rounded-xl border border-line p-3 text-sm">
        <div className="mb-1 font-semibold">Avisos do navegador</div>
        {perm === 'granted' && <p className="text-xs text-muted">Ativados. Eles aparecem enquanto o Habit Sphere estiver aberto em alguma aba. O sino sempre mostra os lembretes, mesmo com os avisos desligados.</p>}
        {perm === 'default' && <button type="button" className={btnGhost} onClick={() => Notification.requestPermission().then(setPerm)}>Ativar avisos no navegador</button>}
        {perm === 'denied' && <p className="text-xs text-muted">Bloqueados neste navegador. Libere nas permissões do site para recebê-los.</p>}
        {perm === 'unsupported' && <p className="text-xs text-muted">Este navegador não oferece avisos do sistema. Os lembretes aparecem no sino.</p>}
      </div>
      <p className="text-xs text-muted">Estas escolhas valem só para este aparelho e navegador.</p>
    </div>
  );
}

const NAV = [
  ['perfil', 'Perfil'], ['aparencia', 'Aparência'], ['fuso', 'Fuso horário'], ['metas', 'Metas e rotina'], ['avisos', 'Avisos'], ['senha', 'Senha'], ['dados', 'Dados e segurança'],
] as const;

export function SettingsPage() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);
  return (
    <>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-semibold">Configurações</h1>
        <p className="text-sm text-muted">Tudo o que você pode ajustar na sua conta e no app. Dúvidas? Veja a <Link to="/ajuda" className="underline">Central de ajuda</Link>.</p>
      </div>
      <nav aria-label="Seções" className="mb-5 flex flex-wrap gap-1.5">
        {NAV.map(([id, label]) => <a key={id} href={`#${id}`} className="rounded-full border border-line bg-panel px-3 py-1 text-xs font-semibold text-muted hover:text-ink">{label}</a>)}
      </nav>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Section id="perfil" title="Perfil" icon="user"><ProfileForm /><AvatarForm /><EmailForm /></Section>
          <Section id="aparencia" title="Aparência" icon="palette" hint="O tema fica salvo neste aparelho."><ThemeChoice /></Section>
          <Section id="fuso" title="Fuso horário" icon="clock"><TimezoneForm /></Section>
        </div>
        <div className="space-y-4">
          <div id="metas" className="scroll-mt-4"><GoalsCard /></div>
          <Section id="avisos" title="Avisos" icon="bell"><NotifySettings /></Section>
          <Section id="senha" title="Senha" icon="shield" hint="Ao trocar a senha, os outros aparelhos são desconectados."><PasswordForm /></Section>
          <Section id="dados" title="Dados e segurança" icon="health"><DataSecurity /></Section>
        </div>
      </div>
    </>
  );
}
