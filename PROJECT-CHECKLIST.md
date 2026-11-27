# Acceptance checklist, SoftArt Academy Day 6-9

## Day 6
- [ ] Docker Compose services running
- [ ] Login with seeded roles owner/backend/frontend/pm/qa/designer
- [ ] User name and role from Laravel API shown in Next.js dashboard

## Day 7
- [ ] Categories and roles many-to-many
- [ ] Create/edit/delete AI tools, authenticated
- [ ] Validation, URL validation, proper authorization
- [ ] New tools must start as `pending`

## Day 8
- [ ] Dashboard, catalog, add tool, profile
- [ ] Responsive mobile navigation and readable UI
- [ ] Filters by category, role, status

## Day 9
- [ ] Activate Google Authenticator with one-time setup key
- [ ] Verify TOTP at login and one-time recovery code
- [ ] Owner + active 2FA required for admin
- [ ] Approve/reject pending proposals and filter admin tool list
- [ ] Cache approved tool count and categories in Redis
- [ ] Audit log shows actor/action/tool/time

## Verification
- [x] PHP syntax check (48 files)
- [x] TS/TSX syntax check (12 files)
- [x] YAML parse of Docker Compose
- [x] TOTP algorithm checked against RFC 6238 test vector
- [ ] Docker build on Windows
- [ ] Laravel Feature/Unit tests run
- [ ] Next.js build and browser E2E walkthrough

Don't claim runtime checkboxes passed until actual execution on the user's Windows machine.
