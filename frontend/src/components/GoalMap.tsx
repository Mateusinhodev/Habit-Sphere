import { useMemo, useState } from 'react';
import type { Area, Goal } from '../api/types';
import { dueLabel, KINDS, layoutMap, truncate } from '../lib/goals';
import { COLORS } from '../lib/palette';
import { iconComponent } from './Icon';

/** Mapa radial das metas: o ano no centro, as áreas da vida como ramos e as metas como nós coloridos pela importância. */
export function GoalMap({ areas, goals, year, percent, onSelect }: { areas: Area[]; goals: Goal[]; year: number; percent: number; onSelect: (g: Goal) => void }) {
  const map = useMemo(() => layoutMap(areas, goals), [areas, goals]);
  const [hover, setHover] = useState<number | null>(null);
  const hovered = map.areas.flatMap((a) => a.goals).find((g) => g.goal.id === hover) ?? null;
  const circ = 2 * Math.PI * 46;

  return (
    <svg viewBox={`0 0 ${map.width} ${map.height}`} className="h-auto w-full" role="group" aria-label={`Mapa de missões de ${year}`}>
      <defs>
        <radialGradient id="goal-core" cx="35%" cy="30%">
          <stop offset="0%" stopColor="#ffd98a" />
          <stop offset="100%" stopColor="#d99320" />
        </radialGradient>
      </defs>

      {/* ramos: centro -> área -> missão -> secundárias ligadas */}
      {map.areas.map((a) => (
        <g key={`l${a.area.id}`} stroke={COLORS[a.area.color]} strokeOpacity="0.35" strokeWidth="2" fill="none">
          <line x1={map.cx} y1={map.cy} x2={a.x} y2={a.y} />
          {a.goals.map((g) => (
            <line key={g.goal.id} x1={g.fromX} y1={g.fromY} x2={g.x} y2={g.y} strokeDasharray={g.goal.done ? undefined : '5 6'} />
          ))}
        </g>
      ))}

      {/* centro */}
      <g transform={`translate(${map.cx} ${map.cy})`}>
        <circle r="62" fill="url(#goal-core)" />
        <circle r="46" fill="none" stroke="#0a0a14" strokeOpacity="0.2" strokeWidth="5" transform="rotate(-90)" />
        <circle r="46" fill="none" stroke="#0a0a14" strokeOpacity="0.75" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(percent / 100) * circ} ${circ}`} transform="rotate(-90)" />
        <text textAnchor="middle" y="2" fontSize="26" fontWeight="800" fill="#0a0a14">{year}</text>
        <text textAnchor="middle" y="22" fontSize="13" fontWeight="700" fill="#0a0a14">{percent}%</text>
      </g>

      {/* áreas */}
      {map.areas.map((a) => {
        const color = COLORS[a.area.color];
        const AreaIcon = iconComponent(a.area.icon);
        const out = Math.sin(a.angle) > 0.2 ? 1 : -1; // rótulo abaixo na metade de baixo, acima na de cima
        return (
          <g key={`a${a.area.id}`} transform={`translate(${a.x} ${a.y})`}>
            <circle r="30" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="2.5" />
            <AreaIcon x={-13} y={-13} width={26} height={26} color={color} strokeWidth={2} aria-hidden />
            <text y={out * 46 + (out > 0 ? 6 : 0)} textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f0fa">{a.area.name}</text>
            <text y={out * 46 + (out > 0 ? 22 : 16)} textAnchor="middle" fontSize="12" fill="#9298b8">{a.done}/{a.goals.length} cumpridas</text>
          </g>
        );
      })}

      {/* metas */}
      {map.areas.flatMap((a) =>
        a.goals.map(({ goal, x, y, r, labeled, childDone, childTotal }) => {
          const imp = KINDS[goal.kind];
          const Mark = iconComponent(imp.icon);
          const Check = iconComponent('check');
          const label = `${goal.title} — ${imp.label.toLowerCase()}${childTotal ? `, ${childDone} de ${childTotal} missões secundárias cumpridas` : ''}${goal.dueDay ? `, prazo ${dueLabel(goal.dueDay)}` : ''}${goal.done ? ', cumprida' : ''}`;
          const below = y >= map.cy;
          const circR = 2 * Math.PI * (r + 6);
          return (
            <g key={goal.id} transform={`translate(${x} ${y})`} className="cursor-pointer outline-none focus-visible:[&>circle:first-child]:stroke-white" role="button" tabIndex={0} aria-label={label} onMouseEnter={() => setHover(goal.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(goal.id)} onBlur={() => setHover(null)} onClick={() => onSelect(goal)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(goal))}>
              <title>{label}</title>
              <circle r={r + 5} fill="transparent" />
              {childTotal > 0 && (
                <>
                  <circle r={r + 6} fill="none" stroke={imp.color} strokeOpacity="0.25" strokeWidth="3" />
                  <circle r={r + 6} fill="none" stroke={imp.color} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(childDone / childTotal) * circR} ${circR}`} transform="rotate(-90)" />
                </>
              )}
              <circle r={r} fill={goal.done ? `${imp.color}33` : imp.color} stroke={imp.color} strokeWidth={goal.done ? 2.5 : 0} style={goal.done ? undefined : { filter: `drop-shadow(0 0 8px ${imp.color}66)` }} />
              {goal.done ? (
                <Check x={-r * 0.6} y={-r * 0.6} width={r * 1.2} height={r * 1.2} color={imp.color} strokeWidth={3} aria-hidden />
              ) : r >= 14 ? (
                <Mark x={-r * 0.55} y={-r * 0.55} width={r * 1.1} height={r * 1.1} color="#1a1200" strokeWidth={2.2} opacity={0.75} aria-hidden />
              ) : null}
              {labeled && (
                <text y={below ? r + 17 : -r - 10} textAnchor="middle" fontSize="12.5" fontWeight="600" fill={goal.done ? '#8a90b0' : '#e6e6f5'} opacity={goal.done ? 0.85 : 1} paintOrder="stroke" stroke="#0c1024" strokeWidth="4" strokeLinejoin="round">
                {truncate(goal.title, 17)}
              </text>
              )}
              {labeled && (childTotal > 0 || (goal.dueDay && !goal.done)) && (
                <text y={below ? r + 30 : -r - 23} textAnchor="middle" fontSize="10.5" fill="#9298b8" paintOrder="stroke" stroke="#0c1024" strokeWidth="3">{childTotal > 0 ? `${childDone}/${childTotal} ligadas` : dueLabel(goal.dueDay!)}</text>
              )}
            </g>
          );
        }),
      )}
      {/* nome da missão sem rótulo fixo: aparece por cima de tudo ao passar o mouse ou focar */}
      {hovered && !hovered.labeled && (
        <g transform={`translate(${Math.min(Math.max(hovered.x, 110), map.width - 110)} ${hovered.y - hovered.r - 14})`} pointerEvents="none">
          <rect x="-105" y="-16" width="210" height="24" rx="8" fill="#0c1024" stroke="#2c3566" />
          <text textAnchor="middle" y="1" fontSize="12.5" fontWeight="600" fill="#f1f0fa">{truncate(hovered.goal.title, 32)}</text>
        </g>
      )}
    </svg>
  );
}
