import { useEffect, useState } from 'react';
import { Download, Share2, Copy, Film, Image as ImageIcon, Sparkles } from 'lucide-react';
import { Sheet } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { inviteLink, shareText } from './Social';
import { isNigeria } from './countries';

const DISP = `'Bricolage Grotesque', Inter, system-ui, sans-serif`;

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawAuroraCanvas(g: CanvasRenderingContext2D, W: number, H: number) {
  g.fillStyle = '#09061A';
  g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, col: string) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(9,6,26,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
  };
  glow(W * 0.9, H * 0.06, W * 0.72, 'rgba(124,92,255,0.44)');
  glow(W * 0.05, H * 0.46, W * 0.62, 'rgba(255,122,89,0.24)');
  glow(W * 0.82, H * 0.92, W * 0.66, 'rgba(46,230,166,0.20)');
}

function drawBrand(g: CanvasRenderingContext2D, cx: number, y: number, size = 124) {
  g.save();
  g.font = `900 ${size}px ${DISP}`;
  const w3 = g.measureText('3').width;
  const wv = g.measureText('VIA').width;
  const sx = cx - (w3 + wv) / 2;
  g.textAlign = 'left';
  g.fillStyle = '#F7F5FF';
  g.fillText('3', sx, y);
  const grad = g.createLinearGradient(sx + w3, y - size, sx + w3 + wv, y);
  grad.addColorStop(0, '#FFC832');
  grad.addColorStop(1, '#FF7A59');
  g.fillStyle = grad;
  g.fillText('VIA', sx + w3, y);
  g.restore();
}

type PosterKind = 'hype' | 'invite' | 'weekly';

