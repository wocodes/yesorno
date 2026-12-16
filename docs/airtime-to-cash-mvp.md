# Airtime-to-Cash Standalone Service — MVP Spec & Strategy

> **Status:** Concept & Blueprint (for future build)  
> **Ecosystem Role:** Standalone Nigerian Airtime-to-Cash utility + native cash-out partner for **3Via** players (≥ ₦500 redemptions & Weekly Leaderboard winners).

---

## 1. Vision & Two-Way Growth Flywheel

Many Nigerians regularly end up with excess airtime (accidental bank over-recharge, airtime gifts, promo wins, or trivia rewards) and need **Naira in their bank account**.

Building this as a **standalone web app / PWA** creates a self-reinforcing loop with **3Via**:

- **3Via → Airtime-to-Cash:** Every 3Via player redeeming **₦500+** or winning a **Weekly Leaderboard prize (₦500–₦2,000)** is offered an instant link/option to convert their airtime to cash.
- **Airtime-to-Cash → 3Via:** External customers who come strictly to convert airtime see a subtle banner after payout: *"Want free airtime to convert? Play 3Via trivia and win daily."*
- **Closed-Loop Liquidity (Early Advantage):** Airtime sent in by external users can be **recycled** to fulfill smaller ₦100–₦300 3Via payouts, avoiding third-party liquidation fees in the early months.

---

## 2. Working Name Ideas (Pick Later)

- **AirSwap** / **AirSwap NG**
- **NairaPulse** / **Air2Naira**
- **CredCash** / **TopupCash**
- **Chillon Cash** (if umbrella-branded under `chillon.top`)

---

## 3. Rates, Limits & Unit Economics

Start with **MTN** (and optionally **Airtel**) first — highest demand, cleanest transfer UX, best resale liquidity. Add Glo & 9mobile in Phase 2.

| Network | User Payout Rate | Platform Fee | Min Amount | Phase 1 Daily Cap / User |
| :--- | :---: | :---: | :---: | :---: |
| **MTN** | 80% – 85% | 15% – 20% | ₦500 | ₦10,000 |
| **Airtel** | 78% – 82% | 18% – 22% | ₦500 | ₦10,000 |
| **Glo** *(Phase 2)* | 72% – 78% | 22% – 28% | ₦500 | ₦5,000 |
| **9mobile** *(Phase 2)* | 70% – 75% | 25% – 30% | ₦500 | ₦5,000 |

### Example Conversion (MTN @ 82%)
- User converts **₦1,000 MTN airtime** → receives **₦820** in their bank account.
- **If recycled into 3Via:** That ₦1,000 airtime pays out ten ₦100 3Via winners (worth ₦1,000 face value) → **₦180 net savings** per ₦1,000 recycled.
- **If liquidated via dealer/aggregator (at ~88–90%):** Platform nets **₦60–₦80** profit per ₦1,000 converted.

---

## 4. User Flows

### Flow A — External User (Anyone in Nigeria)
1. **Quote Calculator (Landing):** Pick Network (`MTN`, `Airtel`) + enter Amount (`≥ ₦500`) → live display shows exact Naira payout (e.g., *"Send ₦1,000 MTN → Receive ₦820 in your bank"*).
2. **Sign In & Bank Details:** Google Sign-In or Phone + OTP → select Nigerian Bank + 10-digit NUBAN → auto-resolve & display Account Name (via Paystack/Monnify Resolve API) so user confirms it's their account.
3. **Transfer Instructions:** App displays the exact destination phone number, unique order reference, and one-tap USSD copy/dial instructions (e.g., MTN Share: `*321*<dest>*<amount>*<pin>#`).
4. **Confirm Sent:** User taps **"I have sent the airtime"** (optionally enters the sender phone number). Order enters `pending_verification`.
5. **Verify & Pay:** Admin checks incoming SMS/SIM balance on the receiving phone, clicks **Approve & Pay** (Phase 1 manual bank transfer; Phase 2 automatic Paystack/Monnify Transfer API).
6. **Receipt & Share:** User gets a clean receipt + notification (*"₦820 sent to GTBank ···4821"*), plus a subtle **"Win free airtime on 3Via"** card.

### Flow B — 3Via Integration (Seamless Cash-Out)
Two options — **Option B2** is smoother for 3Via players:

- **Option B1 (Post-Payout Link):** Player receives ₦500+ airtime as usual. On their **"Airtime Paid!"** notification & Reward Card, a secondary button says: *"Need cash instead? Convert on [Service] →"*.
- **Option B2 (Direct Redemption Switch — Recommended):** When a 3Via player has `readyNaira >= 500` (or wins a Weekly Prize ≥ ₦500), the Redeem screen shows two clear tabs:
  1. **📱 Airtime (100% value)** — e.g. `₦500 MTN Airtime`
  2. **🏦 Cash via [Service] (82% value)** — e.g. `₦410 straight to your bank` (saves the player from having to transfer airtime back via USSD!).

