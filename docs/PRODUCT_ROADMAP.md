# SurfClean Tunisia product roadmap

## Repository findings

This roadmap is based on the existing React/TypeScript client, Express API, MySQL schema, migrations, and tests. The repository already provides cookie based authentication, French and Arabic translations, session create/list/detail/edit/delete operations with ownership checks, CSV export, beach name slugs, public filtered statistics, and pending/published/rejected observation comments. The account page currently displays account information and supports verified account deletion, but it does not edit the profile or change a password.

The `Spot` schema contains a name, address, and slug. It has no verified coordinates or governorate/region field, so the beach explorer will use a searchable list and activity backed details. There is no configured email delivery integration, so password reset delivery cannot truthfully be enabled in this environment. The user table has no role column; administrator access requires a safe additive migration and an out-of-band database owner bootstrap.

The working tree already contained user changes to the homepage, activity empty state, translations, theme, and Brandak assets before this work began. Those changes are preserved. No additional Brandak assets are part of this roadmap phase.

## Prioritized features

| Feature and status | User problem and benefit | Frontend changes | Backend changes | Database impact | Security considerations | Priority |
| --- | --- | --- | --- | --- | --- | --- |
| Personal activity management — already implemented; improve filters and date usability | Contributors need to find and correct their own records | Add date/beach filters and retain responsive pagination and confirmation states | Validate filters and preserve owner-scoped CRUD | None | Every read/update/delete stays scoped to the authenticated email | P1 |
| Profile and account management — partial | People need to correct their name and rotate a compromised password | Editable profile and password forms on account page | Authenticated profile/password endpoints; verify current password and hash replacements | None | Never return a password hash; condition password update on the verified old hash | P1 |
| Data quality — partial | Invalid dates, duplicate beach records, and concurrent submissions can lose or reject valid input | Keep client validation aligned with server rules; support overnight sessions | Unicode-aware normalization, race-safe spot resolution, robust filters and error states | No destructive changes | Parameterized queries and unique slug constraint remain authoritative | P1 |
| Personal dashboard — missing | Contributors cannot see the reach or consistency of their work | Personal dashboard with totals, recent sessions, visited beaches, and milestones | Owner-scoped real-data summary endpoint | Achievement progress table | Derive identity from the session; never accept a user email from the browser | P1 |
| Beaches explorer — missing | Visitors cannot discover known beaches or compare recorded observations | Searchable beach list and detail view with available activity metrics | Search/detail endpoints using existing records | No coordinates/region invented; no schema change | Public aggregate output excludes user identifiers | P2 |
| Environmental analytics — partial | Existing charts do not summarize all recorded attendance and pollution dimensions | Reuse filtered charts and add observation-focused views where useful | Reuse indexed/filtered activity and product aggregates | None | Public data stays aggregate and comments remain moderated | P2 |
| Achievements — missing | Contributors lack clear feedback about meaningful participation | Display locked/unlocked milestones and exact criteria on dashboard | Recompute real progress after session mutations; return stable milestone definitions | Additive `UserAchievement` table with unique user/key pair | Award at most once; delete dependent progress with account deletion | P2 |
| Administrator dashboard — missing | Operators cannot inspect data quality or review queued comments | Protected dashboard for overview, user list, activities, and comment review | Role check on every admin route; paginated queries; audit role and moderation actions | Additive user role, admin audit table | Role comes from the database, never request input; avoid exposing hashes/tokens; bootstrap by DB owner | P2 |
| Password recovery — unavailable pending provider | Locked out users need a safe recovery path | Add a recovery flow only after a delivery provider is configured | Expiring single-use reset tokens and generic request response depend on provider integration | Token table only when provider exists | No account enumeration and never claim delivery on failure | Deferred |
| UX and accessibility — ongoing | Users need consistent responsive, bilingual, accessible flows | Reuse layouts, French LTR/Arabic RTL, loading/error/empty states | Consistent API error contracts | None | Treat user comments as text, not HTML | P1 |

## Implementation order

1. Preserve existing activity CRUD and close its filtering, Unicode-name, and concurrent spot creation gaps.
2. Add profile editing and secure password change to the current account area.
3. Add owner-scoped dashboard and persisted milestones as an additive migration.
4. Add the searchable beach list and activity-backed detail metrics; use list-only exploration until verified coordinates exist.
5. Expand analytics with existing recorded boat and pollution data, retaining date and beach filters.
6. Add database-backed administrator roles, a database-owner bootstrap procedure, protected APIs, and audit records.
7. Run the existing and new automated suites, lint, formatting checks, and production build; document actual outcomes in the implementation report.

## Migration and provisioning notes

Migrations must be additive and idempotent. Existing records receive the ordinary `user` role, and achievement rows are created only from actual user activity. The first administrator must be promoted by a trusted database owner after migration with `UPDATE User SET us_role = 'admin' WHERE us_email = ...`; the protected API never grants privileges based on an email supplied by a user or an unverified environment allowlist.

Password recovery remains disabled until an email provider is configured. This avoids returning a misleading delivery-success response or storing reset tokens that cannot reach their intended account owner.
