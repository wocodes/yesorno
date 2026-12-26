# 3VIA-GO — Google Play Store Submission Pack

> Copy-paste reference for every section of **Google Play Console** for **3VIA-GO** (`top.chillon.threevia`).

---

## 1. Basic App Details
- **App Name (max 30 chars):** `3VIA-GO: Live 1v1 Trivia Quiz` *(29 chars)*
  *(Alternative: `3VIA-GO: Global Trivia & Duels` — 30 chars)*
- **Default Language:** English (United States) or English (United Kingdom)
- **App or Game:** `Game`
- **Category:** `Trivia`
- **Free or Paid:** `Free`
- **Package Name (Application ID):** `top.chillon.threevia`
- **Developer Contact Email:** `william.odiomonafe@gmail.com`
- **Website:** `https://3viago.com/`

---

## 2. Store Listing Copy (Ready to Copy-Paste)

### Short Description *(79 / 80 chars)*
```text
Battle friends in live 1v1 trivia duels, climb 25 gem ranks & chase Red Diamond!
```

### Full Description *(Play-Policy Safe — emphasises free skill-based trivia, duels & gem ranks)*
```text
Think fast. Duel live. Chase the mythic Red Diamond!

3VIA-GO is the fast-paced, skill-based global trivia game where speed, knowledge, and nerve decide who tops the leaderboard. Play solo up the 15-level Ladder, battle friends or random opponents in real-time 1v1 duels, and represent your country on the Global Leaderboard!

WHY PLAYERS LOVE 3VIA-GO:
• Live 1v1 Trivia Duels — Challenge friends or Quick Match with a live opponent in a synchronized 5-round battle on the exact same questions for instant bonus points!
• 25 Precious Stone Ranks — Climb from Quartz, Amber, Amethyst, Emerald, Sapphire, Ruby, Diamond, and Black Diamond all the way to the mythic 1,000,000-pt Red Diamond summit.
• 6,000+ Verified Questions Across 20+ Categories — Tailored local history, culture, and current events for your country alongside world science, football, tech, geography, movies, music, business, and general knowledge — plus Visual Rounds with flags, landmarks, and puzzles.
• Learn Something New Every Round — Every question reveals a crisp, verified fact right after you answer, right or wrong.
• Daily Challenge — 5 shared questions every day to build your streak and share your emoji score grid.
• Smart Lifelines & Speed Combos — Use 50:50, +15s Freeze, Skip, or Ask a Friend (with automatic 15s timer pause for both players); stack 3x+ combos and Fast Fingers bonuses.
• National & Global Leaderboards — Rep your country flag, track both your Global and National rankings, and compete every week.
• Quick Chat, Reactions & Gifting — React after duels, message friends in-app, and gift free hearts, lifelines, props, or bonus points.
• Customizable Comfort — Adjustable question font size and sleek Aurora interface built for smooth play on any Android phone.

100% FREE TO PLAY:
3VIA-GO is completely free with no entry fees, no wagering, and no in-app purchases required. Earn points purely through speed and knowledge to unlock gem ranks and climb the National & Global leaderboards.

Download 3VIA-GO now, challenge your friends, and prove who’s really the sharpest!
```

---

## 3. Required Graphic Assets & Build File

| Asset | Exact Spec | Notes |
| :--- | :--- | :--- |
| **Release App Bundle (`.aab`)** | Signed with your Upload Keystore (`.jks`) | Run `cd mobile_app && flutter build appbundle --release` (Play Store requires **AAB**, not APK) |
| **App Icon** | `512 × 512 px` PNG (32-bit, max 1 MB) | No transparent background; Google rounds corners automatically |
| **Feature Graphic** | `1024 × 500 px` PNG or JPEG (max 15 MB) | Shown at top of Play Store listing — keep logo/text centered |
| **Phone Screenshots** | 2 to 8 images (`1080 × 1920 px`, 9:16) | Recommended shots: Home + Points/Rank Card, Active Question, Correct + Fact, Live 1v1 Duel, Global/Country Leaderboard, Light Mode |

---

