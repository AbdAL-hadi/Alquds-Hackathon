# Real Old City Demo Dataset

The seed command upserts the separate `real-v1` dataset alongside the original `demo-v1` fixture. The real records are published, source-backed, bilingual, and contain no image, video, or other media fields.

The five ordered stops are:

- Damascus Gate / Bab al-Amud: `[35.23035, 31.78168]`
- Souq al-Qattanin / Cotton Merchants’ Market: `[35.23380, 31.77799]`
- Al-Aqsa Mosque / Al-Haram al-Sharif: `[35.23580, 31.77630]`
- Via Dolorosa: `[35.23150, 31.78080]`
- Church of the Holy Sepulchre: `[35.22960, 31.77840]`

Coordinates are stored as GeoJSON `[longitude, latitude]` and converted to Leaflet `[latitude, longitude]` at render time. `GET /api/places/:id` returns the detailed content and source list used by the place-details sheet. The journey planner selects `real-v1` for the main client demo and retains `demo-v1` and static route fallback behavior.
