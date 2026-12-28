/**
 * Minimal warm-white Christmas bulbs along the top edge. Decorative only:
 * pointer-events none, sits behind the navbar/content, and its twinkle is
 * disabled under prefers-reduced-motion by seasonal.css.
 */
export function SeasonalLights() {
  return (
    <div aria-hidden="true" className="wryx-seasonal-lights">
      {Array.from({ length: 18 }, (_, index) => (
        <span
          key={index}
          className="wryx-seasonal-bulb"
          style={{
            animationDelay: `${((index * 0.47) % 4).toFixed(2)}s`,
            animationDuration: `${(3.2 + (index % 5) * 0.45).toFixed(2)}s`,
          }}
        />
      ))}
    </div>
  );
}
