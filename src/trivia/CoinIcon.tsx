export function GoldCoin({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`inline-block shrink-0 align-[-0.18em] drop-shadow-[0_1px_4px_rgba(255,196,46,0.45)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="gcoin-face" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFF5B8" />
          <stop offset="45%" stopColor="#FFC832" />
          <stop offset="85%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
        <linearGradient id="gcoin-rim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10.5" fill="url(#gcoin-face)" stroke="url(#gcoin-rim)" strokeWidth="1.4" />
      <circle cx="12" cy="12" r="7.4" fill="none" stroke="#FEF9C3" strokeOpacity="0.65" strokeWidth="1" />
      <path
        d="M12 6.8l1.35 2.75 3.05.45-2.2 2.15.52 3.05L12 13.75 9.28 15.2l.52-3.05-2.2-2.15 3.05-.45L12 6.8z"
        fill="#78350F"
        fillOpacity="0.82"
      />
    </svg>
  );
}
