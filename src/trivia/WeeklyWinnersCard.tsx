import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { TUser } from './TriviaApp';
import { inviteLink } from './Social';
import type { WeeklyWinner, WeeklyWinnersInfo } from './WeeklyWinners';

const W = 1080;
const H = 1350;
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const GOLD = ['#fef3c7', '#fbbf24', '#f59e0b'] as const;
const SILVER = ['#f8fafc', '#cbd5e1', '#94a3b8'] as const;
const BRONZE = ['#ffedd5', '#fdba74', '#c2410c'] as const;

const naira = (n: number) => `₦${Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US')}`;
const coins = (n: number) => Math.max(0, Math.round(Number(n) || 0)).toLocaleString('en-US');

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
}

function fittedText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  weight = 900,
  align: CanvasTextAlign = 'left',
) {
  let current = size;
  while (current > 16) {
    g.font = `${weight} ${current}px ${FONT}`;
    if (g.measureText(text).width <= maxWidth) break;
    current -= 2;
  }
  let shown = text;
  if (g.measureText(shown).width > maxWidth) {
    while (shown.length > 1 && g.measureText(`${shown}…`).width > maxWidth) shown = shown.slice(0, -1);
    shown = `${shown.trimEnd()}…`;
  }
  g.textAlign = align;
  g.fillText(shown, x, y);
}

function medal(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, colors: readonly string[], label: string) {
  const grad = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.5, colors[1]);
  grad.addColorStop(1, colors[2]);
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = grad; g.fill();
  g.beginPath(); g.arc(cx, cy, r - 5, 0, Math.PI * 2); g.strokeStyle = 'rgba(15,23,42,.18)'; g.lineWidth = 2; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1e1b4b';
  g.font = `900 ${Math.round(r * 1.05)}px ${FONT}`;
  g.fillText(label, cx, cy + 2);
  g.textBaseline = 'alphabetic';
}

function crown(g: CanvasRenderingContext2D, cx: number, top: number, width: number, height: number) {
  const left = cx - width / 2;
  const right = cx + width / 2;
  const base = top + height;
  const grad = g.createLinearGradient(cx - width / 2, top, cx + width / 2, base);
  grad.addColorStop(0, '#fef3c7');
  grad.addColorStop(0.5, '#fbbf24');
  grad.addColorStop(1, '#f59e0b');
  g.beginPath();
  g.moveTo(left, base);
  g.lineTo(left, top + height * 0.34);
  g.lineTo(cx - width * 0.25, top + height * 0.62);
  g.lineTo(cx, top);
  g.lineTo(cx + width * 0.25, top + height * 0.62);
  g.lineTo(right, top + height * 0.34);
  g.lineTo(right, base);
  g.closePath();
  g.fillStyle = grad; g.fill();
  g.fillStyle = '#fef3c7';
  for (const [x, y] of [[left, top + height * 0.34], [cx, top], [right, top + height * 0.34]] as const) {
    g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
  }
}

function sparkle(g: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, y - size);
  g.quadraticCurveTo(x + size * 0.16, y - size * 0.16, x + size, y);
  g.quadraticCurveTo(x + size * 0.16, y + size * 0.16, x, y + size);
  g.quadraticCurveTo(x - size * 0.16, y + size * 0.16, x - size, y);
  g.quadraticCurveTo(x - size * 0.16, y - size * 0.16, x, y - size);
  g.stroke();
}

function drawCrownBadge(g: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const grad = g.createLinearGradient(x, y, x + size, y + size);
  grad.addColorStop(0, 'rgba(251,191,36,.30)');
  grad.addColorStop(1, 'rgba(249,115,22,.10)');
  rr(g, x, y, size, size, 22); g.fillStyle = grad; g.fill();
  g.strokeStyle = 'rgba(251,191,36,.45)'; g.lineWidth = 2; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#fbbf24'; g.font = `900 ${Math.round(size * 0.5)}px ${FONT}`;
  g.fillText('3', x + size / 2, y + size / 2 + 2);
  g.textBaseline = 'alphabetic';
}