async function renderPoster(user: TUser, kind: PosterKind): Promise<Blob | null> {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  drawAuroraCanvas(g, W, H);

  drawBrand(g, 540, 220, 128);
  g.textAlign = 'center';
  g.fillStyle = '#A69FC9';
  g.font = `700 32px Inter, system-ui, sans-serif`;
  g.fillText('GLOBAL TRIVIA CHALLENGE', 540, 278);

  if (kind === 'hype') {
    g.fillStyle = '#F7F5FF';
    g.font = `900 112px ${DISP}`;
    g.fillText('THINK FAST.', 540, 500);
    const gg = g.createLinearGradient(200, 520, 880, 650);
    gg.addColorStop(0, '#FFE26A'); gg.addColorStop(1, '#FF7A59');
    g.fillStyle = gg;
    g.fillText('CLIMB THE RANKS.', 540, 622);

    const pills = [
      ['🧠 6,000+ Local & World Questions', '#FFC832'],
      ['⚔️ Live 1v1 Duels · +200 Coins', '#2EE6A6'],
      ['📱 Real MTN, Airtel, Glo & 9mobile', '#B8A6FF'],
      ['🎉 100% Free to Play Daily', '#FF9F38'],
    ];
    pills.forEach(([txt, col], idx) => {
      const y = 735 + idx * 140;
      rr(g, 110, y, 860, 108, 34);
      g.fillStyle = 'rgba(255,255,255,0.07)'; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,0.16)'; g.stroke();
      g.fillStyle = col;
      g.font = `800 38px Inter, system-ui, sans-serif`;
      g.fillText(txt, 540, y + 68);
    });
  } else if (kind === 'invite') {
    rr(g, 90, 390, 900, 760, 56);
    const vg = g.createLinearGradient(90, 390, 990, 1150);
    vg.addColorStop(0, '#FFD447'); vg.addColorStop(0.55, '#FFB82E'); vg.addColorStop(1, '#FF9F38');
    g.fillStyle = vg; g.fill();

    g.fillStyle = 'rgba(20,14,46,0.8)';
    g.font = `800 38px Inter, system-ui, sans-serif`;
    g.fillText('WELCOME BONUS FOR BOTH OF US', 540, 500);

    g.fillStyle = '#140E2E';
    g.font = `900 220px ${DISP}`;
    g.fillText('+50', 540, 750);
    g.font = `900 68px ${DISP}`;
    g.fillText('BONUS POINTS EACH!', 540, 855);

    g.setLineDash([18, 14]);
    g.strokeStyle = 'rgba(20,14,46,0.28)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(160, 945); g.lineTo(920, 945); g.stroke();
    g.setLineDash([]);

    g.fillStyle = '#140E2E';
    g.font = `800 40px Inter, system-ui, sans-serif`;
    g.fillText(`Invited by ${user.name.split(' ')[0]} · Code: ${user.refCode}`, 540, 1050);

    g.fillStyle = '#DDD7FA';
    g.font = `700 40px Inter, system-ui, sans-serif`;
    g.fillText('Answer 3 questions right to unlock!', 540, 1260);
  } else {
    g.fillStyle = '#FFC832';
    g.font = `900 76px ${DISP}`;
    g.fillText('WEEKLY PRIZES', 540, 445);
    g.fillStyle = '#DDD7FA';
    g.font = `700 36px Inter, system-ui, sans-serif`;
    g.fillText('Top 3 players win real airtime every Monday!', 540, 515);

    const tiers = [
      ['🥇 1ST PLACE', '₦2,000', '#FFD447', '#140E2E'],
      ['🥈 2ND PLACE', '₦1,000', 'rgba(255,255,255,0.08)', '#F7F5FF'],
      ['🥉 3RD PLACE', '₦500', 'rgba(255,255,255,0.06)', '#F7F5FF'],
    ];
    tiers.forEach(([label, amt, bg, fg], idx) => {
      const y = 600 + idx * 210;
      rr(g, 100, y, 880, 174, 42);
      g.fillStyle = bg; g.fill();
      if (idx > 0) { g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,0.16)'; g.stroke(); }
      g.textAlign = 'left';
      g.fillStyle = fg;
      g.font = `800 44px Inter, system-ui, sans-serif`;
      g.fillText(label, 160, y + 102);
      g.textAlign = 'right';
      g.font = `900 78px ${DISP}`;
      g.fillStyle = idx === 0 ? '#140E2E' : '#FFC832';
      g.fillText(amt, 920, y + 114);
    });
    g.textAlign = 'center';
  }

  // Footer personal referral CTA
  g.fillStyle = '#2EE6A6';
  g.font = `800 36px Inter, system-ui, sans-serif`;
  g.fillText(`Join with my code: ${user.refCode} (+50 bonus pts!)`, 540, 1575);

  const ctaG = g.createLinearGradient(150, 1628, 930, 1742);
  ctaG.addColorStop(0, '#FFC832'); ctaG.addColorStop(1, '#FFA62E');
  rr(g, 150, 1628, 780, 114, 57);
  g.fillStyle = ctaG; g.fill();
  g.fillStyle = '#140E2E';
  g.font = `900 42px ${DISP}`;
  g.fillText(`3viago.com/?ref=${user.refCode}`, 540, 1700);

  return new Promise(r => c.toBlob(r, 'image/png'));
}