---

## 5. Fraud Prevention & Risk Controls

Stolen/fraudulent airtime is the #1 operational risk in Nigerian airtime-to-cash. Bake these in from Day 1:

1. **Strict Phase 1 Caps:** Minimum ₦500, max ₦5,000 per order / ₦10,000 per day for new accounts; unlock higher limits only after 3+ clean transactions.
2. **Sender Phone + Account Name Binding:** Require the sender phone number and verify bank account name via Paystack/Monnify Resolve Account API. Flag mismatched or suspicious repeat patterns.
3. **Dedicated Receiving SIMs:** Never use your personal line. Use dedicated MTN/Airtel SIMs with SMS forwarding/logging to track exact sender numbers and timestamps.
4. **Anti-Duplicate Guard:** Reject duplicate identical amount + sender number submissions within 15 minutes unless the previous order is settled.
5. **Manual Approval First:** Keep payouts **admin-approved** in Phase 1 until volume justifies semi-automated transfers.
6. **Clear Terms of Service:** Explicitly state that airtime from stolen phones/fraudulent sources will be withheld and reported to network/authorities.

---

## 6. Technical MVP Architecture

Designed to reuse the exact stack already running smoothly on your Hostinger setup (zero new hosting cost for MVP):

- **Frontend:** React + Vite + TypeScript + Tailwind CSS (mobile-first PWA, same aurora-glass design language or clean fintech emerald/gold palette), hosted on its own subdomain or route (e.g., `swap.chillon.top` or standalone domain).
- **Backend:** PHP 8.3 API + SQLite (or MySQL) database.
- **External APIs (Phase 1–2):**
  - **Paystack** or **Monnify** — Bank list + Account Name Resolution (free) + automated Transfer API (Phase 2).
  - **Optional SMS-to-Webhook** (e.g., Android Tasker / SMS Forwarder app on the dedicated receiving SIM) to auto-match incoming MTN Share SMS alerts to pending orders in Admin!

### Minimal Database Tables
1. `users`: `id`, `email`, `name`, `phone`, `tier`, `daily_limit`, `is_banned`, `created_at`
2. `orders`: `id`, `ref_code`, `user_id`, `source` (`external` | `3via`), `network`, `airtime_amount`, `rate_pct`, `cash_amount`, `sender_phone`, `bank_code`, `bank_name`, `account_number`, `account_name`, `status` (`created` | `sent` | `verified` | `paid` | `rejected`), `admin_note`, `created_at`, `paid_at`
3. `receiving_sims`: `network`, `phone_number`, `active`, `daily_received`, `max_daily`
4. `sms_logs` *(optional)*: `id`, `network`, `sender_phone`, `amount`, `raw_text`, `matched_order_id`, `received_at`

### Admin Dashboard (Mirrors 3Via Admin)
- **Pending Verification Queue** (shows sender phone, expected airtime, matched SMS if available, bank account name, one-click **Mark Paid** or **Reject**).
- **Daily Volume & Margin KPIs** (Total Airtime In, Total Naira Out, Net Margin, Recycled into 3Via).
- **Live Rate & Receiving SIM Manager** (toggle networks on/off or adjust rates without touching code).

---

## 7. Phased Rollout Plan

- **Phase 1 — Manual MVP (1–2 weeks):**
  - Launch standalone web app with MTN + Airtel calculator, Bank Account Name lookup, USSD instructions, and Admin Queue.
  - Plug into 3Via's Redeem screen (for ≥ ₦500) and Weekly Winner payout flow.
  - Admin verifies incoming SMS on receiving SIM and transfers cash manually (OPay / Kuda / GTBank).
- **Phase 2 — Semi-Automated Payouts (after ₦200k+ monthly volume):**
  - Add Paystack/Monnify Transfer API so clicking **Approve** in Admin sends bank payout in <10 seconds automatically.
  - Add Android SMS-Forwarder webhook to auto-flag matching incoming airtime transfers.
  - Add Glo & 9mobile.
- **Phase 3 — Full Fintech Utility:**
  - Add instant **Buy Data / Airtime / Electricity** (so users can also swap MTN airtime → cheap data or NEPA bills directly, keeping even more margin in-house).
  - Referral bonus (₦50–₦100 when an invited friend completes their first ₦1,000+ conversion).

---

## 8. Decisions to Make Before Building

- [ ] **Brand name & domain** (standalone domain vs subdomain like `swap.chillon.top`)
- [ ] **Starting networks & exact payout %** (e.g., MTN 82%, Airtel 80%)
- [ ] **3Via integration style** (Post-payout link only vs. Direct "Airtime vs. Cash" switch on Redeem for ≥ ₦500)
- [ ] **Bank resolution provider** (Paystack vs. Monnify vs. Flutterwave)
- [ ] **Dedicated receiving SIM(s)** ready for MTN / Airtel
