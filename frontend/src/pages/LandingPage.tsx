import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Icon, iconComponent } from '../components/Icon';
import { Logo, LogoMark } from '../components/Logo';
import { PeakBanner } from '../components/PeakBanner';
import { peakYear } from '../lib/format';
import { useTheme } from '../store/theme';

const CREATE = '/entrar?modo=criar';
const LOGIN = '/entrar';

const cta =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-6 py-3 text-base font-semibold text-on-gold shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_10px_24px_-10px_var(--color-gold)] transition hover:brightness-110';
const ctaGhost =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-panel2 px-6 py-3 text-base font-semibold text-ink transition hover:bg-panel3';

/* ---------- Cabeçalho ---------- */

function ThemeSwitch() {
  const { theme, toggle } = useTheme();
  const light = theme === 'light';
  return (
    <button type="button" onClick={toggle} aria-label={light ? 'Usar tema escuro' : 'Usar tema claro'} title={light ? 'Tema escuro' : 'Tema claro'} className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-panel2 text-muted transition hover:text-ink">
      <Icon name={light ? 'moon' : 'sun'} size={17} />
    </button>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5">
        <Link to="/" aria-label="Habit Sphere, início"><Logo size={34} /></Link>
        <nav aria-label="Seções" className="ml-6 hidden items-center gap-6 text-sm font-medium text-muted md:flex">
          <a href="#como-funciona" className="hover:text-ink">Como funciona</a>
          <a href="#recursos" className="hover:text-ink">Recursos</a>
          <a href="#telas" className="hover:text-ink">Telas</a>
          <a href="#niveis" className="hover:text-ink">Níveis</a>
          <a href="#privacidade" className="hover:text-ink">Seus dados</a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeSwitch />
          <Link to={LOGIN} className="rounded-lg px-3 py-2 text-sm font-semibold text-ink transition hover:bg-panel2">Entrar</Link>
          <Link to={CREATE} className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-gold transition hover:brightness-110">Criar conta</Link>
        </div>
      </div>
    </header>
  );
}

/* ---------- Hero: o universo de esferas ---------- */

interface Orb { x: number; y: number; r: number; hex: string; icon: string; label: string; progress: number }

const ORBS: Orb[] = [
  { x: 262, y: 215, r: 118, hex: '#A78BFA', icon: 'book', label: 'Estudos', progress: 0.82 },
  { x: 98, y: 318, r: 78, hex: '#4ECDC4', icon: 'dumbbell', label: 'Corpo', progress: 1 },
  { x: 438, y: 112, r: 62, hex: '#FF6B6B', icon: 'home', label: 'Casa', progress: 0.5 },
  { x: 432, y: 338, r: 50, hex: '#6EE7B7', icon: 'water', label: 'Água', progress: 0.66 },
  { x: 96, y: 112, r: 40, hex: '#F2B84B', icon: 'target', label: 'Foco', progress: 0.3 },
];