function drawWinner(g: CanvasRenderingContext2D, winner: WeeklyWinner, x: number, y: number, width: number, height: number, champion: boolean) {
  const colors = champion ? GOLD : winner.rank === 2 ? SILVER : BRONZE;
  const centerX = x + width / 2;
  const medalRadius = champion ? 66 : 33;

  if (champion) {
    const grad = g.createLinearGradient(x, y, x + width, y + height);
    grad.addColorStop(0, 'rgba(251,191,36,.26)');
    grad.addColorStop(0.55, 'rgba(251,191,36,.08)');
    grad.addColorStop(1, 'rgba(249,115,22,.18)');
    rr(g, x, y, width, height, 44); g.fillStyle = grad; g.fill();
    g.strokeStyle = 'rgba(251,191,36,.58)'; g.lineWidth = 3; g.stroke();
    rr(g, x + 9, y + 9, width - 18, height - 18, 35); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1.5; g.stroke();

    crown(g, x + 120, y + 23, 74, 38);
    medal(g, x + 120, y + 125, medalRadius, colors, '1');

    g.textAlign = 'left';
    g.fillStyle = 'rgba(251,191,36,.95)'; g.font = `800 20px ${FONT}`;
    g.fillText('CHAMPION', x + 224, y + 58);
    g.fillStyle = '#fff';
    fittedText(g, winner.name, x + 224, y + 108, width - 430, 49, 900, 'left');
    g.fillStyle = 'rgba(255,255,255,.58)'; g.font = `600 24px ${FONT}`;
    g.fillText(`${coins(winner.score)} COINS`, x + 224, y + 149);

    const prizeX = x + width - 220;
    const prizeY = y + 37;
    const pg = g.createLinearGradient(prizeX, prizeY, prizeX + 180, prizeY + 140);
    pg.addColorStop(0, '#fef3c7'); pg.addColorStop(0.5, '#fbbf24'); pg.addColorStop(1, '#fb923c');
    rr(g, prizeX, prizeY, 180, 140, 28); g.fillStyle = pg; g.fill();
    g.textAlign = 'center';
    g.fillStyle = 'rgba(30,27,75,.62)'; g.font = `800 16px ${FONT}`; g.fillText('PRIZE', prizeX + 90, prizeY + 34);
    g.fillStyle = '#1e1b4b'; fittedText(g, naira(winner.prize), prizeX + 90, prizeY + 81, 150, 38, 900, 'center');
    g.fillStyle = 'rgba(30,27,75,.66)'; g.font = `800 15px ${FONT}`; g.fillText('AIRTIME', prizeX + 90, prizeY + 112);
    return;
  }

  const grad = g.createLinearGradient(x, y, x + width, y + height);
  if (winner.rank === 2) {
    grad.addColorStop(0, 'rgba(226,232,240,.14)');
    grad.addColorStop(1, 'rgba(100,116,139,.08)');
    g.strokeStyle = 'rgba(226,232,240,.38)';
  } else {
    grad.addColorStop(0, 'rgba(251,146,60,.16)');
    grad.addColorStop(1, 'rgba(120,53,15,.08)');
    g.strokeStyle = 'rgba(251,146,60,.42)';
  }
  rr(g, x, y, width, height, 34); g.fillStyle = grad; g.fill();
  g.lineWidth = 2; g.stroke();

  medal(g, centerX, y + 42, medalRadius, colors, String(winner.rank));
  g.textAlign = 'center';
  g.fillStyle = winner.rank === 2 ? 'rgba(226,232,240,.72)' : 'rgba(253,186,116,.86)';
  g.font = `800 16px ${FONT}`;
  g.fillText(winner.rank === 2 ? 'RUNNER-UP' : '3RD PLACE', centerX, y + 100);
  g.fillStyle = '#fff';
  fittedText(g, winner.name, centerX, y + 137, width - 30, 32, 900, 'center');
  g.fillStyle = 'rgba(255,255,255,.50)'; g.font = `600 20px ${FONT}`;
  g.fillText(`${coins(winner.score)} COINS`, centerX, y + 169);

  const pillW = width - 36;
  const pillX = x + 18;
  const pillY = y + 184;
  rr(g, pillX, pillY, pillW, 38, 19);
  g.fillStyle = winner.rank === 2 ? 'rgba(226,232,240,.16)' : 'rgba(251,146,60,.18)';
  g.fill();
  g.fillStyle = winner.rank === 2 ? '#f1f5f9' : '#ffedd5';
  fittedText(g, `${naira(winner.prize)} AIRTIME`, centerX, pillY + 26, pillW - 14, 19, 800, 'center');
}

