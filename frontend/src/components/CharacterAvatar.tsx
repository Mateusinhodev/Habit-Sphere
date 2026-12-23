import { useId } from 'react';
import { COLORS } from '../lib/palette';
import type { ColorKey } from '../api/types';
import { decodeLook, HAIR_COLORS, OUTFIT_COLORS, shade, SKIN, type Look } from '../lib/character';

const INK = '#2a1a14';

function Hair({ style, color, skin, front }: { style: number; color: string; skin: string; front: boolean }) {
  const dark = shade(color, 0.25);
  const cap = <path d="M32 45C29 25 40 20 50 20C60 20 71 25 68 45C64 36 58 32 50 32C42 32 36 36 32 45Z" fill={color} />;
  if (!front) {
    switch (style) {
      case 2: return <path d="M30 48C25 18 75 18 70 48L73 80L27 80Z" fill={dark} />;
      case 4: return <g fill={dark}><circle cx="34" cy="34" r="11" /><circle cx="66" cy="34" r="11" /><circle cx="42" cy="25" r="12" /><circle cx="58" cy="25" r="12" /><circle cx="50" cy="22" r="11" /><circle cx="29" cy="46" r="8" /><circle cx="71" cy="46" r="8" /></g>;
      case 6: return <path d="M30 48C26 18 74 18 70 48L70 64Q50 70 30 64Z" fill={dark} />;
      case 7: return <g fill={dark}><rect x="26" y="46" width="9" height="30" rx="4.5" /><rect x="65" y="46" width="9" height="30" rx="4.5" /></g>;
      default: return null;
    }
  }
  switch (style) {
    case 1: return cap;
    case 2: return <path d="M32 45C29 24 41 20 50 20C59 20 71 24 68 45C66 38 62 33 54 31C48 36 38 38 32 45Z" fill={color} />;
    case 3: return <g>{cap}<circle cx="50" cy="16" r="8" fill={color} /><circle cx="50" cy="16" r="8" fill="none" stroke={dark} strokeWidth="1.2" /></g>;
    case 4: return <path d="M33 44C32 32 40 27 50 27C60 27 68 32 67 44C63 37 58 34 50 34C42 34 37 37 33 44Z" fill={color} />;
    case 5: return <g><path d="M33 46C31 36 34 30 37 28L37 42Z" fill={shade(skin, 0.18)} /><path d="M67 46C69 36 66 30 63 28L63 42Z" fill={shade(skin, 0.18)} /><path d="M43 33C42 18 46 6 50 4C54 6 58 18 57 33C54 30 46 30 43 33Z" fill={color} /></g>;
    case 6: return <path d="M32 44C31 24 69 24 68 44C62 35 56 32 50 32C44 32 38 35 32 44Z" fill={color} />;
    case 7: return cap;
    default: return null;
  }
}

function Eyes({ kind, hair }: { kind: number; hair: string }) {
  const brow = <path d="M39.5 39.5Q43 37.5 46.5 39.5M53.5 39.5Q57 37.5 60.5 39.5" stroke={shade(hair, 0.15)} strokeWidth="1.6" strokeLinecap="round" fill="none" />;
  const dot = (cx: number) => (<g><circle cx={cx} cy="46" r="2.3" fill={INK} /><circle cx={cx + 0.8} cy="45.2" r="0.8" fill="#fff" /></g>);
  switch (kind) {
    case 1: return <g>{brow}<path d="M39.5 47.5Q43 43 46.5 47.5M53.5 47.5Q57 43 60.5 47.5" stroke={INK} strokeWidth="1.9" strokeLinecap="round" fill="none" /></g>;
    case 2: return <g>{brow}<path d="M39.8 46.5H46.2M53.8 46.5H60.2" stroke={INK} strokeWidth="2" strokeLinecap="round" /><path d="M40.5 47.3Q43 49.6 45.5 47.3M54.5 47.3Q57 49.6 59.5 47.3" stroke={INK} strokeWidth="0.8" fill="none" opacity="0.5" /></g>;
    case 3: return <g>{brow}{[43, 57].map((cx) => (<g key={cx}><circle cx={cx} cy="46" r="3.7" fill="#fff" stroke={INK} strokeWidth="0.7" /><circle cx={cx} cy="46.3" r="2.3" fill="#3a2a8a" /><circle cx={cx} cy="46.3" r="1.1" fill={INK} /><circle cx={cx + 1} cy="45.2" r="0.9" fill="#fff" /></g>))}</g>;
    case 4: return <g>{brow}{dot(43)}<path d="M53.5 47.5Q57 43 60.5 47.5" stroke={INK} strokeWidth="1.9" strokeLinecap="round" fill="none" /></g>;
    default: return <g>{brow}{dot(43)}{dot(57)}</g>;
  }
}

