# 3VIA Android App (Flutter Hybrid Shell)

Package ID: `top.chillon.threevia`  
Live URL: `https://yesorno.chillon.top/trivia/`

Because this Flutter app hosts the live 3VIA web app inside a hardware-accelerated Android WebView with native bridges (`ThreeViaBridge`), **every update pushed to `main` automatically appears on Android** without rebuilding or republishing the APK.

## Native Capabilities Included
- **Automatic Web Parity:** Loads `https://yesorno.chillon.top/trivia/` with `#09061A` branded splash screen and offline retry UI.
- **Native Google Sign-In:** Uses `google_sign_in` and passes the Google ID token directly to `/api-trivia.php` (bypasses Google's WebView OAuth block).
- **Native Share & Image Cards:** Shares invite text, links, and generated PNG Score/Reward/Answer cards through Android's native share sheet.
- **Android Hardware Back Button:** Closes open 3VIA sheets/modals first, then navigates history, then double-back to exit.
- **Audio Lifecycle:** Automatically suspends WebAudio background music when the app goes to background.
- **Deep Links:** Handles `https://yesorno.chillon.top/trivia/?ref=...` and `?challenge=...`.

## Build Commands

```bash
cd mobile_app

# Debug APK (for quick phone testing)
flutter build apk --debug

# Release APK (direct install / WhatsApp distribution)
flutter build apk --release

# Release App Bundle (for Google Play Store)
flutter build appbundle --release
```

Output APK: `mobile_app/build/app/outputs/flutter-apk/app-release.apk`

## One-Time Google Sign-In Setup for Android
To allow native Google Sign-In on Android devices:
1. Get your keystore SHA-1 fingerprint:
   ```bash
   cd mobile_app/android && ./gradlew signingReport
   ```
2. In **Google Cloud Console → APIs & Services → Credentials** (same project as your Web Client ID `42749724266-...`), click **Create Credentials → OAuth client ID → Android**.
3. Enter Package name `top.chillon.threevia` and paste your SHA-1 fingerprint.
4. *(No code change needed — `serverClientId` is already wired to your Web Client ID.)*
