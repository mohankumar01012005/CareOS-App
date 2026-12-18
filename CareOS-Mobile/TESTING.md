# Testing CareOS Mobile

Two kinds of automatic tests. Run both before every APK.

| | What it checks | Tool | Time | Needs |
|---|---|---|---|---|
| **Logic tests** | Rules and calculations: who may do what, normal / high / critical readings, medicines still due, running-low warning, "medicines taken %", error messages, Hindi has every English text with the same `{{placeholders}}` | Jest (`jest-expo`) | ~5 s | Nothing |
| **Screen tests** | The real app on an Android emulator: login mistakes + log out, Home for main caretaker / helper / doctor, family cannot add medicines, give / undo / skip / give now, refill stock, add a medicine, mark work done, open a trend | Maestro | ~9 min | Emulator, Metro, local test server |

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
   `http://localhost:5000`).
3. **Tests**:
   ```bash
   npm run e2e                                  # all flows
   maestro test .maestro/helper-home.yaml       # one flow
   ```

Every flow first resets the test data (`POST http://127.0.0.1:5001/reset`, this PC only) and opens the
app fresh in Expo Go, so flows never depend on each other. Test accounts (password `Test1234`):
`asha@e2e.test` (main caretaker), `meena@e2e.test` (helper), `doctor@e2e.test` (doctor),
`ravi@e2e.test` (family). Failure screenshots: `~/.maestro/tests/<date>/`.

### Writing a new flow

- One file per user story in `.maestro/`, starting with `- runFlow: subflows/open-app.yaml` and
  `subflows/login.yaml` (pass `EMAIL`).
- Find things by the text the user sees (English). Use `scrollUntilVisible` before checking something
  lower on the screen.
- Do not tap the top-right corner: Expo Go's floating Tools button sits there.
- Add new test data in `seed()` in `scripts/e2e-server.js`.

### Later

Run the screen tests in the cloud on every pull request with EAS Workflows (`type: maestro`) and an
`e2e-test` build profile pointing at a test backend. See https://docs.expo.dev/eas/workflows/examples/e2e-tests/.
