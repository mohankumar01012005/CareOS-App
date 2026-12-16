# CareOS Mobile

Expo (SDK 58) + Expo Router app for CareOS. Product plan and progress: [`../MOBILE_PLAN.md`](../MOBILE_PLAN.md).

## Run it

1. **Start the backend** (separate repo `../../CareOs/server`):
   ```bash
   cd ../../CareOs/server
   npm install
   npm run dev          # runs on port 5000
   ```
2. **Set up `.env` here:** copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` (instructions are inside the file).
3. **Start the app:**
   ```bash
   npm install
   npx expo start -c    # -c clears cache; needed after changing .env
   ```
   - Phone: install **Expo Go** from the Play Store / App Store, connect to the **same Wi-Fi** as your PC, scan the QR code.
   - Android emulator: press `a`. Web: press `w`.

## Checks before calling a task done

```bash
npx expo lint
npm run typecheck
```

## Folder map

```
src/
  app/            routes (screens) only
  api/            client.ts (auth + refresh), errors.ts, token-storage.ts, *.api.ts per module
  components/ui/  design system: AppText, Button, Card, Chip, Input, Screen, StatusBadge, BottomSheet, states
  config/env.ts   reads EXPO_PUBLIC_* settings
  constants/      theme tokens
  hooks/          shared hooks
  i18n/           en.json, hi.json — every visible string lives here
  lib/            TanStack Query client + offline cache
  providers/      app-wide providers
  store/          zustand stores (settings; auth comes in M1)
```

## Troubleshooting

- **"Not connected" on the welcome screen:** backend not running, wrong IP in `.env`, phone on a different Wi-Fi, or Windows Firewall blocking port 5000 (allow Node.js on Private networks).
- **Changed `.env` but nothing happened:** restart with `npx expo start -c`.
