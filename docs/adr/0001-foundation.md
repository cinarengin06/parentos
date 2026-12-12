# ADR-001 Foundation (proposed)
- Modular monolith, Expo Router, Supabase, family-scoped RLS; no microservices.
- Critical writes via transactional RPC; client has read-only grants. No service key in app.
- Email OTP and SecureStore; configure email template with token. Children have no auth accounts.
- Initial onboarding permits one active family per user; schema permits future multi-family memberships. Invitations deferred.
- AI mock only; provider abstraction is a minimal placeholder, structured validation deferred.
- Separate staging and production projects; no real child data in development.
- Expo SDK 54 selected as provisional baseline; dependency compatibility not verified offline.
- Privacy consent, account deletion, invitation and native sharing are release blockers, not implemented here.
