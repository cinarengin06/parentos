# ParentOS Sprint 0 starter
Prerequisites: Node 22, npm, Docker, Supabase CLI, Expo-compatible device/build.

1. `npm install` then `cd apps/mobile && npx expo install --fix` and return to root.
2. Run `supabase init` (if no config exists), `supabase start`, `supabase db reset` from root. Reset only local data.
3. Copy `apps/mobile/.env.example` to `.env` in that directory. Use local Supabase URL and publishable/anon key. On physical devices use reachable LAN IP rather than localhost.
4. Configure Supabase email OTP template to include `{{ .Token }}`; local email inbox URL is printed by CLI.
5. `npm run start -w @parentos/mobile`; test on device. `npm run typecheck`, `npm test`, `supabase test db`.

No remote, deployment, real AI, or real child data. Do not use production until privacy, deletion, RLS and device tests pass. CI dependency lockfile must be generated after installation. Current UI is a minimal onboarding prototype, not the final tab shell.
