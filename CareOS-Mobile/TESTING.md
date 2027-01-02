# Testing CareOS Mobile

Two kinds of automatic tests. Run both before every APK.

| | What it checks | Tool | Time | Needs |
|---|---|---|---|---|
| **Logic tests** | Rules and calculations: who may do what, normal / high / critical readings, medicines still due, running-low warning, "medicines taken %", error messages, Hindi has every English text with the same `{{placeholders}}` | Jest (`jest-expo`) | ~5 s | Nothing |
| **Screen tests** | The real app on an Android emulator: login mistakes + log out, Home for main caretaker / helper / doctor, family cannot add medicines, give / undo / skip / give now, refill stock, add a medicine, tasks (search, done + undo, add, delete), notes (seen, add with chips, urgent filter), messages (to everyone, private, unread number, answer), the patient alone at a hospital (own Home, details, new medicine, visit; the caretaker is told), Simple Mode (turned on by the patient or a caretaker, hold to exit), editing a note, Terms & Privacy (before sign-up, from More, from Simple Mode), create account (agreement saved), account from an invite, saving without internet and sending later, changing normal ranges, phone login with an SMS code, photo and voice in notes, dark mode, charts, profile photo, drawings, care summary (PDF and message), search, last active, weekly email and reminder sound, medicine photos, medicines to buy (list, message to the chemist, bought), doctor visit (plan, pack, ask, result with a prescription photo, next visit; what the patient and the helper see), recording readings (normal, critical, wrong number) and symptoms, adding a patient, forgot password, family (invite, change role, remove, hand over), changing and stopping a medicine, documents (save, open, change, delete), Emergency page, emergency QR card (make, new code, turn off; only for the patient) | Maestro | ~2 hours | Emulator, Metro, local test server |
| **Native screen tests** | What Expo Go does not have: home screen widgets, reminder sounds and the buttons on a reminder | Maestro (`.maestro/native`) | ~8 min | The same, plus a debug build of CareOS on the emulator |

GitHub runs typecheck, lint and the logic tests on every push (`.github/workflows/mobile-checks.yml`).

## Logic tests

```bash
npm test              # run once
npm run test:watch    # re-run on every save
```

Tests live in `src/__tests__/*.test.ts`. Keep logic that needs testing in plain files (no screens, no
network, no phone storage) so it can be tested on a computer, like `utils/age.ts`.

## Screen tests (Maestro)

Install once: Java 17+ and the [Maestro CLI](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli).

Three terminals, from `CareOS-Mobile`:

1. **Test server** (own throwaway database `careos_e2e`, never the real one; deleted on Ctrl+C):
   ```bash
   npm run e2e:server
   ```
   Wait for `READY`. Needs the backend at `../../CareOs/server` with its `.env`.
2. **Emulator + Metro**: start the emulator, then `npm run emulator` (the app's `.env` must point to
   `http://localhost:5000`). While Metro runs, an emulator that starts again gets its link to port 5000
   by itself (`metro.config.js`, `scripts/emulator-link.js`); a link that points elsewhere is left alone.
3. **Tests**:
   ```bash
   npm run e2e                                  # all flows
   maestro test .maestro/helper-home.yaml       # one flow
   ```

Every flow first resets the test data (`POST http://127.0.0.1:5001/reset`, this PC only) and opens the
app fresh in Expo Go, so flows never depend on each other. Test accounts (password `Test1234`):
`asha@e2e.test` (main caretaker), `meena@e2e.test` (helper), `doctor@e2e.test` (doctor),
`ravi@e2e.test` (family), `papa@e2e.test` (the patient). Failure screenshots: `~/.maestro/tests/<date>/`.

Texts (SMS) are never sent by the test server: the last one can be read at `GET http://127.0.0.1:5001/sms`.
Emails go to a small mail server inside the test server (port 5002) and no further: who got the last one, and the
password code in it, is at `GET http://127.0.0.1:5001/mail`.

The test server prints requests that took over 5 seconds, failed or were cancelled, and lost database connections. If a flow fails once, look there first: it may have been the internet connection.

### Native screen tests

Widgets, notification channels and notification buttons are not in Expo Go, so these flows use the real app:

```bash
npm run e2e:native -- widgets
npm run e2e:native -- reminder
```

They delete CareOS's data on the emulator first. The debug build has to be made again only when `app.json`, an
Expo package, the icon, the splash or a sound changes. On this PC:

- The project's path is too long for Android's C++ build, so build from a copy with a short path (`C:\cb`:
  `package.json`, `node_modules`, `src`, `assets`, `plugins`, `app.json`, `app.config.js`, `tsconfig.json`, `.env`). Never run
  `expo prebuild` in the project itself: it adds an `android` folder.
- `npx expo prebuild --platform android --no-install`, write `sdk.dir` in `android/local.properties`, then
  `gradlew.bat :app:assembleDebug -PreactNativeArchitectures=x86_64 --max-workers=2` (more workers run out of memory).
- If an APK from EAS is on the emulator, remove it first (`adb -s emulator-5556 uninstall com.careos.app`): its build
  number is higher, so Android refuses the debug build.