## 4. Mandatory URLs (Live on Hostinger)
1. **Privacy Policy URL:** `https://3viago.com/trivia-privacy.html`
2. **Account & Data Deletion URL:** `https://3viago.com/trivia-delete-account.html`
3. **Terms of Service URL:** `https://3viago.com/trivia-terms.html`

---

## 5. App Content Questionnaires (Exact Answers)

### A. App Access
- Select: **"All or some functionality is restricted"** (because login unlocks full play, though Guest Trial allows 3 free questions).
- Provide reviewer instructions:
  > *"Reviewers can immediately try 3 free questions without signing in by tapping 'Try 3 free questions'. To test full features, sign in with any Google account via the 'Continue with Google' button."*

### B. Ads
- Select: **"No, my app does not contain ads."**

### C. Content Rating (IARC)
- Category: **Game**
- Violence / Sexual Content / Profanity / Drugs: **No**
- Simulated Gambling / Real-Money Gambling: **No** *(3VIA is 100% free skill-based trivia — players never deposit, bet, or wager money).*
- Users interact / share info (Friends, Duels, Leaderboards): **Yes** (short display names, friend requests, and pre-set trivia challenges only — no free-form public chat).
- Expected Rating: **Everyone (E) / PEGI 3**.

### D. Target Audience & Content
- **Recommended Age Group:** Select **`18 and over`** only.
- *Why:* Because players enter a phone number to redeem airtime rewards, selecting `18+` avoids Google Play's strict Families/COPPA child-directed review rejections.

### E. News / COVID / Government / Financial Apps
- News app: **No**
- Government app: **No**
- Financial features: **No** *(free in-game loyalty/reward coins only, no banking/payments/loans/crypto).*

---

## 6. Data Safety Form (Exact Selections)
- **Does your app collect or share any of the required user data types?** → **Yes**
- **Is all user data collected encrypted in transit?** → **Yes** *(all traffic uses HTTPS)*
- **Do you provide a way for users to request that their data is deleted?** → **Yes** *(provide your Account Deletion URL)*

### Data Types Collected (Not Sold / Not Shared with 3rd Parties for Ads)
| Category | Data Type | Collected | Shared | Purpose | Optional? |
| :--- | :--- | :---: | :---: | :--- | :---: |
| **Personal info** | Name | Yes | No | App functionality, Account management | No (from Google Sign-In) |
| **Personal info** | Email address | Yes | No | Account management, Notifications | No (from Google Sign-In) |
| **Personal info** | User IDs | Yes | No | App functionality, Account management | No |
| **Personal info** | Phone number | Yes | No | App functionality (airtime reward delivery) | **Yes** (only if redeeming) |
| **App activity** | App interactions / Game progress | Yes | No | App functionality, Analytics | No |

---

## 7. Technical Signing & Google Sign-In Checklist (Already Configured!)
1. **Upload Keystore (generated locally, outside git):** `/Users/odiomonafe/3via-upload-key.jks` *(alias: `threevia` — back this file & `mobile_app/android/key.properties` up safely!)*
2. **Build Release AAB:**
   ```bash
   cd mobile_app && flutter build appbundle --release
   ```
   Output: `mobile_app/build/app/outputs/bundle/release/app-release.aab`
3. **Register BOTH SHA-1 Fingerprints in Google Cloud Console** (Android OAuth client for `top.chillon.threevia`):
   - **Upload Key SHA-1:** `ED:F6:1C:46:C0:1C:01:27:FE:EA:F7:5E:6B:A9:6F:FC:9A:F8:F6:16`
   - **Play App Signing SHA-1:** Copy from *Play Console → Setup → App signing* after uploading your first AAB (**critical** so Google Sign-In works for Play Store users!).

---

## 8. Important Google Play Review Notes
- **Closed Testing Requirement (Personal Accounts):** If your Google Play Developer account is a personal account created after November 2023, Google requires **12 opted-in testers for 14 consecutive days** in Closed Testing before you can apply for Production access.
- **Rewards Policy:** Keep wording focused on **free skill-based trivia & promotional loyalty rewards** (never use words like "gamble", "bet", "cash out", or "make money fast" in the Play Store listing).
- **Countries:** Select **Nigeria** (or Worldwide, noting in the description that airtime redemption is for Nigerian mobile networks: MTN, Airtel, Glo, 9mobile).
