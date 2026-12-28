import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  Headphones,
  Radio,
  Snowflake,
  SquareTerminal,
  Users,
} from 'lucide-react';
import { useTheme } from '../../../hooks/useTheme';
import { prefersReducedMotion } from '../../../three/utils/capabilities';
import { getActiveLenis } from '../../../three/hooks/useLenisScroll';
import { ChristmasDecor } from '../seasonal/ChristmasDecor';
import { CursorSnow } from '../seasonal/CursorSnow';
import { SeasonalLights } from '../seasonal/SeasonalLights';
import { SnowfallCanvas } from '../seasonal/SnowfallCanvas';
import {
  readSeasonOverride,
  resolveSeasonMode,
  SEASONAL_CONFIG,
  type SeasonalMode,
} from '../seasonal/seasonalConfig';
import './welcome.css';

type Phase = 'loading' | 'welcome' | 'exiting';

interface SeasonCopy {
  loader: string;
  eyebrow: string;
  headline: string;
  body: string;
}

const SEASON_COPY: Record<SeasonalMode, SeasonCopy> = {
  christmas: {
    loader: 'Preparing your winter workspace',
    eyebrow: "Season's greetings",
    headline: 'Merry Christmas and a bright New Year.',
    body: 'May your holidays be warm, your rooms be calm, and your next launch be loud. Thank you for building with us.',
  },
  newyear: {
    loader: 'Warming up the new year',
    eyebrow: 'Hello, new year',
    headline: 'Happy New Year from WryxHub.',
    body: "A new year of calm rooms, sharp tools, and good company. Here's to what we build together.",
  },
  winter: {
    loader: 'Preparing your winter workspace',
    eyebrow: 'Winter wonderland',
    headline: 'Warm wishes for the winter.',
    body: 'Stay cozy, stay curious, and keep building. Snow or shine, WryxHub is here for your squad.',
  },
};

const FEATURES = [
  {
    Icon: Headphones,
    kicker: 'Voice',
    title: 'Voice rooms',
    body: 'Low-latency WebRTC audio for focus sessions and late-night builds.',
  },
  {
    Icon: Radio,
    kicker: 'Stream',
    title: 'Streams & replays',
    body: 'Share your screen live and revisit every session later.',
  },
  {
    Icon: SquareTerminal,
    kicker: 'Shell',
    title: 'WryxOS shell',
    body: 'Compile Rust, inspect packets, and share a real terminal.',
  },
  {
    Icon: Users,
    kicker: 'Zones',
    title: 'Zones & roles',
    body: 'Rooms with clear ownership and no extra tabs.',
  },
] as const;

const EXIT_MS = 840;
const LOADER_MS = 1400;
const LOADER_MS_REDUCED = 500;
const SCROLL_THRESHOLD = 0.992;

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return reduced;
}

/**
 * Temporary seasonal welcome intro for `/` only.
 *
 * Three phases: a short loading screen, a scroll-through welcome story built
 * from normal stacked full-height sections (so content never overlaps or gets
 * clipped), and an exit curtain that reveals the untouched landing page
 * underneath. Page scroll and Lenis stay locked while the overlay is open; the
 * overlay scrolls natively via `data-lenis-prevent`. Everything cleans up on
 * unmount. Under reduced motion the loader is short and autonomous motion is
 * disabled.
 */
