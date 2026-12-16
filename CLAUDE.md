# CareOS-App

Mobile app for CareOS (family caregiving coordination for all of India — metro, small towns, villages).

- Full product + build plan, current status and progress log: @MOBILE_PLAN.md
- Mobile app code: `CareOS-Mobile/` (Expo SDK 58, Expo Router). Follow `CareOS-Mobile/AGENTS.md`.
- Backend + web live in a separate repo: `../CareOs` (`server/`, `client/`). API reference: `../CareOs/docs/MOBILE_BACKEND_INTEGRATION_GUIDE.md`.

## Working rules
- Simple UI for low-literacy and regional-language users: i18n for every string (en + hi), big touch targets, icon + text + colour, minimal typing.
- Must run well on low-end Android and slow networks.
- After finishing a sprint or major feature, update the Progress log in `MOBILE_PLAN.md`.
- At the end of every sprint (M0, M1, …) tell the user, in simple terms: what was done, step-by-step how to test it, and any credentials/env values they need to add (with guidance on where to get them). Never ask for secrets in chat — guide the user to put them in `.env` themselves.
