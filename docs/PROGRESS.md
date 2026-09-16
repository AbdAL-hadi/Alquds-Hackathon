# سجل تقدم QudsPath

آخر تحديث: 2026-09-11.

## المرحلة الحالية

**S1 — منفذة برمجيًا ولكن BLOCKED للتحقق النهائي.** طبقة البيانات وPlaces API موجودتان وتنجح اختبارات الوحدة الحالية، لكن لا يجوز إعلان اكتمال S1 حتى ينجح تحقق MongoDB Atlas الحقيقي وSeed وقراءة `/api/places` من Atlas. المهمة المسجلة بعد فك العائق: **S2-01، عرض الأماكن من API داخل واجهة React**.

## ما أُنجز فعليًا

- بقي أساس S0 عاملًا: React/Vite، Express، health readiness، MongoDB retry، RTL و`apiClient`.
- Models `Source`, `Place`, `RouteNode`, `RouteEdge`, `Content` مسجلة عبر `connection.model()` على Connection التي ينشئها `createDatabase()`، وليس على Mongoose default connection.
- Validation موجود للنصوص المطلوبة، GeoJSON، مدة الزيارة، أزمنة ومسافات الطريق، التكلفة، العملات، والـenums. القيم غير المعروفة تبقى `null` أو `unknown`.
- يوجد `2dsphere index` على `Place.location` و`RouteNode.location`.
- Dataset `demo-v1` تحتوي مصدرًا تجريبيًا معلنًا، 5 أماكن، 5 عقد، 4 وصلات، و5 محتويات عربية قصيرة، وكلها `dataMode: "demo"`.
- `npm run db:seed` يستخدم stable keys و`bulkWrite`/`upsert` دون حذف collections أو بيانات أخرى.
- `GET /api/places` يعيد الأماكن المنشورة فقط، يدعم `category` و`interest`، ويرتب بالـ`slug` ترتيبًا ثابتًا.
- `GET /api/places/:id` يعيد المكان المنشور ومحتواه المنشور ومصادره العامة. المصدر يتضمن أيضًا `permission` ضمن بيانات provenance العامة.
- أماكن API تعيد `503 DATABASE_UNAVAILABLE` قبل الاستعلام عندما تكون MongoDB غير جاهزة، مع أخطاء موحدة لـ400/404/409/500.
- استعلامات MongoDB موجودة في `placeRepository`، وتشكيل المكان العام مركزي في `presentPlace`.
- تم تشديد سكربت Seed كي لا يطبع `error.message` الخام من driver أو تفاصيل اتصال حساسة.
- أضيفت اختبارات وحدة لا تحتاج DB لإثبات ملكية Connection وValidation الأساسي، كي يبقى جزء مهم من S1 قابلًا للتحقق حتى عندما يتعذر تنزيل MongoDB Memory Server.

## الملفات المهمة

| الملف | المسؤولية |
| --- | --- |
| `server/src/models/constants.js` | enums و`demo-v1` المشتركة |
| `server/src/models/schemas.js` | Schemas وvalidation وindexes |
| `server/src/models/index.js` | Model factory على Connection المحقونة |
| `server/src/db.js` | الاتصال والـModels وreadiness |
| `server/src/data/demoDataset.js` | بيانات العرض الاصطناعية الثابتة |
| `server/src/services/seedDemoData.js` | upserts للـDataset دون حذف |
| `server/src/scripts/seed.js` | تشغيل Seed برسائل خطأ آمنة |
| `server/src/repositories/placeRepository.js` | MongoDB queries وتشكيل الرد العام |
| `server/src/routes/places.js` | validation وPlaces HTTP endpoints |
| `server/src/app.js` / `server/src/index.js` | ربط routes وrepository بالاتصال الحقيقي |
| `server/test/models.test.js` | Validation وConnection ownership بلا DB خارجية |
| `server/test/places.test.js` | 503 وfilters وIDs وduplicate-key response |
| `server/integration/data.test.js` | Models وSeed وPlaces API على MongoDB Memory Server |
| `server/integration/mongodb.test.js` | انقطاع/استعادة MongoDB الحقيقية المؤقتة |
| `docs/API.md` | عقد endpoints وأمثلة الردود والأخطاء |
| `docs/DATA.md` | Models وGeoJSON و`dataMode` و`datasetVersion` |
| `README.md` | التثبيت والتشغيل وSeed واختبار API |

