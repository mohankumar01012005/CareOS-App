# CareOS Mobile — Product & Build Plan

> The single source of context for the CareOS mobile app. Read this first.
> Last updated: 2026-12-18 (dose missed alert, invite emails, profile + delete account)

---

## 0. Repos & current status

| Part | Location | Status |
|---|---|---|
| Backend (Node + Express 5 + MongoDB/Mongoose) | `Desktop/CareOs/server` (GitHub: `mohankumar01012005/CareOs`, public) | Core modules done |
| Web app (React 19 + Vite + Tailwind 4) | `Desktop/CareOs/client` | Most pages done; Health, Notifications, Settings are placeholders |
| Backend API guide for mobile | `Desktop/CareOs/docs/MOBILE_BACKEND_INTEGRATION_GUIDE.md` | Full endpoint list, token rules, error codes |
| **Mobile app (Expo SDK 58 + Expo Router)** | `Desktop/CareOS-App/CareOS-Mobile` | **M0–M5 done (auth, Home, Medicines, Tasks, Notes, Health, Documents, Family, Profile, Simple Mode, polish). Notifications done and tested on a real phone. Waiting on: Hindi review, real-user test — see Progress log** |

**Backend has:** email/password auth with JWT (15 min access + 7 day refresh, rotation + reuse detection), care circles, invitations, 6 roles with per-circle RBAC, tasks + calendar, medicines + dose logs + adherence, care notes + shift handover, document vault on S3, health tracker (vitals, symptoms, alerts, trends, baseline, Doctor's Brief).

**Backend does NOT have yet:** phone OTP login, real-time (no Socket.io), SOS, WhatsApp/SMS, admin, language preference.

**Roles (in code):** `MAIN_CARETAKER`, `SUB_CARETAKER`, `FAMILY_MEMBER`, `CARE_RECEIVER`, `PAID_DOCTOR`, `PAID_CARETAKER`.

**Security (fixed 2026-12-16):** JWT secrets and MongoDB password rotated; `server/.env` no longer tracked. Old values still in GitHub history but no longer work.

---

## 1. The updated idea (what changed)

**Old focus:** urban families, NRI siblings, "clinical-grade" language.
**New focus:** **every Indian family** — metro, tier-2, tier-3 towns and villages. Anyone who can use WhatsApp, PhonePe or YouTube should be able to use CareOS without help.

### Who we design for
| Person | Reality | What they need |
|---|---|---|
| Son/daughter in a tier-2 town (main caretaker) | Mid-range Android, Hindi/regional + some English, busy | See today at a glance, assign work, check medicines given |
| Sibling in a metro / abroad | Good phone, English | Know what's happening, help remotely |
| Paid attendant / village helper | Cheap Android (2–3 GB RAM), basic reading, prefers speaking | Big buttons: "Medicine given ✓", "Task done ✓", voice note |
| Elderly parent (care receiver) | Large text, weak eyesight, may not read English | One screen: today's medicines, call family, SOS |
| Local doctor / ASHA-type health worker | Busy, phone-first | Quick patient summary, vitals, medicine list |

### Design rules (non-negotiable)
1. **Language first.** Choose language on first open. Launch with **English + Hindi**, structure ready for Marathi, Tamil, Telugu, Bengali, Kannada, Gujarati. No hard-coded strings ever.
2. **Simple words.** "Medicine" not "Medication adherence". "Today's work" not "Task summary". "Night duty notes" not "Shift handover". Roles shown as "Main caretaker / Helper / Family / Doctor / Patient".
3. **Icon + text + colour together.** Never rely on text alone. Green ✓ = done, orange = due, red = missed/urgent.
4. **One main action per screen.** Big primary button at the bottom, within thumb reach.
5. **Big touch targets.** Min 48×48 dp, base font 16–18 sp, respect system font scaling, high contrast.
6. **Type less.** Prefer chips, toggles, pickers, number pads, voice input, and photos over typing.
7. **Works on weak phones & weak networks.** Android 8+, 2 GB RAM, 2G/3G. Small APK, cached data, clear "No internet — showing saved data" banner, retry buttons.
8. **Forgiving.** Undo after marking done; confirm only destructive actions; friendly error messages ("Could not save. Check internet and try again."), never raw error codes.
9. **Familiar patterns.** Bottom tab bar, cards, pull-to-refresh, bottom sheets — the same patterns people already know from UPI/WhatsApp-style apps. Follow Material 3 on Android and platform conventions on iOS.
10. **Read aloud.** A 🔊 button on key screens (today's medicines, notes) using text-to-speech for low-literacy users.

---

## 2. Tech stack (mobile)

| Need | Choice | Why |
|---|---|---|
| Framework | Expo SDK 58, React Native 0.88, React 19.3, TypeScript | Already set up; OTA updates via EAS |
| Navigation | Expo Router (file-based, `src/app/`) | Already set up |
| Server data | **TanStack Query** | Caching, refetch on focus, retries, offline cache — replaces need for real-time for now |
| Offline cache | TanStack Query persister + AsyncStorage | Show last data when offline |
| App state | Zustand (small: active circle, language, user) | Light |
| Tokens | `expo-secure-store` | Required by backend guide |
| Forms | React Hook Form + Zod | Validation |
| Languages | `i18next` + `react-i18next` + `expo-localization` | Multi-language |
| Read aloud | `expo-speech` | Low-literacy support |
| Files/photos | `expo-image-picker`, `expo-document-picker` | Document vault, note photos |
| Charts | Simple custom bars/sparklines first (keep APK small); add a chart lib only if needed | Weak phones |
| Push (later) | `expo-notifications` | Needs backend token endpoint |
| UI kit | **Own small design system** in `src/components/ui` (Button, Card, Chip, Input, Screen, EmptyState, StatusBadge, BottomSheet) | Full control, light, consistent |

Before writing Expo code, check docs for SDK 58 (see `CareOS-Mobile/AGENTS.md`). Install packages with `npx expo install`. Run `npx expo lint` and `npx tsc --noEmit` before calling a task done.

---

## 3. Folder structure

```
CareOS-Mobile/src/
  app/                      # routes only
    _layout.tsx             # providers: Query, i18n, theme, auth gate
    (auth)/                 # language, welcome, login, register, invite
    (onboarding)/           # create circle / pick circle
    (tabs)/                 # home, tasks, medicines, notes, more
    medicine/[id].tsx, task/[id].tsx, note/[id].tsx, documents/, health/, circle/
  api/                      # client.ts (fetch + refresh), one file per module
  components/ui/            # design system
  components/<feature>/     # feature components
  features/<feature>/       # hooks (useTodayMedicines etc.)
  i18n/                     # en.json, hi.json, index.ts
  store/                    # zustand stores
  constants/                # theme tokens, roles, role labels
  utils/
```

---

## 4. Navigation & screens

### First-time flow
`Choose language` → `Welcome (3 simple slides, skippable)` → `Login / Register` → either `Join with invite link/code` or `Create care circle (patient name, age, conditions — 3 short steps)` → `Home`.

### Bottom tabs (max 5)
| Tab | Who sees it | What's on it |
|---|---|---|
| **Home** | All | Patient card (name, age, blood group), "Today" summary: medicines due/given, tasks due, latest night-duty note, any health alert. Big quick actions. |
| **Tasks** | All except care receiver (read-only) | Today / Upcoming / Done. Mark done with one tap. Add task (caretakers). |
| **Medicines** | All | Today's schedule by time (Morning / Afternoon / Night) with "Given ✓ / Skipped" buttons. Medicine list, refill warnings. |
| **Notes** | All | Duty notes feed, latest handover on top, add note (quick chips: Mood, Food, Sleep, Toilet, Pain + voice/photo). |
| **More** | All | Health readings, Documents, Family members & invites, Switch patient (circle), Language, Profile, Help, Logout. |

### Role-based home
- **Main / Sub caretaker:** full home, can add/assign.
- **Family member:** same view, fewer add buttons.
- **Paid caretaker (helper):** "My duty today" — my tasks, medicines to give, add note, record BP/sugar. Nothing else on home.
- **Care receiver (elder) — Simple Mode:** one screen, huge text: today's medicines with 🔊, "Call family" buttons, (later) SOS. No tabs.
- **Doctor:** patient summary, vitals trends, medicine list, Doctor's Brief, notes (read).

---

## 5. Build phases

Each sprint ends with: lint + typecheck pass, tested on a low-end Android (or emulator with 2 GB RAM), Hindi strings complete.

### Sprint M0 — Foundation (≈1 week)
- Remove Expo template screens (`npm run reset-project` or delete manually).
- Theme tokens (colours, spacing, font sizes), light mode first, large-text friendly.
- Design system components in `components/ui`.
- i18n setup with `en` + `hi`, language picker screen, saved choice.
- API client: base URL from env, `Authorization: Bearer`, auto refresh on `AUTH_TOKEN_EXPIRED`, logout on refresh failure, 403 → "You don't have access" message. Tokens in SecureStore.
- TanStack Query + offline persister, network status banner.
- Error + empty + loading states as shared components.

### Sprint M1 — Auth & onboarding (≈1 week)
- Login, Register, Logout, `GET /auth/me` on start (auth gate).
- Accept invitation (deep link `careosmobile://invite/<token>` + manual code entry).
- Create care circle (3-step form), pick circle if user has many.
- Store active circle + user's role in that circle; role helpers (`can.addTask` etc.).

### Sprint M2 — Daily core (≈2 weeks)
- Home "Today" screen (uses tasks summary, today's medicine schedule, latest handover, vitals alerts).
- Medicines: today's schedule, record dose (given/skipped + reason chips), list, details, add/edit (caretaker roles), refill stock.
- Tasks: list with filters, mark status, add/edit with assignee picker and due date.

### Sprint M3 — Notes & health (≈1.5 weeks)
- Care notes feed, latest handover card, add note with quick chips, photo attach.
- Health: log vitals (big number pad), log symptoms (chips), alerts list, simple trend view, Doctor's Brief view.

### Sprint M4 — Documents & circle (≈1.5 weeks)
- Document vault: categories as icon grid, upload (camera/file), view/download via presigned URL, emergency docs section, expiring docs.
- Circle members list, invite via **WhatsApp share sheet** / copy link, role labels in simple words, remove member (main caretaker).
- Profile + settings (language, text size).

### Sprint M5 — Accessibility & polish (≈1 week)
- Elder **Simple Mode** screen.
- Read-aloud on key screens.
- Hindi review by a real Hindi reader; test with 2–3 real users from a small town.
- Performance pass (list virtualization, image sizes), APK size check.
- EAS build: internal Android APK for testers.

### Phase 2 (needs backend work first)
- Push notifications (medicine due, task assigned, abnormal vital, urgent note).
- Phone number + OTP login.
- SOS button with location + alert to all members.
- WhatsApp/SMS reminders.
- Voice notes with transcription (Hindi).
- More regional languages.
- **Send invites by email** (user's plan, added 2026-12-16; **built 2026-12-18**, see Progress log): when the main caretaker invites someone, the backend also emails the invite (link + code, in simple words) to that address, so it works even without WhatsApp. App keeps Share on WhatsApp / Copy, and shows "Invite sent to <email>". Needs an email service on the backend (none today — invites are only returned as a token).
- Real-time updates (Socket.io) — until then use refetch on focus + pull-to-refresh + short polling on Home.

---

## 6. Backend changes needed for the new focus

| Change | Why | Priority |
|---|---|---|
| Phone number field + OTP login (MSG91/Twilio) | Many users don't use email | High (Phase 2) |
| `preferredLanguage` on User | Notifications/messages in user's language | Medium |
| Push token endpoint (`POST /api/users/me/devices`) + notification sender | Reminders | High (Phase 2) |
| Pagination + `fields`/lighter list responses | 2G/3G data cost | Medium |
| Allow mobile origins / review CORS for native (no browser origin) | Mobile calls | Check in M0 |
| Error responses always include stable `code` | So mobile can show translated messages | High (M0) |
| SOS module | Emergency | Phase 2 |
| Send invitation email (email service, e.g. Resend / Amazon SES / SMTP; template with link + code; resend option) | Invite reaches people who don't use WhatsApp | Medium |

---

## 7. Web app alignment

The web app should follow the same simple-language rules: same role labels, Hindi toggle (shared translation keys if possible), larger default text, icon + label navigation. Finish the placeholder pages (Health, Notifications, Settings) after the mobile M3.

---

## 8. Definition of done (every screen)
- [ ] All text via i18n, Hindi added
- [ ] Loading, empty, error, offline states handled
- [ ] Works with system font size at largest setting
- [ ] Touch targets ≥ 48 dp, contrast checked
- [ ] Role permissions respected (hide what the user can't do)
- [ ] Lint + typecheck pass
- [ ] Tried on a low-end Android

---

## 9. Progress log
Update this as sprints finish.

| Date | Sprint | Status / notes |
|---|---|---|
| 2026-11-30 | Plan | Plan written. Mobile app is still Expo template. |
| 2026-11-30 | **M0 done** | Template removed. Theme tokens + design system (`src/components/ui`). i18n en/hi with typed keys, language picker saved to device. API client (`src/api/client.ts`): bearer token, single-flight refresh on `AUTH_TOKEN_EXPIRED`, logout on refresh failure, 20s timeout, `ApiError` + friendly message keys. Tokens in SecureStore. TanStack Query with offline cache (AsyncStorage, 24h) + NetInfo online status + offline banner. Screens: `/language`, `/welcome` (with live server check), `/dev/components` (dev only). `.env.example` added. Lint, typecheck and Android bundle pass; backend health verified over LAN. Refresh flow untested until M1 login exists. |
| 2026-12-01 | SDK upgrade | Upgraded Expo SDK 57 → 58 (RN 0.88.1, React 19.3) because current Expo Go only supports SDK 58. `Input` switched from `forwardRef` to React 19 `ref` prop. expo-doctor 20/20, lint, typecheck, Android bundle pass. |
| 2026-12-01 | **M1 done** | Auth gate with `Stack.Protected` (logged-in / logged-out groups); splash waits for saved language + session. Session store (`src/store/session-store.ts`): user + active circle saved to device, tokens in SecureStore, opens offline with cached profile and confirms with `GET /auth/me` in background, clears all cached data on logout / user change, auto-logout when refresh fails. Screens: `/welcome` (log in / create account / join with invite), `/login`, `/register` (RHF + Zod, rules match backend), `/invite` (paste link or code), `/invite/[token]` (preview → join / log in / create account and join; handles wrong-account, already-member, expired/used/revoked), `/circle/create` (3 steps: name+age+gender → blood group+illness chips → emergency contact+group name; only name required), `/circle/choose`, `/home` (M1 placeholder: patient card, role badge, switch patient, add patient, language, logout). Roles + permission helpers in `src/constants/roles.ts` (`getPermissions(role)`), `useActiveCircle()` hook. Friendly messages for auth/invite error codes. ~95 new en+hi strings. Lint, typecheck, Android bundle pass; all 20 M1 API calls verified against local backend. Notes: age is stored as DOB = 1 Jan of birth year; illnesses saved in English so web/doctors can read them; backend `validate` middleware returns no `code` on 400s (app shows generic "check details"). Invites are email-only on the backend — phone invites need Phase 2 backend work. |
| 2026-12-15 | Landing + theme refresh | New mature theme: deep blue primary `#1F4E79` (trusted bank/govt feel), warm ivory background `#F7F5F0`, warm accent for decoration only; splash + Android icon background updated. New landing screen (`/welcome`), simplified: brand, one SVG illustration that explains the app (phone with medicines ticked off, elderly mother / son / daughter / doctor connected around it — `src/components/welcome/WelcomeIllustration.tsx`, uses `react-native-svg`), headline, one-line subtitle, Log in / Create account / "Got an invite from family? Join here". Fits one screen. Dev-only preview at `/dev/welcome`. Removed dev server-check card and design-preview link from landing. Language screen taken out of first launch and Home for now (route `/language` kept for later settings); app opens in English (a previously saved choice still applies). Removed stale Expo template files OneDrive had restored. Lint + typecheck pass; checked on emulator. |
| 2026-12-15 | **Stitch kit cloned (auth + caretaker Home)** | Switched to the Stitch "Warm Trust" kit (`stitch_careos_family_caregiver_ui_kit`): teal primary `#0F6B5C`, saffron accent, warm cream background, sand borders, 12px radius, Noto Sans (400/600/700, supports Hindi), 48dp targets. Theme tokens + UI kit restyled; new `Pill`, `ProgressBar`, `OrDivider`, `Checkbox`, `Toast`, `TopBar`. Screens cloned: Landing (EN/हिंदी toggle, image card, Log in / Create account / Join with invite), Log in, Create account (terms checkbox, optional phone), Join with invite (Paste link / Enter code + clipboard paste), invite preview. New logged-in **bottom tabs** (Today, Medicines, Tasks, Notes, More) with kit tab bar; patient gating moved into `(tabs)/_layout.tsx`. **Caretaker Home "Today"** on real data (`src/features/today/use-today.ts`, `src/api/today.api.ts`): patient chip + bell + avatar, patient card, recent health alert banner, low-stock chip, 4 quick actions, Medicines today (progress + next dose + one-tap "Give ✓"), Tasks today (progress + next 3), latest handover note, pull-to-refresh. Medicines/Tasks/Notes tabs show "coming in next update"; More tab has switch/add patient, join invite, log out. en + hi strings added. Lint, typecheck, Android bundle pass. Gaps: kit photos are behind Google login (SVG used; drop `assets/images/landing.jpg` and set `LANDING_PHOTO`), backend invite tokens are long links not 6-digit codes, no Terms page / forgot-password / notifications yet. |
| 2026-12-15 | **M2 done (Medicines + Tasks, kit screens 2–5)** | **Medicines tab** (`(tabs)/medicines.tsx`): Morning/Afternoon/Evening/Night pill tabs (only slots that have doses, badge = doses left, ✓ when all done, opens on the current slot), dose cards with one-tap "Given ✓" (shows "Given by X at T"), Skip → reason chips sheet ("Skipped: reason" + "Give now"), 5-second UNDO toast (dose saved after the window / when app goes to background, because backend has no dose delete). **Medicine detail** (`medicine/[id].tsx`): facts grid, stock card with ~days left + Low/Enough pill + "Add stock" sheet (+10/+15/+30/+60 or type), 7-day adherence % + streak + bars from dose log, dose history; read-only for roles that can't manage medicines. **All medicines** (`medicine/all.tsx`) and **Add medicine** (`medicine/add.tsx`, kit-style — kit has no screen for it; times via slot chips, dose stepper, stock optional = not tracked). **Tasks tab** (`(tabs)/tasks.tsx`): Today/Upcoming/Done, search, Person/Type/Priority filter sheets, grouped by time of day (Today) or date, one-tap "Mark done" with UNDO + "Not done". **Add task / Task detail** (`task/add.tsx`, `task/[id].tsx`, `components/tasks/TaskForm.tsx`): type chips with icons, priority grid, date chips for 7 days, exact time sheet (hour grid + :00/:15/:30/:45) or time slot, place, assign to Anyone/member; detail shows done-by banner, edit (caretakers or creator), delete with confirm. Shared `AppTopBar`, `TabScreen`, Toast with action. en + hi complete (512 keys each). Verified on emulator against local backend: give/skip/undo/give-now, refill, adherence, mark done/undo, add task. Lint, typecheck, Android bundle pass. Gaps: refill history not on backend; Notes tab still placeholder (M3); no edit screen for medicines yet; backend `PATCH doses/:id` (used by "Give now" after a skip) keeps the skip time/person and does not reduce stock — needs a small backend fix. |
| 2026-12-15 | **M3 done (Notes + Health, kit screens 6–10)** | **Notes tab** (`(tabs)/notes.tsx`): today strip (notes today / urgent / latest BP, red when high), pinned latest Handover card ("Seen ✓" button → acknowledge, "You've seen this ✓" + seen count), All / Urgent / Handover filters, feed with urgency + type + shift pills, Food/Mood/Toilet chips and readings line; tap a note → sheet with Pin to top / Delete (with confirm, role-gated). **Add note** (`note/add.tsx`): type chips, shift (defaults to current), Normal/Urgent, quick-tap Food / Mood / Toilet chips, BP / Sugar / SpO₂ tiles with a big number pad sheet, text box (optional — note text is built from the chips if nothing typed). Readings in a note are also saved as health readings so they show in Trends/alerts. **Record reading** (`health/record.tsx`): BP (+pulse) / Sugar (fasting / after food / random) / SpO₂ / Temperature / Weight, big number pad (`/` jumps to next box, auto-advance), instant Normal / High / Critical banner from the patient baseline (shown below the pad so keys never move), symptoms chips + how bad + since when (saved with onset time), toast with TRENDS. **Health Trends** (`health/trends.tsx`): type tabs, 7 / 30 days, SVG line chart with green normal band, red dots for abnormal, dotted diastolic line, Min / Average / Max, recent readings with status pills. **Doctor's Brief** (`health/brief.tsx`): patient header, medicines-taken %, abnormal alert count, readings summary per type, current medicines, active symptoms + recent handover notes, Share summary (phone share sheet / WhatsApp). Home quick action "BP / Sugar" and the health alert banner now open these screens; More tab has Doctor's Brief + Health Trends. Fixes found while testing: number pad uses a reducer (fast taps never lose digits), horizontal chip rows no longer stretch on short screens, Home/Notes handover card now shows the newest note of type Handover (backend `/notes/recent/handover` also returns any note with a shift, e.g. an urgent incident). en + hi complete (713 keys each). Verified on emulator against local backend: add note with chips + BP (note + vital saved), pin, record 185/112 + symptom (CRITICAL saved), trends chart, brief + share. Lint, typecheck, Android bundle pass. Gaps: photo and voice on notes need backend upload support (shown as "coming soon"); Doctor's Brief PDF not built (share is text); backend health API guide lists wrong response shapes (app reads top-level `vitalReading`, `dataPoints`, `doctorsBrief` etc.); "Give now" after a skip still needs the backend fix from M2. |
| 2026-12-15 | **M4 built — testing not finished** | New screens: **Documents** (`documents/index.tsx`, kit 11: Take photo / Choose file, category grid with counts, expiry banner, cards with privacy + emergency + expiry warnings, sheet with Open / Edit / Delete), **Save / edit document** (`documents/add.tsx`: type chips, name, who can see, Show in Emergency, number, issue/expiry dates DD-MM-YYYY), **Emergency** (`documents/emergency.tsx`, kit 12: patient, blood group, allergies, emergency contact Call, emergency documents), **Family** (`circle/members.tsx`: members with role + call, invite by email + role → share on WhatsApp / copy, pending invites with cancel), **Profile** (`profile.tsx`, kit 14, read-only), **Help** (`help.tsx`), **More** rebuilt (kit 13: language EN/हिन्दी, text size Normal/Large, read aloud (soon), family preview, documents, emergency, brief, trends, profile, help). Added expo-image-picker + expo-document-picker, camera permission text, per-request timeout (2 min for uploads), optional `EXPO_PUBLIC_WEB_URL` for invite links. en + hi 880 keys each; lint + typecheck pass. Checked on emulator: More screen, Large text, Hindi. **Still to test:** documents upload/open/edit/delete, emergency page, members + invite share, profile, help; Android bundle export. Backend gaps: no AWS keys locally (upload needs `USE_MOCK_S3=true` in server .env for testing, or real AWS keys), no update-profile endpoint, no remove-member endpoint. |
| 2026-12-16 | **M4 done (tested)** | Finished emulator testing of M4 on the test account. Verified: upload from file picker (with mock storage), Open document (gets a download link and opens the browser), Edit, Delete (confirm), category counts + expiry banner, Emergency page, Family invite → share sheet → "Invite ready" (Share on WhatsApp / Copy) → pending invite → cancel, Profile, Help, More (EN/हिन्दी, Large text). Fixes: **uploads were failing on SDK 58** because expo/fetch does not accept React Native `{uri,name,type}` file parts — file forms now go through XHR inside `src/api/client.ts` (same auth/refresh/error handling); upload error now shown above the Save button; category grid fixed to 4 per row; new `dangerSoft` button for delete actions (documents, notes); More screen headings wrap on small screens; Documents list moved to `src/app/documents.tsx` (typed-route bug with `documents/index`); Emergency page says "No emergency contact saved" instead of showing nothing; Home low-stock chip says "runs out today" instead of "only 0 days left". en + hi 882 keys each. Lint, typecheck, Android bundle export pass. Gaps: invite link is `careosmobile://…` (not clickable in WhatsApp) unless `EXPO_PUBLIC_WEB_URL` is set and the web app handles `/invite/<token>`; real uploads need AWS keys on the backend; no backend endpoints for update profile, remove member, or editing the patient's emergency contact; Take photo not tested on emulator camera. |
| 2026-12-16 | **Group A done (app-only leftovers)** | **Edit medicine** (`medicine/add.tsx?id=…` prefilled; times, dose, stock, doctor) + **Stop this medicine** (confirm → backend marks DISCONTINUED) on medicine detail, caretaker roles only. **Health alerts list** (`health/alerts.tsx`: All / Serious, red/orange cards, tap → trends, "Record a reading"); Home alert banner + More row open it. **Doctor's Brief PDF** (`expo-print` → A4 PDF incl. Hindi → share sheet; shared text/HTML in `features/health/brief-format.ts`). **Read aloud** (`expo-speech`, hi-IN / en-IN): Listen button on Medicines tab, pinned handover note and Simple Mode; On/Off in More. **Elder Simple Mode** (`simple.tsx`): huge greeting + date, today's medicines with status and "I took it", Listen, Call family (members with phone + emergency contact), हिन्दी/English toggle, press-and-hold to exit (patient: logs out). Patients (CARE_RECEIVER) always land here; caretakers can turn it on from More for a shared phone. **Language on first open** (`/language` before anything else when no language saved — existing installs see it once) and **3 welcome slides** (`intro.tsx`, skippable, shown once before Log in). New packages: expo-print, expo-sharing, expo-speech, expo-file-system. Fixes: PDF share failed in Expo Go ("not allowed to read file") → PDF written as base64 to app cache first; toasts on Brief/Simple moved outside the scroll so they show; long Hindi titles on slides/language screen no longer break into two narrow lines. en + hi 942 keys each. Verified on emulator: edit/revert medicine, stop dialog, alerts list, PDF share + print preview, Listen (TTS plays), Simple Mode in EN + HI and exit, slides, language screen. Lint, typecheck, Android bundle export pass. **Not built (need backend):** edit patient details / emergency contact (no PATCH for care recipient) and change member role (no endpoint). Gaps: alerts can't be marked "seen" (no backend field); "I took it" in Simple Mode has no undo. |
| 2026-12-16 | **Backend: edit patient, change role, remove member (+ app screens)** | **Backend (`../CareOs/server`, not committed):** `PATCH /api/care-circles/:circleId` (main + sub caretaker; partial update of group name and patient: name, DOB, gender, blood group, illnesses, allergies, emergency contact merged per field; lists trimmed + de-duplicated; future DOB rejected), `PATCH /api/care-circles/:circleId/members/:memberId` (main caretaker; role ∈ SUB_CARETAKER / FAMILY_MEMBER / CARE_RECEIVER / PAID_DOCTOR / PAID_CARETAKER; codes `CANNOT_MODIFY_SELF`, `CANNOT_MODIFY_MAIN_CARETAKER`, `MEMBER_NOT_FOUND`), `DELETE /api/care-circles/:circleId/members/:memberId` (main caretaker; soft remove → INACTIVE). Invite-accept now reactivates a removed member instead of failing on the unique index. **Bug fixed:** `GET /api/care-circles` did not return `emergencyContact`, so the Emergency page / Simple Mode never showed a saved contact. Main-caretaker-only 403 message no longer says "manage invitations". API guide updated. 30 API checks pass (permissions, validation, re-invite). **App:** new **Patient details** screen (`circle/edit.tsx`: name, age, gender, blood group, illness chips, new allergy chips, emergency contact, group name; prefilled; only changes the birth date if the age was changed; keeps a relation typed on the web) — opened from More → Patient details and Emergency → "Add emergency contact / Change details" (caretakers only, `can.editPatient`). **Family** screen: main caretaker taps a member → sheet with role chips + "Save role" and "Remove from family" (confirm). Contact-name placeholder fixed on both patient forms. en + hi 978 keys each. Verified on emulator: add contact + allergy → Emergency page shows them with Call; role Helper → Family; remove member; Hindi. Lint, typecheck, Android bundle export pass. Note: strict refresh-token rotation logs the user out if the server rotates the token but the reply is lost (seen once while restarting the server) — consider a short grace window on the backend for weak networks. Throwaway test users `helper-*@example.com` were created in the dev DB (removed from the test circle). |
| 2026-12-16 | **M5 done (polish — app side)** | **Speed:** Noto Sans fonts cut to Latin + Hindi + symbols (3×615 KB → 3×212 KB, `assets/fonts/`, rebuild steps in its README); long lists (Tasks Upcoming/Done, Notes, Documents, Health alerts) draw 20 cards and a "Show more (N more)" button (`hooks/use-show-more.ts`, `ui/ShowMore`). **Big text:** checked at phone font 1.3× in English and Hindi — fixed patient card on Home (role badge under the name, name no longer breaks mid-word) and handover card header (time drops to its own line). **Offline (airplane mode + server unreachable):** app opens with the "No internet" banner and saved data. Fixed two bugs: buttons (Give, Mark done, Save…) spun forever offline because each save waited for a background refresh — saves now finish right away and show "Could not reach CareOS. Check your internet" (mutations `networkMode: 'always'`, refreshes not awaited); a screen never opened before now says "Not saved on this phone yet — opens by itself when internet is back" instead of loading forever. **Hindi review:** `docs/hindi-review.csv` (969 lines: English, Hindi now, OK?, Better Hindi, Notes) + `npm run hindi:export` / `npm run hindi:import` (import refuses lines that break `{{placeholders}}`). **APK setup:** `eas.json` (`preview` = installable APK, `production` = Play Store bundle), `app.config.js` stops an EAS build early if `EXPO_PUBLIC_API_URL` is missing or not `https://` (release Android blocks http). Expo packages updated to latest SDK 58 patches (expo 58.1.3, RN 0.88.2, expo-router 58.1.0 …). en + hi 981 keys each. expo-doctor 20/20, lint, typecheck, Android export pass; checked on emulator. **Still needs the user:** Hindi review by a native reader, test with 2–3 real users from a small town, an https backend + first `eas build` (needs their Expo account). Gaps: "+ Add" button on Medicines stacks icon over text in Hindi at large font (readable); offline saves are not queued (user retries when back online). |
| 2026-12-16 | **Backend small fixes (+ app error messages)** | **Backend (`../CareOs/server`, not committed):** (1) **"Give now" after a skip** — `PATCH …/medications/doses/:id` with a new `status` now records who and when (`administeredBy` = caller, `administeredAt` = now), going to TAKEN deducts stock once and clears the skip reason, going back from TAKEN restores stock (`stockDeducted` tracked). (2) **No more surprise logouts on weak networks** — refresh-token grace window: if the phone retries with its previous token within `REFRESH_REUSE_GRACE_SECONDS` (default 120, `0` = off) and the new token was never used, it gets that same new token; rotation is now atomic so two refreshes at once both succeed; theft detection still fires once the new token has been used, after the window, or for logged-out tokens. (3) **Error codes** — every validation 400 returns `code: "VALIDATION_ERROR"` + `field` (also Mongoose validation errors); last codeless 500 in auth middleware fixed. API guide + `server/.env.example` updated. 27 new API checks + the earlier 30 pass; test data cleaned up. **App:** form errors now say which detail to fix ("Please check the phone number / date / time / dose / reading…", en + hi) instead of only "check the details" (`api/errors.ts` `FIELD_MESSAGES`). en + hi 993 keys each; lint + typecheck pass. |
| 2026-12-16 | Security + code saved | JWT secrets and MongoDB password rotated (old ones leaked in the public repo no longer work); `server/.env` untracked. Backend features + fixes committed and pushed to `CareOs` main (3 commits). Mobile app, plan and Hindi sheet committed and pushed to `CareOS-App` main. Pushing needs the `mohankumar01012005` GitHub login (`Mohan-Bodhrik` has read-only access). |
| 2026-12-16 | Backend online (Vercel, dev) | Backend deployed to Vercel at **https://careos-api-one.vercel.app** (Mumbai, serverless; `server/api/index.js` + shared DB connection `src/config/db.js`; normal `npm start` unchanged so Azure later needs no rewrite). 12 settings copied from `server/.env` to Vercel production (secrets marked sensitive); `NODE_ENV=production`, `USE_MOCK_S3=true` (no real file storage yet), `MAX_DOCUMENT_FILE_SIZE_MB=4` (Vercel request limit 4.5 MB). Live check: health, login, patient list OK (~0.2–0.6 s). Atlas allows 0.0.0.0/0. `eas.json` preview build now points at this address. **Auto-deploy on:** every push to `CareOs` `main` goes live in ~1 min (Vercel project root = `server`); other branches get preview links. Manual: `cd CareOs/server && npx vercel@latest deploy --prod`. Plan: move to Azure for the real release. |
| 2026-12-16 | First tester APK + tappable invites + real document storage (live) | First APK built on EAS; user installed it and it works. **Invites:** web app deployed to Vercel at **https://careos-web-seven.vercel.app** (project `careos-web`, deployed by CLI from `CareOs/client`, not linked to GitHub; `/api` is proxied to careos-api so no CORS change). Invite page has "Open in CareOS app" on Android (EN + HI) and an optional "Get it" button (`VITE_APP_DOWNLOAD_URL`). Android App Links: `client/public/.well-known/assetlinks.json` (EAS signing key; add the Play signing key when on Play Store) + `app.config.js` adds the link filter from `EXPO_PUBLIC_WEB_URL` (set in `eas.json` preview). Tested on emulator with the first APK: link → web page → button → app shows the invite. Second APK (EAS build 7117bd22) tested on emulator: link opens the app directly, document upload + open from S3 work. (The "Get it" button now points to a newer APK, see the notifications row.) **Documents:** backend ready for a private S3 bucket (`S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY`, no guessed bucket name, `server/scripts/check-s3.js` tests upload / signed link / private / delete); clear codes `STORAGE_NOT_CONFIGURED`, `FILE_TOO_LARGE`; app limit now 4 MB to match Vercel, with friendly messages. Real bucket `careos-documents-mohan-2026` (Mumbai, private, SSE-S3) works: upload / signed link / private / delete pass through the full API. Uploads use SSE-S3 (AES-256) unless `KMS_KEY_ID` is set (before, KMS was always requested, which failed). **Live on Vercel** (bucket + keys set, `USE_MOCK_S3=false`), same checks pass online; documents saved while storage was mocked have no real file and must be uploaded again. |
| 2026-12-17 | **Forgot password built — backend live, emails on** | **Backend:** `POST /api/auth/forgot-password` (emails a 6-digit code, EN + HI; 15 min, max 1 per minute and 10 per day, 5 wrong tries; same answer whether or not the email has an account) and `POST /api/auth/reset-password` (new password, logs in here, logs out all other devices). Code stored only as a keyed hash (`PasswordReset` model). Old logins are deleted, not revoked, because a revoked token used again counts as theft and would end the new login too. Email over SMTP with `nodemailer` (`src/utils/email.util.js`: `SMTP_HOST/PORT/USER/PASS`, optional `EMAIL_FROM`); test settings with `node scripts/check-email.js`. New codes `RESET_CODE_INVALID`, `EMAIL_NOT_CONFIGURED`, `EMAIL_SEND_FAILED`. `test-password-reset.js`: 31 pass (fake mail server, temporary database). `test-auth.js` #15 fails with the default refresh grace window (expected since that feature); 17/17 with `REFRESH_REUSE_GRACE_SECONDS=0`. **App:** `forgot-password.tsx` (email → code + new password → logged in; send again after 60 s; "I already have a code" if the phone closed the app). **Web:** `/forgot-password` page + link on sign in. Tested on emulator (app EN + HI, web in Chrome) with a fake mail server. Email settings (Gmail app password) are on Vercel and the live backend sends codes. **Still to do:** web deploy, new APK. The same email setup can later send invites. |
| 2026-12-17 | **Notifications done — live, in the new APK, fully tested on a real phone** | **Medicine reminders** are scheduled on the phone (`features/notifications/reminders.ts`), so they ring without internet or Firebase: one per medicine time per patient, next 14 days, planned again when the app opens or medicines change; a dose already given or skipped does not ring. Exact-minute ringing needs Android's "Alarms & reminders" permission (without it Android can be up to 1 hour late), so a card on Home / Simple Mode / Notifications asks for it. On by default for caretakers, helpers and patients; Off switch on the Notifications screen. **Bell list** (`notifications.tsx`) with unread badge: task given to me, urgent note, abnormal reading, new member; tap opens the right screen and patient. **Backend** (`/api/notifications`, models `Notification` 30 days + `PushDevice`, `utils/notify.util.js`): saves the list entry and pushes through Expo in the phone's language; push text never has readings, note text or task titles. `test-notifications.js` 31/31; older suites still pass. Tested on the emulator with a native debug build (EN + HI): reminder rang at the exact minute with the app closed, cold-start tap, early dose, Off, logout, Simple Mode. **Firebase is set up** (`google-services.json` as EAS file variable `GOOGLE_SERVICES_JSON`, production environment only; FCM V1 key on EAS; the repo is public, so neither goes in git, and the root `.easignore` keeps both out of EAS uploads). **APK:** EAS build fbf74dc8 (versionCode 2) from the `production` profile, which now makes an installable APK; change `buildType` back to `app-bundle` for the Play Store. Tested on the user's real phone: "New family member" push + bell list, and an urgent note push with the app swiped away. The 6:00 PM medicine reminder also rang on the real phone. The website's "Get it" button points to this APK, which **Expo deletes on 2027-01-16**: update `VITE_APP_DOWNLOAD_URL` in Vercel (careos-web) and redeploy before then. Expo Go cannot create notification channels (its own bug); test notifications in a real build. Gaps: a medicine changed by someone else reaches this phone's reminders only when the app is next opened; bell list checks every 5 min when push is off. |
| 2026-12-18 | **Dose missed alert + duplicate dose fix** | **Duplicate doses (live):** two people tapping "Given" at the same moment could save two records, because MongoDB had refused the unique index; now one record per medicine, day and slot, and stock is counted correctly (`test-dose-race.js` 11/11). **Dose missed alert (live 2026-12-18):**  a private Vercel job every 15 minutes (`server/api/missed-doses.mjs`, `src/jobs/missedDoses.js`) tells family, caretakers and helpers (not the patient or doctor) once per medicine time when a dose is 1 to 4 hours late and not marked given or skipped. Wording is "not marked as given", because it may have been given. Quiet for weekly / alternate-day medicines (we do not store the day) and for families where nobody marked a dose in 7 days. `test-missed-doses.js` 25/25; older suites pass; bell entry checked on the emulator in Hindi. App versions up to versionCode 2 get the push (tap opens Medicines) but not the bell entry, because an unknown type would crash their Notifications screen; the new app ignores unknown types. Needs a new APK for the bell entry. Live check: schedule `missed-doses` active in production, a manual run succeeded ("0 alerts to 0 people"), its database index exists. Not yet seen: a real missed-dose push on a phone. |
| 2026-12-18 | **Invite emails (live 2026-12-18)** | When the main caretaker creates an invite (app or website), the backend also emails the invite link to that address, in English + Hindi: who invited them, for which family, as what (Family / Helper / Doctor / Second caretaker), a big "Join / जुड़ें" button, until when it works, "only with this email". Link = `WEB_APP_URL` + `/invite/<token>` (new backend setting; https only, or localhost for testing), same page as WhatsApp links. Never blocks the invite: if email is not set up, fails, or the circle already sent 20 invite emails that day, the invite is still created and the response says why (`emailSent`, `emailStatus` = SENT / NOT_CONFIGURED / FAILED / LIMIT). Names are escaped; the address is not written to logs. `test-invitation-email.js` 21/21 (fake mail server, temporary database); invitations 25, permissions 22, care circles 21 pass. **App:** button "Send invite"; when emailed, says "We emailed the invite to …" and WhatsApp / Copy stay as extra options (share sheet no longer opens by itself); older servers and failed emails keep the old flow. Needs the next APK. **Website:** invite form says "Invitation emailed to …". Typecheck, lint, web build pass. **Live:** `WEB_APP_URL` set on Vercel, website + backend deployed; real invite email received. App logo (96×96, served by the website at `/email-logo.png`) shown in the email header. **Problem:** Gmail puts these emails (and likely password codes) in Spam, and hides the logo there, because they come from a personal Gmail over SMTP with `vercel.app` links. **Decision (user, 2026-12-18):** keep Gmail for testing (testers add the sender to contacts / "never spam" filter); before real users, move to an own domain + email service (Amazon SES or Resend) with SPF, DKIM and DMARC. |
| 2026-12-18 | **Edit profile, hand over main caretaker, delete account (backend live 2026-12-18; app needs next APK)** | **Backend:** `PATCH /api/auth/me` (name, phone; nothing else can be changed), `POST /api/care-circles/:id/members/:memberId/make-main` (main caretaker hands over; they become Second caretaker; not to the patient's phone; one transaction), `DELETE /api/auth/me` with password. Delete rules (user's decision 2026-12-18): a main caretaker whose family has other members must hand over first (`HAND_OVER_FIRST` lists the families); families where the user is alone are deleted with all records and document files; in shared families the user leaves and their records stay, shown as "Deleted user"; logins, push phones, reset codes and their alerts are deleted; name / email / phone wiped (`accountStatus: deleted`), the email can register again. Names copied into other people's alerts stay until those expire (30 days). Missed-dose alert no longer repeats the dose ("Metformin 500mg 500mg"). `test-account.js` 39/39; auth 17, care circles 21, permissions 22, invites 25, password reset 31, invite email 22, missed doses 25 pass. **Missed-dose alert seen live:** created 9:05 AM for the test patient (2 family members); push received on the real phone. **App:** Profile screen now edits name + phone (Save, "Saved ✓"; email fixed) and has "Delete my account" (what happens, password, confirm; "hand over first" view with a button to that family); Family member sheet has "Make main caretaker" (confirm). Tested on the emulator against a local backend: save phone, hand-over-first view, hand over, delete (shared and alone, checked in the database). Fixed while testing: after deleting, the app showed a blank screen (now goes to the start screen like Log out). en + hi; lint + typecheck pass. Needs the next APK. |
| 2026-12-18 | **"Already given" message + APK 3 (built)** | When two people mark the same dose at once, the second now sees "Someone already marked this medicine. The list now shows who did." (EN + HI, Medicines tab, Home and Simple Mode; server code `DOSE_ALREADY_LOGGED`). Expo packages updated to the latest SDK 58 patches (expo 58.1.4, expo-router 58.1.1, @expo/ui 58.2.0, react-native-worklets 0.13.3); `node_modules` reinstalled clean (OneDrive had left broken link files in it). expo-doctor 20/20, typecheck, lint, Android bundle pass. EAS build 2c7643a0 (versionCode 3, production profile, APK, 104 MB) finished: https://expo.dev/artifacts/eas/bqlMXRM2nQzNYpoyBtdpiI7jYSNHB5Z1EGigXUTuj9g.apk — Expo deletes it on 2027-01-17. Tested on the user's real phone (profile edit and the rest work). "Get it" button points to APK 3. |
| 2026-12-18 | **Helper Home "My duty today" (built, not in an APK yet)** | Paid helpers (`PAID_CARETAKER`) now open to their own Home (`components/home/HelperHome.tsx`; `(tabs)/home.tsx` picks it by role; everyone else keeps the caretaker Home): "My duty today" + greeting, patient card, notifications card, fresh health alert, **Medicines to give** (every dose left today, "Give now" orange / "At 10:30 PM" grey, big one-tap "Give ✓" for each, up to 4 + See all), **My work today** (only tasks given to me or to Anyone, due ones first, big "Mark done" for each, up to 4 + See all), quick actions Add Note / BP / Sugar / **Call <main or second caretaker>** (phone dialer), latest handover note. No backend change. en + hi. Tested on the emulator against a local backend as a helper (EN + HI): give, mark done, other people's tasks hidden, call opens the dialer. Lint + typecheck pass. Needs the next APK. |
