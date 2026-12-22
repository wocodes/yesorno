import { Sheet } from './TriviaApp';
import type { TUser } from './TriviaApp';
import { inviteLink, shareText } from './Social';
import { CATEGORIES } from './categories';
import { triggerAppTour } from './AppTour';
import { isNigeria } from './countries';

export function GuideSheet({ user, onFeedback, onClose, flash }: { user: TUser; onFeedback: () => void; onClose: () => void; flash: (m: string) => void }) {
  const ng = isNigeria(user.countryCode);
  const shareApp = async () => {
    const link = inviteLink(user);
    const msg = ng
      ? "🧠 Join me on 3VIA-GO — Nigeria's trivia game where you learn, compete, and win real airtime! Sign up with my link and we both get 100 coins:"
      : "🧠 Join me on 3VIA-GO — fast-paced global trivia where you learn, compete, and climb the leaderboards! Sign up with my link and we both get 100 points:";
    const r = await shareText(msg, link);
    if (r === 'copied') flash('Invite link copied! Paste it to friends & family.');
  };

  return (
    <Sheet title="📖 How to Play 3VIA-GO" onClose={onClose}>
      <div className="grid gap-3.5 text-xs leading-relaxed text-white/80">
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3.5">
          <div className="font-black text-sm text-amber-300">Welcome to 3VIA-GO! 🧠🌍</div>
          <p className="mt-1">
            {ng
              ? <>3VIA-GO is a fast-paced trivia challenge where you climb 15 levels, learn something new on every question, and turn your knowledge into <b>real airtime</b>.</>
              : <>3VIA-GO is a fast-paced global trivia challenge where you climb 15 levels, learn something new on every question, battle players in live 1v1 duels, and climb your country &amp; global leaderboards.</>}{' '}
            Don’t keep it to yourself — <b>share 3VIA-GO with your friends and family</b>!
          </p>
        </div>

        <Section title="1. The 15-Level Ladder">
          <ul className="list-disc pl-4 space-y-1">
            <li>Answer questions across <b>{CATEGORIES.length} categories</b> (Naija Culture, Football, Music, Food, Business, Maths, Health, Politics, Science, Proverbs & more) — including surprise <b>Visual Rounds</b> with flags, landmarks, wildlife, Nigerian dishes, and logic puzzles (tap any image to zoom!).</li>
            <li>Difficulty rises from <b>Easy (Level 1)</b> to <b>Expert (Level 15)</b>. You have <b>30 seconds</b> per question.</li>
            <li><b>Checkpoints (Levels 5 & 10):</b> Once you clear Level 5 or 10, your next run starts from Level 6 or 11.</li>
            <li><b>5-Question Stages:</b> Questions are grouped into crisp <b>5-question stages</b> (Stage 1, Stage 2, Stage 3…). Clearing every 5th question triggers a celebratory Stage Cleared milestone and unlocks a checkpoint!</li>
            <li><b>👑 Champion Achievement:</b> Clearing Stage 3 (Level 15) crowns you a <b>3VIA-GO Champion</b> with a massive celebration, a live shout-out on the pulse bar, and a shareable Champion crown!</li>
          </ul>
        </Section>

        <Section title="2. Hearts (Lives) ❤️">
          <ul className="list-disc pl-4 space-y-1">
            <li>You have <b>5 Hearts</b>. Missing a question ends your run and costs <b>1 Heart</b>.</li>
            <li>Hearts refill automatically at <b>+1 Heart every 30 minutes</b>.</li>
            <li>When your hearts refill to full while you’re away, we’ll send a gentle push so you can come back and play.</li>
            <li>Need hearts right now? Refill all 5 for <b>40 coins</b>, or <b>share 3VIA-GO with a friend for +2 Free Hearts</b>!</li>
          </ul>
        </Section>

        <Section title="3. Lifelines & Speed/Combo Bonuses ⚡">
          <ul className="list-disc pl-4 space-y-1">
            <li><b>✂️ 50:50 (30 🪙):</b> Removes 2 wrong options.</li>
            <li><b>❄️ +15s Freeze (25 🪙):</b> Adds 15 extra seconds to the clock.</li>
            <li><b>⏭️ Skip (60 🪙):</b> Swaps to a fresh question.</li>
            <li><b>👥 Ask a Friend (FREE once per run, then 10 🪙):</b> Online friends add <b>+5s</b>; offline friends add <b>+10s</b>. If your friend isn’t on 3VIA-GO, pause the question for up to <b>30 seconds</b> and share it externally. Friend answers are <b>suggestions only</b> — you still choose what to submit.</li>
            <li><b>🎁 Free Lifelines:</b> Clearing Level 5 or 10 gives you <b>+1 Free Lifeline</b> — and <b>sharing your milestone</b> with friends unlocks <b>+1 extra Free Lifeline</b>!</li>
            <li><b>⚡ Fast Fingers:</b> Answer in 5 seconds or less for <b>+5 bonus coins</b>.</li>
            <li><b>🔥 Combo Streak:</b> Get 3+ right in a row for <b>+10 bonus coins</b> per question.</li>
          </ul>
        </Section>

        <Section title="4. Daily Challenge & Friend Challenges ⚔️">
          <ul className="list-disc pl-4 space-y-1">
            <li><b>📅 Daily Challenge:</b> 5 fixed questions every day — the exact same set for everyone. Build your Daily Streak and <b>share your emoji result grid</b> on WhatsApp Status!</li>
            <li><b>⚔️ Live 1v1 Duel ({ng ? '🪙500 Coins' : '⭐500 Points'}):</b> Tap <b>Live 1v1 Duel</b> to match with a <b>Random Opponent</b> or <b>Challenge a Friend</b>! Pick any Category or Random Mix — both players battle head-to-head on the exact same 5 questions &amp; options, and the winner gets an <b>instant {ng ? '🪙500 coins' : '⭐500 points'}</b>!</li>
          </ul>
        </Section>

        <Section title="5. Category Mastery 🎓">
          <ul className="list-disc pl-4 space-y-1">
            <li>Earn a badge in each of the <b>{CATEGORIES.length} categories</b>: <b>🥉 Bronze</b> (5 answers, 60%), <b>🥈 Silver</b> (15, 70%), <b>🥇 Gold</b> (30, 80%), <b>💎 Platinum</b> (60, 85%), <b>👑 Master</b> (100, 90%).</li>
            <li>Only <b>main ladder</b> and <b>Daily Challenge</b> answers count. Friend Challenge and Guest Trial don’t count. Timeouts count as attempts; skipped questions don’t.</li>
            <li>Badges are earned, not bought — no coins are awarded. Gold+ categories unlock titles like <b>Science Scholar</b> and <b>Naija Culture Historian</b>.</li>
          </ul>
        </Section>

        {ng && (
          <Section title="6. Coins, Airtime & Weekly Prizes 📱">
            <ul className="list-disc pl-4 space-y-1">
              <li><b>1,000 coins = ₦100 airtime</b> (minimum redemption <b>₦200 / 2,000 coins</b>, then in ₦100 steps for MTN, Airtel, Glo, 9mobile). Tap your <b>Airtime Recharge Card</b> on Home or the <b>Rewards</b> tab on the bottom dock to redeem anytime.</li>
              <li><b>Airtime progress:</b> After every answer, your progress bar shows how many coins you have and how many remain to your next airtime milestone (starting at <b>₦200</b>).</li>
              <li><b>Daily Login Streak:</b> Log in daily for rising bonuses (<b>25 → 75 coins/day</b>).</li>
              <li><b>Weekly Leaderboard Prizes:</b> Top 3 weekly earners win <b>🥇 ₦2,000 · 🥈 ₦1,000 · 🥉 ₦500</b> airtime (resets every Monday, Lagos time). To unlock your Top 3 weekly prize claim, refer at least <b>1 new friend</b> (who answers 3 questions) during that week or before claiming. Winners get a claim card in the app after the week closes.</li>
              <li><b>Online status, Last seen & Nudge:</b> A green dot means a player was active in the last 5 minutes. Tap any player on the leaderboard to see when they were <b>last seen</b> — and tap <b>👋 Nudge</b> on offline players to send them a friendly alert back to 3VIA-GO (12-hour cooldown).</li>
              <li><b>Share Your Payouts!</b> When your airtime is paid, you’ll get a celebratory dashboard banner and a gorgeous <b>Reward Card</b> — download or share it to your WhatsApp Status, Facebook, and family groups so everyone sees 3VIA-GO really pays!</li>
            </ul>
          </Section>
        )}

        <Section title={`7. Share & Earn Together (${ng ? '🪙' : '⭐'}100 Each!) 🎁`}>
          <p>Every time you share, you help friends & family learn and play — and you grow your own {ng ? 'wallet' : 'score'}:</p>
          <ul className="list-disc pl-4 space-y-1 mt-1">
            <li><b>Invite Link:</b> Share your personal link from 🎁 Invite — you and your friend <b>both earn {ng ? '🪙100 coins' : '⭐100 points'}</b> once they answer 3 questions right (up to 20 friends/day).</li>
            <li><b>Share Fact Cards:</b> Tap the share icon on any answer explanation to post cool facts to your WhatsApp Status or socials.</li>
          </ul>
          <button onClick={shareApp} className="mt-3 w-full min-h-[44px] rounded-xl bg-amber-400 text-slate-900 font-black text-xs active:scale-95 transition">
            📤 Share 3VIA-GO with Friends & Family
          </button>
        </Section>

        <Section title="8. Country, Topics, Ranks & Settings 🌍">
          <ul className="list-disc pl-4 space-y-1">
            <li><b>Country &amp; Favourite Topics:</b> Open <b>Settings</b> under your avatar anytime to update your country or pick your favourite quiz topics.</li>
            <li><b>Leaderboards:</b> Compete on your <b>Country</b> leaderboard by default, or switch to the <b>🌍 Global</b> tab to see where you rank worldwide.</li>
            <li><b>Ranks:</b> Climb from 🌱 JJC → 🔥 Street Smart → ⚡ Sharp Guy → 🦁 Chief → 🎓 Professor → 👑 3VIA-GO Legend.</li>
            <li><b>Dark / Light Mode &amp; Views:</b> Tap the <b>☀️ / 🌙</b> button at the top (or open <b>Settings</b>) to switch between <b>Dark</b> and <b>Light</b> mode.</li>
            <li><b>Terms &amp; Privacy:</b> View our <a href="/trivia-terms.html" target="_blank" rel="noopener noreferrer" className="text-amber-300 underline">Terms of Service</a> and <a href="/trivia-privacy.html" target="_blank" rel="noopener noreferrer" className="text-amber-300 underline">Privacy Policy</a> anytime.</li>
          </ul>
        </Section>
        <Section title="9. Your Feedback Matters to Us 💬">
          <p>
            We’re building 3VIA-GO for you! Whether you want to <b>rate 3VIA-GO (1–5 stars)</b> or share a <b>suggestion, commendation, complaint, or enquiry</b>, your feedback is super important to us and we read every message.
          </p>
          <button onClick={onFeedback} className="mt-3 w-full min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 font-bold text-xs active:scale-95 transition">
            💬 Send Feedback Now
          </button>
          <button
            type="button"
            onClick={() => { onClose(); window.setTimeout(() => triggerAppTour(), 250); }}
            className="mt-2 w-full min-h-[42px] rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-300 font-bold text-xs active:scale-95 transition"
          >
            🎯 Replay Interactive App Tour
          </button>
        </Section>
      </div>
    </Sheet>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5">
      <h4 className="font-black text-white text-xs mb-1.5">{title}</h4>
      {children}
    </div>
  );
}