## الاختبارات الفعلية في هذه الجلسة

بيئة التنفيذ الحالية: Linux، Node `v22.16.0`، npm `10.9.2`. ملف `server/.env` لم يُعدّل ولم تُطبع قيمة `MONGODB_URI` أو كلمة المرور.

| الأمر أو الفحص | النتيجة الفعلية |
| --- | --- |
| S0 unit health: `node --test server/test/health.test.js` | **5/5 ناجحة** |
| `npm test` بعد تدقيق S1 | **14/14 ناجحة**: 12 server + 2 client |
| Model factory | ناجح؛ الاختبار يثبت أن كل Model على Connection المحقونة وأن `mongoose.models.Place` غير مستخدم |
| Place validation | ناجح؛ إحداثيات خارج الحدود و`visitMinutes=0` مرفوضان، وPlace صالح يمر |
| Route validation | ناجح؛ الوقت والمسافة السالبان مرفوضان والقيم المجهولة تبقى صريحة |
| `node --test --test-concurrency=1 server/integration/mongodb.test.js` | **تعذر التشغيل** قبل الاختبار: `mongodb-memory-server` حاول تنزيل Linux MongoDB binary وفشل DNS بـ`EAI_AGAIN` |
| `npm run test:integration` | غير قابل للإثبات في هذه البيئة لنفس سبب عدم توفر MongoDB binary؛ ملفات الاختبار موجودة ولا تستخدم Atlas |
| `npm run build` | **تعذر التحقق في هذه البيئة**: ZIP يحتوي `node_modules` مبنيًا لـWindows، وLinux binding لـRolldown غير موجود؛ محاولة جلب الاعتماد الناقص لم تكتمل بسبب الشبكة |
| `npm run db:seed` على Atlas | **فشل** برسالة عامة آمنة؛ لا بيانات Seed مؤكدة على Atlas في هذه الجلسة |
| Atlas connection check الآمن | **فشل** بـ`ECONNREFUSED` دون طباعة URI أو رسالة driver الخام |
| تشغيل API مع إعداد Atlas الحالي: `/api/health` | HTTP **503**، `database: down` |
| تشغيل API مع إعداد Atlas الحالي: `/api/places` | HTTP **503**، `DATABASE_UNAVAILABLE` |

## القيود والعوائق

- **العائق الحاسم:** بيئة التنفيذ الحالية لا تصل إلى Atlas (`ECONNREFUSED`). لذلك S1 ليست مكتملة وفق معيار القبول، حتى لو نجحت اختبارات الوحدة.
- MongoDB Memory Server لا يستطيع تنزيل Linux binary في هذه البيئة (`EAI_AGAIN`)، والـZIP يحمل فقط binary خاصًا بـWindows؛ لذلك لم أزعم نجاح Integration في هذه الجلسة.
- `npm run build` لم يثبت هنا لأن `node_modules` المرفوع من Windows يفتقد native optional dependency الخاص بـLinux، ومحاولة تنزيل الاعتماد تعطلت بالشبكة. هذا عائق بيئة تنفيذ، ويجب إعادة `npm ci` على بيئة Linux متصلة أو تشغيل build على بيئة Windows الأصلية.
- البيانات الخمس `demo` فقط وليست محتوى تاريخيًا موثقًا. لا تحوّل أي سجل إلى `verified` قبل المراجعة وربطه بمصادر مناسبة.
- لا يوجد `.git` داخل الملف المرفوع، لذلك لا توجد حالة branch/commit يمكن فحصها أو Commit يمكن إنشاؤه. لم يتم اختلاق Commit.

## شرط فك Block عن S1

على بيئة تستطيع الوصول إلى Atlas وباعتماديات منصتها الصحيحة، نفّذ بالترتيب:

```sh
npm ci
npm test
npm run test:integration
npm run build
npm run db:seed
npm start -w server
```

ثم تحقق أن `/api/health` يعيد `200` وأن `/api/places` يعيد بيانات فعلية من MongoDB وأن طلب تفاصيل مكان منشور يعيد المحتوى والمصادر. عند نجاح هذه الخطوات فقط غيّر حالة S1 إلى مكتملة.

