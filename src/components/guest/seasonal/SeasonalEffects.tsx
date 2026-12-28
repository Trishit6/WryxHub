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
 * Temporary Winter Wonderland overlay for the public landing page only.
 *
 * Mounted once on `/` inside GuestLayout. Renders nothing outside the
 * configured seasonal dates (unless `?season=` is set for preview) and under
 * reduced motion keeps only the static greeting and unlit string lights.
 */
export function SeasonalEffects() {
  const [mode] = useState<SeasonalMode | null>(() =>
    resolveSeasonMode(new Date(), readSeasonOverride()),
  );
  const reduced = useReducedMotion();
  const { isDark } = useTheme();

  if (!mode) return null;
  const config = SEASONAL_CONFIG[mode];
  const theme = isDark ? 'dark' : 'light';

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
