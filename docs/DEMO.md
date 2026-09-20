# QudsPath Demo

## Prerequisites

- MongoDB is running and `server/.env` has `MONGODB_URI`.
- Run the normal catalog seed first if the database is empty:

```bash
npm run db:seed
```

## Seed

```bash
npm run seed:demo
```

The seed refuses `NODE_ENV=production`, creates or resets only the demo guide/traveler plus demo guide routes/sessions, and leaves unrelated users alone.

## Run

```bash
npm run dev
```

Guide: `guide@qudspath.demo` / `GuideDemo123!`

Traveler: `traveler@qudspath.demo` / `TravelerDemo123!`

## Demo Flow

1. Guest or traveler: Home -> Guided Journeys -> open `Old City Heritage Walk`.
2. Guide: Profile login -> Guide -> Routes. Show the published public and private routes.
3. Guide: Guide -> Sessions -> open the scheduled public session. Show session code, share link, and QR.
4. Traveler: open the public session or join with the code. Sign in if prompted. Show waiting state.
5. Guide: Start Session. Traveler updates to live after polling.
6. Guide: Next Stop. Traveler updates to the next current stop.
7. Guide: End Session. Traveler sees completed state.

Private session stays out of public discovery and is joinable only by code/link.

## Reset

Run `npm run seed:demo` again before presenting. It resets demo routes and sessions to scheduled, clears demo auth sessions, and does not auto-join the traveler.

## Geometry

Demo route geometry is a deterministic LineString through existing published Place coordinates (`demo-seed-place-line`). It is seed-only fallback geometry for reliable demos and does not change production route publishing validation.