## نقطة الاستئناف — S2-01

المهمة التالية المسجلة: **S2-01 — عرض الأماكن من API داخل واجهة React**.

**أول خطوة دقيقة بعد فك Block عن S1:** أنشئ `client/src/services/placesApi.js` فوق `apiClient` بدوال `getPlaces(filters)` و`getPlace(id)`، ثم أضف اختبارًا لبناء query parameters ومعالجة أخطاء 400/503 قبل ربطها بمكونات React.
# S3 Verified Progress - 2026-09-12

**S3 - Personalized Journey Creation is implemented and verified.**

Completed:
- Added a connection-bound `Journey` model with selected date, start location, available hours, budget, language, interests/categories, accessibility requirements, pace, selected places, ordered stops, estimated duration/travel/cost, warnings, status, and timestamps.
- Added deterministic planning in `server/src/services/journeyPlanner.js`: preference validation, interest/category filtering, accessibility filtering, opening-hours handling when data exists, time and budget constraints, pace-adjusted visit estimates, route-edge travel estimates, deterministic stop ordering, and warnings/unmet preferences.
- Added `POST /api/journeys/preview`, `POST /api/journeys`, `GET /api/journeys/:id`, and `GET /api/journeys`.
- Added an RTL-friendly responsive journey-builder client flow with preview, warnings, save, and saved journey details read-back.
- Added unit, API, client helper, and integration coverage for S3.

Verified in this session:
- `npm.cmd run test -w server`: 21/21 passed.
- `npm.cmd run test -w client`: 3/3 passed.
- `npm.cmd run test:integration`: 9/9 passed with temporary MongoDB.
- `npm.cmd run build`: passed.
- Manual HTTP smoke with temporary MongoDB and seeded demo data: preview `200` with 4 stops, create `201`, details `200`.

Known limitations:
- Demo data remains synthetic and sparse.
- Opening-hours support is conservative because current place records mostly have `openingHours: null`.
- Accessibility is limited by current dataset fields; unknown accessibility can exclude stops when step-free/wheelchair requirements are selected.
- Missing route legs use a clearly warned fallback travel estimate.
- No authentication yet; `userId`/`sessionId` remain optional identifiers.

Next recommended milestone: **S4 - Journey Management**.

# S4 Verified Progress - 2026-09-12

**S4 - Journey Management is implemented and verified.**

Completed:
- Journey lifecycle statuses are now `planned`, `active`, `completed`, and `archived`; new saved journeys start as `planned`.
- `GET /api/journeys?userId=...` and `GET /api/journeys?sessionId=...` return summary-only saved journey cards.
- `GET /api/journeys/:id` continues to return full details.
- `PATCH /api/journeys/:id/status` updates status and supports archive behavior with `archived`.
- API validation returns clean JSON for invalid ObjectIds, invalid status values, invalid list query values, missing journeys, and unavailable database state.
- Client now has Create Journey and My Journeys views, saved journey cards, details, status actions, archive action, loading/empty/error states, and responsive RTL layout.
- Client API helpers now cover list, details, status update, and archive.

Verified in this session:
- `npm.cmd run test -w server`: passed.
- `npm.cmd run test -w client`: passed.
- `npm.cmd run test:integration`: passed with temporary MongoDB.
- `npm.cmd run build`: passed.
- Manual API smoke with temporary MongoDB: create `201`, list `200`, details `200`, active `200`, completed `200`, archive `200`, final status `archived`.

Known limitations:
- No authentication yet; local UI uses `sessionId: local-demo-session`.
- Archive is a status transition, not a hard delete.
- Browser click-through smoke was represented by API smoke in this execution environment; run the documented local UI steps in a browser for visual confirmation.
- Existing demo data is still sparse, so warnings remain common.

Next recommended milestone: **S5 - Living Guide / Guided Journey Experience**.

# S5 Verified Progress - 2026-09-12

**S5 - Living Guide / Guided Journey Experience is implemented and verified.**

