# First family setup

Parents need to resume setup without entering school or identity information.
After email verification, read only visible families and child aliases. Offer
a default editable family name and require explicit grade selection. Create
the family and child atomically. Keep each session's forms isolated by user ID.
These changes aim to reduce abandoned setups and duplicate records.

Proposed pilot measures are median time from verification to visible profile,
completion rate and duplicate family count. No analytics or child identifiers
are sent. Test with synthetic profiles only. Verify invalid codes, retry after
a network failure, duplicate submission, sign-out and account switching.
CI generates a local test code and verifies the API flow. Real mail delivery,
keyboard layout and persistence after reopening require a device test.

## Hosted email decision
The hosted default template sends a link. Use PKCE with the exact redirect
`parentos://auth/confirm` in installed native builds, opened on the requesting
device. Expo Go cannot own this scheme. Numeric verification remains an option
for templates containing a token. Do not log callback parameters.