export function WelcomeExperience({
  onFinish,
  onExitStart,
}: {
  onFinish: () => void;
  onExitStart?: () => void;
}) {
  const { isDark } = useTheme();
  const reduced = useReducedMotion();
  const theme = isDark ? 'dark' : 'light';
  const [mode] = useState<SeasonalMode>(
    () => resolveSeasonMode(new Date(), readSeasonOverride()) ?? 'winter',
  );
  const config = SEASONAL_CONFIG[mode];
  const copy = SEASON_COPY[mode];

  const accent = isDark ? config.accent : config.accentLight;
  const rootStyle = { '--wryx-welcome-accent': accent } as CSSProperties;

  const [phase, setPhase] = useState<Phase>('loading');
  const [enterReachable, setEnterReachable] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const progressFillRef = useRef<HTMLSpanElement>(null);

  // Loading screen timer. Short and static under reduced motion.
  useEffect(() => {
    if (phase !== 'loading') return;
    const timer = window.setTimeout(
      () => setPhase('welcome'),
      reduced ? LOADER_MS_REDUCED : LOADER_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase, reduced]);

  // Tell the shell as soon as the exit curtain starts moving so the landing
  // page's seasonal layer is already mounted and running underneath the reveal.
  useEffect(() => {
    if (phase === 'exiting') onExitStart?.();
  }, [phase, onExitStart]);

  // Lock page scroll and pause Lenis while the overlay is mounted.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('wryx-welcome-open');

    const stopLenis = () => {
      const lenis = getActiveLenis();
      if (lenis) lenis.stop();
    };
    stopLenis();
    const raf = window.requestAnimationFrame(stopLenis);
    const settle = window.setTimeout(stopLenis, 80);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(settle);
      root.classList.remove('wryx-welcome-open');
      const lenis = getActiveLenis();
      lenis?.start();
    };
  }, []);

  // Once the exit curtain has moved, unlock at the top of the landing page.
  useEffect(() => {
    if (phase !== 'exiting') return;
    const timer = window.setTimeout(
      () => {
        const lenis = getActiveLenis();
        if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
        window.scrollTo(0, 0);
        onFinish();
      },
      reduced ? 30 : EXIT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase, reduced, onFinish]);

  const finish = useCallback(() => {
    setPhase((current) => (current === 'exiting' ? current : 'exiting'));
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    if (max <= 0) return;
    const progress = Math.max(0, Math.min(1, el.scrollTop / max));
    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${progress})`;
    }
    // Keep the closing button out of the tab order until it is close to view,
    // so Tab never scrolls past the story on its own.
    const nextEnterReachable = progress > 0.55;
    setEnterReachable((current) => (current === nextEnterReachable ? current : nextEnterReachable));
    // Only advance from the welcome phase; ignore scroll noise while loading.
    if (progress >= SCROLL_THRESHOLD) {
      setPhase((current) => (current === 'welcome' ? 'exiting' : current));
    }
  }, []);

  // Recalculate the progress bar if the viewport changes size.
  useEffect(() => {
    window.addEventListener('resize', handleScroll);
    return () => window.removeEventListener('resize', handleScroll);
  }, [handleScroll]);

  // Keep keyboard focus inside the intro: focus the scroll region so arrow
  // keys and Page Down work, trap Tab, and block focus from reaching the
  // page chrome hidden behind the overlay.
  useEffect(() => {
    if (phase !== 'welcome') return;
    scrollRef.current?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const root = rootRef.current;
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>('button, [href], [tabindex="0"]'),
      ).filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = document.activeElement as HTMLElement | null;
      if (!active || !root.contains(active)) {
        e.preventDefault();
        first.focus({ preventScroll: true });
        return;
      }
      if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus({ preventScroll: true });
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [phase]);

  const featureCards = useMemo(
    () =>
      FEATURES.map(({ Icon, kicker, title, body }) => (
        <article key={title} className="wryx-welcome-feature clay-surface-raised">
          <div className="wryx-welcome-feature-top">
            <span className="wryx-welcome-feature-icon" aria-hidden="true">
              <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </span>
            <span className="wryx-welcome-feature-kicker">{kicker}</span>
          </div>
          <h3 className="wryx-welcome-feature-title">{title}</h3>
          <p className="wryx-welcome-feature-body">{body}</p>
        </article>
      )),
    [],
  );

  const isLoading = phase === 'loading';
  const isExiting = phase === 'exiting';

  const sectionReveal = (delay = 0, onMount = false) => ({
    initial: reduced ? false : ({ opacity: 0, y: 24 } as const),
    ...(onMount
      ? { animate: reduced ? undefined : { opacity: 1, y: 0 } }
      : { whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.22 } }),
    transition: { duration: 0.65, delay, ease: 'easeOut' as const },
  });

  return (
    <div
      ref={rootRef}
      className={`wryx-welcome${isExiting ? ' wryx-welcome-exit' : ''}`}
      style={rootStyle}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to WryxHub"
    >
      {/* Seasonal decor layers reuse the isolated landing-page pieces. */}
      {config.lights && <SeasonalLights />}
      {config.christmasDecor && <ChristmasDecor />}
      {!reduced && <SnowfallCanvas mode={mode} theme={theme} />}
      {!reduced && !isLoading && <CursorSnow mode={mode} theme={theme} />}

      {isLoading ? (
        <div className="wryx-welcome-loader" role="status" aria-live="polite">
          <div className="wryx-welcome-loader-ring">
            <span className="wryx-welcome-brand-mark" aria-hidden="true">
              W
            </span>
          </div>
          <span className="wryx-welcome-loader-name">WryxHub</span>
          <div className="wryx-welcome-loader-bar" aria-hidden="true">
            <span className="wryx-welcome-loader-fill" />
          </div>
          <span className="wryx-welcome-loader-caption">{copy.loader}</span>
        </div>
      ) : null}

      {!isLoading && (
        <div className="wryx-welcome-progress" aria-hidden="true">
          <span ref={progressFillRef} className="wryx-welcome-progress-fill" />
        </div>
      )}

      {/* Native scroll container: Lenis is told to ignore it so the reader
          scrolls the welcome story instead of the landing page. */}
      <div
        ref={scrollRef}
        className={`wryx-welcome-scroll no-scrollbar${isLoading ? ' is-loading' : ''}`}
        data-lenis-prevent
        data-lenis-prevent-wheel
        data-lenis-prevent-touch
        data-lenis-prevent-keyboard
        tabIndex={isLoading ? -1 : 0}
        aria-label="Welcome to WryxHub. Scroll down to enter the site."
        aria-hidden={isLoading ? true : undefined}
        onScroll={handleScroll}
      >
        {!isLoading && (
          <div className="wryx-welcome-flow">
            {/* 1. Welcome */}
            <motion.section
              className="wryx-welcome-section wryx-welcome-hero-section"
              {...sectionReveal(0, true)}
            >
              <div className="wryx-welcome-inner wryx-welcome-hero">
                <span className="wryx-welcome-mark" aria-hidden="true">
                  W
                </span>
                <span className="wryx-welcome-eyebrow type-telemetry">
                  Welcome · WryxHub
                </span>
                <h1 className="wryx-welcome-title type-display">
                  <span className="wryx-welcome-title-line">Welcome to</span>
                  <span className="wryx-welcome-title-accent">WryxHub.</span>
                </h1>
                <p className="wryx-welcome-lead type-body">
                  Voice rooms, live streams, and a real Linux shell — one calm
                  workspace for your squad.
                </p>
                <span className="wryx-welcome-season-pill">
                  <span className="wryx-welcome-season-dot" aria-hidden="true" />
                  <span>{config.greeting}</span>
                </span>
                <div className="wryx-welcome-cue" aria-hidden="true">
                  <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
                  <span>Scroll to step inside</span>
                </div>
              </div>
            </motion.section>

            {/* 2. What lives here */}
            <motion.section
              className="wryx-welcome-section wryx-welcome-features-section"
              {...sectionReveal(0)}
            >
              <div className="wryx-welcome-inner wryx-welcome-features-wrap">
                <span className="wryx-welcome-eyebrow type-telemetry">
                  What lives here
                </span>
                <h2 className="wryx-welcome-heading type-display">
                  Everything your squad needs, in one zone.
                </h2>
                <div className="wryx-welcome-features">{featureCards}</div>
              </div>
            </motion.section>

            {/* 3. Seasonal greeting + enter */}
            <motion.section
              className="wryx-welcome-section wryx-welcome-season-section"
              {...sectionReveal(0)}
            >
              <div className="wryx-welcome-inner wryx-welcome-season">
                <span className="wryx-welcome-emblem" aria-hidden="true">
                  <Snowflake className="w-6 h-6" strokeWidth={1.5} />
                </span>
                <span className="wryx-welcome-eyebrow type-telemetry">
                  {copy.eyebrow}
                </span>
                <h2 className="wryx-welcome-title type-display">
                  {copy.headline}
                </h2>
                <p className="wryx-welcome-lead type-body">{copy.body}</p>
                <span className="wryx-welcome-signature type-telemetry">
                  — The WryxHub team
                </span>
                <button
                  type="button"
                  onClick={finish}
                  tabIndex={enterReachable ? 0 : -1}
                  className="wryx-welcome-enter clay-surface-lime wryx-focus"
                >
                  <span>Enter WryxHub</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                </button>
                <span className="wryx-welcome-enter-hint">
                  or keep scrolling to enter
                </span>
              </div>
            </motion.section>
          </div>
        )}
      </div>
    </div>
  );
}