export async function drawWeeklyWinnersCard(info: WeeklyWinnersInfo, user: TUser): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  try { await document.fonts?.ready; } catch { /* default fonts still render */ }

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return null;

  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#090617');
  bg.addColorStop(0.42, '#1b1145');
  bg.addColorStop(0.74, '#37113f');
  bg.addColorStop(1, '#0d0822');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  glow(g, 930, 120, 630, 'rgba(251,191,36,.30)');
  glow(g, 100, 1220, 670, 'rgba(236,72,153,.25)');
  glow(g, 540, 760, 540, 'rgba(52,211,153,.08)');

  const colors = ['#fbbf24', '#f9a8d4', '#c4b5fd', '#6ee7b7', '#93c5fd'];
  for (let i = 0; i < 78; i++) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W;
    const y = (Math.sin(i * 37.3 + 2.1) * 0.5 + 0.5) * H;
    const r = 1.5 + (Math.sin(i * 13.1) * 0.5 + 0.5) * 4.2;
    g.globalAlpha = 0.22 + (Math.sin(i * 7.9) * 0.5 + 0.5) * 0.52;
    g.fillStyle = colors[i % colors.length];
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;

  sparkle(g, 78, 240, 17, 'rgba(251,191,36,.65)');
  sparkle(g, 1002, 238, 13, 'rgba(249,168,212,.65)');
  sparkle(g, 950, 655, 9, 'rgba(255,255,255,.35)');
  sparkle(g, 130, 930, 11, 'rgba(251,191,36,.45)');

  rr(g, 30, 30, W - 60, H - 60, 46);
  g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 2; g.stroke();

  drawCrownBadge(g, 66, 58, 76);
  g.textAlign = 'left';
  const brandGrad = g.createLinearGradient(160, 64, 380, 128);
  brandGrad.addColorStop(0, '#fef3c7'); brandGrad.addColorStop(0.5, '#fbbf24'); brandGrad.addColorStop(1, '#fb923c');
  g.fillStyle = brandGrad; g.font = `900 60px ${FONT}`; g.fillText('3VIA-GO', 160, 112);
  g.fillStyle = 'rgba(255,255,255,.50)'; g.font = `700 19px ${FONT}`;
  g.fillText("NIGERIA'S FREE TRIVIA GAME", 162, 147);

  const freeGrad = g.createLinearGradient(790, 68, 1004, 124);
  freeGrad.addColorStop(0, '#fef3c7'); freeGrad.addColorStop(0.5, '#fbbf24'); freeGrad.addColorStop(1, '#fb923c');
  rr(g, 790, 68, 214, 56, 28); g.fillStyle = freeGrad; g.fill();
  g.textAlign = 'center'; g.fillStyle = '#1e1b4b'; g.font = `900 24px ${FONT}`;
  g.fillText('100% FREE', 897, 105);

  g.textAlign = 'center';
  g.fillStyle = 'rgba(251,191,36,.90)'; g.font = `800 22px ${FONT}`;
  g.fillText('WEEKLY LEADERBOARD', 540, 225);
  const lineGrad = g.createLinearGradient(390, 240, 690, 240);
  lineGrad.addColorStop(0, 'rgba(251,191,36,0)'); lineGrad.addColorStop(0.5, 'rgba(251,191,36,.72)'); lineGrad.addColorStop(1, 'rgba(251,191,36,0)');
  g.fillStyle = lineGrad; g.fillRect(390, 240, 300, 2);

  g.fillStyle = '#fff'; g.font = `900 62px ${FONT}`; g.fillText('LAST WEEK’S', 540, 304);
  const headlineGrad = g.createLinearGradient(300, 330, 780, 400);
  headlineGrad.addColorStop(0, '#fef3c7'); headlineGrad.addColorStop(0.45, '#fbbf24'); headlineGrad.addColorStop(1, '#fb923c');
  g.fillStyle = headlineGrad; g.font = `900 104px ${FONT}`; g.fillText('WINNERS', 540, 405);
  g.fillStyle = 'rgba(255,255,255,.58)'; g.font = `600 24px ${FONT}`; g.fillText(info.weekLabel, 540, 438);

  const champion = info.winners[0];
  if (champion) drawWinner(g, champion, 90, 465, 900, 252, true);
  const rest = info.winners.slice(1, 3);
  if (rest[0]) drawWinner(g, rest[0], 90, 735, 430, 225, false);
  if (rest[1]) drawWinner(g, rest[1], 560, 735, 430, 225, false);

  const panelY = 988;
  rr(g, 74, panelY, 932, 296, 42);
  const panelGrad = g.createLinearGradient(74, panelY, 1006, panelY + 296);
  panelGrad.addColorStop(0, 'rgba(255,255,255,.09)');
  panelGrad.addColorStop(0.55, 'rgba(255,255,255,.04)');
  panelGrad.addColorStop(1, 'rgba(251,191,36,.08)');
  g.fillStyle = panelGrad; g.fill();
  g.strokeStyle = 'rgba(251,191,36,.24)'; g.lineWidth = 2; g.stroke();

  g.textAlign = 'center';
  g.fillStyle = 'rgba(251,191,36,.94)'; g.font = `800 20px ${FONT}`;
  g.fillText(`THIS WEEK IS LIVE · ${info.currentWeekLabel}`, 540, panelY + 42);
  g.fillStyle = '#fff'; g.font = `900 56px ${FONT}`;
  g.fillText('PLAY. LEARN. EARN.', 540, panelY + 105);
  const prizes = (info.prizes || []).slice(0, 3).map(naira).join('  ·  ');
  g.fillStyle = 'rgba(255,255,255,.67)'; g.font = `600 23px ${FONT}`;
  g.fillText(`100% FREE  ·  Top 3 win ${prizes || 'real airtime'} weekly`, 540, panelY + 145);

  const buttonX = 150;
  const buttonY = panelY + 172;
  const buttonW = 780;
  const buttonH = 74;
  const buttonGrad = g.createLinearGradient(buttonX, buttonY, buttonX + buttonW, buttonY + buttonH);
  buttonGrad.addColorStop(0, '#fef3c7'); buttonGrad.addColorStop(0.5, '#fbbf24'); buttonGrad.addColorStop(1, '#fb923c');
  rr(g, buttonX, buttonY, buttonW, buttonH, 37); g.fillStyle = buttonGrad; g.fill();
  g.fillStyle = '#1e1b4b';
  fittedText(g, 'JOIN FREE  →  yesorno.chillon.top/trivia', 540, buttonY + 47, buttonW - 42, 27, 900, 'center');

  g.fillStyle = 'rgba(255,255,255,.42)'; g.font = `500 18px ${FONT}`;
  g.fillText('No fees. Just brainpower. Sign up and play in 30 seconds.', 540, panelY + 277);

  const firstName = (user.name || '').trim().split(/\s+/)[0] || 'a 3VIA-GO player';
  g.fillStyle = 'rgba(255,255,255,.34)'; g.font = `500 17px ${FONT}`;
  g.fillText(`Shared by ${firstName}  ·  Play free at yesorno.chillon.top/trivia`, 540, 1308);

  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

