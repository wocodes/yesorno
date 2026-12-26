import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, Megaphone, X } from 'lucide-react';
import { api } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { EASE_OUT } from './motion';

export type AnnouncementTone = 'aurora' | 'gold' | 'emerald' | 'coral';
export type AnnouncementDisplayMode = 'modal' | 'banner';

export interface Announcement {
  id: number;
  title: string;
  body: string;
  tone: string;
  displayMode?: AnnouncementDisplayMode;
  createdAt: number;
}

export function announcementDisplayMode(mode?: string): AnnouncementDisplayMode {
  return mode === 'banner' ? 'banner' : 'modal';
}

interface ToneTheme {
  label: string;
  kicker: string;
  glyph: string;
  accent: string;
  border: string;
  glowA: string;
  glowB: string;
  glowC: string;
  swatch: string;
  buttonBg: string;
  buttonText: string;
}

export const ANNOUNCEMENT_TONES: Record<AnnouncementTone, ToneTheme> = {
  aurora: {
    label: 'Aurora',
    kicker: 'Aurora update',
    glyph: '✦',
    accent: '#CDBFFF',
    border: 'rgba(205,191,255,.34)',
    glowA: 'rgba(109,77,255,.58)',
    glowB: 'rgba(46,230,166,.36)',
    glowC: 'rgba(255,200,50,.28)',
    swatch: 'linear-gradient(145deg, #D6C8FF 0%, #7C5CFF 58%, #4F32D9 100%)',
    buttonBg: 'linear-gradient(135deg, #FFD447 0%, #FFA62E 100%)',
    buttonText: '#140E2E',
  },
  gold: {
    label: 'Gold',
    kicker: 'Golden news',
    glyph: '★',
    accent: '#FFD966',
    border: 'rgba(255,217,102,.38)',
    glowA: 'rgba(255,184,46,.52)',
    glowB: 'rgba(255,122,89,.32)',
    glowC: 'rgba(124,92,255,.26)',
    swatch: 'linear-gradient(145deg, #FFE79A 0%, #FFC832 55%, #FF8A2B 100%)',
    buttonBg: 'linear-gradient(135deg, #FFD447 0%, #FFA62E 100%)',
    buttonText: '#140E2E',
  },
  emerald: {
    label: 'Emerald',
    kicker: 'Fresh update',
    glyph: '◆',
    accent: '#7CF5C8',
    border: 'rgba(124,245,200,.34)',
    glowA: 'rgba(46,230,166,.48)',
    glowB: 'rgba(56,189,248,.30)',
    glowC: 'rgba(124,92,255,.28)',
    swatch: 'linear-gradient(145deg, #B6FFE2 0%, #2EE6A6 56%, #0E9F7A 100%)',
    buttonBg: 'linear-gradient(135deg, #2EE6A6 0%, #7CF5C8 100%)',
    buttonText: '#052E22',
  },
  coral: {
    label: 'Coral',
    kicker: 'Spotlight',
    glyph: '✦',
    accent: '#FFB09C',
    border: 'rgba(255,176,156,.36)',
    glowA: 'rgba(255,107,107,.52)',
    glowB: 'rgba(255,159,122,.36)',
    glowC: 'rgba(214,88,255,.26)',
    swatch: 'linear-gradient(145deg, #FFD0C2 0%, #FF8B73 55%, #F05252 100%)',
    buttonBg: 'linear-gradient(135deg, #FFB09C 0%, #FF6B6B 100%)',
    buttonText: '#2A0A0A',
  },
};

export const ANNOUNCEMENT_TONE_OPTIONS: { value: AnnouncementTone; label: string; hint: string }[] = [
  { value: 'aurora', label: 'Aurora', hint: 'Violet · teal · gold' },
  { value: 'gold', label: 'Gold', hint: 'Amber · gold' },
  { value: 'emerald', label: 'Emerald', hint: 'Mint · teal' },
  { value: 'coral', label: 'Coral', hint: 'Coral · rose' },
];

export function announcementTone(tone?: string): AnnouncementTone {
  return tone === 'gold' || tone === 'emerald' || tone === 'coral' ? tone : 'aurora';
}

export function announcementTheme(tone?: string): ToneTheme {
  return ANNOUNCEMENT_TONES[announcementTone(tone)];
}