function Mouth({ kind }: { kind: number }) {
  switch (kind) {
    case 1: return <g><path d="M43.5 53.5Q50 63 56.5 53.5Z" fill="#7a2230" stroke={INK} strokeWidth="1" strokeLinejoin="round" /><path d="M45 54.2H55V56H45Z" fill="#fff" /></g>;
    case 2: return <path d="M45.5 56H54.5" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />;
    case 3: return <path d="M45 56Q51 58.5 56.5 53.5" stroke={INK} strokeWidth="1.9" strokeLinecap="round" fill="none" />;
    case 4: return <g><path d="M44 54Q50 60 56 54" stroke={INK} strokeWidth="1.9" strokeLinecap="round" fill="none" /><path d="M47 57.5Q50 64 53 57.5Z" fill="#e8607a" stroke={INK} strokeWidth="0.7" /></g>;
    default: return <path d="M44 54Q50 60 56 54" stroke={INK} strokeWidth="1.9" strokeLinecap="round" fill="none" />;
  }
}

function Beard({ kind, color }: { kind: number; color: string }) {
  const c = shade(color, 0.1);
  switch (kind) {
    case 1: return <path d="M42.5 52.5Q46 50.5 50 52Q54 50.5 57.5 52.5Q54 55 50 53.6Q46 55 42.5 52.5Z" fill={c} />;
    case 2: return <path d="M46 59Q50 57.5 54 59Q54 65 50 66.5Q46 65 46 59Z" fill={c} />;
    case 3: return <path d="M33.5 48Q34 70 50 70Q66 70 66.5 48Q63 61 50 61Q37 61 33.5 48Z" fill={c} />;
    default: return null;
  }
}

function Accessory({ kind, hair }: { kind: number; hair: string }) {
  switch (kind) {
    case 1: return <g fill="none" stroke="#3b3b46" strokeWidth="1.4"><circle cx="43" cy="46" r="5.6" /><circle cx="57" cy="46" r="5.6" /><path d="M48.6 45.5Q50 44.3 51.4 45.5M37.4 45L33.5 43.5M62.6 45L66.5 43.5" /></g>;
    case 2: return <g><rect x="36.5" y="42" width="12.5" height="8" rx="3.5" fill="#15151b" /><rect x="51" y="42" width="12.5" height="8" rx="3.5" fill="#15151b" /><path d="M49 44.5H51M36.5 44L33.5 43M63.5 44L66.5 43" stroke="#15151b" strokeWidth="1.4" /><path d="M38.5 43.8L42 43.8M53 43.8L56.5 43.8" stroke="#fff" strokeWidth="1" opacity="0.5" strokeLinecap="round" /></g>;
    case 3: return <g><ellipse cx="50" cy="30" rx="26" ry="5.5" fill="#4b2e83" /><path d="M32 30Q50 24 68 30L52 0Q50 -1 48 0Z" fill="#5b3a9e" /><path d="M32.5 29Q50 24.5 67.5 29" stroke="#e8c04a" strokeWidth="2.2" fill="none" /><path d="M54 14l1.2 2.6 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4Z" fill="#f3d36b" /></g>;
    case 4: return <g><path d="M34 29L35 14L42.5 22L50 10L57.5 22L65 14L66 29Z" fill="#f2c14b" stroke="#b8851f" strokeWidth="1" strokeLinejoin="round" /><circle cx="50" cy="22" r="2" fill="#e63b5a" /><circle cx="39" cy="24" r="1.4" fill="#3b82f6" /><circle cx="61" cy="24" r="1.4" fill="#22c55e" /></g>;
    case 5: return <g><path d="M31 48C28 14 72 14 69 48" fill="none" stroke="#2e2e38" strokeWidth="3" strokeLinecap="round" /><rect x="27" y="43" width="7" height="12" rx="3.2" fill="#e8c04a" stroke="#2e2e38" strokeWidth="1.2" /><rect x="66" y="43" width="7" height="12" rx="3.2" fill="#e8c04a" stroke="#2e2e38" strokeWidth="1.2" /></g>;
    case 6: return <g><path d="M31.5 38C40 33 60 33 68.5 38L68 43C60 38.5 40 38.5 32 43Z" fill="#e0314b" /><path d="M68 40L77 36L74 42L78 47L69 44Z" fill="#e0314b" /></g>;
    case 7: return <g><path d="M30.5 47C28 16 72 16 69.5 47L64 42V37Q50 30 36 37V42Z" fill="#9aa0ad" stroke="#5c6270" strokeWidth="1.2" strokeLinejoin="round" /><path d="M49 26L51 26L51 41L49 41Z" fill="#5c6270" /><path d="M50 14Q47 6 52 4Q50 10 54 14Z" fill="#dc2626" /></g>;
    default: return null;
  }
}

