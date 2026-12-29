import { useEffect, useRef } from 'react';
import { SEASONAL_CONFIG, type SeasonalMode, type SeasonalTheme } from './seasonalConfig';
import { createGlowSprite, createSnowflakeSprite } from './snowflakeSprite';

type SnowLayer = 'back' | 'front';

interface Snowflake {
  layer: SnowLayer;
  x: number;
  y: number;
  r: number;
  depth: number;
  speed: number;
  drift: number;
  phase: number;
  opacity: number;
  color: string;
  rot: number;
  spin: number;
}

interface Sparkle {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  color: string;
  life: number;
  maxLife: number;
}

function pick(values: readonly string[]): string {
  return values[Math.floor(Math.random() * values.length)] ?? '255, 255, 255';
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Bold falling-snow layer for the landing page:
 * - Back canvas (z-5): dense bright snow + star sparkles behind the content.
 * - Front canvas (z-15): fewer large, soft out-of-focus flakes in front of the
 *   content for depth. Both canvases are pointer-events: none.
 * Pauses when the tab is hidden, adapts density to the viewport, and cleans up
 * its animation frame and listeners on unmount.
 */
export function SnowfallCanvas({
  mode,
  theme = 'dark',
  calm = false,
}: {
  mode: SeasonalMode;
  theme?: SeasonalTheme;
  /** Reduced-motion mode: fewer flakes and slower fall, never hidden. */
  calm?: boolean;
}) {
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const backCanvas = backRef.current;
    const frontCanvas = frontRef.current;
    if (!backCanvas || !frontCanvas) return;
    const backCtx = backCanvas.getContext('2d');
    const frontCtx = frontCanvas.getContext('2d');
    if (!backCtx || !frontCtx) return;

    const config = SEASONAL_CONFIG[mode];
    const palette = config.palettes[theme];
    const lightTheme = theme === 'light';
    let width = 0;
    let height = 0;
    let raf = 0;
    let lastTs = 0;
    let elapsed = 0;
    let running = false;
    let snow: Snowflake[] = [];
    let sparkles: Sparkle[] = [];

    const makeSnow = (layer: SnowLayer, spread: boolean): Snowflake => {
      const depth = layer === 'front' ? rand(0.8, 1.35) : rand(0.4, 1);
      const radius =
        layer === 'front'
          ? rand(1.8, 3.8)
          : rand(0.75, 1.95) * (0.6 + depth * 1.1);
      const speed =
        layer === 'front'
          ? rand(1.0, 2.2) * (0.7 + depth * 0.6)
          : rand(0.5, 1.4) * (0.6 + depth * 0.9);
      return {
        layer,
        x: rand(0, width),
        // First-load/resize flakes fill the visible viewport so snow is on
        // screen immediately; recycled flakes re-enter from above.
        y: spread ? rand(0, height) : -rand(8, 40),
        r: radius,
        depth,
        speed,
        drift: rand(-0.35, 0.45),
        phase: rand(0, Math.PI * 2),
        opacity:
          layer === 'front'
            ? lightTheme
              ? rand(0.22, 0.42)
              : rand(0.24, 0.5)
            : lightTheme
              ? rand(0.5, 0.82)
              : rand(0.55, 0.96),
        color: pick(palette.snow),
        rot: rand(0, Math.PI * 2),
        spin: rand(-0.0022, 0.0022),
      };
    };

    const makeSparkle = (): Sparkle => {
      const maxLife = rand(5200, 11000);
      return {
        x: rand(0, width),
        y: rand(0, height * 0.94),
        size: rand(2.0, 4.8),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.0016, 0.0034),
        color: pick(palette.sparkle),
        life: rand(0, maxLife),
        maxLife,
      };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const [canvas, ctx] of [
        [backCanvas, backCtx],
        [frontCanvas, frontCtx],
      ] as const) {
        canvas.width = Math.max(1, Math.round(width * dpr));
        canvas.height = Math.max(1, Math.round(height * dpr));
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const mobile = width < 768;
      const area = width * height;
      const densityScale = calm ? 0.5 : 1;
      const targetBack = Math.max(
        24,
        Math.round(
          (mobile
            ? Math.max(34, Math.min(64, area / 10000))
            : Math.max(70, Math.min(150, area / 9000))) * densityScale,
        ),
      );
      const targetFront = Math.max(
        4,
        Math.round(
          (mobile
            ? Math.max(5, Math.min(10, area / 70000))
            : Math.max(10, Math.min(22, area / 70000))) * densityScale,
        ),
      );
      const targetSparkles = Math.max(
        4,
        Math.round((mobile ? 7 : 14) * config.sparkleDensity * densityScale),
      );

      const keepBack = snow.filter((f) => f.layer === 'back');
      const keepFront = snow.filter((f) => f.layer === 'front');
      if (keepBack.length > targetBack) keepBack.length = targetBack;
      while (keepBack.length < targetBack) keepBack.push(makeSnow('back', true));
      if (keepFront.length > targetFront) keepFront.length = targetFront;
      while (keepFront.length < targetFront) keepFront.push(makeSnow('front', true));
      snow = [...keepBack, ...keepFront];

      if (sparkles.length > targetSparkles) sparkles.length = targetSparkles;
      while (sparkles.length < targetSparkles) sparkles.push(makeSparkle());
    };

    const drawSparkle = (s: Sparkle) => {
      const twinkle = Math.max(0, Math.sin(s.life * s.speed + s.phase));
      const alpha = twinkle * twinkle * 0.95;
      if (alpha < 0.02) return;

      backCtx.save();
      backCtx.translate(s.x, s.y);

      const glowRadius = s.size * 4;
      const glow = backCtx.createRadialGradient(0, 0, 0, 0, 0, glowRadius);
      glow.addColorStop(0, `rgba(${s.color},${alpha * 0.85})`);
      glow.addColorStop(1, `rgba(${s.color},0)`);
      backCtx.fillStyle = glow;
      backCtx.beginPath();
      backCtx.arc(0, 0, glowRadius, 0, Math.PI * 2);
      backCtx.fill();

      const radius = s.size * (0.7 + twinkle * 0.7);
      const inner = radius * 0.24;
      backCtx.fillStyle = `rgba(${s.color},${alpha})`;
      backCtx.beginPath();
      backCtx.moveTo(0, -radius);
      backCtx.lineTo(inner, -inner);
      backCtx.lineTo(radius, 0);
      backCtx.lineTo(inner, inner);
      backCtx.lineTo(0, radius);
      backCtx.lineTo(-inner, inner);
      backCtx.lineTo(-radius, 0);
      backCtx.lineTo(-inner, -inner);
      backCtx.closePath();
      backCtx.fill();
      backCtx.restore();
    };

    const drawBackFlake = (flake: Snowflake) => {
      const size = flake.r * 3.1;

      if (flake.r > 1.7) {
        const haloRadius = flake.r * 3.4;
        const halo = createGlowSprite(flake.color, 'back');
        backCtx.save();
        backCtx.globalAlpha = flake.opacity;
        backCtx.drawImage(
          halo,
          flake.x - haloRadius,
          flake.y - haloRadius,
          haloRadius * 2,
          haloRadius * 2,
        );
        backCtx.restore();
      }

      const sprite = createSnowflakeSprite(flake.color);
      backCtx.save();
      backCtx.globalAlpha = flake.opacity;
      backCtx.translate(flake.x, flake.y);
      backCtx.rotate(flake.rot);
      backCtx.drawImage(sprite, -size, -size, size * 2, size * 2);
      backCtx.restore();
    };

    const drawFrontFlake = (flake: Snowflake) => {
      const size = flake.r * 2.9;
      const outer = size * 1.25;
      const glow = createGlowSprite(flake.color, 'front');
      frontCtx.save();
      frontCtx.globalAlpha = flake.opacity;
      frontCtx.drawImage(glow, flake.x - outer, flake.y - outer, outer * 2, outer * 2);
      frontCtx.restore();

      const sprite = createSnowflakeSprite(flake.color);
      frontCtx.save();
      frontCtx.globalAlpha = flake.opacity;
      frontCtx.translate(flake.x, flake.y);
      frontCtx.rotate(flake.rot);
      frontCtx.drawImage(sprite, -size, -size, size * 2, size * 2);
      frontCtx.restore();
    };

    const frame = (ts: number) => {
      if (!running) return;
      const dtMs = Math.min(50, lastTs ? ts - lastTs : 16);
      const step = (dtMs / 16.67) * (calm ? 0.4 : 1);
      lastTs = ts;
      elapsed += dtMs * (calm ? 0.4 : 1);

      backCtx.clearRect(0, 0, width, height);
      frontCtx.clearRect(0, 0, width, height);

      // Gentle wind gusts move the whole field left/right over time.
      const wind =
        Math.sin(elapsed * 0.00024) * 0.5 + Math.sin(elapsed * 0.00011 + 1.7) * 0.28;

      for (const flake of snow) {
        const sway =
          Math.sin(flake.phase + elapsed * 0.0007 * (0.6 + flake.depth) + flake.x * 0.008) *
            (0.34 + flake.depth * 0.18) +
          flake.drift;
        flake.x += (sway + wind * (flake.layer === 'front' ? 1.3 : 0.8)) * step;
        flake.y += flake.speed * step;
        flake.rot += flake.spin * step;
        if (flake.y > height + 24) {
          flake.y = -24;
          flake.x = rand(0, width);
        }
        if (flake.x < -24) flake.x = width + 24;
        else if (flake.x > width + 24) flake.x = -24;

        if (flake.layer === 'front') drawFrontFlake(flake);
        else drawBackFlake(flake);
      }

      for (const sparkle of sparkles) {
        sparkle.life += dtMs;
        if (sparkle.life >= sparkle.maxLife) {
          Object.assign(sparkle, makeSparkle());
          sparkle.life = 0;
        }
        sparkle.x += Math.sin(sparkle.phase + elapsed * 0.0004) * 0.05 * step;
        sparkle.y -= 0.04 * step;
        drawSparkle(sparkle);
      }

      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (running) return;
      running = true;
      lastTs = 0;
      raf = requestAnimationFrame(frame);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop();
      else start();
    };

    // Debounce resizes: mobile browsers fire `resize` while scrolling as the
    // address bar shows/hides. Reallocating both full-screen canvases on every
    // one of those events causes visible stutter, so coalesce them.
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resize();
        backCtx.clearRect(0, 0, width, height);
        frontCtx.clearRect(0, 0, width, height);
      }, 120);
    };

    resize();
    start();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [mode, theme, calm]);

  return (
    <>
      <canvas ref={backRef} aria-hidden="true" className="wryx-seasonal-snow" />
      <canvas ref={frontRef} aria-hidden="true" className="wryx-seasonal-snow-front" />
    </>
  );
}