const VIDEOS_NG = [
  {
    id: 'ng_ranks',
    title: '🇳🇬 Climb Ranks & Win Weekly',
    desc: '22s Nigerian host · Points, Precious Stone Ranks & ₦2,000 weekly airtime prizes.',
    src: '/trivia-promo/promo-ng-ranks.mp4?v=3',
    thumb: '/trivia-promo/promo-ng-ranks-thumb.jpg?v=3',
    filename: '3VIA-GO-Nigeria-Ranks-Weekly.mp4',
    caption: "🧠 Think fast, climb the ranks! Play 3VIA-GO — 6,000+ Naija & World questions, Precious Stone Ranks up to Red Diamond, and ₦2,000 weekly Nigeria airtime prizes! Join with my link for 50 bonus points:",
  },
  {
    id: 'ng_duel',
    title: '🇳🇬 Live 1v1 Duels · +200 Points',
    desc: '22s Nigerian host · Head-to-head Aurora duel promo — dare your friends!',
    src: '/trivia-promo/promo-ng-duel.mp4?v=3',
    thumb: '/trivia-promo/promo-ng-duel-thumb.jpg?v=3',
    filename: '3VIA-GO-Nigeria-Live-Duel.mp4',
    caption: '⚔️ Think you are smarter than me? Challenge me to a Live 1v1 Duel on 3VIA-GO! Winner takes 200 instant points. Join with my link for 50 bonus points:',
  },
  {
    id: 'ng_how',
    title: '🇳🇬 3VIA-GO in 15 Seconds',
    desc: '16s Nigerian host · Crisp explainer covering Gem Ranks, Duels & ₦2,000 weekly prizes.',
    src: '/trivia-promo/promo-ng-how.mp4?v=3',
    thumb: '/trivia-promo/promo-ng-how-thumb.jpg?v=3',
    filename: '3VIA-GO-Nigeria-15s-Explainer.mp4',
    caption: '⚡ Here is 3VIA-GO in 15 seconds — unlock Precious Stone Ranks, battle in live 1v1 duels & win up to ₦2,000 weekly! Join with my link for 50 bonus points:',
  },
];

const VIDEOS_GLOBAL = [
  {
    id: 'gl_ranks',
    title: '🌍 Chase Red Diamond (1M pts)',
    desc: '22s Global host · Global & Country Leaderboards + 25 Precious Stone Ranks.',
    src: '/trivia-promo/promo-global-ranks.mp4?v=3',
    thumb: '/trivia-promo/promo-global-ranks-thumb.jpg?v=3',
    filename: '3VIA-GO-Global-Red-Diamond.mp4',
    caption: "💎 How sharp is your mind? Play 3VIA-GO — 6,000+ local & world trivia questions and 25 Precious Stone Ranks up to the mythic 1,000,000-pt Red Diamond! Join with my link for 50 bonus points:",
  },
  {
    id: 'gl_duel',
    title: '🌍 Global 1v1 Duels · +200 Points',
    desc: '22s Global host · Synchronized 5-round battles, Quick Chat & Gifting.',
    src: '/trivia-promo/promo-global-duel.mp4?v=3',
    thumb: '/trivia-promo/promo-global-duel-thumb.jpg?v=3',
    filename: '3VIA-GO-Global-Live-Duel.mp4',
    caption: '⚔️ Think you can outsmart your friends? Challenge me to a Live 1v1 Trivia Duel on 3VIA-GO for 200 instant points! Join with my link for 50 bonus points:',
  },
  {
    id: 'gl_how',
    title: '🌍 3VIA-GO in 15 Seconds',
    desc: '16s Global host · Pick your country, climb stages, duel live & unlock Red Diamond.',
    src: '/trivia-promo/promo-global-how.mp4?v=3',
    thumb: '/trivia-promo/promo-global-how-thumb.jpg?v=3',
    filename: '3VIA-GO-Global-15s-Explainer.mp4',
    caption: '⚡ Here is 3VIA-GO in 15 seconds — tailored trivia for your country, live 1v1 duels, and Global Leaderboards! Join with my link for 50 bonus points:',
  },
];

type PromoVideo = typeof VIDEOS_NG[number];

const POSTERS: { id: PosterKind; title: string; subtitle: string; caption: string }[] = [
  {
    id: 'hype',
    title: 'Main 3VIA-GO Hype Poster',
    subtitle: 'Stamped with your personal invite code',
    caption: "🧠 Play 3VIA-GO — 6,000+ Local & World questions, live 1v1 duels, and global leaderboards! Join with my link for 50 bonus points:",
  },
  {
    id: 'invite',
    title: 'Invite & Earn (+50 Points)',
    subtitle: 'High-converting gold voucher for WhatsApp Status',
    caption: '🎁 Want 50 bonus points on 3VIA-GO? Sign up with my link and answer 3 questions right — we both win!',
  },
  {
    id: 'weekly',
    title: 'Weekly Prizes (₦2,000 / ₦1,000 / ₦500)',
    subtitle: 'Great for group chats & socials',
    caption: '🏆 Top 3 players on 3VIA-GO win up to ₦2,000 airtime every Monday! Join with my link and start climbing:',
  },
];

