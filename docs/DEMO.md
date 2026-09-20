# QudsPath Demo Environment

This is the repeatable local demo seed for the guided-tour flow. It is disabled when `NODE_ENV=production`.

## Setup

1. Start MongoDB and configure the normal server environment.
2. Run the catalog seed once:

```powershell
npm.cmd run db:seed
```

3. Create or reset the guided demo data:

```powershell
npm.cmd run seed:demo
```

The command only upserts the two demo users, their two guide routes, and their sessions. It does not delete unrelated users, journeys, places, or feed data. Re-running it resets only those demo-owned routes and sessions and is safe for local rehearsals.

## Accounts

- Guide: `guide@qudspath.demo` / `GuideDemo123!`
- Traveler: `traveler@qudspath.demo` / `TravelerDemo123!`

Override credentials with `DEMO_GUIDE_EMAIL`, `DEMO_GUIDE_PASSWORD`, `DEMO_USER_EMAIL`, and `DEMO_USER_PASSWORD` when needed.

The guide is verified and owns:

- public `Old City Heritage Walk` with five stops
- private `Hidden Jerusalem Walk` with four stops

Both sessions are `scheduled`, have no permanent live state, and use deterministic local geometry (`demo-deterministic-fallback`) so a missing ORS key cannot break the demo.

## Smoke path

Log in as the guide, open Guide Mode, inspect both routes, confirm the public/private visibility and scheduled sessions, then log in as the traveler and confirm the normal traveler surfaces remain available.

The current repository exposes guide-owned route/session management. Public participant discovery/join UI is not present in this checkout; it should be treated as a separate follow-up rather than inferred from the seed output.

## First admin

Create or promote the first admin without putting credentials in Git:

```powershell
$env:ADMIN_EMAIL = 'admin@example.com'
$env:ADMIN_PASSWORD = 'use-a-local-secret-with-8-or-more-characters'
$env:ADMIN_NAME = 'QudsPath Admin'
npm.cmd run admin:create
Remove-Item Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD, Env:ADMIN_NAME
```

The Events admin endpoints use the authenticated account role on the server. A browser-only role change or a non-admin cookie receives `403`.
