export function CornerStripesTopLeft({
  className = "",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 131 156" className={className} aria-hidden="true">
      <polygon points="0,0 68,0 0,86" fill="#FF7900" />
      <polygon points="92,0 122,0 0,154 0,116" fill="#FF7900" />
    </svg>
  );
}

export function CornerStripesBottom({
  className = "",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <polygon points="0,200 78,200 218,0 140,0" fill="#FF7900" />
      <polygon points="92,200 112,200 252,0 232,0" fill="#FF7900" />
    </svg>
  );
}
