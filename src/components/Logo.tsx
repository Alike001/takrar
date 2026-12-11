// The eight-pointed star (Rub el Hizb), the marker printed in the mushaf to
// divide the Quran into portions. Two squares, one turned 45 degrees.
export function StarMark({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 32 32" className={className} style={style} aria-hidden="true">
      <defs>
        <mask id="star-hole">
          <rect width="32" height="32" fill="white" />
          <circle cx="16" cy="16" r="4" fill="black" />
        </mask>
      </defs>
      <g fill="currentColor" mask="url(#star-hole)">
        <rect x="6.5" y="6.5" width="19" height="19" />
        <rect x="6.5" y="6.5" width="19" height="19" transform="rotate(45 16 16)" />
      </g>
    </svg>
  );
}

export default function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <StarMark className={`h-8 w-8 ${light ? "text-gold" : "text-green"}`} />
      <span
        className={`font-display text-2xl font-semibold tracking-tight ${light ? "text-paper" : "text-green"} ${compact ? "hidden sm:inline" : ""}`}
      >
        Takrar
      </span>
    </span>
  );
}
