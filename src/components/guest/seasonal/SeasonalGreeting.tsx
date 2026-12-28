import type { CSSProperties } from 'react';

/**
 * Small floating seasonal pill in the bottom-left corner. Styled with the
 * existing semantic tokens (surface, line, ink, mono font) so it matches the
 * WryxHub design language without touching the page layout.
 */
export function SeasonalGreeting({
  greeting,
  accent,
  glow,
}: {
  greeting: string;
  accent: string;
  glow: string;
}) {
  const style = {
    '--wryx-seasonal-accent': accent,
    '--wryx-seasonal-glow': glow,
  } as CSSProperties;

  return (
    <div className="wryx-seasonal-greeting" style={style}>
      <span className="wryx-seasonal-greeting-dot" aria-hidden="true" />
      <span>{greeting}</span>
    </div>
  );
}
