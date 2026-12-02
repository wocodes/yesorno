import { useEffect, useState } from 'react';
import { Sheet } from './TriviaApp';
import type { TUser } from './TriviaApp';

const API = '/api-trivia.php';

interface Payout { id: number; user_id: string; name: string; email: string; phone: string; network: string; coins: number; naira: number; status: string; created_at: number }
interface FeedbackRow { id: number; user_id: string; name: string; email: string; category: string; message: string; status: string; created_at: number }
interface Report { id: number; qid: number; reason: string; reporter: string; category: string; difficulty: number; question: string; options: string; answer: number; created_at: number }
interface Winner { id: string; email: string; name: string; score: number }
interface AnalyticsData {
  kpis: { totalUsers: number; newToday: number; newWeek: number; active24h: number; active7d: number; totalRuns: number; dailyCompleted: number; friendChallenges: number; pushSubs: number; paidNaira: number; pendingNaira: number; coinsEarned: number; coinsSpent: number };
  activity: { id: number; delta: number; reason: string; created_at: number; name: string; email: string }[];
  users: { id: string; name: string; email: string; state: string; best_level: number; total_correct: number; streak: number; coins: number; last_seen: number; created_at: number }[];
}
interface Stats { questions: { category: string; difficulty: number; n: number }[]; coverage: { total: number; withExplanation: number; withSource: number } }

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

