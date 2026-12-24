# Website-to-mobile feature checklist

The mobile app keeps Firebase records and website routes unchanged. Native routes are under `app/`; `/web/*` opens the existing PROCLASS NEXUS website in the system browser and may require a separate website sign-in.

## Student

- [x] Home progress, courses, course details, community course enrollment, and lessons (`/(tabs)`, `/course/[id]`)
- [x] AI tutor, with exam-time lock (`/(tabs)/ai`)
- [x] Topic practice, model tests, and premium exams (`/(tabs)/practice`; full paid/model-test flow opens `/practice` or `/premium-exams` in the browser)
- [x] Quiz library and learning-work submission (`/web/study`, `/web/upload`)
- [x] Programming challenges and editor (`/web/programming`)
- [x] Competitions and Firebase participant registration (`/competitions`)
- [x] Community chat channels (`/chat`)
- [x] Wallet, withdrawal requests, and account profile (`/account`)
- [x] Membership request and status (`/membership`)
- [x] Gift inbox; verified rewarded-ad claims open `/gifts` on the website (`/gifts`)
- [x] Student leaderboard and community rankings (`/leaderboard`)
- [x] Notification inbox and read state (`/notifications`)
- [x] Profile editing and account security (`/web/settings`)
- [x] Public student profiles from leaderboard rows (`/profile/[uid]`)

## Teacher and community accounts

- [x] Role-specific home and community application (`/(tabs)`, `/community`)
- [x] Owner student and earnings overview (`/community`)
- [x] Full course creation, payment, and revenue management (`/web/community`)
- [x] Student-only routes deny teacher and community accounts

## Administrators

- [x] Admin route checks Firebase profile role before showing tools (`/admin`)
- [x] Basic and super-admin sections reflect website role limits
- [x] Full administration tools open the existing `/admin` website, which rechecks the role

## Visual and safety checks

- [x] PROCLASS NEXUS branding, Inter typography, and dark theme tokens match the app identity
- [x] Existing Realtime Database collections and API contracts are reused
- [x] No website code or Firebase records were migrated, reset, or bulk-overwritten
- [x] Mobile typecheck, destination resolution, role gating, and phone-sized rendering verified