function Outfit({ kind, color, hairBack }: { kind: number; color: string; hairBack: boolean }) {
  const d = shade(color, 0.25);
  const l = shade(color, -0.3);
  const base = <path d="M13 101C13 83 30 74 50 74C70 74 87 83 87 101Z" fill={color} />;
  if (hairBack) {
    // peças que ficam ATRÁS da cabeça (capuz do arqueiro)
    return kind === 3 ? <path d="M26 56C24 18 76 18 74 56L82 82L18 82Z" fill={d} /> : null;
  }
  switch (kind) {
    case 1: return <g>{base}<path d="M30 76Q50 90 70 76L70 101H30Z" fill={shade(color, 0.12)} /><path d="M50 82V101M38 86Q50 92 62 86" stroke={d} strokeWidth="1.5" fill="none" /><circle cx="22" cy="85" r="9.5" fill="#aab0bd" stroke="#6a7080" strokeWidth="1.2" /><circle cx="78" cy="85" r="9.5" fill="#aab0bd" stroke="#6a7080" strokeWidth="1.2" /><path d="M16 85H28M72 85H84" stroke="#6a7080" strokeWidth="1" /></g>;
    case 2: return <g>{base}<path d="M36 74L50 90L64 74L72 74L72 80L50 96L28 80L28 74Z" fill={d} /><path d="M50 84l1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5Z" fill="#f3d36b" /><path d="M34 74Q50 80 66 74L64 70Q50 76 36 70Z" fill={d} /></g>;
    case 3: return <g>{base}<path d="M30 78Q50 95 70 78L70 74Q50 88 30 74Z" fill={d} /><path d="M24 101L72 78" stroke="#7a5230" strokeWidth="4" /><circle cx="50" cy="86" r="2.6" fill="#f3d36b" /></g>;
    case 4: return <g>{base}<path d="M34 74L50 96L66 74L72 76L50 101L28 76Z" fill={l} /><path d="M30 92Q50 98 70 92L72 98Q50 104 28 98Z" fill={d} /></g>;
    case 5: return <g><path d="M13 101C13 83 30 74 50 74C70 74 87 83 87 101Z" fill="#f5f6fa" stroke="#c9cdd8" strokeWidth="1" /><path d="M38 75L50 101L62 75L50 80Z" fill={color} /><path d="M38 75L33 90L47 101M62 75L67 90L53 101" stroke="#c9cdd8" strokeWidth="1.2" fill="none" /><rect x="64" y="86" width="9" height="7" rx="1" fill="#e5e8f0" stroke="#c9cdd8" strokeWidth="0.8" /></g>;
    case 6: return <g>{base}<path d="M38 75Q50 84 62 75L62 79Q50 89 38 79Z" fill={d} /><path d="M13 96H87V101H13Z" fill="#fff" opacity="0.85" /><path d="M13 90H87V93H13Z" fill="#fff" opacity="0.45" /></g>;
    case 7: return <g>{base}<path d="M38 75Q50 82 62 75L62 78Q50 85 38 78Z" fill={d} /><path d="M36 92H64V95H36Z" fill={l} /></g>;
    default: return <g>{base}<path d="M39 75L50 88L61 75Z" fill={l} /><path d="M38 75L50 90L62 75" stroke={d} strokeWidth="1.6" fill="none" /><path d="M14 94H86" stroke={d} strokeWidth="3" /><rect x="46" y="91.5" width="8" height="6" rx="1" fill="#f3d36b" /></g>;
  }
}