Completed:
- Added stored journey progress: current stop index, visited stops, skipped stops, startedAt, completedAt, and lastActionAt.
- Added guide/progress APIs:
  - `POST /api/journeys/:id/start`
  - `GET /api/journeys/:id/guide`
  - `PATCH /api/journeys/:id/progress`
  - `POST /api/journeys/:id/stops/:stopId/visit`
  - `POST /api/journeys/:id/stops/:stopId/skip`
  - `POST /api/journeys/:id/complete`
- Guide responses include journey summary, current stop, next stop, visited/skipped stops, progress percentage, estimated remaining duration, guide content, warnings, and accessibility notes.
- Starting sets status to `active`; completing sets status to `completed`; archived journeys return `409` for guide modifications.
- Client now has Guide Mode from journey details with mark visited, skip, go next, complete, and return actions.
- Client API helpers cover all S5 guide actions.

Verified in this session:
- `npm.cmd run test -w server`: 26/26 passed.
- `npm.cmd run test -w client`: 3/3 passed.
- `npm.cmd run test:integration`: 10/10 passed with temporary MongoDB.
- `npm.cmd run build`: passed.
- Manual API smoke with temporary MongoDB: create `201`, start `200`, visit `200`, skip `200`, complete `200`, final status `completed`.

Known limitations:
- Manual progress only; no GPS, live maps, or arrival detection.
- Guide text is derived from existing place/content records, so demo content is brief.
- `localTips` is currently an empty response field until trusted local data exists.
- Browser click-through smoke should still be run locally with `npm.cmd run dev`; this environment verified the same flow through live HTTP APIs.
- No authentication yet; local UI still uses `sessionId: local-demo-session`.

Next recommended milestone: **S6 - Jerusalem Passport + Local Impact**.

# S6 Verified Progress - 2026-09-12

**S6 - Jerusalem Passport + Local Impact is implemented and verified.**

Completed:
- Added `Passport` model linked by `userId` or `sessionId`.
- Passport tracks earned stamps, visited place IDs, completed journey IDs/count, completed challenges, local impact summary, and timestamps.
- Added deterministic stamp awarding from S5 guide actions:
  - place visit and category/interest stamps when a stop is marked visited.
  - journey completion stamp when a journey is completed.
  - idempotent stamp keys prevent duplicate stamps for repeated actions.
- Added challenge progress:
  - Visit 3 cultural places.
  - Complete one full Jerusalem day journey.
  - Visit a market/local business stop.
  - Complete a walking-focused journey.
  - Visit places from at least 3 categories.
- Added local impact metadata to demo places and local impact calculation.
- Added Passport APIs:
  - `GET /api/passport?userId=...`
  - `GET /api/passport?sessionId=...`
  - `GET /api/passport/challenges`
  - `POST /api/passport/recalculate`
- Added Jerusalem Passport UI view with overview, stamps, challenges, and local impact panel.
- Guide Mode now shows achievement feedback after newly earned stamps.

Verified in this session:
- `npm.cmd run test -w server`: 26/26 passed.
- `npm.cmd run test -w client`: 4/4 passed.
- `npm.cmd run test:integration`: 11/11 passed with temporary MongoDB.
- `npm.cmd run build`: passed.
- Manual API smoke with temporary MongoDB: create `201`, visit `200`, completion `200`, passport `200`, 9 stamps, 1 completed journey, impact score 15, completed challenges `journey-1`, `market-local`, and `walking-focus`.

Known limitations:
- Passport is session/user-id based without authentication.
- Local impact is an educational estimate from demo metadata, not payment, donation, or verified spend.
- No real GPS/maps are used; stamp awarding follows manual Guide Mode actions.
- Demo data is intentionally small, so not every challenge can complete from one short route.

Next recommended milestone: **S7 - Admin/Data Management**.

# S7 Verified Progress - 2026-09-12

**S7 - Admin/Data Management is implemented and verified.**

Completed:
- Added admin summary and quality report endpoints.
- Added admin place management:
  - list all places, including unpublished/archived.
  - create place.
  - update place.
  - publish/unpublish.
  - archive through `DELETE /api/admin/places/:id`.
- Added admin fields for accessibility, local impact metadata, local tips, coordinates, guide/story content, duration, cost, and published state.
- Added route-edge management:
  - list route edges.
  - create route edge by place IDs.
  - update route edge.
  - archive route edge through `DELETE /api/admin/routes/:id`.
