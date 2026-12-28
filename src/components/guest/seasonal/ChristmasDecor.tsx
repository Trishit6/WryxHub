import { useId } from 'react';

interface Point {
  x: number;
  y: number;
}

interface Needle {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  color: string;
  opacity: number;
}

interface NeedleCluster {
  needles: Needle[];
  berries: { x: number; y: number; r: number }[];
}

/** Same cubic curve used for the pine branch and its needle placement. */
const CURVE = {
  p0: { x: -6, y: 26 },
  p1: { x: 68, y: 18 },
  p2: { x: 172, y: 38 },
  p3: { x: 274, y: 92 },
} as const;

function cubicPoint(t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * CURVE.p0.x + b * CURVE.p1.x + c * CURVE.p2.x + d * CURVE.p3.x,
    y: a * CURVE.p0.y + b * CURVE.p1.y + c * CURVE.p2.y + d * CURVE.p3.y,
  };
}

function cubicTangent(t: number): Point {
  const u = 1 - t;
  const x =
    3 * u * u * (CURVE.p1.x - CURVE.p0.x) +
    6 * u * t * (CURVE.p2.x - CURVE.p1.x) +
    3 * t * t * (CURVE.p3.x - CURVE.p2.x);
  const y =
    3 * u * u * (CURVE.p1.y - CURVE.p0.y) +
    6 * u * t * (CURVE.p2.y - CURVE.p1.y) +
    3 * t * t * (CURVE.p3.y - CURVE.p2.y);
  return { x, y };
}

function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function buildNeedles(): NeedleCluster {
  const rand = createRandom(20261225);
  const needles: Needle[] = [];
  const greens = ['#0c2619', '#123423', '#18442d', '#1f5338', '#286243'];
  const frosts = ['#7fa894', '#9cc0ab', '#b7d3c2'];

  for (let i = 0; i < 150; i += 1) {
    const t = Math.pow(rand(), 0.9);
    const base = cubicPoint(t);
    const tangent = cubicTangent(t);
    const tangentAngle = Math.atan2(tangent.y, tangent.x);
    const side = i % 2 === 0 ? 1 : -1;
    const spread = (0.42 + rand() * 0.62) * side;
    const length = (13 + rand() * 17) * (1 - t * 0.3);
    const angle = tangentAngle + spread + (rand() - 0.5) * 0.2;

    const frosted = rand() < 0.16;
    const color = frosted
      ? frosts[Math.floor(rand() * frosts.length)] ?? '#9cc0ab'
      : greens[Math.floor(rand() * greens.length)] ?? '#18442d';

    needles.push({
      x1: base.x,
      y1: base.y,
      x2: base.x + Math.cos(angle) * length,
      y2: base.y + Math.sin(angle) * length,
      width: 0.75 + rand() * 0.65,
      color,
      opacity: frosted ? 0.3 + rand() * 0.2 : 0.55 + rand() * 0.35,
    });
  }

  // A small natural cluster of muted berries near the corner root.
  const berries = [
    { x: 26, y: 46, r: 4.4 },
    { x: 35, y: 52, r: 3.6 },
    { x: 23, y: 55, r: 3.2 },
    { x: 30, y: 42, r: 2.8 },
  ];

  return { needles, berries };
}

const PINE = buildNeedles();

function PineBranch() {
  // Both corners render this branch, so each copy needs its own gradient ids.
  const uid = useId().replace(/:/g, '');
  const berryId = `wryx-pine-berry-${uid}`;
  const stemId = `wryx-pine-stem-${uid}`;

  return (
    <svg
      viewBox="0 0 280 120"
      className="wryx-christmas-pine-svg"
      focusable="false"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={berryId} cx="36%" cy="30%" r="72%">
          <stop offset="0" stopColor="#b4575a" />
          <stop offset="0.45" stopColor="#7c2430" />
          <stop offset="1" stopColor="#3a0c14" />
        </radialGradient>
        <linearGradient id={stemId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4c3a2c" />
          <stop offset="1" stopColor="#231810" />
        </linearGradient>
      </defs>

      {/* Buds / secondary twigs */}
      <g stroke="#3a2b20" strokeWidth="0.8" fill="none" opacity="0.65">
        <path d="M64 26 C 78 18, 96 14, 114 16" />
        <path d="M138 38 C 152 50, 166 60, 184 68" />
      </g>

      {/* Main stem */}
      <path
        d="M-6 26 C 68 18, 172 38, 274 92"
        fill="none"
        stroke={`url(#${stemId})`}
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Fine pine needles */}
      <g strokeLinecap="round">
        {PINE.needles.map((needle, index) => (
          <line
            key={index}
            x1={needle.x1}
            y1={needle.y1}
            x2={needle.x2}
            y2={needle.y2}
            stroke={needle.color}
            strokeWidth={needle.width}
            opacity={needle.opacity}
          />
        ))}
      </g>

      {/* Muted winter berries */}
      <g>
        {PINE.berries.map((berry, index) => (
          <g key={index}>
            <circle cx={berry.x} cy={berry.y} r={berry.r} fill={`url(#${berryId})`} />
            <circle
              cx={berry.x - berry.r * 0.32}
              cy={berry.y - berry.r * 0.36}
              r={berry.r * 0.22}
              fill="#fff2ec"
              opacity="0.32"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

/**
 * Minimal premium Christmas accents for the public landing page only:
 * - Realistic pine branches in the top corners
 * - Two gently swaying glass baubles (desktop)
 * - A soft snow drift along the bottom edge
 * Purely decorative: pointer-events none, sits behind page content, and all
 * motion is disabled under prefers-reduced-motion by seasonal.css.
 */
export function ChristmasDecor() {
  return (
    <>
      {/* Soft snow drift fixed to the bottom edge (behind content) */}
      <div aria-hidden="true" className="wryx-christmas-snowline" />

      <div aria-hidden="true" className="wryx-christmas-decor">
        <div className="wryx-christmas-pine wryx-christmas-pine-left">
          <PineBranch />
        </div>
        <div className="wryx-christmas-pine wryx-christmas-pine-right">
          <PineBranch />
        </div>

        <div className="wryx-christmas-bauble wryx-christmas-bauble-gold" />
        <div className="wryx-christmas-bauble wryx-christmas-bauble-red" />
      </div>
    </>
  );
}