- `adb -s emulator-5556 install -r android/app/build/outputs/apk/debug/app-debug.apk`, and Metro from the same copy with
  `npx expo start --localhost`.
- If the emulator is slow after the laptop slept, restart it: Maestro cannot start on an overloaded emulator.

## Audio and video calls

Calls do not exist in Expo Go; they need CareOS Dev (`ANDROID_SERIAL=emulator-5554 npm run phone:build`). The call
server can run on this PC: download `livekit-server` for Windows from https://github.com/livekit/livekit/releases.

```bash
livekit-server --dev --bind 0.0.0.0 --node-ip <address of this PC>
E2E_PORT=5010 E2E_PUSH=emulator-5554 E2E_LIVEKIT_URL=ws://<address of this PC>:7880 npm run e2e:server
adb -s emulator-5554 reverse tcp:5000 tcp:5010      # afterwards back: reverse tcp:5000 tcp:5000
```

With `E2E_LIVEKIT_URL=real` the calls go over the real LiveKit project of the backend's `.env` instead (needs internet, uses its minutes).

`E2E_PUSH` hands every push to CareOS Dev on that emulator like Firebase does, so it also rings while the app is closed.
Expo does not accept real pushes for CareOS Dev. The way over Expo and Google can only be tried with a normal APK.

### If the laptop crashes during screen tests

On 2026-12-18 the laptop restarted by itself during a run (Windows error 0x116: the NVIDIA graphics driver
crashed; the emulator draws on that card). The virtual phone `careos_e2e` on this PC uses software graphics instead:

```bash
"$LOCALAPPDATA/Android/Sdk/emulator/emulator.exe" -avd careos_e2e -port 5556 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect
adb -s emulator-5556 reverse tcp:5000 tcp:5000
adb -s emulator-5556 reverse tcp:8081 tcp:8081
npx expo start --localhost
maestro --device emulator-5556 test .maestro
```

(Remove `-no-window` to watch it.)

### Writing a new flow

- One file per user story in `.maestro/`, starting with `- runFlow: subflows/open-app.yaml` and
  `subflows/login.yaml` (pass `EMAIL`).
- Find things by the text the user sees (English). Use `scrollUntilVisible` before checking something
  lower on the screen.
- A text can match twice: a digit in a box above and on the number pad, or a name still in the edit form. Wait for
  the next page's title first.
- Do not tap the top-right corner: Expo Go's floating Tools button sits there.
- Add new test data in `seed()` in `scripts/e2e-server.js`.

## Website and server tests

```bash
cd ../../CareOs/client && npm test           # website: readings, ranges, notifications, phone numbers
cd ../../CareOs/server && node test-phone-login.js
```

Server tests that make their own throwaway database and need only `server/.env`: `test-account`, `test-dose-race`,
`test-invitation-email`, `test-missed-doses`, `test-normal-ranges`, `test-note-edit`, `test-notifications`,
`test-password-reset`, `test-phone-entries`, `test-phone-login`, `test-note-files`, `test-profile-photo`,
`test-search`, `test-last-active`, `test-weekly-email`. Run them one at a time: some use the same port.
The older tests (`test-auth`, `test-care-tasks`, …) use the database in `MONGO_URI`, so never run them against the real one.

### Later

Run the screen tests in the cloud on every pull request with EAS Workflows (`type: maestro`) and an
`e2e-test` build profile pointing at a test backend. See https://docs.expo.dev/eas/workflows/examples/e2e-tests/.

## Try the app on a phone with a USB cable (CareOS Dev)

A test app beside the installed CareOS, with everything Expo Go does not have (chat notifications, SOS alarm, widgets).
It uses the backend and the code of this PC; changes show at once.

1. Phone: turn on USB debugging (Developer options), connect the cable, tap Allow.
2. Once: `npm run phone:build` (about 10 minutes). Again only when native code, `app.json` or a package changes.
3. Every time: start the backend (`npm start` in `../../CareOs/server`), then `npm run phone`. Also after unplugging the cable.

Log in with Google and links: the phone may ask which app to use; choose CareOS Dev.

## Build the APK on this PC

No limit on the number of builds, and the APK is the same as Expo's (same code, settings and signing key). Updates with
`npm run update:app` still reach it.

**Once: get the signing key.** It is stored at Expo. Whoever has it can make fake CareOS updates, so never put it in git,
OneDrive, chat or email. In PowerShell:

```
cd C:\cb
$env:EAS_NO_VCS=1
npx eas-cli@latest credentials --platform android
```

Choose `production`, then `credentials.json: Upload/Download credentials between EAS servers and your local json`, then
`Download credentials from EAS to credentials.json`. This makes `C:\cb\credentials.json` and the key file beside it.

**Every time:** `npm run build:apk` in `CareOS-Mobile`. The APK is in `C:\cb\apk`. The script raises the build number,
checks version, key and update channel, and refuses a wrong APK. `npm run build:apk -- --trial` only tries the build.

Afterwards point the website's "Get it" button to the new APK. It needs a public link, which Expo no longer gives you.
