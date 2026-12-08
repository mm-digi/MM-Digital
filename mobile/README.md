# MM Digital — client dashboard app

React Native (Expo) app for clients to check their live analytics dashboard on
iOS and Android. Talks to the same backend as the website
(`../MM-Digital` at the repo root) via token-based API routes under
`/api/mobile/*` — the website itself uses an httpOnly cookie for its login,
which a native app can't read, so the app gets a signed token back in the
login response instead and sends it as `Authorization: Bearer <token>` on
every request.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go (iOS/Android) to run it on your phone, or press
`i` / `a` for a simulator/emulator if you have Xcode / Android Studio set up.

By default the app talks to production (`https://mm-digi.co.uk`). To point it
at a local `npm run dev` instance of the website instead, create `.env.local`
here with:

```
EXPO_PUBLIC_API_URL=http://<your-computer's-LAN-IP>:3000
```

(Use your machine's LAN IP, not `localhost` — a phone on the same Wi-Fi can't
reach `localhost` on your computer. `expo start` prints your LAN IP when it
starts.)

## What's built

The app mirrors the website dashboards (`src/components/MetricsSnapshot.tsx`
in the site), in the same order:

- **Login**: `POST /api/mobile/login/`. The token is kept in the OS keychain
  (`expo-secure-store`) and lasts 30 days.
- **Home**: a client goes straight to their own dashboard. MM Digital staff
  logins get a searchable list of every client (`GET /api/mobile/clients/`)
  and open any of them (`/client/<slug>`).
- **Dashboard** (`GET /api/mobile/dashboard/?slug=`; the slug is ignored for
  client logins, which only ever see their own):
  - client logo, heading and a "Speak to us" call button
  - live website visitors for clients with a feed (Pebble Brook), refreshed
    every 30 seconds (`GET /api/mobile/live-visitors/?slug=`)
  - the written weekly summary and "Updated …" time
  - this week / this month stat tiles
  - month by month history with a measure picker and by-channel breakdown
  - trend charts for Website, Facebook, Instagram, LinkedIn, Facebook Ads,
    Online shop (WooCommerce) and Amazon. Each section only appears when the
    client has figures for it.
  - ad leads by campaign and the "by channel" breakdowns
  - the Ask MM chat (the same ready-made questions and answers as the website)
- Pull to refresh, branded icon and splash screen.

The summary, history and Ask MM answers are worked out on the server
(`src/lib/metrics/summary.ts`, `history.ts`, `insights.ts`) and shared
with the website, so the app and the site always say the same thing.

## What's not built yet

- **Push notifications** (e.g. "your weekly report is ready"): would need
  `expo-notifications` plus a backend job to send them.
- **Android release**: the app is cross-platform and already has an Android
  package name and icons, but hasn't been tested on Android or set up in Play
  Console.

## Shipping to the App Store / Play Store

This app is built and signed with [EAS](https://docs.expo.dev/eas/), Expo's
cloud build service — no local Xcode or Android Studio needed, including for
iOS builds on a non-Mac machine.

1. `npx eas-cli login` (the Expo account is `mmdigital`)
2. `eas.json` is already set up (development, preview and production profiles)
3. `npx eas-cli build --platform all` — builds both the iOS `.ipa` and
   Android `.aab` in the cloud
4. `npx eas-cli submit --platform all` — uploads to App Store Connect / Play
   Console

Before step 3/4 you'll need, in your own Apple Developer and Google Play
Console accounts (these have to be set up by you — an Apple Developer
Program membership is ~$99/year, a Google Play Console account is a ~$25
one-time fee):

- An Apple Developer Program membership and an App Store Connect app record
- A Google Play Console developer account and an app record (Play Console
  also wants a signed privacy policy URL and a data-safety form before
  publishing)
- App Store / Play Store listing assets: screenshots, a description, a
  privacy policy page

`eas build` can generate the iOS signing certificate/provisioning profile
and the Android keystore for you interactively the first time you run it.
