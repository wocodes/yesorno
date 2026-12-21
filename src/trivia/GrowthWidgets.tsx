import { useEffect, useState } from 'react';
import { api } from './TriviaApp';
import { isAndroidApp } from './nativeBridge';

interface BeforeInstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const isStandalone = () =>
  isAndroidApp() || window.matchMedia?.('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;

export function PwaInstallBanner() {
  const [deferred, setDeferred] = useState<BeforeInstallEvent | null>(null);
  const [dismissed, setDismissed] = useState(() => localStorage.getItem('3via_pwa_dismissed') === '1' || isStandalone());
  const [iosTip, setIosTip] = useState(false);

  useEffect(() => {
    // Register dedicated SW matching the active domain scope (root on 3viago.com, /trivia/ on legacy host)
    if ('serviceWorker' in navigator) {
      const isDedicated = window.location.hostname.includes('3viago.com');
      navigator.serviceWorker.register(isDedicated ? '/sw.js?v=5' : '/trivia/sw.js?v=2', { scope: isDedicated ? '/' : '/trivia/' }).catch(() => undefined);
    }
    if (isStandalone()) return;
    const handler = (e: Event) => { e.preventDefault(); setDeferred(e as BeforeInstallEvent); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (dismissed) return null;
  if (!deferred && !isIos()) return null;

  const dismiss = () => { localStorage.setItem('3via_pwa_dismissed', '1'); setDismissed(true); };
  const install = async () => {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === 'accepted') dismiss();
      setDeferred(null);
    } else {
      setIosTip(v => !v);
    }
  };

  return (
    <div className="mt-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-left">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-bold text-xs text-amber-300">📲 Install 3VIA-GO on your phone</div>
          <div className="text-[11px] text-white/65">Instant launch & faster gameplay</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={install} className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-900 font-black text-xs">Install</button>
          <button onClick={dismiss} aria-label="Dismiss install prompt" className="px-2 py-1 text-white/40 hover:text-white/80 text-xs">✕</button>
        </div>
      </div>
      {iosTip && (
        <p className="mt-2 text-[11px] text-white/75">Tap the <b>Share</b> button in Safari, then choose <b>Add to Home Screen</b>.</p>
      )}
    </div>
  );
}

export function LivePulseBar() {
  const [online, setOnline] = useState<number | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    let active = true;
    const load = () => {
      api<{ online: number; events: string[] }>('pulse')
        .then(r => { if (active) { setOnline(r.online); setEvents(r.events || []); } })
        .catch(() => undefined);
    };
    load();
    const poll = setInterval(load, 60000);
    return () => { active = false; clearInterval(poll); };
  }, []);

  useEffect(() => {
    if (events.length <= 1) return;
    const t = setInterval(() => setIdx(i => (i + 1) % events.length), 4500);
    return () => clearInterval(t);
  }, [events.length]);

  if (online === null) return null;

  return (
    <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-white/5 border border-white/10 px-3.5 py-2 text-xs">
      <span className="flex items-center gap-1.5 shrink-0 font-bold text-emerald-300">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        {online} online
      </span>
      <span className="truncate text-white/75 text-right">{events[idx] || ''}</span>
    </div>
  );
}

export async function toggleNotifications(currentOn: boolean, token: string | null, flash: (m: string) => void, forceOn?: boolean, userId?: string | null): Promise<boolean> {
  if (!('Notification' in window)) {
    flash('Notifications are not supported on this browser.');
    return false;
  }
  const next = forceOn ?? !currentOn;
  if (next) {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      flash('Notification permission was denied.');
      return false;
    }
    // Subscribe to real Web Push (VAPID) if Service Worker & PushManager are available
    try {
      if ('serviceWorker' in navigator && 'PushManager' in window && token) {
        const isDedicated = window.location.hostname.includes('3viago.com');
        const reg = await navigator.serviceWorker.register(isDedicated ? '/sw.js?v=5' : '/trivia/sw.js?v=2', { scope: isDedicated ? '/' : '/trivia/' });
        await navigator.serviceWorker.ready;
        const { publicKey } = await api<{ publicKey: string }>('vapid_key');
        if (publicKey) {
          const pad = '='.repeat((4 - (publicKey.length % 4)) % 4);
          const raw = atob((publicKey + pad).replace(/-/g, '+').replace(/_/g, '/'));
          const keyBytes = Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
          const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes }));
          await api('push_subscribe', { token, body: sub.toJSON() });
        }
      }
    } catch { /* email fallback still works */ }
    try {
      new Notification('3VIA-GO Alerts Enabled 🔔', { body: "We'll alert you when your hearts refill or someone overtakes your leaderboard spot!", icon: '/trivia-icon.png' });
    } catch { /* ignore */ }
  }
  if (token) {
    await api('set_notify', { token, body: { enabled: next } }).catch(() => undefined);
  }
  try {
    localStorage.setItem('3via_notify', next ? 'on' : 'off');
    const offKey = '3via_notify_off_at_' + (userId || 'anon');
    if (next) localStorage.removeItem(offKey);
    else localStorage.setItem(offKey, String(Date.now()));
  } catch { /* storage can be unavailable in private modes */ }
  flash(next ? 'Push alerts enabled!' : 'Push alerts turned off.');
  return next;
}
