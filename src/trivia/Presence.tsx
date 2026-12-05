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
  return (
    <span data-presence={online ? 'online' : 'offline'} className={`relative inline-block shrink-0 rounded-full ${className}`}>
      <img src={src} alt={name || ''} className="h-full w-full rounded-full bg-white/10 object-cover" {...imgProps} />
      {online && <PresenceDot online size={dotSize} className="absolute bottom-0 right-0 translate-x-1/4 translate-y-1/4" />}
    </span>
  );
}
