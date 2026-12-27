# planimo Sprint 0 starter
Prerequisites: Node 22, npm, Docker, Supabase CLI, Expo-compatible device/build.

1. `npm ci` then `cd apps/mobile && npx expo install --fix` and return to root.
2. Run `supabase start`, `supabase db reset` from root. Reset only local data.
3. Copy `apps/mobile/.env.example` to `.env` in that directory. Use local Supabase URL and publishable/anon key. On physical devices use reachable LAN IP rather than localhost.
4. Configure Supabase email OTP template to include `{{ .Token }}`; local email inbox URL is printed by CLI.
5. `npm run start -w @parentos/mobile`; test on device. `npm run typecheck`, `npm test`, `supabase test db`.

Use synthetic test data only. Do not use production until privacy, deletion, RLS and device tests pass. Current UI is a minimal onboarding prototype, not the final tab shell.

## Hosted development
The foundation migration was applied via the SQL Editor. Reconcile migration history before using db push. Never reset the hosted database. Keep the client URL and publishable key in apps/mobile/.env only. CI uses an isolated local database.

## Mobile release commands

Planimo's Expo project root is `apps/mobile`. Its package entry is
`expo-router/entry`, which loads the routes in `apps/mobile/app`.
Run EAS from that directory. From the repository root, use the workspace
wrapper with an installed EAS CLI, for example
`npm run eas:mobile -- build --platform ios --profile production`.
The wrapper keeps the repository workspace and lockfile available while
selecting the mobile project's Expo config and EAS profile.
