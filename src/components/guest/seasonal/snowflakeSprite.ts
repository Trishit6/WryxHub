/**
 * Pre-renders the six-arm crystal snowflake icon once per color into a small
 * offscreen canvas. Canvas flakes then draw this sprite with rotation and
 * scale, which is much cheaper than stroking every arm for every flake.
 */

const spriteCache = new Map<string, HTMLCanvasElement>();
const SPRITE_SIZE = 64;

const glowCache = new Map<string, HTMLCanvasElement>();
const GLOW_SIZE = 128;
const GLOW_STOPS: Record<GlowProfile, readonly (readonly [number, number])[]> = {
  front: [
    [0, 0.8],
    [0.55, 0.32],
    [1, 0],
  ],
  back: [
    [0, 0.3],
    [1, 0],
  ],
};

export type GlowProfile = 'front' | 'back';

/**
 * Pre-renders the radial halo/glow for a color once into an offscreen canvas.
 * Flakes draw this sprite with `globalAlpha = flake.opacity` instead of building
 * a new radial gradient on every frame, which keeps the snowfall loop free of
 * per-frame allocations while producing the same glow.
 */
export function createGlowSprite(color: string, profile: GlowProfile): HTMLCanvasElement {
  const key = `${profile}|${color}`;
  const cached = glowCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = GLOW_SIZE;
  canvas.height = GLOW_SIZE;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    glowCache.set(key, canvas);
    return canvas;
  }

  const radius = GLOW_SIZE / 2;
  const gradient = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
  for (const [offset, alpha] of GLOW_STOPS[profile]) {
    gradient.addColorStop(offset, `rgba(${color},${alpha})`);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);

  glowCache.set(key, canvas);
  return canvas;
}

export function createSnowflakeSprite(color: string): HTMLCanvasElement {
  const cached = spriteCache.get(color);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    spriteCache.set(color, canvas);
    return canvas;
  }

  const center = SPRITE_SIZE / 2;
  const radius = 25;
  const branchSpecs: readonly [position: number, length: number][] = [
    [0.46, 0.3],
    [0.74, 0.24],
  ];

  ctx.translate(center, center);
  ctx.strokeStyle = `rgb(${color})`;
  ctx.lineWidth = 5.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < 6; i += 1) {
    ctx.save();
    ctx.rotate((Math.PI / 3) * i);

    // Main arm
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    // Rounded V branches on each arm
    for (const [position, length] of branchSpecs) {
      const baseY = -radius * position;
      const reach = radius * length;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      ctx.lineTo(-reach * 0.72, baseY - reach * 0.72);
      ctx.moveTo(0, baseY);
      ctx.lineTo(reach * 0.72, baseY - reach * 0.72);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Inner ring
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.stroke();

  spriteCache.set(color, canvas);
  return canvas;
}
