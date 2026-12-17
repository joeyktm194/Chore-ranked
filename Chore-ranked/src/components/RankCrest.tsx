import { useId } from 'react';
import type { Rank } from '../api';

function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const mix = amount > 0 ? 255 : 0;
  const a = Math.abs(amount);
  const ch = (v: number) => Math.round(v + (mix - v) * a);
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

const SHIELD = '60,6 106,24 106,64 60,112 14,64 14,24';
const INNER = '60,16 97,30 97,61 60,100 23,61 23,30';

function Emblem({ tierIndex, color }: { tierIndex: number; color: string }) {
  const dark = shade(color, -0.55);
  if (tierIndex <= 2) {
    // 1, 2 of 3 chevrons voor brons, zilver, goud
    const count = tierIndex + 1;
    const top = 62 - (count - 1) * 8;
    return (
      <g fill="none" stroke={dark} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round">
        {Array.from({ length: count }, (_, i) => (
          <polyline key={i} points={`40,${top + i * 16 - 8} 60,${top + i * 16 + 6} 80,${top + i * 16 - 8}`} />
        ))}
      </g>
    );
  }
  if (tierIndex === 3) {
    // platinum: vierpuntige ster
    return <polygon points="60,32 67,52 86,58 67,64 60,86 53,64 34,58 53,52" fill={dark} />;
  }
  // diamant: geslepen edelsteen
  return (
    <g stroke={dark} strokeWidth={3.5} strokeLinejoin="round" fill="none">
      <polygon points="42,46 52,36 68,36 78,46 60,82" fill={shade(color, 0.35)} />
      <polyline points="42,46 78,46" />
      <polyline points="52,36 56,46 60,82 64,46 68,36" />
    </g>
  );
}

export function RankCrest({ rank, size = 96, showPips = true }: { rank: Rank; size?: number; showPips?: boolean }) {
  const id = useId().replace(/:/g, '');
  const light = shade(rank.color, 0.45);
  const dark = shade(rank.color, -0.35);
  return (
    <svg
      width={size}
      height={size * (showPips ? 1.12 : 1)}
      viewBox={`0 0 120 ${showPips ? 134 : 120}`}
      role="img"
      aria-label={rank.label}
    >
      <defs>
        <linearGradient id={`m${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.45" stopColor={rank.color} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={SHIELD} fill={`url(#m${id})`} />
      <polygon points={INNER} fill={rank.color} stroke={dark} strokeWidth={2} />
      <polygon points={INNER} fill={`url(#s${id})`} />
      <Emblem tierIndex={rank.tierIndex} color={rank.color} />
      {showPips &&
        [0, 1, 2].map((i) => (
          <rect
            key={i}
            x={44 + i * 14}
            y={120}
            width={8}
            height={8}
            transform={`rotate(45 ${48 + i * 14} 124)`}
            fill={i <= rank.divisionIndex ? rank.color : 'transparent'}
            stroke={rank.color}
            strokeWidth={1.5}
          />
        ))}
    </svg>
  );
}