function UniverseArt() {
  const uid = useId().replace(/:/g, '');
  return (
    <figure className="m-0">
      <svg viewBox="0 0 520 440" className="space-panel w-full rounded-2xl" role="img" aria-label="Exemplo de universo com cinco esferas: Estudos, Corpo, Casa, Água e Foco. Quanto mais você investe numa área, maior a esfera.">
        <defs>
          {ORBS.map((o, i) => (
            <radialGradient key={o.label} id={`${uid}g${i}`} cx="32%" cy="28%" r="75%">
              <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
              <stop offset="40%" stopColor={o.hex} />
              <stop offset="100%" stopColor={o.hex} stopOpacity="0.72" />
            </radialGradient>
          ))}
        </defs>
        {/* estrelas fixas: pontos pequenos dão a sensação de espaço sem animar nada */}
        {[[40, 40, 1.4], [180, 30, 1], [330, 52, 1.6], [488, 214, 1.2], [214, 410, 1.4], [350, 420, 1], [30, 230, 1.2], [500, 60, 1], [150, 190, 0.9], [380, 230, 1]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.55} />
        ))}
        {ORBS.map((o, i) => {
          const ring = o.r + 11;
          const circ = 2 * Math.PI * ring;
          const Cmp = iconComponent(o.icon);
          const s = o.r * 0.78;
          return (
            <g key={o.label} transform={`translate(${o.x} ${o.y})`}>
              <circle r={ring} fill="none" stroke="#fff" strokeOpacity="0.08" strokeWidth="4" />
              <circle r={ring} fill="none" stroke={o.hex} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${o.progress * circ} ${circ}`} transform="rotate(-90)" />
              <g className="orb-breathe" style={{ animationDelay: `${-i * 1.3}s` }}>
                <circle r={o.r} fill={`url(#${uid}g${i})`} style={{ filter: `drop-shadow(0 0 ${10 + o.r * 0.25}px ${o.hex}77)` }} />
                <Cmp x={-s / 2} y={-s / 2 - (o.r > 60 ? 8 : 0)} width={s} height={s} color="#0a0a14" strokeWidth={1.7} opacity={0.78} aria-hidden />
                {o.r > 60 && <text y={o.r * 0.5} textAnchor="middle" fontSize={o.r > 100 ? 17 : 14} fontWeight={700} fill="#0a0a14" opacity={0.8} style={{ fontFamily: 'var(--font-display)' }}>{o.label}</text>}
              </g>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-xs text-dim">Exemplo ilustrativo. O anel mostra o progresso de hoje; o tamanho da esfera, o quanto você investiu na área.</figcaption>
    </figure>
  );
}

function Hero() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-12 lg:grid-cols-[1.02fr_1fr] lg:gap-14 lg:pb-24 lg:pt-20">
      <div>
        <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.5rem]">
          Cada hábito vira uma esfera.
          <span className="mt-3 block max-w-[28rem] text-balance text-[0.55em] font-semibold leading-snug text-muted">Quanto mais você investe, mais ela cresce.</span>
        </h1>
        <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-muted">
          Hábitos, hobbies, tarefas, saúde e as metas do ano num só painel, com sequência, nível e recompensas para manter a constância dia após dia.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to={CREATE} className={cta}>Criar minha conta</Link>
          <Link to={LOGIN} className={ctaGhost}>Já tenho conta</Link>
        </div>
        <p className="mt-4 text-sm text-dim">Funciona no navegador, no computador e no celular.</p>
      </div>
      <UniverseArt />
    </section>
  );
}

/* ---------- Como funciona (uma sequência de verdade) ---------- */

const STEPS = [
  { icon: 'sprout', title: 'Monte suas áreas', text: 'Crie áreas da vida, como estudos, corpo e casa, e dentro delas os hábitos e hobbies. Defina de 1 a 6 vezes por dia e quantos minutos cada vez.' },
  { icon: 'done', title: 'Marque o dia', text: 'O Painel mostra o que fazer agora, na ordem dos horários. Marque cada vez que cumprir, ou use a tela de foco com cronômetro.' },
  { icon: 'sparkles', title: 'Veja a esfera crescer', text: 'Cada dia cumprido soma XP, sequência e moedas. As esferas crescem, você sobe de nível e troca as moedas por recompensas.' },
];

