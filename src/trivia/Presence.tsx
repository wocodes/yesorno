import { useEffect, useState } from 'react';
import type { ImgHTMLAttributes } from 'react';

/** A small green dot shown only while a player is online. */
export function PresenceDot({ online, size = 'h-2.5 w-2.5', ring = true, className = '' }: {
  online?: boolean;
  size?: string;
  ring?: boolean;
  className?: string;
}) {
  if (!online) return null;
  return (
    <span
      role="img"
      aria-label="Online"
      title="Online"
      data-presence-dot="online"
      className={`inline-block shrink-0 rounded-full bg-emerald-400 ${ring ? 'ring-2 ring-slate-900' : ''} ${size} ${className}`}
    />
  );
}

/** Player avatar with an online indicator pinned to the bottom-right corner. */
export function PlayerAvatar({ src, name, online, className = 'h-8 w-8', dotSize = 'h-2.5 w-2.5', ...imgProps }: {
  src?: string;
  name?: string;
  online?: boolean;
  className?: string;
  dotSize?: string;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt' | 'className'>) {
  const [broken, setBroken] = useState(false);
  const { onError, ...rest } = imgProps;
  useEffect(() => { setBroken(false); }, [src]);
  const initials = (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase() || '').join('') || '?';
  const showImage = Boolean(src) && !broken;
  return (
    <span data-presence={online ? 'online' : 'offline'} className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${className}`}>
      {showImage
        ? <img src={src} alt={name || ''} className="block h-full w-full rounded-full bg-white/10 object-cover" onError={e => { setBroken(true); onError?.(e); }} {...rest} />
        : <svg role="img" aria-label={name || 'Player'} viewBox="0 0 100 100" className="block h-full w-full rounded-full bg-white/10 text-white/70">
            <text x="50" y="54" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="38" fontWeight="800">{initials}</text>
          </svg>}
      {online && (
        <span className="pointer-events-none absolute bottom-0 right-0 flex translate-x-1/4 translate-y-1/4">
          <PresenceDot online size={dotSize} />
        </span>
      )}
    </span>
  );
}
