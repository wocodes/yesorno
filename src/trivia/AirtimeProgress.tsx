import { GoldCoin } from './CoinIcon';

export const COINS_PER_REWARD = 1000;
export const NAIRA_PER_REWARD = 100;
export const MIN_REDEEM_COINS = 2000;
export const MIN_REDEEM_NAIRA = 200;

function coinsLabel(n: number) {
  return `${n.toLocaleString()} coin${n === 1 ? '' : 's'}`;
}

export function AirtimeProgress({ coins, compact = false, className = '', onRedeem }: {
  coins: number;
  compact?: boolean;
  className?: string;
  onRedeem?: () => void;
}) {
  const safeCoins = Math.max(0, Math.floor(coins || 0));
  const unlocked = safeCoins >= MIN_REDEEM_COINS;
  const packs = unlocked ? Math.floor(safeCoins / COINS_PER_REWARD) : 0;
  const remainder = safeCoins % COINS_PER_REWARD;
  const readyNaira = packs * NAIRA_PER_REWARD;
  const toFirst = Math.max(0, MIN_REDEEM_COINS - safeCoins);
  const toNext = COINS_PER_REWARD - remainder;
  const progress = unlocked ? (remainder === 0 ? 1 : remainder / COINS_PER_REWARD) : Math.min(1, safeCoins / MIN_REDEEM_COINS);
  const topRight = unlocked ? `₦${readyNaira.toLocaleString()} ready` : `${coinsLabel(toFirst)} to ₦${MIN_REDEEM_NAIRA}`;
  const sub = unlocked ? `${coinsLabel(toNext)} to next ₦${NAIRA_PER_REWARD} airtime` : `${coinsLabel(COINS_PER_REWARD)} = ₦${NAIRA_PER_REWARD} · Min ₦${MIN_REDEEM_NAIRA}`;
  const compactText = unlocked ? `₦${readyNaira.toLocaleString()} ready · ${toNext.toLocaleString()} to next` : `${toFirst.toLocaleString()} to ₦${MIN_REDEEM_NAIRA}`;

  return (
    <div className={`rounded-2xl border border-amber-400/25 bg-gradient-to-r from-amber-400/10 to-orange-400/5 text-left ${compact ? 'px-3 py-2' : 'p-3.5'} ${className}`}>
      <div className={`flex items-center justify-between gap-2 ${compact ? 'text-[11px]' : 'text-xs'}`}>
        <span className="inline-flex items-center gap-1 font-black text-amber-200"><GoldCoin className="w-3.5 h-3.5" /> {compact ? safeCoins.toLocaleString() : coinsLabel(safeCoins)}</span>
        <span className="font-bold text-white/80">{compact ? compactText : topRight}</span>
      </div>
      <div
        className={`mt-1.5 overflow-hidden rounded-full bg-white/10 ${compact ? 'h-1.5' : 'h-2'}`}
        role="progressbar"
        aria-label={`Airtime progress: ${safeCoins} coins`}
        aria-valuemin={0}
        aria-valuemax={unlocked ? COINS_PER_REWARD : MIN_REDEEM_COINS}
        aria-valuenow={unlocked ? (remainder === 0 ? COINS_PER_REWARD : remainder) : safeCoins}
      >
        <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all duration-500" style={{ width: `${progress * 100}%` }} />
      </div>
      {!compact && (
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-white/55">
          <span>{sub}</span>
          {packs > 0 && onRedeem && <button onClick={onRedeem} className="shrink-0 font-bold text-amber-300 underline">Redeem</button>}
        </div>
      )}
    </div>
  );
}
