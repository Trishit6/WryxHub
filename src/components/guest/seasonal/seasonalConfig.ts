/**
 * Seasonal (Winter Wonderland) configuration for the public landing page.
 *
 * Everything seasonal lives behind this config + SeasonalEffects so the whole
 * layer can be removed or disabled without touching the landing page itself.
 * Change the date ranges below to tune when each mode is active.
 */

export type SeasonalMode = 'christmas' | 'newyear' | 'winter';

export interface SeasonRange {
  mode: SeasonalMode;
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
}

/** Active windows (local date, inclusive). Outside these windows nothing renders. */
export const SEASONAL_RANGES: readonly SeasonRange[] = [
  // Christmas: December 1 - December 31
  { mode: 'christmas', startMonth: 12, startDay: 1, endMonth: 12, endDay: 31 },
  // New Year: January 1
  { mode: 'newyear', startMonth: 1, startDay: 1, endMonth: 1, endDay: 1 },
  // January winter: January 2 - January 31
  { mode: 'winter', startMonth: 1, startDay: 2, endMonth: 1, endDay: 31 },
];

export type SeasonalTheme = 'light' | 'dark';

/** RGB triplets (no `rgb()` wrapper) for each particle family. */
export interface SeasonalPalette {
  snow: readonly string[];
  sparkle: readonly string[];
  cursor: readonly string[];
}

export interface SeasonalConfig {
  greeting: string;
  accent: string;
  glow: string;
  /** Darker accent/glow so the greeting dot stays readable on light mode. */
  accentLight: string;
  glowLight: string;
  /** Warm Christmas string lights along the top edge (Christmas only). */
  lights: boolean;
  /** Pine corners, hanging baubles and bottom snow drift (Christmas only). */
  christmasDecor: boolean;
  /** Particle colors per page theme. Light mode uses cool blue flakes so
   * they stay visible on the near-white landing background. */
  palettes: Record<SeasonalTheme, SeasonalPalette>;
  /** Multiplier for the number of star sparkles. */
  sparkleDensity: number;
}

// Light mode: soft icy blues instead of heavy dark blue. They stay visible on
// the near-white guest background without reading as dark ink dots, and the
// pale tones give the halo/glow a frosty feel instead of a muddy blue smudge.
const BLUE_LIGHT_SNOW: readonly string[] = ['126, 164, 204', '104, 146, 190', '156, 186, 216'];
const BLUE_LIGHT_CURSOR: readonly string[] = ['116, 154, 196', '96, 138, 182', '146, 176, 208'];

export const SEASONAL_CONFIG: Record<SeasonalMode, SeasonalConfig> = {
  christmas: {
    greeting: 'Merry Christmas 🎄',
    accent: '#FFD98A',
    glow: 'rgba(255, 214, 140, 0.65)',
    accentLight: '#B45309',
    glowLight: 'rgba(180, 83, 9, 0.35)',
    lights: true,
    christmasDecor: true,
    palettes: {
      dark: {
        snow: ['255, 255, 255', '232, 242, 255', '255, 240, 204'],
        sparkle: ['255, 255, 255', '255, 224, 150', '226, 240, 255'],
        cursor: ['255, 255, 255', '236, 245, 255', '255, 238, 193'],
      },
      light: {
        snow: BLUE_LIGHT_SNOW,
        sparkle: ['217, 146, 20', '47, 111, 184', '88, 142, 204'],
        cursor: BLUE_LIGHT_CURSOR,
      },
    },
    sparkleDensity: 1,
  },
  newyear: {
    greeting: 'Happy New Year ✨',
    accent: '#FFE7A8',
    glow: 'rgba(255, 226, 160, 0.7)',
    accentLight: '#A16207',
    glowLight: 'rgba(161, 98, 7, 0.35)',
    lights: false,
    christmasDecor: false,
    palettes: {
      dark: {
        snow: ['255, 255, 255', '240, 246, 255', '255, 236, 190'],
        sparkle: ['255, 255, 255', '255, 226, 160', '214, 236, 255'],
        cursor: ['255, 255, 255', '255, 240, 200', '236, 245, 255'],
      },
      light: {
        snow: ['132, 168, 208', '108, 150, 194', '160, 190, 220'],
        sparkle: ['201, 132, 10', '62, 120, 198', '120, 160, 200'],
        cursor: ['122, 158, 200', '100, 142, 186', '150, 180, 212'],
      },
    },
    sparkleDensity: 1.65,
  },
  winter: {
    greeting: 'Winter Wonderland ❄️',
    accent: '#BFE4FF',
    glow: 'rgba(160, 214, 255, 0.65)',
    accentLight: '#0369A1',
    glowLight: 'rgba(3, 105, 161, 0.3)',
    lights: false,
    christmasDecor: false,
    palettes: {
      dark: {
        snow: ['255, 255, 255', '226, 240, 255', '204, 228, 255'],
        sparkle: ['255, 255, 255', '196, 226, 255', '230, 244, 255'],
        cursor: ['255, 255, 255', '214, 234, 255'],
      },
      light: {
        snow: ['128, 166, 208', '106, 148, 194', '154, 184, 216'],
        sparkle: ['52, 112, 190', '90, 146, 212', '120, 166, 214'],
        cursor: ['118, 156, 200', '98, 140, 186'],
      },
    },
    sparkleDensity: 0.85,
  },
};

function isInRange(month: number, day: number, range: SeasonRange): boolean {
  const value = month * 100 + day;
  const start = range.startMonth * 100 + range.startDay;
  const end = range.endMonth * 100 + range.endDay;
  // Wrapping ranges (e.g. Dec 26 -> Jan 1) have start > end.
  return start <= end ? value >= start && value <= end : value >= start || value <= end;
}

/**
 * Resolves the active seasonal mode for a date. An explicit query override
 * (`?season=christmas|newyear|winter|off`) wins, which is handy for previewing.
 */
export function resolveSeasonMode(
  date: Date = new Date(),
  override?: string | null,
): SeasonalMode | null {
  if (override) {
    const value = override.trim().toLowerCase();
    if (value === 'off' || value === 'none' || value === 'false') return null;
    if (value === 'christmas' || value === 'newyear' || value === 'winter') return value;
  }
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const match = SEASONAL_RANGES.find((range) => isInRange(month, day, range));
  return match ? match.mode : null;
}

/** Reads the optional `?season=` preview override from the current URL. */
export function readSeasonOverride(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search).get('season');
  } catch {
    return null;
  }
}