export function AdminPanel({ user, token, onClose, flash }: { user: TUser | null; token: string | null; onClose: () => void; flash: (m: string) => void }) {
  const [tab, setTab] = useState<'analytics' | 'payouts' | 'reports' | 'feedback' | 'winners' | 'stats'>('analytics');
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [winners, setWinners] = useState<{ weekStart: string; prizes: number[]; winners: Winner[] } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [actView, setActView] = useState<'feed' | 'users'>('feed');
  const [busy, setBusy] = useState(false);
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
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };

  useEffect(() => { if (isAdmin) void loadTab(tab); /* eslint-disable-next-line */ }, [tab, isAdmin]);

  const updatePayout = async (id: number, status: 'paid' | 'rejected') => {
    if (!token) return;
    setBusy(true);
    try {
      await adminApi('admin_payout_update', token, { id, status });
      flash(status === 'paid' ? 'Marked as paid' : 'Rejected & coins refunded');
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

  return (
    <Sheet title="🛡️ 3Via Admin" onClose={onClose}>
      {!isAdmin ? (
        <div className="py-4 text-center">
          <p className="text-sm text-white/75">Admin access is restricted to the authorized administrator account.</p>
          <p className="mt-2 text-xs text-white/45">Sign in with the admin Google account to manage payouts, reports, and winners.</p>
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-3 gap-1.5 mb-4 text-[11px] font-bold">
            {([['analytics', '📊 Analytics'], ['payouts', '💰 Payouts'], ['reports', '🚩 Reports'], ['feedback', '💬 Feedback'], ['winners', '🏆 Winners'], ['stats', '📚 Bank']] as const).map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)} className={`min-h-[40px] rounded-xl ${tab === id ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>{label}</button>
            ))}
          </div>
          {busy && <p className="text-xs text-white/50 mb-2">Loading…</p>}
          {err && <p className="text-xs text-red-400 mb-2">{err}</p>}

          {tab === 'analytics' && analytics && (
            <div className="grid gap-3 text-xs">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base">{analytics.kpis.totalUsers}</div><div className="text-[10px] text-white/50">Total Users</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base text-emerald-300">{analytics.kpis.active24h}</div><div className="text-[10px] text-white/50">Active 24h</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base text-amber-300">+{analytics.kpis.newToday}</div><div className="text-[10px] text-white/50">New Today</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base">{analytics.kpis.totalRuns}</div><div className="text-[10px] text-white/50">Runs Played</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base">{analytics.kpis.dailyCompleted}</div><div className="text-[10px] text-white/50">Daily Done</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base">{analytics.kpis.pushSubs}</div><div className="text-[10px] text-white/50">Push Subs</div></div>
                <div className="rounded-xl bg-emerald-500/15 py-2.5"><div className="font-black text-base text-emerald-300">₦{analytics.kpis.paidNaira.toLocaleString()}</div><div className="text-[10px] text-white/60">Paid Out</div></div>
                <div className="rounded-xl bg-amber-500/15 py-2.5"><div className="font-black text-base text-amber-300">₦{analytics.kpis.pendingNaira.toLocaleString()}</div><div className="text-[10px] text-white/60">Pending</div></div>
                <div className="rounded-xl bg-white/10 py-2.5"><div className="font-black text-base">{analytics.kpis.friendChallenges}</div><div className="text-[10px] text-white/50">Challenges</div></div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button onClick={() => setActView('feed')} className={`min-h-[34px] rounded-xl font-bold ${actView === 'feed' ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>Recent Activity</button>
                <button onClick={() => setActView('users')} className={`min-h-[34px] rounded-xl font-bold ${actView === 'users' ? 'bg-amber-400 text-slate-900' : 'bg-white/10'}`}>Users ({analytics.users.length})</button>
              </div>

              {actView === 'feed' ? (
                <div className="max-h-60 overflow-y-auto grid gap-1.5">
                  {analytics.activity.map(a => (
                    <div key={a.id} className="rounded-xl bg-white/5 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold truncate">{a.name || 'Player'} <span className="font-normal text-white/50">· {a.reason}</span></div>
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
                        <span className="font-bold truncate">{u.name}{u.state ? ` (${u.state})` : ''}</span>
                        <span className="font-black text-amber-300 shrink-0">L{u.best_level} · 🪙{u.coins}</span>
                      </div>
                      <div className="text-[10px] text-white/45 truncate">{u.email} · {u.total_correct} correct · 🔥{u.streak}d</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'payouts' && (
            <div className="grid gap-2.5">
              {payouts.length === 0 && <p className="text-sm text-white/60">No airtime requests yet.</p>}
              {payouts.map(p => (
                <div key={p.id} className="rounded-2xl bg-white/5 p-3 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="font-bold">₦{p.naira} · {p.network} · {p.phone}</span>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${p.status === 'paid' ? 'bg-emerald-500/20 text-emerald-300' : p.status === 'rejected' ? 'bg-red-500/20 text-red-300' : 'bg-amber-500/20 text-amber-300'}`}>{p.status}</span>
                  </div>
                  <div className="text-xs text-white/50 mt-1">{p.name} ({p.email}) · {p.coins} coins</div>
                  {p.status === 'pending' && (
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <button disabled={busy} onClick={() => updatePayout(p.id, 'paid')} className="min-h-[38px] rounded-xl bg-emerald-500 text-slate-900 font-bold text-xs">Mark Paid</button>
                      <button disabled={busy} onClick={() => updatePayout(p.id, 'rejected')} className="min-h-[38px] rounded-xl bg-red-500/20 text-red-300 font-bold text-xs">Reject & Refund</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'reports' && (
            <div className="grid gap-2.5">
              {reports.length === 0 && <p className="text-sm text-white/60">No open question reports.</p>}
              {reports.map(r => (
                <div key={r.id} className="rounded-2xl bg-white/5 p-3 text-sm">
                  <div className="text-xs text-amber-300 font-bold">{r.category} · D{r.difficulty} · reported by {r.reporter || 'player'}</div>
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
                <div key={f.id} className="rounded-2xl bg-white/5 p-3 text-sm">
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-xs font-bold text-amber-300">{f.category} · {f.name || 'Player'}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${f.status === 'resolved' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-fuchsia-500/20 text-fuchsia-300'}`}>{f.status}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-white/90 whitespace-pre-wrap">{f.message}</p>
                  <div className="mt-1 text-[11px] text-white/45">{f.email} · {new Date(f.created_at * 1000).toLocaleDateString()}</div>
                  {f.status !== 'resolved' && (
                    <button disabled={busy} onClick={() => resolveFeedback(f.id)} className="mt-2 min-h-[34px] px-3 rounded-xl bg-emerald-500 text-slate-900 font-bold text-xs">Mark Resolved</button>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'winners' && winners && (
            <div className="grid gap-2">
              <p className="text-xs text-white/60">Week of {winners.weekStart} · Prizes: {winners.prizes.map(p => `₦${p}`).join(', ')}</p>
              {winners.winners.length === 0 && <p className="text-sm text-white/60">No players last week.</p>}
              {winners.winners.map((w, i) => (
                <div key={w.id} className="flex items-center justify-between py-2 border-b border-white/10 text-sm">
                  <div><span className="font-bold">{i + 1}. {w.name}</span><div className="text-xs text-white/50">{w.email}</div></div>
                  <span className="font-black text-amber-400">🪙{w.score}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'stats' && stats && (
            <div className="grid gap-3 text-sm">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/10 py-2"><div className="font-black text-lg">{stats.coverage.total}</div><div className="text-[11px] text-white/50">Total</div></div>
                <div className="rounded-xl bg-white/10 py-2"><div className="font-black text-lg">{stats.coverage.withExplanation}</div><div className="text-[11px] text-white/50">Explained</div></div>
                <div className="rounded-xl bg-white/10 py-2"><div className="font-black text-lg">{stats.coverage.withSource}</div><div className="text-[11px] text-white/50">Sourced</div></div>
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