- Added data quality checks for missing accessibility data, missing opening hours, missing guide content, missing local impact category, broken route edges, and incomplete published places.
- Added Admin/Data Management client view with dashboard summary, quality warnings, place cards, create/edit form, publish/unpublish, and archive actions.
- Demo data now includes accessibility values and local impact metadata/local tips where appropriate.

Verified in this session:
- `npm.cmd run test -w server`: 28/28 passed.
- `npm.cmd run test -w client`: 5/5 passed.
- `npm.cmd run test:integration`: 12/12 passed with temporary MongoDB.
- `npm.cmd run build`: passed.
- Manual API smoke with temporary MongoDB: summary `200`, quality `200`, create place `201`, update `200`, publish `200`, published place visible in `/api/places`, archive `200`.

Known limitations:
- No admin authentication/token protection yet; endpoints are intended for local/demo use.
- Place archive is soft archive; no hard delete.
- Admin UI focuses on place management and route visibility; route creation/editing is available through API and covered by tests.
- Opening hours remain free-form/mixed data, not a full schedule editor.

Next recommended milestone: **S8 - Final Polish + Deploy + Demo Prep**.

# S8 Verified Progress - 2026-09-12

**S8 - Final Polish + Deploy + Demo Prep is implemented and verified.**

Completed:
- Added optional admin write protection via `ADMIN_API_TOKEN` and `X-Admin-Token`.
- Kept read-only admin summary, quality, places, and route list accessible for demo use.
- Added Admin UI token input for protected write actions.
- Added `server/.env.example` placeholder for `ADMIN_API_TOKEN`.
- Updated README with final local commands, production-style preview commands, env vars, and deployment notes.
- Confirmed `.env` remains ignored and no real secrets were added.
- Confirmed published admin places appear in public place data and journey planning inputs.

Verified in this session:
- `npm.cmd run test -w server`: 29/29 passed.
- `npm.cmd run test -w client`: 5/5 passed.
- `npm.cmd run test:integration`: 12/12 passed with temporary MongoDB.
- `npm.cmd run build`: passed.
- Manual API smoke with temporary MongoDB: admin summary `200`, quality `200`, create `201`, update `200`, publish `200`, public places include the published admin place, archive `200`.

Known limitations:
- Admin protection is token-based, not user/role authentication.
- Production deployment still needs real hosting configuration, Atlas network access, and reviewed data.
- Demo data remains synthetic.

Final recommendation: **S8 backend and API work remains available for integration with the replacement frontend.**
# Live GPS + ORS routing - 2026-09-15

Implemented:
- Added server-side ORS configuration and `POST /api/routes/directions`.
- Added `server/src/services/orsService.js` with coordinate validation, timeout handling, normalized GeoJSON, safe provider errors, and no key exposure.
- Extended `Journey` with optional start/destination coordinates and route summary fields: `distanceMeters`, `durationSeconds`, `geometry`, `routeSource`, and `routeUpdatedAt`.
- Journey creation preserves the deterministic RouteEdge fallback. When browser coordinates and ORS are available, the saved journey stores live route geometry and distance/duration. When ORS is unavailable, the journey still succeeds with a warning.
- Added browser geolocation helpers, route API helper, reusable Leaflet route maps, map picking, GPS accuracy display, live active-navigation route refresh, arrival proximity notice, and manual arrival confirmation.
- Added Leaflet and React Leaflet dependencies.

Verified:
- `npm.cmd test`: passed, 34 server tests and 10 client tests.
- `npm.cmd run test:integration`: passed, 12 integration tests.
- `npm.cmd run build`: passed. Vite reports a chunk-size warning after adding Leaflet.

Remaining limitations:
- A real ORS key is required for live provider smoke tests.
- Browser GPS interaction still needs a human/device smoke test because automated Node tests mock geolocation.
- The current UI flow remains partly prototype-style; the integrated journey path now creates a real saved journey, but not every older static screen has been fully converted to data-driven content.

# Phase 1 Accounts and owned Journey/Passport - 2026-09-16

Implemented:

