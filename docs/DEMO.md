# QudsPath Demo Script

## Problem

Visitors to Jerusalem often need a practical guide that respects time, budget, accessibility needs, local context, and meaningful cultural discovery.

## Solution

QudsPath creates a deterministic personal day journey from stored place and route data, guides the visitor stop by stop, rewards progress with a Jerusalem Passport, and gives maintainers admin tools to improve data quality.

## Live Demo Flow

1. Open `http://127.0.0.1:5173/`.
2. Show the desktop Home page and the API-ready indicator.
3. Open **Explore** and filter published places.
4. Open one place detail page and point out Demo/unknown values and source/content areas.
5. Open **Plan Journey**, keep the default date, interests, and pace.
6. Click **Generate preview**.
7. Review Journey Results: stops, estimates, warnings, and the map placeholder.
8. Click **Save journey**.
9. In **My Journeys**, open the saved journey.
10. Click **Start Journey**.
11. In **Guide Mode**, mark the current stop visited.
12. Skip or advance one stop.
13. Click **Complete journey**.
14. Open **Jerusalem Passport** and show stamps, challenges, and local impact.
15. Open **Admin** and show overview, places, create/edit, content, sources, and quality sections.
16. Open **Sign In** or **Profile** and state clearly: AUTH UI READY - BACKEND AUTH PENDING.

## Admin/Data Flow

- Read-only admin summary, quality, place list, and route list are available for demo.
- If `ADMIN_API_TOKEN` is set in `server/.env`, enter that token in the Admin view before create/update/publish/archive actions.
- Create a place with category, interests, accessibility notes, local impact category, and guide story.
- Publish it, then confirm it appears through public place/journey data.

## Passport Value

The Passport gives visitors a light reward loop:

- place visit stamps
- journey completion stamps
- culture/history/food/market/walking/accessibility themed stamps
- challenge progress
- local impact score and message

## Backup Plan

If MongoDB Atlas or internet access is slow:

1. Run `npm.cmd run db:temporary` in a separate terminal.
2. Put the printed local MongoDB URI into `server/.env`.
3. Run `npm.cmd run db:seed`.
4. Run `npm.cmd run dev`.

If the browser demo is interrupted, the API smoke path can still show readiness:

```sh
curl.exe http://127.0.0.1:3001/api/health
curl.exe http://127.0.0.1:3001/api/admin/summary
```

## Known Limitations

- Demo data is synthetic and marked as demo data.
- No authentication yet; admin write protection is token-based only.
- Auth/profile screens are UI-only.
- Saved Places are browser-local only.
- Exact Figma node matching is pending accessible Figma context; the current desktop UI follows the provided visual language.
- No GPS, maps, payments, AI generation, or external API calls.
- Local impact is an educational estimate, not verified economic spend.
