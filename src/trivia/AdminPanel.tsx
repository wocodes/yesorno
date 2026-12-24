import { useEffect, useRef, useState } from 'react';
import { Wallet, Users, Activity, Play, CheckCircle2, Megaphone, Plus, Pencil, Trash2, Send, Eye, EyeOff, Save, X, Bold, Underline, Italic } from 'lucide-react';
import { Sheet } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { PlayerAvatar, PresenceDot } from './Presence';
import { fmtLastSeen } from './PlayerProfile';
import { getCountry, isoToFlag } from './countries';
import { ANNOUNCEMENT_TONE_OPTIONS, AnnouncementCard, announcementDisplayMode, announcementTheme, announcementTone, formatAnnouncementDate } from './Announcements';
import type { AnnouncementDisplayMode, AnnouncementTone } from './Announcements';

const API = '/api-trivia.php';

interface Payout { id: number; user_id: string; name: string; email: string; phone: string; network: string; coins: number; naira: number; status: string; created_at: number; kind?: string; week_start?: string | null; week_rank?: number | null; challenge_code?: string | null; online?: boolean }
interface FeedbackRow { id: number; user_id: string; rating?: number; name: string; email: string; category: string; message: string; status: string; created_at: number; online?: boolean }
interface Report { id: number; user_id?: string; qid: number; reason: string; reporter: string; category: string; difficulty: number; question: string; options: string; answer: number; created_at: number; online?: boolean }
interface Winner { id: string; email: string; name: string; score: number; online?: boolean; rank?: number; prize?: number | null; claimStatus?: string; payoutId?: number | null; phone?: string; network?: string; claimCreatedAt?: number | null }
interface AnalyticsData {
  kpis: { totalUsers: number; newToday: number; newWeek: number; active24h: number; active7d: number; totalRuns: number; dailyCompleted: number; friendChallenges: number; pushSubs: number; paidNaira: number; pendingNaira: number; coinsEarned: number; coinsSpent: number; avgRating?: number; ratingCount?: number };
  activity: { id: number; user_id?: string; delta: number; reason: string; created_at: number; name: string; email: string; online?: boolean }[];
  users: { id: string; name: string; email: string; state: string; countryCode?: string; best_level: number; total_correct: number; streak: number; coins: number; last_seen: number; created_at: number; online?: boolean }[];
}
interface UserDetail {
  profile: { id: string; name: string; email: string; avatar: string; state?: string; countryCode?: string; rank?: { title: string; badge: string }; bestLevel: number; totalCorrect: number; coins: number; streak: number; refCode?: string; referrals: number; referredBy?: { id: string; name: string; email: string; avatar?: string; online?: boolean } | null; refPaid?: boolean; hearts?: number; maxHearts?: number; createdAt: number; lastSeen: number; nudgeCooldownSec?: number; timeTodaySec: number; timeTotalSec: number; runsPlayed: number; dailyCompleted: number; duels?: { played: number; won: number; lost: number; draws: number }; paidNaira: number; pendingNaira: number; pushSubs: number; online?: boolean };
  referralsList: { id: string; name: string; email: string; avatar?: string; state?: string; createdAt: number; bestLevel: number; totalCorrect: number; refPaid: boolean; online?: boolean }[];
  activity: { id: number; delta: number; reason: string; created_at: number }[];
}
function fmtDur(sec: number) {
  if (!sec || sec < 60) return `${sec || 0}s`;
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
interface Stats { questions: { category: string; difficulty: number; n: number }[]; coverage: { total: number; withExplanation: number; withSource: number } }
interface AnnouncementAdminRow { id: number; title: string; body: string; tone: string; displayMode?: AnnouncementDisplayMode; isVisible: boolean; pushedAt: number; pushedCount: number; dismissals: number; createdAt: number; updatedAt: number }
interface EventCountryStat { countryCode: string; users: number; eligible: boolean }
interface CountryEventRow { id: number; countryCode: string; title: string; eventDate: string; status: string; expiresAt: number; questionCount: number; activeQuestions: number; createdAt: number }
interface EventSuggestion { title: string; eventDate: string; category: string; summary: string }

const ADMIN_REPLY_TEMPLATES: { label: string; text: string }[] = [
  {
    label: '💸 Payouts & Weekly Prizes',
    text: 'Hi! On 3VIA-GO, airtime payouts are exclusively for the Top 3 weekly Nigeria leaderboard winners (🥇₦2,000, 🥈₦1,000, 🥉₦500). To claim, finish Top 3, refer 1 new friend (who answers 3 questions), and submit your number in the Weekly Prize modal!',
  },
  {
    label: '🙏 Thank You',
    text: "Thank you so much for your kind words and for playing 3VIA-GO! We're glad you're enjoying the game — keep climbing toward Red Diamond! 💎",
  },
  {
    label: '🎁 Refer More Friends',
    text: 'Thanks for reaching out! Share your invite link with friends — you both earn ⭐50 bonus points once they answer 3 questions right, and 1 weekly referral unlocks Top 3 weekly airtime claims!',
  },
  {
    label: '🛠️ Noted / Fixing',
    text: 'Thanks for flagging this! Our team has noted it and is looking into a fix right away. We really appreciate you helping make 3VIA-GO better! 💜',
  },
  {
    label: '⚔️ Duels & Gameplay',
    text: 'Hi! You can challenge any online friend or random player to a Live 1v1 Duel for ⭐200 instant points. Let us know anytime if you need more help!',
  },
];

async function adminApi<T>(action: string, token: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}?action=${action}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({ error: 'Network error' }));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export function AdminPanel({ user, token, isV2, onClose, flash }: { user: TUser | null; token: string | null; isV2?: boolean; onClose: () => void; flash: (m: string) => void }) {
  const [tab, setTab] = useState<'analytics' | 'payouts' | 'reports' | 'feedback' | 'winners' | 'stats' | 'announcements' | 'events'>('analytics');
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [winners, setWinners] = useState<{ weekStart: string; weekEnd?: string; prizes: number[]; winners: Winner[] } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementAdminRow[]>([]);
  const [annFormOpen, setAnnFormOpen] = useState(false);
  const [annEditId, setAnnEditId] = useState<number | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annTone, setAnnTone] = useState<AnnouncementTone>('aurora');
  const [annDisplayMode, setAnnDisplayMode] = useState<AnnouncementDisplayMode>('modal');
  const [annVisible, setAnnVisible] = useState(true);
  const [annSendPush, setAnnSendPush] = useState(false);
  const [annBusy, setAnnBusy] = useState(false);
  const [evCountries, setEvCountries] = useState<EventCountryStat[]>([]);
  const [evRows, setEvRows] = useState<CountryEventRow[]>([]);
  const [evSuggestions, setEvSuggestions] = useState<EventSuggestion[]>([]);
  const [evCountry, setEvCountry] = useState('NG');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evCount, setEvCount] = useState(8);
  const [evExpiresDays, setEvExpiresDays] = useState(30);
  const [evBusy, setEvBusy] = useState(false);
  const [replyFbId, setReplyFbId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyResolve, setReplyResolve] = useState(true);
  const [replyBusy, setReplyBusy] = useState(false);
  const annBodyRef = useRef<HTMLTextAreaElement>(null);
  const [actView, setActView] = useState<'feed' | 'users'>('feed');
  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null);
  const [userTab, setUserTab] = useState<'overview' | 'referrals'>('overview');
  const [busy, setBusy] = useState(false);
  const [nudging, setNudging] = useState(false);
  const [err, setErr] = useState('');

  const isAdmin = Boolean(user?.isAdmin && token);

  const loadTab = async (t: typeof tab) => {
    if (!token || !user?.isAdmin) return;
    setBusy(true); setErr('');
    try {
      if (t === 'payouts') setPayouts((await adminApi<{ payouts: Payout[] }>('admin_payouts', token)).payouts);
      if (t === 'reports') setReports((await adminApi<{ reports: Report[] }>('admin_reports', token)).reports);
      if (t === 'feedback') setFeedback((await adminApi<{ feedback: FeedbackRow[] }>('admin_feedback', token)).feedback);
      if (t === 'winners') setWinners(await adminApi('admin_weekly', token));
      if (t === 'stats') setStats(await adminApi('admin_stats', token));
      if (t === 'analytics') setAnalytics(await adminApi('admin_analytics', token));
      if (t === 'announcements') setAnnouncements((await adminApi<{ announcements: AnnouncementAdminRow[] }>('admin_announcements', token)).announcements);
      if (t === 'events') {
        const res = await adminApi<{ countries: EventCountryStat[]; events: CountryEventRow[] }>('admin_events_overview', token);
        setEvCountries(res.countries || []);
        setEvRows(res.events || []);
      }
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };

  useEffect(() => { if (isAdmin) void loadTab(tab); /* eslint-disable-next-line */ }, [tab, isAdmin]);

  const inspectUser = async (uid?: string) => {
    if (!token || !uid) return;
    setBusy(true); setErr(''); setUserTab('overview');
    try { setSelectedUser(await adminApi<UserDetail>(`admin_user_detail&uid=${encodeURIComponent(uid)}`, token)); }
    catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const updatePayout = async (id: number, status: 'paid' | 'rejected') => {
    if (!token) return;
    const payout = payouts.find(p => p.id === id);
    setBusy(true);
    try {
      await adminApi('admin_payout_update', token, { id, status });
      flash(status === 'paid' ? 'Marked as paid' : payout?.kind === 'weekly' ? 'Weekly prize claim rejected' : payout?.kind === 'duel' ? 'Duel prize claim rejected' : 'Rejected & coins refunded');
      await loadTab('payouts');
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const resolveFeedback = async (id: number) => {
    if (!token) return;
    setBusy(true);
    try { await adminApi('admin_feedback_resolve', token, { id }); flash('Feedback marked resolved'); await loadTab('feedback'); }
    catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const handleReport = async (id: number, action: 'dismiss' | 'delete_question') => {
    if (!token) return;
    setBusy(true);
    try {
      await adminApi('admin_report_action', token, { id, action });
      flash(action === 'delete_question' ? 'Question deleted' : 'Report dismissed');
      await loadTab('reports');
    } catch (e: any) { flash(e.message); }
    setBusy(false);
  };

  const nudgeSelectedUser = async () => {
    if (!token || !selectedUser || nudging || (selectedUser.profile.nudgeCooldownSec ?? 0) > 0) return;
    setNudging(true);
    try {
      const r = await adminApi<{ ok: boolean; pushed: boolean; cooldownSec: number }>('nudge_player', token, {
        targetId: selectedUser.profile.id,
        asAdmin: true,
      });
      setSelectedUser(prev => prev ? { ...prev, profile: { ...prev.profile, nudgeCooldownSec: r.cooldownSec || 43200 } } : prev);
      flash(r.pushed ? `👋 Push nudge sent to ${selectedUser.profile.name}!` : `👋 In-app nudge queued for ${selectedUser.profile.name} (push off)`);
    } catch (e: any) {
      flash(e?.message || 'Could not send nudge');
    }
    setNudging(false);
  };

  const resetAnnouncementForm = (open = false) => {
    setAnnFormOpen(open);
    setAnnEditId(null);
    setAnnTitle('');
    setAnnBody('');
    setAnnTone('aurora');
    setAnnDisplayMode('modal');
    setAnnVisible(true);
    setAnnSendPush(false);
  };

  const openNewAnnouncement = () => {
    resetAnnouncementForm(true);
  };

  const openEditAnnouncement = (announcement: AnnouncementAdminRow) => {
    setAnnFormOpen(true);
    setAnnEditId(announcement.id);
    setAnnTitle(announcement.title);
    setAnnBody(announcement.body);
    setAnnTone(announcementTone(announcement.tone));
    setAnnDisplayMode(announcementDisplayMode(announcement.displayMode));
    setAnnVisible(announcement.isVisible);
    setAnnSendPush(false);
  };

  const wrapAnnFormat = (marker: '**' | '__' | '*', placeholder: string) => {
    const el = annBodyRef.current;
    if (!el) {
      setAnnBody(cur => cur + `${marker}${placeholder}${marker}`);
      return;
    }
    const start = el.selectionStart ?? annBody.length;
    const end = el.selectionEnd ?? annBody.length;
    const selected = annBody.slice(start, end) || placeholder;
    const next = annBody.slice(0, start) + marker + selected + marker + annBody.slice(end);
    setAnnBody(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const s = start + marker.length;
      el.setSelectionRange(s, s + selected.length);
    });
  };

  const saveAnnouncement = async () => {
    if (!token || annBusy) return;
    const title = annTitle.trim();
    const body = annBody.trim();
    if (!title || !body) {
      flash('Add a title and message first');
      return;
    }
    setAnnBusy(true);
    try {
      const sendPush = annSendPush && annVisible;
      const result = await adminApi<{ ok: boolean; id: number; pushed: number }>('admin_announcement_save', token, {
        ...(annEditId ? { id: annEditId } : {}),
        title,
        body,
        tone: annTone,
        displayMode: annDisplayMode,
        isVisible: annVisible,
        sendPush,
      });
      if (sendPush) {
        flash(result.pushed > 0
          ? `📣 Announcement live · push sent to ${result.pushed} device${result.pushed === 1 ? '' : 's'}`
          : '📣 Announcement live · in-app alert sent to all players');
      } else {
        flash(annEditId ? 'Announcement updated' : 'Announcement saved');
      }
      resetAnnouncementForm(false);
      await loadTab('announcements');
      window.dispatchEvent(new Event('3via:announcements-updated'));
    } catch (e: any) {
      flash(e?.message || 'Could not save announcement');
    }
    setAnnBusy(false);
  };

  const toggleAnnouncementVisibility = async (announcement: AnnouncementAdminRow) => {
    if (!token || annBusy) return;
    setAnnBusy(true);
    try {
      const nextVisible = !announcement.isVisible;
      await adminApi('admin_announcement_toggle', token, { id: announcement.id, isVisible: nextVisible });
      setAnnouncements(previous => previous.map(item => item.id === announcement.id ? { ...item, isVisible: nextVisible } : item));
      flash(nextVisible ? 'Announcement is visible again' : 'Announcement hidden');
      window.dispatchEvent(new Event('3via:announcements-updated'));
    } catch (e: any) {
      flash(e?.message || 'Could not update announcement');
    }
    setAnnBusy(false);
  };

  const deleteAnnouncement = async (announcement: AnnouncementAdminRow) => {
    if (!token || annBusy) return;
    if (!window.confirm(`Delete "${announcement.title}"? This cannot be undone.`)) return;
    setAnnBusy(true);
    try {
      await adminApi('admin_announcement_delete', token, { id: announcement.id });
      setAnnouncements(previous => previous.filter(item => item.id !== announcement.id));
      if (annEditId === announcement.id) resetAnnouncementForm(false);
      flash('Announcement deleted');
      window.dispatchEvent(new Event('3via:announcements-updated'));
    } catch (e: any) {
      flash(e?.message || 'Could not delete announcement');
    }
    setAnnBusy(false);
  };

  const pushAnnouncement = async (announcement: AnnouncementAdminRow) => {
    if (!token || annBusy || !announcement.isVisible) return;
    if (!window.confirm(`Send "${announcement.title}" to every player now?`)) return;
    setAnnBusy(true);
    try {
      const result = await adminApi<{ ok: boolean; pushed: number }>('admin_announcement_push', token, { id: announcement.id });
      flash(result.pushed > 0
        ? `📣 Push sent to ${result.pushed} device${result.pushed === 1 ? '' : 's'} · in-app alert sent to all players`
        : '📣 In-app alert sent to all players · no push devices yet');
      await loadTab('announcements');
    } catch (e: any) {
      flash(e?.message || 'Could not send announcement');
    }
    setAnnBusy(false);
  };

  return (
    <Sheet title={isV2 ? "Admin" : "🛡️ 3VIA-GO Admin"} onClose={onClose}>
      {!isAdmin ? (
        <div className="py-4 text-center">
          <p className="text-sm text-white/75">Admin access is restricted to the authorized administrator account.</p>
          <p className="mt-2 text-xs text-white/45">Sign in with the admin Google account to manage payouts, reports, and winners.</p>
        </div>
      ) : selectedUser ? (
        <div className="grid gap-3 text-xs">
          <button onClick={() => setSelectedUser(null)} className="self-start px-3 py-1.5 rounded-xl bg-white/10 font-bold text-xs">← Back to Admin</button>
          <div className={`rounded-[20px] p-4 grid gap-2.5 ${isV2 ? "bg-white/[0.055] border border-white/10" : "bg-white/5"}`}>
            <div className="flex items-center gap-3">
              <PlayerAvatar src={selectedUser.profile.avatar} name={selectedUser.profile.name} online={selectedUser.profile.online} className="w-12 h-12" dotSize="h-3 w-3" />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1 text-sm font-black">
                  <span className="truncate">{selectedUser.profile.name}</span>
                  <span className="shrink-0 text-[10px] leading-none opacity-80" aria-label={getCountry(selectedUser.profile.countryCode).name}>{isoToFlag(selectedUser.profile.countryCode)}</span>
                  {selectedUser.profile.rank?.badge && <span className="shrink-0 text-[10px] leading-none" title={selectedUser.profile.rank.title}>{selectedUser.profile.rank.badge}</span>}
                </div>
                <div className="text-[11px] text-white/60 truncate">{selectedUser.profile.email}</div>
                <div className="text-[11px] text-amber-300 mt-0.5">
                  {selectedUser.profile.rank?.title}{selectedUser.profile.state ? ` · ${selectedUser.profile.state}` : ` · ${getCountry(selectedUser.profile.countryCode).name}`} · ❤️ {selectedUser.profile.hearts ?? 5}/{selectedUser.profile.maxHearts ?? 5}
                </div>
                <div className="text-[11px] mt-0.5">
                  {selectedUser.profile.online
                    ? <span className="font-bold text-emerald-300">● Online now</span>
                    : <span className="text-white/55">{fmtLastSeen(selectedUser.profile.lastSeen)}</span>}
                </div>
              </div>
            </div>
            {!selectedUser.profile.online && selectedUser.profile.id !== user?.id && (
              <button
                type="button"
                disabled={nudging || (selectedUser.profile.nudgeCooldownSec ?? 0) > 0}
                onClick={nudgeSelectedUser}
                className={`w-full min-h-[38px] rounded-xl px-3 text-xs font-extrabold transition ${
                  (selectedUser.profile.nudgeCooldownSec ?? 0) > 0
                    ? 'bg-white/5 border border-white/10 text-white/45 cursor-not-allowed'
                    : 'bg-gradient-to-r from-[#7C5CFF]/25 to-[#FFC832]/20 border border-[#FFC832]/35 text-[#FFD966] hover:from-[#7C5CFF]/35 hover:to-[#FFC832]/30'
                }`}
              >
                {nudging
                  ? 'Sending nudge…'
                  : (selectedUser.profile.nudgeCooldownSec ?? 0) > 0
                    ? `👋 Nudged · ${Math.floor((selectedUser.profile.nudgeCooldownSec ?? 0) / 3600)}h ${Math.max(1, Math.floor(((selectedUser.profile.nudgeCooldownSec ?? 0) % 3600) / 60))}m left`
                    : `👋 Nudge ${selectedUser.profile.name.split(' ')[0]} back to 3VIA-GO`}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
            <button onClick={() => setUserTab('overview')} className={`min-h-[38px] rounded-xl ${userTab === 'overview' ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>📊 Overview</button>
            <button onClick={() => setUserTab('referrals')} className={`min-h-[38px] rounded-xl ${userTab === 'referrals' ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>👥 Referrals ({selectedUser.referralsList.length})</button>
          </div>
          {userTab === 'overview' ? (
            <>
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl bg-emerald-500/15 py-2.5"><div className="v2-kpi-num font-black text-xl text-[#2EE6A6]">{fmtDur(selectedUser.profile.timeTodaySec)}</div><div className="text-[10px] text-white/60">⏱️ Time Today</div></div>
                <div className="rounded-xl bg-indigo-500/20 py-2.5"><div className="v2-kpi-num font-black text-xl text-indigo-200">{fmtDur(selectedUser.profile.timeTotalSec)}</div><div className="text-[10px] text-white/60">🕒 Time Overall</div></div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/10 py-2"><div className="font-black text-sm">L{selectedUser.profile.bestLevel}</div><div className="text-[10px] text-white/50">Best Level</div></div>
                <div className="rounded-xl bg-white/10 py-2"><div className="font-black text-sm text-amber-300">🪙{selectedUser.profile.coins}</div><div className="text-[10px] text-white/50">Coins</div></div>
                <div className="rounded-xl bg-white/10 py-2"><div className="font-black text-sm">🔥{selectedUser.profile.streak}d</div><div className="text-[10px] text-white/50">Streak</div></div>
                <div className="rounded-xl bg-white/10 py-2"><div className="font-black text-sm">{selectedUser.profile.runsPlayed}</div><div className="text-[10px] text-white/50">Runs</div></div>
                <div className="rounded-xl bg-white/10 py-2"><div className="font-black text-sm">{selectedUser.profile.totalCorrect}</div><div className="text-[10px] text-white/50">Correct</div></div>
                <div className="rounded-xl bg-white/10 py-2"><div className="font-black text-sm text-emerald-300">₦{selectedUser.profile.paidNaira}</div><div className="text-[10px] text-white/50">Paid</div></div>
              </div>
              <div className="text-[11px] text-white/50 flex justify-between px-1">
                <span>Joined: {new Date(selectedUser.profile.createdAt * 1000).toLocaleDateString()}</span>
                <span>Refs: {selectedUser.profile.referrals} · Push: {selectedUser.profile.pushSubs > 0 ? 'On' : 'Off'}</span>
              </div>
              <div className="rounded-xl bg-white/5 px-3 py-2 flex items-center justify-between text-[11px]">
                <span className="text-white/60 font-bold">⚔️ Live Duels</span>
                <span className="font-extrabold">
                  {selectedUser.profile.duels?.played ?? 0} played · <span className="text-emerald-300">{selectedUser.profile.duels?.won ?? 0}W</span> · <span className="text-rose-300">{selectedUser.profile.duels?.lost ?? 0}L</span>
                </span>
              </div>
              {selectedUser.profile.referredBy ? (
                <button
                  type="button"
                  onClick={() => inspectUser(selectedUser.profile.referredBy!.id)}
                  className="rounded-xl bg-white/[0.06] border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/10 transition"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <PlayerAvatar src={selectedUser.profile.referredBy.avatar} name={selectedUser.profile.referredBy.name} online={selectedUser.profile.referredBy.online} className="w-7 h-7 shrink-0" dotSize="h-2 w-2" />
                    <div className="min-w-0">
                      <div className="text-[10px] text-white/45 uppercase font-bold tracking-wider">Referred by</div>
                      <div className="font-bold text-xs text-amber-300 truncate underline decoration-amber-300/40">{selectedUser.profile.referredBy.name}</div>
                    </div>
                  </div>
                  <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${selectedUser.profile.refPaid ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-400/15 text-amber-200'}`}>
                    {selectedUser.profile.refPaid ? '🪙 Bonus paid' : '⏳ Pending'}
                  </span>
                </button>
              ) : (
                <div className="text-[11px] text-white/40 px-1">Referred by: Direct / Organic</div>
              )}
              <div>
                <div className="font-bold text-white/70 mb-1.5">Recent Activity ({selectedUser.activity.length})</div>
                <div className="max-h-52 overflow-y-auto grid gap-1.5">
                  {selectedUser.activity.length === 0 && <p className="text-white/50">No activity recorded yet.</p>}
                  {selectedUser.activity.map(a => (
                    <div key={a.id} className={isV2 ? "px-1 py-2.5 border-b border-white/10 flex items-center justify-between gap-2" : "rounded-xl bg-white/5 px-3 py-2 flex items-center justify-between gap-2"}>
                      <div><div className="font-bold">{a.reason}</div><div className="text-[10px] text-white/40">{new Date(a.created_at * 1000).toLocaleString()}</div></div>
                      <span className={`font-black ${a.delta >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{a.delta >= 0 ? `+${a.delta}` : a.delta} 🪙</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="grid gap-2">
              <div className={isV2 ? "px-1 py-2.5 border-b border-white/10 flex items-center justify-between gap-2" : "rounded-xl bg-white/5 px-3 py-2 flex items-center justify-between gap-2"}>
                <span className="text-white/60">Referral code</span>
                <span className="font-mono font-black text-amber-300">{selectedUser.profile.refCode || '—'}</span>
              </div>
              <div className="text-[11px] text-white/50 px-1">
                {selectedUser.referralsList.length} invited · {selectedUser.profile.referrals} rewarded
              </div>
              {selectedUser.referralsList.length === 0 ? (
                <p className="rounded-xl bg-white/5 px-3 py-4 text-white/55">
                  No referrals yet. Share code <span className="font-mono font-bold text-amber-300">{selectedUser.profile.refCode || '—'}</span> to invite players.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto grid gap-1.5">
                  {selectedUser.referralsList.map(r => (
                    <button key={r.id} onClick={() => inspectUser(r.id)} className="rounded-xl bg-white/5 px-3 py-2 text-left flex items-center gap-2.5 hover:bg-white/10">
                      <PlayerAvatar src={r.avatar} name={r.name} online={r.online} className="h-8 w-8" dotSize="h-2 w-2" />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold truncate">{r.name}</div>
                        <div className="text-[10px] text-white/45 truncate">{r.email}{r.state ? ` · ${r.state}` : ''}</div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className={`text-[10px] font-bold ${r.refPaid ? 'text-emerald-300' : 'text-amber-300'}`}>{r.refPaid ? '🪙 Bonus paid' : '⏳ Pending'}</div>
                        <div className="text-[10px] text-white/40">{new Date(r.createdAt * 1000).toLocaleDateString()}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div>
          <div className={`grid grid-cols-3 gap-2 mb-4 text-xs font-bold`}>
            {([['analytics', isV2 ? 'Overview' : '📊 Analytics'], ['payouts', isV2 ? 'Payouts' : '💰 Payouts'], ['reports', isV2 ? 'Reports' : '🚩 Reports'], ['feedback', isV2 ? 'Feedback' : '💬 Feedback'], ['winners', isV2 ? 'Winners' : '🏆 Winners'], ['stats', isV2 ? 'Bank' : '📚 Bank'], ['announcements', isV2 ? 'Announce' : '📣 Announce'], ['events', isV2 ? 'Events' : '📅 Events']] as const).map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)} className={`min-h-[40px] rounded-[14px] transition ${
                tab === id
                  ? (isV2 ? 'bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold shadow-md shadow-amber-500/20' : 'bg-amber-400 text-slate-900')
                  : (isV2 ? 'bg-white/[0.055] border border-white/10 text-[#CBC5E8] hover:bg-white/10' : 'bg-white/10')
              }`}>{label}</button>
            ))}
          </div>
          {busy && <p className="text-xs text-white/50 mb-2">Loading…</p>}
          {err && <p className="text-xs text-red-400 mb-2">{err}</p>}

          {tab === 'analytics' && analytics && (
            <div className="grid gap-3 text-xs">
              {isV2 && (
                <div className="relative overflow-hidden p-4 rounded-[22px] bg-gradient-to-br from-[#FFD447] via-[#FFB82E] to-[#FF9F38] text-[#140E2E] shadow-lg shadow-amber-500/20">
                  <Wallet className="pointer-events-none absolute -right-4 -bottom-4 w-28 h-28 text-[#140E2E] opacity-[0.05] -rotate-12" strokeWidth={1.4} />
                  <div className="flex justify-between text-xs font-extrabold opacity-85">
                    <span>Pending payouts</span>
                    <span>{analytics.kpis.pendingNaira > 0 ? 'Needs action' : 'All clear ✓'}</span>
                  </div>
                  <div className="v2-font-disp text-4xl font-extrabold leading-none my-1.5">₦{analytics.kpis.pendingNaira.toLocaleString()}</div>
                  <button onClick={() => setTab('payouts')} className="mt-2.5 w-full min-h-[42px] rounded-xl bg-[#140E2E] text-white font-extrabold text-xs">Review payouts</button>
                </div>
              )}
              {isV2 ? (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="relative overflow-hidden rounded-[18px] bg-white/[0.055] border border-white/10 p-3.5"><Users className="pointer-events-none absolute -right-2.5 -bottom-2.5 w-16 h-16 text-white opacity-[0.04] -rotate-12" strokeWidth={1.4} /><div className="relative z-10 v2-kpi-num text-[22px]">{analytics.kpis.totalUsers}</div><div className="relative z-10 text-[11px] text-[#A69FC9] font-semibold">Total users</div></div>
                    <div className="relative overflow-hidden rounded-[18px] bg-white/[0.055] border border-white/10 p-3.5"><Activity className="pointer-events-none absolute -right-2.5 -bottom-2.5 w-16 h-16 text-white opacity-[0.04] -rotate-12" strokeWidth={1.4} /><div className="relative z-10 v2-kpi-num text-[22px] text-[#2EE6A6]">{analytics.kpis.active24h}</div><div className="relative z-10 text-[11px] text-[#A69FC9] font-semibold">Active in 24h</div></div>
                    <div className="relative overflow-hidden rounded-[18px] bg-white/[0.055] border border-white/10 p-3.5"><Play className="pointer-events-none absolute -right-2.5 -bottom-2.5 w-16 h-16 text-white opacity-[0.04] -rotate-12" strokeWidth={1.4} /><div className="relative z-10 v2-kpi-num text-[22px]">{analytics.kpis.totalRuns}</div><div className="relative z-10 text-[11px] text-[#A69FC9] font-semibold">Runs played</div></div>
                    <div className="relative overflow-hidden rounded-[18px] bg-white/[0.055] border border-white/10 p-3.5"><CheckCircle2 className="pointer-events-none absolute -right-2.5 -bottom-2.5 w-16 h-16 text-white opacity-[0.04] -rotate-12" strokeWidth={1.4} /><div className="relative z-10 v2-kpi-num text-[22px] text-[#2EE6A6]">₦{analytics.kpis.paidNaira.toLocaleString()}</div><div className="relative z-10 text-[11px] text-[#A69FC9] font-semibold">Paid out</div></div>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="rounded-[14px] bg-white/[0.045] border border-white/10 py-2 px-1"><div className="v2-kpi-num text-sm text-[#FFC832]">+{analytics.kpis.newToday}</div><div className="text-[10px] text-[#A69FC9]">New 24h</div></div>
                    <div className="rounded-[14px] bg-white/[0.045] border border-white/10 py-2 px-1"><div className="v2-kpi-num text-sm">{analytics.kpis.dailyCompleted}</div><div className="text-[10px] text-[#A69FC9]">Daily</div></div>
                    <div className="rounded-[14px] bg-white/[0.045] border border-white/10 py-2 px-1"><div className="v2-kpi-num text-sm">{analytics.kpis.pushSubs}</div><div className="text-[10px] text-[#A69FC9]">Push</div></div>
                    <div className="rounded-[14px] bg-white/[0.045] border border-white/10 py-2 px-1"><div className="v2-kpi-num text-sm text-[#FFC832]">⭐{analytics.kpis.avgRating || '—'}</div><div className="text-[10px] text-[#A69FC9]">({analytics.kpis.ratingCount || 0})</div></div>
                  </div>
                </>
              ) : (
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base">{analytics.kpis.totalUsers}</div><div className="text-[10px] text-white/50">Total Users</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base text-emerald-300">{analytics.kpis.active24h}</div><div className="text-[10px] text-white/50">Active 24h</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base text-amber-300">+{analytics.kpis.newToday}</div><div className="text-[10px] text-white/50">New Today</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base">{analytics.kpis.totalRuns}</div><div className="text-[10px] text-white/50">Runs Played</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base">{analytics.kpis.dailyCompleted}</div><div className="text-[10px] text-white/50">Daily Done</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base">{analytics.kpis.pushSubs}</div><div className="text-[10px] text-white/50">Push Subs</div></div>
                <div className="rounded-xl bg-emerald-500/15 py-2.5"><div className="font-black text-base text-emerald-300">₦{analytics.kpis.paidNaira.toLocaleString()}</div><div className="text-[10px] text-white/60">Paid Out</div></div>
                <div className="rounded-xl bg-amber-500/15 py-2.5"><div className="font-black text-base text-amber-300">₦{analytics.kpis.pendingNaira.toLocaleString()}</div><div className="text-[10px] text-white/60">Pending</div></div>
                <div className="rounded-xl bg-amber-400/15 py-2.5"><div className="font-black text-base text-amber-300">⭐ {analytics.kpis.avgRating || '—'}</div><div className="text-[10px] text-white/60">Rating ({analytics.kpis.ratingCount || 0})</div></div>
              </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button onClick={() => setActView('feed')} className={`min-h-[34px] rounded-xl font-bold ${actView === 'feed' ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>Recent Activity</button>
                <button onClick={() => setActView('users')} className={`min-h-[34px] rounded-xl font-bold ${actView === 'users' ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>Users ({analytics.users.length})</button>
              </div>

              {actView === 'feed' ? (
                <div className="max-h-60 overflow-y-auto grid gap-1.5">
                  {analytics.activity.map(a => (
                    <div key={a.id} className={isV2 ? "px-1 py-2.5 border-b border-white/10 flex items-center justify-between gap-2" : "rounded-xl bg-white/5 px-3 py-2 flex items-center justify-between gap-2"}>
                      <div className="min-w-0">
                        <div className="font-bold truncate"><button onClick={() => inspectUser(a.user_id)} className="underline decoration-white/30 hover:text-amber-300">{a.name || 'Player'}{a.online && <PresenceDot online size="h-1.5 w-1.5" ring={false} className="ml-1 align-middle" />}</button> <span className="font-normal text-white/50">· {a.reason}</span></div>
                        <div className="text-[10px] text-white/40">{new Date(a.created_at * 1000).toLocaleString()}</div>
                      </div>
                      <span className={`font-black shrink-0 ${a.delta >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{a.delta >= 0 ? `+${a.delta}` : a.delta} 🪙</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto grid gap-1.5">
                  {analytics.users.map(u => (
                    <div key={u.id} className="rounded-xl bg-white/5 px-3 py-2">
                      <div className="flex justify-between items-center gap-2">
                        <button onClick={() => inspectUser(u.id)} className="font-bold truncate text-left underline decoration-white/30 hover:text-amber-300">{u.name} <span className="align-middle text-[10px] leading-none opacity-75" aria-label={getCountry(u.countryCode).name}>{isoToFlag(u.countryCode)}</span>{u.state ? ` (${u.state})` : ''}{u.online && <PresenceDot online size="h-1.5 w-1.5" ring={false} className="ml-1 align-middle" />}</button>
                        <span className="font-black text-amber-300 shrink-0">L{u.best_level} · 🪙{u.coins}</span>
                      </div>
                      <div className="text-[10px] text-white/45 truncate">{u.email} · {u.total_correct} correct · 🔥{u.streak}d · {u.online ? 'Online now' : fmtLastSeen(u.last_seen)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'payouts' && (
            <div className="grid gap-2.5">
              {payouts.length === 0 && <p className="text-sm text-white/60">No payout requests yet.</p>}
              {payouts.map(p => {
                const weekly = p.kind === 'weekly';
                const duel = p.kind === 'duel';
                return (
                  <div key={p.id} className={`rounded-[18px] p-3.5 text-sm ${isV2 ? "bg-white/[0.055] border border-white/10" : "bg-white/5"}`}>
                    <div className="flex justify-between items-center">
                      <span className="font-bold">{weekly ? '🏆 Weekly prize' : duel ? '⚔️ Duel prize' : '🪙 Coin reward'} · ₦{p.naira.toLocaleString()} · {p.network} · {p.phone}</span>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${p.status === 'paid' ? 'bg-emerald-500/20 text-emerald-300' : p.status === 'rejected' ? 'bg-red-500/20 text-red-300' : 'bg-amber-500/20 text-amber-300'}`}>{p.status}</span>
                    </div>
                    <div className="text-xs text-white/50 mt-1"><button onClick={() => inspectUser(p.user_id)} className="underline decoration-white/30 hover:text-amber-300 text-white/80 font-semibold">{p.name}{p.online && <PresenceDot online size="h-1.5 w-1.5" ring={false} className="ml-1 align-middle" />}</button> ({p.email}) · {weekly ? `Finished #${p.week_rank} · week of ${p.week_start}` : duel ? `5-round duel · code ${p.challenge_code || '—'}` : `${p.coins} coins`}</div>
                    {p.status === 'pending' && (
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <button disabled={busy} onClick={() => updatePayout(p.id, 'paid')} className="min-h-[38px] rounded-xl bg-emerald-500 text-slate-900 font-bold text-xs">Mark Paid</button>
                        <button disabled={busy} onClick={() => updatePayout(p.id, 'rejected')} className="min-h-[38px] rounded-xl bg-red-500/20 text-red-300 font-bold text-xs">{weekly || duel ? 'Reject' : 'Reject & Refund'}</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'reports' && (
            <div className="grid gap-2.5">
              {reports.length === 0 && <p className="text-sm text-white/60">No open question reports.</p>}
              {reports.map(r => (
                <div key={r.id} className={`rounded-[18px] p-3.5 text-sm ${isV2 ? "bg-white/[0.055] border border-white/10" : "bg-white/5"}`}>
                  <div className="text-xs text-amber-300 font-bold">{r.category} · D{r.difficulty} · reported by <button onClick={() => inspectUser(r.user_id)} className="underline hover:text-white">{r.reporter || 'player'}{r.online && <PresenceDot online size="h-1.5 w-1.5" ring={false} className="ml-1 align-middle" />}</button></div>
                  <p className="mt-1 font-semibold">{r.question || '(Question deleted)'}</p>
                  <p className="text-xs text-red-300 mt-1">Reason: {r.reason}</p>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <button disabled={busy} onClick={() => handleReport(r.id, 'dismiss')} className="min-h-[38px] rounded-xl bg-white/10 font-bold text-xs">Dismiss</button>
                    <button disabled={busy} onClick={() => handleReport(r.id, 'delete_question')} className="min-h-[38px] rounded-xl bg-red-500 text-white font-bold text-xs">Delete Question</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'feedback' && (
            <div className="grid gap-2.5">
              {feedback.length === 0 && <p className="text-sm text-white/60">No user feedback yet.</p>}
              {feedback.map(f => (
                <div key={f.id} className={`rounded-[18px] p-3.5 text-sm ${isV2 ? "bg-white/[0.055] border border-white/10" : "bg-white/5"}`}>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-xs font-bold text-amber-300">{f.rating ? `⭐${f.rating} · ` : ''}{f.category} · <button onClick={() => inspectUser(f.user_id)} className="underline hover:text-white">{f.name || 'Player'}{f.online && <PresenceDot online size="h-1.5 w-1.5" ring={false} className="ml-1 align-middle" />}</button></span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${f.status === 'resolved' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-fuchsia-500/20 text-fuchsia-300'}`}>{f.status}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-white/90 whitespace-pre-wrap">{f.message}</p>
                  <div className="mt-1 text-[11px] text-white/45">{f.email} · {new Date(f.created_at * 1000).toLocaleDateString()}</div>
                  {f.status !== 'resolved' && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy || replyBusy}
                        onClick={() => {
                          if (replyFbId === f.id) {
                            setReplyFbId(null);
                            setReplyText('');
                          } else {
                            setReplyFbId(f.id);
                            setReplyText('');
                            setReplyResolve(true);
                          }
                        }}
                        className="min-h-[34px] px-3 rounded-xl bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-xs active:scale-95 transition"
                      >
                        {replyFbId === f.id ? 'Close Reply' : '💬 Reply as Admin'}
                      </button>
                      <button disabled={busy} onClick={() => resolveFeedback(f.id)} className="min-h-[34px] px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-bold text-xs">Mark Resolved</button>
                    </div>
                  )}

                  {f.status !== 'resolved' && replyFbId === f.id && (
                    <div className="mt-3 rounded-2xl border border-[#7C5CFF]/45 bg-[#120D2D]/90 p-3 grid gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-[#FFD966]">🛡️ Reply as 3VIA-GO Admin → {f.name || 'Player'}</span>
                        <span className="text-[10px] text-white/45">{replyText.length}/400</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ADMIN_REPLY_TEMPLATES.map(tpl => (
                          <button
                            key={tpl.label}
                            type="button"
                            onClick={() => setReplyText(tpl.text)}
                            className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-[#7C5CFF]/35 border border-white/10 text-[10px] font-bold text-[#DDD7FA] transition"
                          >
                            {tpl.label}
                          </button>
                        ))}
                      </div>
                      <textarea
                        value={replyText}
                        onChange={e => setReplyText(e.target.value.slice(0, 400))}
                        rows={3}
                        placeholder="Write your reply (shows up as 🛡️ 3VIA-GO Admin in the player's chat)…"
                        className="w-full rounded-xl bg-black/35 border border-white/15 p-2.5 text-xs text-white placeholder:text-white/40 outline-none"
                      />
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white/75 cursor-pointer">
                          <input type="checkbox" checked={replyResolve} onChange={e => setReplyResolve(e.target.checked)} className="accent-emerald-400" />
                          Mark feedback resolved
                        </label>
                        <button
                          type="button"
                          disabled={replyBusy || !replyText.trim() || !token}
                          onClick={async () => {
                            if (!token || !replyText.trim()) return;
                            setReplyBusy(true); setErr('');
                            try {
                              await adminApi('admin_feedback_reply', token, {
                                feedbackId: f.id,
                                userId: f.user_id,
                                body: replyText.trim(),
                                resolve: replyResolve,
                              });
                              flash(`🛡️ Admin reply sent to ${f.name || 'player'}!`);
                              setReplyFbId(null);
                              setReplyText('');
                              await loadTab('feedback');
                            } catch (e: any) {
                              setErr(e.message || 'Could not send reply');
                            }
                            setReplyBusy(false);
                          }}
                          className="min-h-[36px] px-4 rounded-xl bg-emerald-400 text-slate-900 font-extrabold text-xs disabled:opacity-40 active:scale-95 transition"
                        >
                          {replyBusy ? 'Sending…' : 'Send Reply →'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'winners' && winners && (
            <div className="grid gap-2">
              <p className="text-xs text-white/60">Week of {winners.weekStart}{winners.weekEnd ? ` – ${winners.weekEnd}` : ''} · Prizes: {winners.prizes.map(p => `₦${p.toLocaleString()}`).join(', ')}</p>
              <p className="rounded-xl bg-white/5 px-3 py-2 text-[11px] leading-relaxed text-white/55">Top 3 winners claim from their dashboard. Claims appear in Payouts for review and payout.</p>
              {winners.winners.length === 0 && <p className="text-sm text-white/60">No players last week.</p>}
              {winners.winners.map((w, i) => {
                const claim = w.claimStatus || 'unclaimed';
                const top3 = i < winners.prizes.length;
                return (
                  <div key={w.id} className="flex items-start justify-between gap-2 py-2 border-b border-white/10 text-sm">
                    <div className="min-w-0">
                      <button onClick={() => inspectUser(w.id)} className="font-bold underline decoration-white/30 hover:text-amber-300">{i + 1}. {w.name}{w.online && <PresenceDot online size="h-1.5 w-1.5" ring={false} className="ml-1 align-middle" />}</button>
                      <div className="truncate text-xs text-white/50">{w.email}</div>
                      {top3 && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 font-bold text-amber-300">₦{(w.prize ?? winners.prizes[i])?.toLocaleString()}</span>
                          <span className={`rounded-full px-1.5 py-0.5 font-bold ${claim === 'paid' ? 'bg-emerald-500/20 text-emerald-300' : claim === 'rejected' ? 'bg-red-500/20 text-red-300' : claim === 'pending' ? 'bg-amber-500/20 text-amber-200' : 'bg-white/10 text-white/50'}`}>{claim}</span>
                          {w.phone && <span className="text-white/45">{w.phone} · {w.network}</span>}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 font-black text-amber-400">🪙{w.score}</span>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'announcements' && (
            <div className="grid gap-3 text-xs">
              <div className="relative overflow-hidden rounded-[22px] border border-white/10 bg-gradient-to-br from-[#1A123F] via-[#120D2D] to-[#0D0A24] p-4">
                <div className="pointer-events-none absolute -right-12 -top-14 h-36 w-36 rounded-full bg-[#7C5CFF]/30 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-16 -left-10 h-32 w-32 rounded-full bg-[#2EE6A6]/20 blur-3xl" />
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[15px] bg-gradient-to-br from-[#FFD447] to-[#FFA62E] text-[#140E2E] shadow-lg shadow-amber-500/20">
                      <Megaphone className="h-4 w-4" strokeWidth={2.4} />
                    </span>
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-[.18em] text-[#CDBFFF]">Broadcast</div>
                      <div className="mt-0.5 text-base font-black text-white">Announcements</div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-white/50">Share news, rewards and updates with every player in a sleek aurora popup.</p>
                    </div>
                  </div>
                  {!annFormOpen && (
                    <button type="button" onClick={openNewAnnouncement} className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FFC832] to-[#FFA62E] px-3 text-[11px] font-extrabold text-[#140E2E] shadow-md shadow-amber-500/20 active:scale-95 transition">
                      <Plus className="h-3.5 w-3.5" /> New
                    </button>
                  )}
                </div>
              </div>

              {annFormOpen && (
                <div className="grid gap-3 rounded-[20px] border border-white/10 bg-white/[0.045] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-black text-white">{annEditId ? 'Edit announcement' : 'New announcement'}</div>
                    <button type="button" onClick={() => resetAnnouncementForm(false)} aria-label="Close announcement editor" className="grid h-8 w-8 place-items-center rounded-full bg-white/5 text-white/45 hover:bg-white/10 hover:text-white">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div>
                    <label htmlFor="ann-title" className="mb-1 block text-[10px] font-black uppercase tracking-[.14em] text-white/45">Title</label>
                    <input
                      id="ann-title"
                      value={annTitle}
                      onChange={event => setAnnTitle(event.target.value)}
                      maxLength={140}
                      placeholder="e.g. ₦5,000 Weekly Prize Week!"
                      className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0B081E]/80 px-3 text-sm font-semibold text-white placeholder:text-white/25 outline-none focus:border-[#FFC832]/60"
                    />
                    <div className="mt-1 text-right text-[9px] text-white/30">{annTitle.length}/140</div>
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label htmlFor="ann-body" className="block text-[10px] font-black uppercase tracking-[.14em] text-white/45">Message</label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => wrapAnnFormat('**', 'bold text')}
                          title="Bold (**text**)"
                          aria-label="Bold"
                          className="grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20 active:scale-95 transition"
                        >
                          <Bold className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => wrapAnnFormat('__', 'underlined text')}
                          title="Underline (__text__)"
                          aria-label="Underline"
                          className="grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20 active:scale-95 transition"
                        >
                          <Underline className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => wrapAnnFormat('*', 'italic text')}
                          title="Italic (*text*)"
                          aria-label="Italic"
                          className="grid h-7 w-7 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20 active:scale-95 transition"
                        >
                          <Italic className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <textarea
                      ref={annBodyRef}
                      id="ann-body"
                      value={annBody}
                      onChange={event => setAnnBody(event.target.value)}
                      maxLength={1200}
                      rows={4}
                      placeholder="Write a clear, friendly message… Supports **bold**, __underline__, and *italic*."
                      className="w-full resize-y rounded-xl border border-white/10 bg-[#0B081E]/80 px-3 py-2.5 text-sm font-medium leading-relaxed text-white placeholder:text-white/25 outline-none focus:border-[#FFC832]/60"
                    />
                    <div className="mt-1 text-right text-[9px] text-white/30">{annBody.length}/1200</div>
                  </div>
                  <div>
                    <div className="mb-1.5 text-[10px] font-black uppercase tracking-[.14em] text-white/45">Display style</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {([
                        ['modal', '✨ Popup modal', 'Default · full focus'],
                        ['banner', '📌 Home banner', 'Inline on Home'],
                      ] as const).map(([mode, label, hint]) => {
                        const selected = annDisplayMode === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setAnnDisplayMode(mode)}
                            aria-pressed={selected}
                            className={`rounded-xl border px-2.5 py-2 text-left transition active:scale-[.98] ${
                              selected
                                ? 'border-[#FFC832]/50 bg-[#FFC832]/15 text-white'
                                : 'border-white/10 bg-white/[0.025] text-white/75 hover:bg-white/[0.06]'
                            }`}
                          >
                            <span className="block text-[11px] font-extrabold">{label}</span>
                            <span className="block text-[9px] text-white/45">{hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 text-[10px] font-black uppercase tracking-[.14em] text-white/45">Aurora tone</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ANNOUNCEMENT_TONE_OPTIONS.map(option => {
                        const theme = announcementTheme(option.value);
                        const selected = annTone === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setAnnTone(option.value)}
                            aria-pressed={selected}
                            className="flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition active:scale-[.98]"
                            style={{
                              borderColor: selected ? theme.border : 'rgba(255,255,255,.08)',
                              background: selected ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.025)',
                            }}
                          >
                            <span className="h-6 w-6 shrink-0 rounded-full shadow-inner" style={{ background: theme.swatch }} />
                            <span className="min-w-0">
                              <span className="block text-[11px] font-extrabold text-white">{option.label}</span>
                              <span className="block truncate text-[9px] text-white/40">{option.hint}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={annVisible}
                      onClick={() => {
                        const next = !annVisible;
                        setAnnVisible(next);
                        if (!next) setAnnSendPush(false);
                      }}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition ${annVisible ? 'border-emerald-400/25 bg-emerald-400/10' : 'border-white/10 bg-white/[0.025]'}`}
                    >
                      <span className="flex items-center gap-2">
                        {annVisible ? <Eye className="h-4 w-4 text-emerald-300" /> : <EyeOff className="h-4 w-4 text-white/40" />}
                        <span>
                          <span className="block text-[11px] font-bold text-white">Visible in app</span>
                          <span className="block text-[9px] text-white/40">{annDisplayMode === 'banner' ? 'Players see it as an inline Home banner until dismissed.' : 'Players see it as an aurora popup until dismissed.'}</span>
                        </span>
                      </span>
                      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${annVisible ? 'bg-emerald-400' : 'bg-white/15'}`}>
                        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${annVisible ? 'left-[18px]' : 'left-0.5'}`} />
                      </span>
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={annSendPush && annVisible}
                      disabled={!annVisible}
                      onClick={() => setAnnSendPush(previous => !previous)}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition disabled:opacity-45 ${annSendPush && annVisible ? 'border-[#FFC832]/30 bg-[#FFC832]/10' : 'border-white/10 bg-white/[0.025]'}`}
                    >
                      <span className="flex items-center gap-2">
                        <Send className={`h-4 w-4 ${annSendPush && annVisible ? 'text-[#FFC832]' : 'text-white/40'}`} />
                        <span>
                          <span className="block text-[11px] font-bold text-white">Send push notification</span>
                          <span className="block text-[9px] text-white/40">{annVisible ? 'Also sends a push + bell alert to all players.' : 'Make the announcement visible to enable push.'}</span>
                        </span>
                      </span>
                      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${annSendPush && annVisible ? 'bg-[#FFC832]' : 'bg-white/15'}`}>
                        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${annSendPush && annVisible ? 'left-[18px]' : 'left-0.5'}`} />
                      </span>
                    </button>
                  </div>
                  <div>
                    <div className="mb-1.5 text-[10px] font-black uppercase tracking-[.14em] text-white/45">Live preview</div>
                    <AnnouncementCard
                      announcement={{
                        id: annEditId ?? 0,
                        title: annTitle.trim() || 'Your announcement title',
                        body: annBody.trim() || 'Your message will appear here with the same aurora glow players see in the app.',
                        tone: annTone,
                        createdAt: Math.floor(Date.now() / 1000),
                      }}
                      compact
                      preview
                    />
                  </div>
                  <div className="flex gap-2">
                    <button type="button" disabled={annBusy || !annTitle.trim() || !annBody.trim()} onClick={() => void saveAnnouncement()} className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-xs font-extrabold text-[#140E2E] shadow-md shadow-amber-500/20 disabled:opacity-45 active:scale-[.99] transition">
                      <Save className="h-4 w-4" />{annBusy ? 'Saving…' : annEditId ? 'Save changes' : 'Publish announcement'}
                    </button>
                    <button type="button" disabled={annBusy} onClick={() => resetAnnouncementForm(false)} className="min-h-[44px] rounded-xl bg-white/10 px-4 text-xs font-bold text-white/70 hover:bg-white/15">
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {announcements.length === 0 && !annFormOpen ? (
                <div className="rounded-[20px] border border-dashed border-white/10 bg-white/[0.025] px-4 py-8 text-center">
                  <div className="text-2xl">📣</div>
                  <div className="mt-1 text-sm font-black text-white/85">No announcements yet</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-white/45">Create one to share news, milestones or rewards with every player.</p>
                </div>
              ) : announcements.length > 0 && (
                <div className="grid gap-2">
                  {announcements.map(announcement => {
                    const theme = announcementTheme(announcement.tone);
                    return (
                      <div key={announcement.id} className={`rounded-[18px] border p-3.5 ${announcement.isVisible ? 'border-white/10 bg-white/[0.055]' : 'border-white/5 bg-white/[0.025]'}`}>
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl text-[#0B071C]" style={{ background: theme.swatch, boxShadow: `0 8px 20px ${theme.glowA}` }}>
                            <Megaphone className="h-3.5 w-3.5" strokeWidth={2.4} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-black text-white">{announcement.title}</span>
                              <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${announcement.isVisible ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/10 text-white/45'}`}>{announcement.isVisible ? 'Visible' : 'Hidden'}</span>
                              <span className="rounded-full bg-[#7C5CFF]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#CDBFFF]">
                                {announcementDisplayMode(announcement.displayMode) === 'banner' ? 'Banner' : 'Popup'}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-[11px] leading-relaxed text-white/55">{announcement.body}</p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-semibold text-white/35">
                              <span>{formatAnnouncementDate(announcement.createdAt)}</span>
                              <span>· {announcement.dismissals} dismissed</span>
                              {announcement.pushedAt > 0 && (
                                <span>· {announcement.pushedCount > 0 ? `pushed ${announcement.pushedCount} device${announcement.pushedCount === 1 ? '' : 's'}` : 'alert sent'}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <button type="button" disabled={annBusy} onClick={() => openEditAnnouncement(announcement)} className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[10px] font-bold text-white/75 hover:bg-white/15 disabled:opacity-40">
                            <Pencil className="h-3 w-3" /> Edit
                          </button>
                          <button type="button" disabled={annBusy} onClick={() => void toggleAnnouncementVisibility(announcement)} className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[10px] font-bold text-white/75 hover:bg-white/15 disabled:opacity-40">
                            {announcement.isVisible ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />} {announcement.isVisible ? 'Hide' : 'Show'}
                          </button>
                          <button type="button" disabled={annBusy || !announcement.isVisible} title={!announcement.isVisible ? 'Make visible before pushing' : 'Send push to all players'} onClick={() => void pushAnnouncement(announcement)} className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#FFC832]/15 px-2.5 text-[10px] font-bold text-[#FFD966] hover:bg-[#FFC832]/25 disabled:opacity-35">
                            <Send className="h-3 w-3" /> Push
                          </button>
                          <button type="button" disabled={annBusy} onClick={() => void deleteAnnouncement(announcement)} className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-red-500/15 px-2.5 text-[10px] font-bold text-red-300 hover:bg-red-500/25 disabled:opacity-40">
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'events' && (
            <div className="grid gap-3.5 text-xs">
              <div className="rounded-2xl border border-[#FFC832]/30 bg-[#FFC832]/10 p-3.5">
                <div className="font-extrabold text-sm text-[#FFD966]">🔥 Country Events Studio (≥ 10 users)</div>
                <p className="mt-1 text-[11px] text-white/75 leading-relaxed">
                  Surface timely, fact-checked questions for upcoming or recent national events (holidays, elections, tournaments) in Ladder &amp; Daily Challenge. Election packs are strictly neutral &amp; civic-education focused.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {evCountries.map(c => {
                    const info = getCountry(c.countryCode);
                    const sel = evCountry === c.countryCode;
                    return (
                      <button
                        key={c.countryCode}
                        type="button"
                        onClick={() => { setEvCountry(c.countryCode); setEvSuggestions([]); }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                          sel
                            ? 'bg-[#FFC832] text-[#140E2E] border-[#FFC832]'
                            : c.eligible
                              ? 'bg-[#2EE6A6]/15 border-[#2EE6A6]/40 text-[#2EE6A6]'
                              : 'bg-white/5 border-white/10 text-white/55'
                        }`}
                      >
                        {isoToFlag(c.countryCode)} {info.name} ({c.users}){c.eligible ? ' ✓' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 grid gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-white/90">Generate Verified Event Pack ({isoToFlag(evCountry)} {getCountry(evCountry).name})</span>
                  <button
                    type="button"
                    disabled={evBusy || !token}
                    onClick={async () => {
                      if (!token) return;
                      setEvBusy(true); setErr('');
                      try {
                        const r = await adminApi<{ suggestions: EventSuggestion[] }>('admin_events_suggest', token, { countryCode: evCountry });
                        setEvSuggestions(r.suggestions || []);
                        flash(`Loaded ${(r.suggestions || []).length} live event suggestions!`);
                      } catch (e: any) { setErr(e.message); }
                      setEvBusy(false);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-[#7C5CFF]/25 border border-[#B8A6FF]/40 text-[#DDD7FA] font-extrabold text-[11px] disabled:opacity-40"
                  >
                    {evBusy ? 'Searching…' : '✨ Suggest Events'}
                  </button>
                </div>

                {evSuggestions.length > 0 && (
                  <div className="grid gap-1.5">
                    {evSuggestions.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => { setEvTitle(s.title); setEvDate(s.eventDate); }}
                        className="text-left rounded-xl border border-white/10 bg-white/[0.05] hover:bg-white/10 p-2.5 transition"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-[#FFD966]">{s.title}</span>
                          <span className="text-[10px] text-white/55">{s.eventDate}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-white/70">{s.summary}</p>
                      </button>
                    ))}
                  </div>
                )}

                <input
                  value={evTitle}
                  onChange={e => setEvTitle(e.target.value)}
                  placeholder="Event title (e.g. Nigeria 2027 Elections)"
                  className="min-h-[40px] rounded-xl bg-black/30 border border-white/15 px-3 text-xs text-white placeholder:text-white/40"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={evDate}
                    onChange={e => setEvDate(e.target.value)}
                    placeholder="Date (e.g. Feb 2027)"
                    className="min-h-[38px] rounded-xl bg-black/30 border border-white/15 px-2.5 text-xs text-white placeholder:text-white/40"
                  />
                  <select value={evCount} onChange={e => setEvCount(Number(e.target.value))} className="min-h-[38px] rounded-xl bg-slate-900 border border-white/15 px-2 text-xs">
                    <option value={5}>5 questions</option>
                    <option value={8}>8 questions</option>
                    <option value={10}>10 questions</option>
                  </select>
                  <select value={evExpiresDays} onChange={e => setEvExpiresDays(Number(e.target.value))} className="min-h-[38px] rounded-xl bg-slate-900 border border-white/15 px-2 text-xs">
                    <option value={14}>Expires 14d</option>
                    <option value={30}>Expires 30d</option>
                    <option value={90}>Expires 90d</option>
                    <option value={0}>Evergreen</option>
                  </select>
                </div>
                <button
                  type="button"
                  disabled={evBusy || !evTitle.trim() || !token}
                  onClick={async () => {
                    if (!token || !evTitle.trim()) return;
                    setEvBusy(true); setErr('');
                    try {
                      const r = await adminApi<{ added: number; title: string }>('admin_events_generate', token, {
                        countryCode: evCountry,
                        title: evTitle.trim(),
                        eventDate: evDate.trim(),
                        count: evCount,
                        expiresDays: evExpiresDays,
                      });
                      flash(`🔥 Published ${r.added} questions for "${r.title}"!`);
                      setEvTitle(''); setEvDate('');
                      await loadTab('events');
                    } catch (e: any) { setErr(e.message); }
                    setEvBusy(false);
                  }}
                  className="min-h-[42px] rounded-xl bg-gradient-to-r from-[#FFC832] to-[#FFA62E] text-[#140E2E] font-extrabold text-xs disabled:opacity-40"
                >
                  {evBusy ? 'Generating fact-checked pack…' : '🚀 Generate & Publish Event Pack'}
                </button>
              </div>

              <div className="grid gap-2">
                {evRows.length === 0 ? (
                  <p className="text-center text-white/45 py-4">No country event packs yet.</p>
                ) : evRows.map(ev => (
                  <div key={ev.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>{isoToFlag(ev.countryCode)}</span>
                        <span className="font-extrabold text-white truncate">{ev.title}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ev.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-white/50'}`}>{ev.status}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-white/55">
                        {ev.activeQuestions} active Qs{ev.eventDate ? ` · ${ev.eventDate}` : ''}{ev.expiresAt > 0 ? ` · ends ${new Date(ev.expiresAt * 1000).toLocaleDateString()}` : ' · evergreen'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={evBusy || !token}
                        onClick={async () => {
                          if (!token) return;
                          setEvBusy(true);
                          try {
                            await adminApi('admin_events_toggle', token, { id: ev.id, mode: ev.status === 'active' ? 'archive' : 'activate' });
                            await loadTab('events');
                          } catch (e: any) { setErr(e.message); }
                          setEvBusy(false);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 font-bold text-[10px]"
                      >
                        {ev.status === 'active' ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        disabled={evBusy || !token}
                        onClick={async () => {
                          if (!token || !confirm(`Delete "${ev.title}" and its event questions?`)) return;
                          setEvBusy(true);
                          try {
                            await adminApi('admin_events_toggle', token, { id: ev.id, mode: 'delete' });
                            await loadTab('events');
                          } catch (e: any) { setErr(e.message); }
                          setEvBusy(false);
                        }}
                        className="px-2 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 font-bold text-[10px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'stats' && stats && (
            <div className="grid gap-3 text-sm">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/10 py-2"><div className="v2-kpi-num font-black text-xl">{stats.coverage.total}</div><div className="text-[11px] text-white/50">Total</div></div>
                <div className="rounded-xl bg-white/10 py-2"><div className="v2-kpi-num font-black text-xl text-[#2EE6A6]">{stats.coverage.withExplanation}</div><div className="text-[11px] text-white/50">Explained</div></div>
                <div className="rounded-xl bg-white/10 py-2"><div className="v2-kpi-num font-black text-xl text-[#FFC832]">{stats.coverage.withSource}</div><div className="text-[11px] text-white/50">Sourced</div></div>
              </div>
              <div className="text-xs text-white/70 max-h-60 overflow-y-auto">
                {Object.entries(stats.questions.reduce<Record<string, number>>((acc, q) => { acc[q.category] = (acc[q.category] || 0) + q.n; return acc; }, {})).map(([cat, n]) => (
                  <div key={cat} className="flex justify-between py-1 border-b border-white/10"><span>{cat}</span><span className="font-bold">{n}</span></div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