export function formatAnnouncementDate(ts: number): string {
  if (!ts) return '';
  const date = new Date(ts * 1000);
  const now = new Date();
  const diff = Date.now() - date.getTime();
  if (diff >= 0 && diff < 60_000) return 'Just now';
  if (diff >= 0 && diff < 3_600_000) return `${Math.max(1, Math.floor(diff / 60_000))}m ago`;
  if (date.toDateString() === now.toDateString()) {
    return `Today · ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return `Yesterday · ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  }
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function parseInlineMarkup(text: string, keyPrefix: string, depth = 0): ReactNode[] {
  if (!text || depth > 4) return [text];
  const nodes: ReactNode[] = [];
  const regex = /(\[([^\]]+)\]\((https:\/\/[^\s)]+)\)|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|\*([^*]+?)\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const key = `${keyPrefix}-${idx++}`;
    if (match[2] !== undefined && match[3] !== undefined) {
      nodes.push(
        <a
          key={key}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-extrabold text-[#7CF5C8] underline decoration-2 underline-offset-2 hover:text-white transition"
        >
          {match[2]}
        </a>
      );
    } else if (match[4] !== undefined) {
      nodes.push(<strong key={key} className="font-extrabold text-white">{parseInlineMarkup(match[4], key, depth + 1)}</strong>);
    } else if (match[5] !== undefined) {
      nodes.push(<u key={key} className="underline decoration-2 underline-offset-2 text-white">{parseInlineMarkup(match[5], key, depth + 1)}</u>);
    } else if (match[6] !== undefined) {
      nodes.push(<em key={key} className="italic text-white/90">{parseInlineMarkup(match[6], key, depth + 1)}</em>);
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function renderAnnouncementBody(text: string): ReactNode[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const nodes: ReactNode[] = [];
  lines.forEach((raw, lineIndex) => {
    const line = raw.trim();
    if (!line) {
      nodes.push(<div key={`gap-${lineIndex}`} className="h-1.5" aria-hidden="true" />);
      return;
    }
    nodes.push(
      <p key={`line-${lineIndex}`} className="whitespace-pre-wrap">
        {parseInlineMarkup(line, `l${lineIndex}`)}
      </p>
    );
  });
  return nodes;
}

const CSS = `
@keyframes ann-drift-a { 0%,100% { transform: translate3d(-8%, -6%, 0) scale(1); } 50% { transform: translate3d(6%, 8%, 0) scale(1.12); } }
@keyframes ann-drift-b { 0%,100% { transform: translate3d(8%, 6%, 0) scale(1.08); } 50% { transform: translate3d(-7%, -5%, 0) scale(.94); } }
@keyframes ann-drift-c { 0%,100% { transform: translate3d(0, 8%, 0) scale(.96); } 50% { transform: translate3d(4%, -8%, 0) scale(1.1); } }
@keyframes ann-twinkle { 0%,100% { opacity:.35; transform: scale(.85) rotate(0deg); } 50% { opacity:1; transform: scale(1.1) rotate(12deg); } }
@keyframes ann-sheen { 0% { transform: translateX(-120%); } 100% { transform: translateX(220%); } }
.ann-drift-a { animation: ann-drift-a 12s ease-in-out infinite; }
.ann-drift-b { animation: ann-drift-b 15s ease-in-out infinite; }
.ann-drift-c { animation: ann-drift-c 18s ease-in-out infinite; }
.ann-twinkle { animation: ann-twinkle 3.8s ease-in-out infinite; }
.ann-sheen { animation: ann-sheen 5.5s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .ann-drift-a, .ann-drift-b, .ann-drift-c, .ann-twinkle, .ann-sheen { animation: none !important; }
}
`;

export function AnnouncementCard({
  announcement,
  compact = false,
  preview = false,
  onClose,
  footer,
  titleId,
  className = '',
}: {
  announcement: Announcement;
  compact?: boolean;
  preview?: boolean;
  onClose?: () => void;
  footer?: ReactNode;
  titleId?: string;
  className?: string;
}) {
  const theme = announcementTheme(announcement.tone);
  const body = renderAnnouncementBody(announcement.body);

  return (
    <div
      className={`v2-ann-card relative overflow-hidden ${compact ? 'rounded-[24px]' : 'rounded-[30px]'} border text-white ${compact ? 'shadow-[0_14px_38px_rgba(2,0,18,.42)]' : 'shadow-[0_30px_90px_rgba(2,0,18,.72)]'} ${className}`}
      style={{
        borderColor: theme.border,
        background: 'linear-gradient(155deg, #171035 0%, #0D0924 48%, #120B2E 100%)',
      }}
    >
      <style>{CSS}</style>
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="ann-drift-a absolute -left-20 -top-24 h-64 w-64 rounded-full blur-[70px]" style={{ background: theme.glowA }} />
        <div className="ann-drift-b absolute -right-24 top-4 h-56 w-56 rounded-full blur-[72px]" style={{ background: theme.glowB }} />
        <div className="ann-drift-c absolute -bottom-28 left-1/3 h-56 w-56 rounded-full blur-[78px]" style={{ background: theme.glowC }} />
        <div
          className="absolute inset-0 opacity-[.16]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,.75) 0.55px, transparent 0.55px)',
            backgroundSize: compact ? '14px 14px' : '18px 18px',
          }}
        />
        <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${theme.accent}, transparent)` }} />
        <div
          className="ann-sheen absolute inset-y-0 -left-1/3 w-1/2 opacity-20"
          style={{ background: 'linear-gradient(105deg, transparent, rgba(255,255,255,.25), transparent)' }}
        />
      </div>

      <div className={`relative z-10 ${compact ? 'p-4' : 'p-5 sm:p-6'}`}>
        <div className="flex items-center justify-between gap-3">
          <div
            className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[9px] font-black uppercase tracking-[.2em]"
            style={{ color: theme.accent, background: 'rgba(255,255,255,.055)', border: `1px solid ${theme.border}` }}
          >
            <span className="ann-twinkle inline-block text-[11px] leading-none">{theme.glyph}</span>
            {theme.kicker}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Dismiss announcement"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.055] text-white/55 transition hover:bg-white/10 hover:text-white active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className={`${compact ? 'mt-3' : 'mt-4'} flex items-start gap-3.5`}>
          <div className="relative shrink-0">
            <div
              className={`${compact ? 'h-10 w-10 rounded-[15px]' : 'h-12 w-12 rounded-[18px]'} grid place-items-center`}
              style={{ background: theme.swatch, color: '#0B071C', boxShadow: `0 12px 32px ${theme.glowA}` }}
            >
              <Megaphone className={compact ? 'h-4 w-4' : 'h-5 w-5'} strokeWidth={2.4} />
            </div>
            <span className="ann-twinkle absolute -right-1 -top-1 text-[10px]" style={{ color: theme.accent }}>✦</span>
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className={`${compact ? 'text-[17px]' : 'text-[24px] sm:text-[26px]'} font-extrabold leading-[1.14] tracking-[-.025em] text-white`}
              style={{ fontFamily: "'Bricolage Grotesque', 'Inter', system-ui, sans-serif" }}
            >
              {parseInlineMarkup(announcement.title, 'title')}
            </h2>
            {!compact && (
              <div className="mt-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-white/35">
                {preview ? 'Preview' : formatAnnouncementDate(announcement.createdAt)}
              </div>
            )}
          </div>
        </div>

        <div className={`${compact ? 'mt-3 text-[13px]' : 'mt-4 text-[14px]'} space-y-1.5 leading-relaxed text-[#DDD7F4]`}>
          {body}
        </div>

        {!compact && (
          <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3.5 text-[10px] font-bold text-white/30">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: theme.accent, boxShadow: `0 0 8px ${theme.accent}` }} />
              3VIA-GO
            </span>
            <span>{preview ? 'Live preview' : 'Official announcement'}</span>
          </div>
        )}

        {footer && <div className="mt-4">{footer}</div>}
      </div>
    </div>
  );
}

export function AnnouncementsModal({
  token,
  user,
  enabled,
  flash,
}: {
  token: string | null;
  user: TUser | null;
  enabled: boolean;
  flash: (message: string) => void;
}) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [dismissedCount, setDismissedCount] = useState(0);
  const [dismissing, setDismissing] = useState(false);
  const reduced = useReducedMotion();
  const titleId = useId();
  const userId = user?.id ?? null;
  const active = Boolean(token && userId && enabled);

  useEffect(() => {
    setItems([]);
    setDismissedCount(0);
    setDismissing(false);
  }, [token, userId]);

  useEffect(() => {
    if (!active || !token || !userId) return;
    let live = true;
    const load = async () => {
      try {
        const response = await api<{ announcements: Announcement[] }>('announcements', { token });
        if (live) setItems((response.announcements || []).filter(a => announcementDisplayMode(a.displayMode) === 'modal'));
      } catch {
        /* Keep the current queue if the network blips. */
      }
    };
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const onUpdated = () => { void load(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('3via:announcements-updated', onUpdated);
    return () => {
      live = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('3via:announcements-updated', onUpdated);
    };
  }, [active, token, userId]);

  const current = items[0];

  const dismissCurrent = async () => {
    if (!token || !current || dismissing) return;
    setDismissing(true);
    try {
      await api('dismiss_announcement', { token, body: { id: current.id } });
      setItems(previous => previous.filter(item => item.id !== current.id));
      setDismissedCount(count => count + 1);
    } catch (error: any) {
      flash(error?.message || 'Could not dismiss announcement');
    }
    setDismissing(false);
  };

  if (!active || !current) return null;

  const theme = announcementTheme(current.tone);
  const total = dismissedCount + items.length;
  const multi = total > 1;
  const hasNext = items.length > 1;

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="announcements-backdrop"
        className="fixed inset-0 z-[84] flex items-end justify-center bg-[#05030F]/80 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md sm:items-center"
        role="presentation"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.24 }}
      >
        <motion.div
          key={current.id}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="max-h-[calc(100dvh-24px)] w-full max-w-[420px] overflow-y-auto overscroll-contain rounded-[30px]"
          initial={reduced ? false : { opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.36, ease: EASE_OUT }}
        >
          {multi && (
            <div className="mb-3 flex items-center justify-center gap-1.5">
              {Array.from({ length: total }).map((_, index) => (
                <span
                  key={index}
                  className="h-1.5 rounded-full transition-all duration-300"
                  style={{
                    width: index === dismissedCount ? 20 : 6,
                    background: index === dismissedCount ? theme.accent : 'rgba(255,255,255,.22)',
                    boxShadow: index === dismissedCount ? `0 0 10px ${theme.accent}` : undefined,
                  }}
                />
              ))}
            </div>
          )}
          <AnnouncementCard
            announcement={current}
            titleId={titleId}
            onClose={() => { if (!dismissing) void dismissCurrent(); }}
            footer={
              <button
                type="button"
                disabled={dismissing}
                onClick={() => void dismissCurrent()}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[18px] px-5 text-sm font-extrabold transition active:scale-[.99] disabled:opacity-60"
                style={{ background: theme.buttonBg, color: theme.buttonText, boxShadow: `0 14px 36px ${theme.glowA}` }}
              >
                {dismissing ? 'Saving…' : hasNext ? 'Next announcement' : 'Got it'}
                {!dismissing && (hasNext ? <ArrowRight className="h-4 w-4" /> : <Check className="h-4 w-4" />)}
              </button>
            }
          />
          {multi && (
            <p className="mt-2 text-center text-[10px] font-semibold text-white/35">
              Announcement {dismissedCount + 1} of {total}{hasNext ? ' · dismiss to see the next' : ''}
            </p>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}

export function AnnouncementsBanner({
  token,
  user,
  flash,
}: {
  token: string | null;
  user: TUser | null;
  flash?: (message: string) => void;
}) {
  const [items, setItems] = useState<Announcement[]>([]);
  const reduced = useReducedMotion();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!token || !userId) {
      setItems([]);
      return;
    }
    let live = true;
    const load = async () => {
      try {
        const response = await api<{ announcements: Announcement[] }>('announcements', { token });
        if (live) setItems((response.announcements || []).filter(a => announcementDisplayMode(a.displayMode) === 'banner'));
      } catch { /* ignore */ }
    };
    void load();
    const onUpdated = () => { void load(); };
    window.addEventListener('3via:announcements-updated', onUpdated);
    return () => {
      live = false;
      window.removeEventListener('3via:announcements-updated', onUpdated);
    };
  }, [token, userId]);

  const dismiss = async (id: number) => {
    setItems(prev => prev.filter(a => a.id !== id));
    if (!token) return;
    try {
      await api('dismiss_announcement', { token, body: { id } });
    } catch (e: any) {
      flash?.(e?.message || 'Could not dismiss announcement');
    }
  };

  if (!items.length) return null;

  return (
    <div className="mb-3 grid gap-2.5">
      <AnimatePresence initial={false}>
        {items.map(announcement => (
          <motion.div
            key={announcement.id}
            layout
            initial={reduced ? false : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96, transition: { duration: 0.18 } }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
          >
            <AnnouncementCard
              announcement={announcement}
              compact
              onClose={() => void dismiss(announcement.id)}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
