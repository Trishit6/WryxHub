import { useEffect, useRef } from 'react';
import { SEASONAL_CONFIG, type SeasonalMode, type SeasonalTheme } from './seasonalConfig';
import { createSnowflakeSprite } from './snowflakeSprite';

interface TrailParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
  rot: number;
  spin: number;
}

function pickCursorColor(colors: readonly string[]): string {
  return colors[Math.floor(Math.random() * colors.length)] ?? '255, 255, 255';
}

/**
 * Subtle snow trail around the mouse pointer. Only mounts on fine-pointer
 * desktop viewports when reduced motion is not requested. Listens passively,
 * caps the particle pool, stops its rAF loop when idle, and never blocks
 * clicks, hovers, selection or scrolling.
 */
export function CursorSnow({
  mode,
  theme = 'dark',
}: {
  mode: SeasonalMode;
  theme?: SeasonalTheme;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = SEASONAL_CONFIG[mode].palettes[theme];
    const finePointer = window.matchMedia('(pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let width = 0;
    let height = 0;
    let particles: TrailParticle[] = [];
    let raf = 0;
    let lastTs = 0;
    let running = false;
    let lastX = -999;
    let lastY = -999;

    const isEnabled = () =>
      finePointer.matches && window.innerWidth >= 768 && !reducedMotion.matches;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
      particles = [];
      ctx.clearRect(0, 0, width, height);
    };

    const frame = (ts: number) => {
      if (!running) return;
      const dtMs = Math.min(50, lastTs ? ts - lastTs : 16);
      const step = dtMs / 16.67;
      lastTs = ts;

      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        if (!p) continue;
        p.life -= dtMs;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vy += 0.014 * step;
        p.vx *= 0.994;

        const k = p.life / p.maxLife;
        const alpha = k * 0.85;
        const size = p.r * 2.6 * (0.45 + k * 0.55);
        p.rot += p.spin * step;
        const sprite = createSnowflakeSprite(p.color);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(sprite, -size, -size, size * 2, size * 2);
        ctx.restore();
      }

      if (particles.length > 0) {
        raf = requestAnimationFrame(frame);
      } else {
        running = false;
        ctx.clearRect(0, 0, width, height);
      }
    };

    const start = () => {
      if (running) return;
      running = true;
      lastTs = 0;
      raf = requestAnimationFrame(frame);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isEnabled()) return;
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

      const dist = Math.hypot(e.clientX - lastX, e.clientY - lastY);
      if (dist < 14) return;
      lastX = e.clientX;
      lastY = e.clientY;

      const emit = Math.min(3, 72 - particles.length);
      for (let i = 0; i < emit; i += 1) {
        const maxLife = 650 + Math.random() * 550;
        particles.push({
          x: e.clientX + (Math.random() - 0.5) * 14,
          y: e.clientY + (Math.random() - 0.5) * 10 + 6,
          vx: (Math.random() - 0.5) * 0.34,
          vy: 0.1 + Math.random() * 0.34,
          r: 1.2 + Math.random() * 2.1,
          life: maxLife,
          maxLife,
          color: pickCursorColor(palette.cursor),
          rot: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.004,
        });
      }
      if (emit > 0 && !running) start();
    };

    const onMediaChange = () => {
      if (!isEnabled()) stop();
    };

    const onResize = () => {
      resize();
      ctx.clearRect(0, 0, width, height);
      if (!isEnabled()) stop();
    };

    resize();
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize);
    finePointer.addEventListener('change', onMediaChange);
    reducedMotion.addEventListener('change', onMediaChange);

    return () => {
      stop();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      finePointer.removeEventListener('change', onMediaChange);
      reducedMotion.removeEventListener('change', onMediaChange);
    };
  }, [mode, theme]);

  return <canvas ref={canvasRef} aria-hidden="true" className="wryx-seasonal-cursor" />;
}