export function WeeklyWinnersShareOverlay({ info, user, onClose }: {
  info: WeeklyWinnersInfo;
  user: TUser;
  onClose: () => void;
}) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const link = inviteLink(user);
  const top = info.winners.slice(0, 3).map(w => `${w.rank}. ${w.name} — ${naira(w.prize)} airtime`).join('\n');
  const message = `🏆 Last week's 3VIA-GO winners:\n${top}\n\nIt's 100% FREE to play. Play, Learn and Earn real airtime on 3VIA-GO.\nJoin free with my link — we both get 100 coins after your first 3 correct answers:`;

  useEffect(() => {
    let live = true;
    let objectUrl = '';
    setBlob(null); setUrl(''); setFailed(false);
    drawWeeklyWinnersCard(info, user)
      .then(next => {
        if (!live) return;
        if (!next) { setFailed(true); return; }
        objectUrl = URL.createObjectURL(next);
        setBlob(next); setUrl(objectUrl);
      })
      .catch(() => { if (live) setFailed(true); });
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // The overlay is mounted fresh for each share attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info.weekStart, user.id]);

  const file = blob ? new File([blob], '3VIA-GO-weekly-winners.png', { type: 'image/png' }) : undefined;
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean; share?: (data: ShareData) => Promise<void> };
  let canShareFile = false;
  if (file && typeof nav.share === 'function') {
    try { canShareFile = !nav.canShare || nav.canShare({ files: [file] }); } catch { canShareFile = false; }
  }

  const download = () => {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = '3VIA-GO-weekly-winners.png';
    document.body.appendChild(a); a.click(); a.remove();
    setStatus('Card downloaded. Attach it to your WhatsApp Status or post.');
  };

  const share = async () => {
    if (!file) return;
    setBusy(true); setStatus('');
    try {
      if (canShareFile && nav.share) {
        await nav.share({ files: [file], text: `${message}\n${link}`, title: '3VIA-GO weekly winners' });
        setStatus('Shared!');
      } else {
        download();
        setStatus('Sharing images is not available here, so the card was downloaded instead.');
      }
    } catch (e: unknown) {
      const name = e && typeof e === 'object' && 'name' in e ? String((e as { name?: string }).name) : '';
      if (name !== 'AbortError') setStatus('Could not open sharing. Download the card below.');
    } finally {
      setBusy(false);
    }
  };

  const copyImage = async () => {
    if (!blob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setStatus('Card image copied. Paste it into any chat or post.');
    } catch {
      setStatus('Image copy is not supported here. Download the card instead.');
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${message}\n${link}`);
      setStatus('Invite message and link copied.');
    } catch {
      setStatus(link);
    }
  };

  const whatsapp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${message}\n${link}`)}`, '_blank', 'noopener,noreferrer');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="weekly-share-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[94vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-[28px] border border-amber-300/20 bg-[#120d2a] p-4 text-white shadow-2xl shadow-amber-500/15"
        onClick={event => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-black uppercase tracking-[.2em] text-amber-300">100% Free to play</div>
            <h3 id="weekly-share-title" className="mt-0.5 text-xl font-black tracking-tight">Share the winners</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-white/50">Your personal invite link is included in every share.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Back to winners" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/5 text-sm text-white/45">✕</button>
        </div>

        <div className="mt-3 flex min-h-[240px] justify-center">
          {url ? (
            <img src={url} alt="3VIA-GO weekly winners share card" className="mx-auto max-h-[43vh] w-auto rounded-2xl border border-white/10 shadow-2xl" />
          ) : failed ? (
            <div className="grid place-items-center rounded-2xl border border-white/10 bg-white/[.04] px-5 text-center text-xs text-white/55">Could not create the card. Please try again.</div>
          ) : (
            <div className="grid place-items-center rounded-2xl border border-white/10 bg-white/[.04] px-5 text-center text-xs text-white/55">Making your card…</div>
          )}
        </div>

        <div aria-live="polite" className="mt-2 min-h-[16px] text-center text-[10px] leading-relaxed text-emerald-200/85">{status}</div>

        <button
          type="button"
          disabled={!blob || busy}
          onClick={share}
          className="mt-1 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-400 text-sm font-black text-slate-900 shadow-lg shadow-amber-500/20 transition active:scale-[.99] disabled:opacity-40"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="M12 16V3" /><path d="m8 7 4-4 4 4" />
          </svg>
          {canShareFile ? 'Share card' : 'Download card'}
        </button>

        <div className="mt-2 grid grid-cols-2 gap-2 text-xs font-bold">
          <button type="button" disabled={!blob} onClick={download} className="min-h-[44px] rounded-xl bg-white/10 disabled:opacity-40">⬇️ Download</button>
          <button type="button" disabled={!blob} onClick={copyImage} className="min-h-[44px] rounded-xl bg-white/10 disabled:opacity-40">📋 Copy image</button>
          <button type="button" onClick={whatsapp} className="min-h-[44px] rounded-xl bg-emerald-600">💬 WhatsApp</button>
          <button type="button" onClick={copyLink} className="min-h-[44px] rounded-xl bg-white/10">🔗 Copy invite</button>
        </div>

        <button type="button" onClick={onClose} className="mt-2 min-h-[42px] w-full rounded-xl text-xs font-bold text-white/45 transition hover:bg-white/5 hover:text-white/75">Back to winners</button>
      </div>
    </div>,
    document.body,
  );
}
