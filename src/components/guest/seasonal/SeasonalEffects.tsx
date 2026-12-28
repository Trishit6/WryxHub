import { useEffect, useState } from 'react';
import { useTheme } from '../../../hooks/useTheme';
import { prefersReducedMotion } from '../../../three/utils/capabilities';
import { ChristmasDecor } from './ChristmasDecor';
import { CursorSnow } from './CursorSnow';
import { SeasonalGreeting } from './SeasonalGreeting';
import { SeasonalLights } from './SeasonalLights';
import { SnowfallCanvas } from './SnowfallCanvas';
import {
  readSeasonOverride,
  resolveSeasonMode,
  SEASONAL_CONFIG,
  type SeasonalMode,
} from './seasonalConfig';
import './seasonal.css';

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
 * Temporary Winter Wonderland overlay for the public guest pages.
 *
 * Mounted on `/` (full seasonal layer) and on `/manifesto` and `/arsenal`
 * with `snowOnly` (snowfall only). Renders nothing outside the configured
 * seasonal dates (unless `?season=` is set for preview). Under reduced motion
 * the landing page keeps only the static greeting and unlit string lights,
 * while `snowOnly` renders no animation.
 */
export function SeasonalEffects({ snowOnly = false }: { snowOnly?: boolean } = {}) {
  const [mode] = useState<SeasonalMode | null>(() =>
    resolveSeasonMode(new Date(), readSeasonOverride()),
  );
  const reduced = useReducedMotion();
  const { isDark } = useTheme();

  if (!mode) return null;
  const config = SEASONAL_CONFIG[mode];
  const theme = isDark ? 'dark' : 'light';

  if (snowOnly) {
    return reduced ? null : <SnowfallCanvas mode={mode} theme={theme} />;
  }

  return (
    <>
      {!reduced && <SnowfallCanvas mode={mode} theme={theme} />}
      {!reduced && <CursorSnow mode={mode} theme={theme} />}
      {config.lights && <SeasonalLights />}
      {config.christmasDecor && <ChristmasDecor />}
      <SeasonalGreeting
        greeting={config.greeting}
        accent={isDark ? config.accent : config.accentLight}
        glow={isDark ? config.glow : config.glowLight}
      />
    </>
  );
}