- Added `User` and `UserSession` models. `User` stores display name, normalized unique email, scrypt password hash, optional avatar URL, language, and timestamps.
- Added `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, and `PATCH /api/auth/me`.
- Added HttpOnly SameSite cookie sessions with hashed tokens, expiry, logout invalidation, generic login errors, and server-side password hashing.
- Added ownership checks to authenticated Journey details, list, status, Guide Mode, progress, visit, skip, and completion operations.
- Added authenticated Passport identity resolution. Guest `sessionId` access remains supported for legacy/demo flows.
- Added idempotent guest-to-user migration for journeys and passports during registration.
- Added client `authApi.js`, startup `/api/auth/me` restoration, owned journey/passport restoration, login/register entry point, and logout control.

Verified:

- Auth integration tests cover register, duplicate email, login success/failure, logout, `/me`, guest Journey/Passport claim, repeated claim, and cross-user Journey protection.
- Existing ORS, Leaflet, planner, Guide Mode, Passport, place, and admin behavior remains covered by the existing test suites.

Remaining phases:

- Phase 2 is complete: public Feed with persistent media storage and upload validation.
- Phase 3 remains: combined Profile + Passport and final navigation merge.

# Phase 2 Feed photo sharing - 2026-09-16

Implemented:

- Added `FeedPost` with user, optional journey/place links, Cloudinary URL/public ID, caption, visibility, status, timestamps, and feed indexes.
- Added server-only Cloudinary signed upload/delete integration with `multer` memory storage, MIME/extension/magic-byte checks, one-file enforcement, and a 5 MB limit.
- Added authenticated Feed create/delete endpoints, public pagination/detail endpoints, journey ownership checks, ordered-stop linking, safe public author data, and admin-token deletion.
- Added the Home/Journey/Feed/Passport navigation and a centered RTL Feed screen with loading, empty, error/retry, lazy images, pagination, upload preview, upload errors, and owner deletion.
- Added a share-photo action from Active Journey that opens Feed with the current journey and current stop preselected.

Verified:

- Feed integration coverage includes unauthenticated upload, mocked storage upload, invalid files, size limits, missing storage configuration, journey/place ownership, public pagination/privacy, owner deletion, and admin deletion.
- Client coverage includes Feed API FormData behavior and Feed navigation/upload/error/delete wiring.

Remaining limitations:

- Cloudinary credentials are required for real uploads; tests use a mocked provider.
- Feed has no likes, comments, follows, messaging, video uploads, or Profile + Passport merge. Those remain outside Phase 2.

# Phase 3 Profile and Passport - 2026-09-16

Implemented:

- Added authenticated `GET /api/profile` and `PATCH /api/profile` endpoints. Profile identity comes from the HttpOnly session cookie, never from a client-selected `userId`.
- Added safe owner-only Profile aggregation for the public user projection, Passport data, journey summaries with progress, and the user's non-archived Feed posts/count.
- Renamed the bottom navigation tab from Passport to Profile and added a guest welcome state with explicit Login and Create Account actions.
- Replaced static Passport values with persisted stamps, challenges, visited-place totals, completed journeys, and local-impact data while preserving existing Passport award/recalculation logic.
- Added profile editing for display name, language, and optional avatar URL, plus owner-only Feed post deletion through the existing Feed delete API.
- Added loading, error/retry, empty journey/stamp/challenge/post states and kept the screen inside the centered mobile app shell.

Verified:

- Integration coverage checks unauthenticated access, current-user isolation, Passport/journey/feed aggregation, safe profile updates, protected-field resistance, logout-compatible auth, idempotent stamps, and guest-to-user Passport migration.
- Client coverage checks Profile API paths, cookie credentials, guest actions, Profile navigation, real Passport rendering, journey/post rendering, deletion, and UI states.
- `npm.cmd test`, `npm.cmd run test:integration`, and `npm.cmd run build` pass. Vite still reports the existing Leaflet bundle-size warning.

Remaining limitations:

- Profile shows the first 20 own Feed posts; full history remains available through the Feed tab pagination.
- Avatar upload is not introduced in Phase 3; the safe `avatarUrl` field can reference an existing URL.
- The test environment uses MongoMemoryServer and a mocked media provider; production MongoDB and Cloudinary credentials are still required.