export function PromoKitSheet({
  user,
  onClose,
  flash,
}: {
  user: TUser;
  onClose: () => void;
  flash: (m: string) => void;
}) {
  const [tab, setTab] = useState<'videos' | 'posters'>('videos');
  const [edition, setEdition] = useState<'ng' | 'global'>(() => (isNigeria(user.countryCode) ? 'ng' : 'global'));
  const videos = edition === 'ng' ? VIDEOS_NG : VIDEOS_GLOBAL;
  const [posterUrls, setPosterUrls] = useState<Record<string, string>>({});
  const [posterBlobs, setPosterBlobs] = useState<Record<string, Blob>>({});
  const [busyId, setBusyId] = useState<string>('');
  const link = inviteLink(user);

  useEffect(() => {
    if (tab !== 'posters' || Object.keys(posterUrls).length > 0) return;
    let alive = true;
    const created: string[] = [];
    Promise.all(
      POSTERS.map(async p => {
        const b = await renderPoster(user, p.id);
        return { id: p.id, blob: b };
      }),
    ).then(results => {
      if (!alive) return;
      const urls: Record<string, string> = {};
      const blobs: Record<string, Blob> = {};
      for (const r of results) {
        if (r.blob) {
          const u = URL.createObjectURL(r.blob);
          created.push(u);
          urls[r.id] = u;
          blobs[r.id] = r.blob;
        }
      }
      setPosterUrls(urls);
      setPosterBlobs(blobs);
    });
    return () => {
      alive = false;
      created.forEach(u => URL.revokeObjectURL(u));
    };
  }, [tab, user, posterUrls]);

  const shareVideo = async (v: PromoVideo) => {
    setBusyId(v.id);
    try {
      const resp = await fetch(v.src);
      const blob = await resp.blob();
      const file = new File([blob], v.filename, { type: 'video/mp4' });
      const res = await shareText(v.caption, link, file);
      if (res === 'copied') flash('Caption & invite link copied! Download video to attach.');
    } catch {
      const res = await shareText(v.caption, link);
      if (res === 'copied') flash('Caption & invite link copied!');
    }
    setBusyId('');
  };

  const sharePoster = async (p: typeof POSTERS[number]) => {
    const blob = posterBlobs[p.id];
    const file = blob ? new File([blob], `3VIA-GO-${p.id}-poster.png`, { type: 'image/png' }) : undefined;
    const res = await shareText(p.caption, link, file);
    if (res === 'copied') flash('Caption & link copied!');
  };

  const downloadBlob = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    flash('Download started!');
  };

  const copyCaption = async (caption: string) => {
    try {
      await navigator.clipboard.writeText(`${caption}\n${link}`);
      flash('Caption + your invite link copied!');
    } catch {
      flash(link);
    }
  };

  return (
    <Sheet title="📣 Promo Kit" onClose={onClose}>
      <div className="grid gap-3.5">
        <div className="rounded-[20px] bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] p-4 text-[#140E2E] shadow-lg shadow-amber-500/20">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider opacity-85">
            <Sparkles className="w-3.5 h-3.5" /> Share &amp; Earn 50 Points Each
          </div>
          <div className="v2-font-disp text-xl font-extrabold leading-tight mt-0.5">
            Ready-to-post videos &amp; posters
          </div>
          <p className="mt-1 text-xs font-bold opacity-85">
            Post on WhatsApp Status, TikTok, IG Reels or Facebook — your personal invite link is attached automatically!
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab('videos')}
            className={`min-h-[42px] rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${tab === 'videos' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/80'}`}
          >
            <Film className="w-4 h-4" /> Promo Videos ({videos.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('posters')}
            className={`min-h-[42px] rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${tab === 'posters' ? 'bg-amber-400 text-slate-900' : 'bg-white/10 text-white/80'}`}
          >
            <ImageIcon className="w-4 h-4" /> Posters ({POSTERS.length})
          </button>
        </div>

        {tab === 'videos' ? (
          <div className="grid gap-3.5">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.06] border border-white/10">
              <button
                type="button"
                onClick={() => setEdition('ng')}
                className={`min-h-[34px] rounded-lg text-[11px] font-extrabold transition ${edition === 'ng' ? 'bg-[#7C5CFF] text-white shadow' : 'text-white/65 hover:text-white'}`}
              >
                🇳🇬 Nigerian Voice
              </button>
              <button
                type="button"
                onClick={() => setEdition('global')}
                className={`min-h-[34px] rounded-lg text-[11px] font-extrabold transition ${edition === 'global' ? 'bg-[#7C5CFF] text-white shadow' : 'text-white/65 hover:text-white'}`}
              >
                🌍 Global Voice
              </button>
            </div>
            {videos.map(v => (
              <div key={v.id} className="rounded-[20px] bg-white/[0.06] border border-white/10 p-3.5 grid gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-sm">{v.title}</div>
                    <div className="text-[11px] text-[#A69FC9] mt-0.5">{v.desc}</div>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#2EE6A6]/15 text-[#2EE6A6] text-[10px] font-extrabold">9:16 HD</span>
                </div>
                <video
                  src={v.src}
                  poster={v.thumb}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full max-h-[340px] rounded-2xl bg-black/50 object-contain border border-white/10"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busyId === v.id}
                    onClick={() => shareVideo(v)}
                    className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 active:scale-95 transition disabled:opacity-50"
                  >
                    <Share2 className="w-3.5 h-3.5" /> {busyId === v.id ? 'Preparing…' : 'Share Video'}
                  </button>
                  <a
                    href={v.src}
                    download={v.filename}
                    onClick={() => flash('Downloading promo video…')}
                    className="min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 font-bold text-xs inline-flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <Download className="w-3.5 h-3.5" /> Download MP4
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => copyCaption(v.caption)}
                  className="min-h-[36px] rounded-xl bg-white/[0.05] hover:bg-white/10 text-[11px] font-bold text-[#DDD7FA] inline-flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3 h-3" /> Copy Caption + My Invite Link
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-3.5">
            {POSTERS.map(p => (
              <div key={p.id} className="rounded-[20px] bg-white/[0.06] border border-white/10 p-3.5 grid gap-2.5">
                <div>
                  <div className="font-extrabold text-sm">{p.title}</div>
                  <div className="text-[11px] text-[#A69FC9]">{p.subtitle}</div>
                </div>
                {posterUrls[p.id] ? (
                  <img
                    src={posterUrls[p.id]}
                    alt={p.title}
                    className="w-full max-h-[360px] object-contain rounded-2xl border border-white/10 bg-black/40"
                  />
                ) : (
                  <div className="h-44 rounded-2xl bg-white/5 grid place-items-center text-xs text-[#A69FC9]">Rendering personalized poster…</div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!posterBlobs[p.id]}
                    onClick={() => sharePoster(p)}
                    className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 active:scale-95 transition disabled:opacity-50"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Share Poster
                  </button>
                  <button
                    type="button"
                    disabled={!posterUrls[p.id]}
                    onClick={() => downloadBlob(posterUrls[p.id], `3VIA-GO-${p.id}-poster.png`)}
                    className="min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 font-bold text-xs inline-flex items-center justify-center gap-1.5 active:scale-95 transition disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" /> Download PNG
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}