function Steps() {
  return (
    <section id="como-funciona" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16">
      <h2 className="max-w-xl font-display text-3xl font-bold leading-tight sm:text-4xl">Do primeiro hábito ao nível seguinte em três passos</h2>
      <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0">
        {STEPS.map((s, i) => (
          <li key={s.title} className="md:px-6 md:first:pl-0 md:last:pr-0">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-full border border-gold/60 bg-panel font-display text-lg font-bold text-gold">{i + 1}</span>
              <Icon name={s.icon} size={22} className="text-violet" />
            </div>
            <h3 className="mt-4 font-display text-xl font-semibold">{s.title}</h3>
            <p className="mt-2 max-w-sm leading-relaxed text-muted">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------- Inspiração ---------- */

/** Ilustração original: livro aberto com um broto que cresce até virar uma esfera dourada. */
function SproutBook() {
  return (
    <svg viewBox="0 0 220 170" className="w-full max-w-[260px] shrink-0" role="img" aria-label="Ilustração de um livro aberto com um broto que cresce até virar uma esfera dourada">
      <defs>
        <radialGradient id="sb-orb" cx="32%" cy="28%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity=".7" />
          <stop offset=".45" stopColor="#ffc247" />
          <stop offset="1" stopColor="#f08a00" />
        </radialGradient>
      </defs>
      <ellipse cx="110" cy="152" rx="86" ry="9" fill="var(--color-violet)" opacity=".18" />
      <path d="M110 140C92 128 60 126 24 134V70C60 62 92 64 110 78Z" fill="var(--color-panel2)" stroke="var(--color-violet)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M110 140C128 128 160 126 196 134V70C160 62 128 64 110 78Z" fill="var(--color-panel3)" stroke="var(--color-violet)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M38 88C62 84 84 86 100 94M38 102C62 98 84 100 100 108M38 116C58 113 78 114 92 120" fill="none" stroke="var(--color-violet)" strokeWidth="2" strokeLinecap="round" opacity=".45" />
      <path d="M182 88C158 84 136 86 120 94M182 102C158 98 136 100 120 108M182 116C162 113 142 114 128 120" fill="none" stroke="var(--color-violet)" strokeWidth="2" strokeLinecap="round" opacity=".45" />
      <path d="M110 138C110 118 110 100 110 74" fill="none" stroke="var(--color-ok)" strokeWidth="4" strokeLinecap="round" />
      <path d="M110 112C96 112 88 102 88 92C100 92 110 98 110 112Z" fill="var(--color-ok)" />
      <path d="M110 96C124 96 132 86 132 76C120 76 110 82 110 96Z" fill="var(--color-ok)" opacity=".85" />
      <circle cx="110" cy="46" r="26" fill="none" stroke="var(--color-gold)" strokeWidth="2" strokeDasharray="4 6" opacity=".6" />
      <circle cx="110" cy="46" r="17" fill="url(#sb-orb)" style={{ filter: 'drop-shadow(0 0 8px rgb(255 194 71 / 0.6))' }} />
      <circle cx="40" cy="30" r="2" fill="var(--color-gold)" opacity=".7" /><circle cx="186" cy="38" r="2.5" fill="var(--color-gold)" opacity=".7" /><circle cx="160" cy="14" r="1.6" fill="var(--color-violet)" />
    </svg>
  );
}

function Inspiration() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-16">
      <div className="flex flex-col items-center gap-6 rounded-2xl border border-line bg-panel p-6 sm:flex-row sm:gap-10 sm:p-8">
        <SproutBook />
        <div>
          <h2 className="font-display text-2xl font-bold leading-tight sm:text-3xl">Inspirado em Hábitos Atômicos</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted">
            A ideia central do livro de James Clear, a de que pequenas ações repetidas todos os dias transformam quem você é, guiou o app. Por isso ele mostra o que fazer agora, registra cada vez que você cumpre e deixa a sequência e o crescimento das esferas bem à vista.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ---------- Veja por dentro: telas reais do app ---------- */

const SCREENS = [
  { id: 'painel', tab: 'Painel', alt: 'Painel do dia com cartões de resumo, relógio digital e a lista de hábitos de hoje com horários e barras de progresso', text: 'O dia inteiro numa tela: o que já foi feito, o que falta e o que vem agora, na ordem dos horários.' },
  { id: 'universo', tab: 'Universo', alt: 'Universo de esferas coloridas, uma para cada área da vida, em tamanhos diferentes', text: 'Cada área da sua vida vira uma esfera. As que recebem mais atenção crescem, e você pode arrastá-las e reorganizar.' },
  { id: 'relatorios', tab: 'Relatórios', alt: 'Relatórios com o placar de hoje, da semana e do mês e as principais métricas do período', text: 'Placar de hoje, da semana e do mês, com gráficos e a comparação com o período anterior.' },
  { id: 'missoes', tab: 'Missões', alt: 'Mapa de missões do ano, com metas principais e secundárias ligadas por caminhos', text: 'As metas do ano em um mapa, divididas entre principais e secundárias, mostrando o que já foi cumprido.' },
] as const;

function Showcase() {
  const [id, setId] = useState<(typeof SCREENS)[number]['id']>('painel');
  const theme = useTheme((s) => s.theme);
  const cur = SCREENS.find((s) => s.id === id)!;
  return (
    <section id="telas" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="max-w-xl font-display text-3xl font-bold leading-tight sm:text-4xl">Veja o app por dentro</h2>
        <p className="mt-3 max-w-xl text-muted">Telas reais, com dados de demonstração.</p>
        <div role="tablist" aria-label="Telas do app" className="mt-8 inline-flex flex-wrap gap-1 rounded-lg bg-panel2 p-1">
          {SCREENS.map((s) => (
            <button key={s.id} type="button" role="tab" id={`tab-${s.id}`} aria-selected={id === s.id} aria-controls="painel-tela" onClick={() => setId(s.id)} className={`rounded-md px-4 py-2 text-sm font-semibold transition ${id === s.id ? 'bg-panel3 text-ink' : 'text-muted hover:text-ink'}`}>
              {s.tab}
            </button>
          ))}
        </div>
        <div id="painel-tela" role="tabpanel" aria-labelledby={`tab-${id}`} className="mt-6">
          <p className="mb-4 max-w-2xl leading-relaxed text-muted">{cur.text}</p>
          <div className="overflow-hidden rounded-xl border border-line bg-panel shadow-[0_30px_60px_-30px_var(--shadow)]">
            <div className="flex items-center gap-1.5 border-b border-line bg-panel2 px-4 py-2.5" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-danger/70" /><span className="h-2.5 w-2.5 rounded-full bg-gold/80" /><span className="h-2.5 w-2.5 rounded-full bg-ok/70" />
            </div>
            <img key={`${id}-${theme}`} src={`/telas/${id}-${theme}.jpg`} alt={cur.alt} width={1280} height={900} loading="lazy" decoding="async" className="block h-auto w-full" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Recursos: lista editorial, sem cartões iguais ---------- */

const FEATURES: { icon: string; color: string; title: string; text: string }[] = [
  { icon: 'home', color: '#A78BFA', title: 'Painel do dia', text: 'Hábitos e hobbies por horário, afazeres de Trabalho, Pessoal e Casa com prazo, e a sequência geral que só conta quando você fecha o dia.' },
  { icon: 'clock', color: '#60A5FA', title: 'Rotina', text: 'A linha do tempo do dia com seus horários, o sono e a meta de água em um só lugar.' },
  { icon: 'health', color: '#6EE7B7', title: 'Saúde e foco', text: 'Controle de medicamentos e vitaminas com horários, doses e confirmação, e o tempo de tela contra a sua meta.' },
  { icon: 'crown', color: '#F2B84B', title: `Missões ${peakYear()}`, text: 'Metas grandes do ano, divididas em principais e secundárias, num mapa que mostra o quanto falta.' },
  { icon: 'chart', color: '#F97BA0', title: 'Relatórios', text: 'Placar do período, adesão dia a dia, mapa de calor por hábito e comparação entre áreas.' },
  { icon: 'bell', color: '#FB923C', title: 'Avisos que você controla', text: 'O sino e o navegador lembram de hábitos atrasados, doses, água e tarefas. Você escolhe o que quer receber.' },
];

function Features() {
  return (
    <section id="recursos" className="scroll-mt-20 border-y border-line bg-panel/50">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="font-display text-3xl font-bold leading-tight sm:text-4xl">Tudo o que você organiza, na mesma tela</h2>
          <p className="mt-4 max-w-md leading-relaxed text-muted">
            Em vez de um app para hábitos, outro para tarefas e uma planilha para as metas, o Habit Sphere junta as três coisas e mostra como elas se somam.
          </p>
        </div>
        <ul className="divide-y divide-line">
          {FEATURES.map((f) => (
            <li key={f.title} className="flex gap-4 py-5 first:pt-0">
              <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full" style={{ background: `radial-gradient(circle at 32% 28%, #fff8, ${f.color} 45%, ${f.color}bb)` }}>
                <Icon name={f.icon} size={19} className="text-[#0a0a14]/80" />
              </span>
              <div>
                <h3 className="font-display text-lg font-semibold">{f.title}</h3>
                <p className="mt-1 leading-relaxed text-muted">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Níveis: uma escada ---------- */

const LADDER = [
  { level: 1, title: 'Novato' },
  { level: 5, title: 'Aprendiz' },
  { level: 10, title: 'Aventureiro' },
  { level: 15, title: 'Veterano' },
  { level: 20, title: 'Herói' },
  { level: 30, title: 'Lenda' },
  { level: 45, title: 'Mestre da Esfera' },
];

function Levels() {
  return (
    <section id="niveis" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
        <div>
          <h2 className="font-display text-3xl font-bold leading-tight sm:text-4xl">Constância dá nível. Nível dá título.</h2>
          <p className="mt-4 max-w-md leading-relaxed text-muted">
            Cada hábito cumprido rende XP e moedas. Com o XP você sobe de nível; com as moedas, resgata as recompensas que você mesmo cadastra na loja.
          </p>
          <ul className="mt-6 space-y-3 text-muted">
            <li className="flex gap-3"><Icon name="trophy" size={20} className="mt-0.5 shrink-0 text-gold" /><span><b className="text-ink">93 conquistas</b> em 7 categorias, de sequências a metas concluídas.</span></li>
            <li className="flex gap-3"><Icon name="flame" size={20} className="mt-0.5 shrink-0 text-gold" /><span><b className="text-ink">Sequência geral</b>: o dia só conta quando todos os hábitos e afazeres do dia estão fechados.</span></li>
            <li className="flex gap-3"><Icon name="gift" size={20} className="mt-0.5 shrink-0 text-gold" /><span><b className="text-ink">Loja de recompensas</b> com os seus prêmios, do cinema ao jantar fora.</span></li>
          </ul>
        </div>
        <div>
        <ol className="flex items-end gap-1.5 sm:gap-2" aria-label="Títulos por nível">
          {LADDER.map((s, i) => (
            <li key={s.title} className="flex min-w-0 flex-1 flex-col justify-end">
              <span className="mb-1.5 hidden break-words text-center sm:block font-display text-[11px] font-semibold leading-tight text-muted sm:text-xs">{s.title}</span>
              <div
                className="flex items-start justify-center rounded-t-lg border border-b-0 pt-2 font-display text-sm font-bold"
                style={{
                  height: 54 + i * 32,
                  borderColor: i === LADDER.length - 1 ? 'var(--color-gold)' : 'var(--color-line)',
                  background: i === LADDER.length - 1 ? 'linear-gradient(180deg, color-mix(in srgb, var(--color-gold) 45%, transparent), color-mix(in srgb, var(--color-gold) 8%, transparent))' : `color-mix(in srgb, var(--color-violet) ${10 + i * 5}%, var(--color-panel))`,
                  color: i === LADDER.length - 1 ? 'var(--color-gold)' : 'var(--color-ink)',
                }}
              >
                {s.level}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-muted sm:hidden">{LADDER.map((s) => `${s.level} ${s.title}`).join(' · ')}</p>
        </div>
      </div>
    </section>
  );
}

/* ---------- Avatar e visual ---------- */

const LOOKS: { icon: string | null; color: string }[] = [
  { icon: 'dumbbell', color: '#4ECDC4' },
  { icon: 'book', color: '#A78BFA' },
  { icon: null, color: '#F2B84B' },
  { icon: 'lotus', color: '#F97BA0' },
  { icon: 'target', color: '#60A5FA' },
];

function Personalize() {
  return (
    <section className="border-y border-line bg-panel/50">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <div className="order-2 lg:order-1">
          <div className="flex flex-wrap items-center gap-4">
            {LOOKS.map((l, i) => (
              <Avatar key={i} user={{ name: 'Maria', avatarColor: l.color as never, avatarIcon: l.icon, avatarPhoto: null }} size={i === 2 ? 104 : 80} />
            ))}
          </div>
        </div>
        <div className="order-1 lg:order-2">
          <h2 className="font-display text-3xl font-bold leading-tight sm:text-4xl">Do seu jeito</h2>
          <p className="mt-4 max-w-lg leading-relaxed text-muted">
            Use a sua foto no perfil ou escolha entre mais de 2.000 ícones e qualquer cor. As mesmas opções valem para cada área, hábito e medicamento. O tema claro e o escuro seguem o seu gosto.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ---------- Privacidade ---------- */

const OWN = [
  { icon: 'download', title: 'Exporte tudo', text: 'Baixe todos os seus dados num arquivo quando quiser.' },
  { icon: 'trash', title: 'Apague a conta', text: 'Exclua a conta e tudo o que está nela, sem pedir a ninguém.' },
  { icon: 'shield', title: 'Controle o acesso', text: 'Saia de todos os aparelhos de uma vez e recupere a senha por e-mail.' },
];

function Own() {
  return (
    <section id="privacidade" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16">
      <h2 className="max-w-2xl font-display text-3xl font-bold leading-tight sm:text-4xl">Seus dados de saúde e rotina são seus</h2>
      <p className="mt-4 max-w-2xl leading-relaxed text-muted">
        O app guarda informações pessoais, como medicamentos e horários. Por isso você tem o controle: levar tudo embora ou apagar tudo, a qualquer momento.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {OWN.map((o) => (
          <div key={o.title} className="rounded-2xl border border-line bg-panel p-5">
            <Icon name={o.icon} size={22} className="text-violet" />
            <h3 className="mt-3 font-display text-lg font-semibold">{o.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">{o.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- Chamada final e rodapé ---------- */

function FinalCta(): ReactNode {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20">
      <div className="relative overflow-hidden rounded-3xl border border-gold/40 px-6 py-14 text-center sm:px-12" style={{ background: 'radial-gradient(ellipse 70% 120% at 50% 0%, color-mix(in srgb, var(--color-gold) 22%, transparent), transparent 70%), var(--color-panel)' }}>
        <div className="mx-auto mb-5 w-fit"><LogoMark size={52} /></div>
        <h2 className="mx-auto max-w-2xl font-display text-3xl font-bold leading-tight sm:text-4xl">
          Busque o seu auge em <span className="text-gold">{peakYear()}</span>.
        </h2>
        <p className="mx-auto mt-4 max-w-lg leading-relaxed text-muted">Crie a conta, monte a primeira esfera e marque o primeiro dia hoje.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to={CREATE} className={cta}>Criar minha conta</Link>
          <Link to={LOGIN} className={ctaGhost}>Entrar</Link>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-8 text-sm text-muted">
        <Logo size={28} />
        <nav aria-label="Rodapé" className="flex flex-wrap gap-x-6 gap-y-2">
          <Link to={LOGIN} className="hover:text-ink">Entrar</Link>
          <Link to={CREATE} className="hover:text-ink">Criar conta</Link>
        </nav>
        <span className="ml-auto text-dim">Versão {__APP_VERSION__}</span>
      </div>
      <p className="mx-auto max-w-6xl px-5 pb-8 text-xs leading-relaxed text-dim">
        Inspirado no livro Hábitos Atômicos, de James Clear. O Habit Sphere é um projeto independente, sem vínculo com o autor nem com a editora.
      </p>
    </footer>
  );
}

export function LandingPage() {
  useEffect(() => {
    const prev = document.title;
    document.title = 'Habit Sphere: transforme hábitos em esferas que crescem';
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <div className="min-h-screen">
      <PeakBanner />
      <Header />
      <main>
        <Hero />
        <Steps />
        <Inspiration />
        <Features />
        <Showcase />
        <Levels />
        <Personalize />
        <Own />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