/** Desenha o personagem (busto) em SVG, sem fundo. O fundo e o recorte redondo ficam por conta de quem usa. */
export function CharacterArt({ look }: { look: Look }) {
  const skin = SKIN[look.skin];
  const hair = HAIR_COLORS[look.hairColor];
  const outfit = OUTFIT_COLORS[look.outfitColor];
  const skinD = shade(skin, 0.14);
  const ninja = look.outfit === 7;
  return (
    <g>
      <Hair style={look.hair} color={hair} skin={skin} front={false} />
      <Outfit kind={look.outfit} color={outfit} hairBack />
      <Outfit kind={look.outfit} color={outfit} hairBack={false} />
      <path d="M43.5 58H56.5V76Q50 80 43.5 76Z" fill={skinD} />
      <circle cx="33.2" cy="49" r="3.6" fill={skin} /><circle cx="66.8" cy="49" r="3.6" fill={skin} />
      <ellipse cx="50" cy="46" rx="17.5" ry="19.5" fill={skin} />
      <path d="M48.8 48.5Q47.2 52.5 50.2 53.4" stroke={skinD} strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <ellipse cx="38.5" cy="52.5" rx="3.4" ry="2" fill="#f2748b" opacity="0.22" /><ellipse cx="61.5" cy="52.5" rx="3.4" ry="2" fill="#f2748b" opacity="0.22" />
      <Beard kind={look.beard} color={hair} />
      <Eyes kind={look.eyes} hair={hair} />
      <Mouth kind={look.mouth} />
      {ninja && <g><path d="M32.8 49Q50 47 67.2 49L67 58Q60 68 50 68Q40 68 33 58Z" fill={outfit} /><path d="M32.5 47Q50 44 67.5 47L67.5 50.5Q50 48 32.5 50.5Z" fill={shade(outfit, 0.2)} /></g>}
      <Hair style={look.hair} color={hair} skin={skin} front />
      <Accessory kind={look.accessory} hair={hair} />
    </g>
  );
}

/** Avatar redondo de personagem: fundo em degradê da cor escolhida (ou violeta). */
export function CharacterAvatar({ code, look, bg, size = 36, ring = true }: { code?: string | null; look?: Look; bg?: ColorKey | null; size?: number; ring?: boolean }) {
  const id = useId().replace(/:/g, '');
  const l = look ?? decodeLook(code);
  const base = bg ? COLORS[bg] : '#8b6cf0';
  return (
    <svg width={size} height={size} viewBox="8 4 84 84" aria-hidden className={`shrink-0 rounded-full ${ring ? 'ring-2 ring-gold/70' : ''}`}>
      <defs>
        <linearGradient id={`bg${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={shade(base, -0.25)} /><stop offset="1" stopColor={shade(base, 0.35)} /></linearGradient>
        <clipPath id={`cl${id}`}><circle cx="50" cy="46" r="42" /></clipPath>
      </defs>
      <g clipPath={`url(#cl${id})`}>
        <rect x="0" y="0" width="100" height="100" fill={`url(#bg${id})`} />
        <CharacterArt look={l} />
      </g>
    </svg>
  );
}
