# القرارات التقنية

## S0 — 2026-09-11

- بدأ المجلد فارغًا دون Git أو خطة سابقة. استخدمنا npm workspaces بمجلدات `client` و`server` و`docs` وملف lock جذري لتثبيت متكرر.
- JavaScript وES Modules في الواجهة والخادم، وNode 24.14.1 للتحقق. React + Vite للواجهة وExpress + Mongoose للخادم وفق نطاق المهمة.
- `createApp` مستقل عن تشغيل HTTP والاتصال بقاعدة البيانات. يُحقن فحص الجاهزية لتمكين الاختبارات المعزولة، بينما التشغيل الحقيقي يستدعي ping عبر Mongoose.
- `/api/health` هو readiness: يعيد 503 إن غابت DB مع توضيح أن الخادم يعمل. يتحقق من حالة الاتصال وping محدود المهلة عند كل طلب. لا يكشف URI أو استثناءات driver.
- فشل الاتصال الأولي يُعاد تلقائيًا؛ بعد اتصال ناجح يتولى MongoDB driver التعافي من الانقطاعات. HTTP يستمر ليعرض حالة عدم الجاهزية.
- توحيد إعداد الخادم في `config.js` مع التحقق من القيم. لا تُطبع رسائل MongoDB الخام لاحتمال احتوائها على تفاصيل حساسة.
- مسارات API نسبية وVite proxy للتطوير والمعاينة المحلية؛ لا حاجة إلى CORS أو أي سر في الواجهة. إعداد النشر مؤجل.
- الواجهة RTL ومتجاوبة، تعرض snapshot مؤرخًا عند الفتح أو إعادة المحاولة. لم نضف polling مستمرًا في S0. مهلة الطلب 12 ثانية، وDB بحد أقصى 10 ثوانٍ.
- استخدام CSS محلي وخطوط النظام، دون خرائط أو صور أو خدمات خارجية أو وظائف المراحل اللاحقة.
- اختبارات الوحدة لا تدّعي إثبات الاتصال الحقيقي. اختبار التكامل والمتصفح يستخدمان عملية MongoDB فعلية معزولة ومؤقتة. `db:temporary` مسار تجربة سهل عند غياب MongoDB/Docker، وليس مخزنًا مستديمًا لبيانات S1.
- لا نشر أو رفع بعيد أو إنشاء commit ضمن هذه المهمة؛ يسجل PROGRESS حالة Git الفعلية.

## S1 — 2026-09-11

- تسجيل Source وPlace وRouteNode وRouteEdge وContent من factory على `mongoose.createConnection()` نفسه. يعرض `createDatabase()` الاتصال والـModels، وتُحقن repository في Express للاختبار.
- إبقاء استعلامات MongoDB في `placeRepository` وتشكيل المكان في `presentPlace` المشترك، كي لا تكرر routes منطق الحقول العامة.
- استخدام قيم enum مركزية للفلاتر والـSchemas. الفلاتر تقبل قيمة واحدة معروفة فقط، والمعرفات تقبل ObjectId سداسيًا بطول 24.
- تمثيل المجهول بـ`null` أو `unknown`. لا تعني تكلفة `null` أن المكان مجاني، ولا تعني حالة الوصول أو التوفر المجهولة أنها مناسبة أو مفتوحة.
- Dataset `demo-v1` اصطناعية بوضوح ولا تتضمن ادعاءات تاريخية. تستخدم stable keys وbulk upserts، دون حذف أو استبدال collections. Content له مفتاح ثابت وindex مركب فريد للمكان واللغة والمراجعة.
- المصدر التشغيلي للمكان يدخل ضمن مصادر التفاصيل حتى عندما تكون `facts` فارغة. لا يعرض API timestamps أو `__v` أو حقول النشر والربط الداخلية.
- تسبق readiness check كل Places query وتعيد `503 DATABASE_UNAVAILABLE`. duplicate-key يتحول مركزيًا إلى `409` دون كشف تفاصيل driver.
- اختبارات التكامل تعمل على mongod مؤقت حقيقي. تحقق Atlas مستقل ومطلوب لاكتمال S1، ويستخدم إعداد `.env` المحلي دون طباعته.
- أخطاء Seed التشغيلية لا تطبع `error.message` الخام؛ الرسائل المعروضة عامة ومصنفة لتقليل خطر تسريب معلومات اتصال أو أسرار.
# S3 - 2026-09-12

- Journey planning is deterministic for this milestone. It uses local MongoDB place and route data only; no AI provider, map provider, or network service is called.
- `journeyPlanner.js` is a pure service. Express routes and Mongo repositories prepare inputs and persistence, while the planner performs validation, filtering, ordering, estimates, warnings, and unmet-preference reporting.
- Preferences are invalid when available hours are not positive, budget is negative, pace is outside `relaxed | balanced | intensive`, language is unsupported, date/start location are missing, or both interests and categories are empty.
- Stop ordering starts from the highest deterministic preference score, then uses nearest known route-edge walking time between consecutive stops. Missing route legs are allowed only with a warning and a fallback estimate.
- Visit durations are estimates. Pace modifies stored `visitMinutes`: relaxed is longer, balanced is unchanged, intensive is shorter.
- Unknown costs are not invented. They are shown as unknown in stop notes and counted as 0 only for the aggregate estimate, with estimate text making that limitation visible.
- Missing opening hours do not block a place; the planner warns and treats the stop as potentially available. Explicit closed data excludes the stop.
- Accessibility filtering is conservative for step-free/wheelchair requirements: verified accessible passes, verified not accessible fails, and unknown is excluded with a warning.
- Preview responses are not saved. Create responses save the generated plan to `Journey`, and details/list reads return persisted journeys without exposing stack traces or database internals.

# S4 - 2026-09-12

- S4 uses archive-by-status rather than hard delete. This matches the current conservative data style and preserves journey records for future management/history features.
- Persisted journey statuses are now lifecycle values: `planned`, `active`, `completed`, and `archived`. `preview` remains response-only for unsaved plans.
- List responses intentionally return summaries, not full ordered stops, to keep My Journeys lightweight. Details remain available through `GET /api/journeys/:id`.
- Status updates are exposed through `PATCH /api/journeys/:id/status`; invalid status values are rejected before repository calls.
- The route layer stays thin: it performs readiness and request validation, while summary/detail presentation and status persistence live in `journeyRepository`.
- The client uses the same deterministic journey creation flow from S3 and adds management around saved journeys. No new provider, maps API, AI API, or auth system is introduced in S4.

# S5 - 2026-09-12

- Guided journeys store lightweight progress on the `Journey` document instead of creating a separate session collection. This keeps S5 practical for the current single-user/session model while preserving timestamps and stop state.
- Progress is manual: users mark stops visited, skip stops, move to the next stop, or complete the journey. No GPS, maps, proximity checks, or external APIs are introduced.
- Guide content is deterministic and derived from saved ordered stops plus existing published `Content` and `Place.description` data. Missing content is surfaced as a guide warning instead of filled with generated text.
- Archived journeys are locked for guide modifications and return `409`; read-only guide/details access remains allowed.
- Visiting or skipping a stop advances to the next unresolved stop. When all stops are visited or skipped, the journey is marked `completed`.
- `localTips` exists in the guide response shape but remains empty until a trusted local tips data source is added.

# S6 - 2026-09-12

- Passport records are stored separately from journeys and keyed by `identityKey` (`user:<id>` or `session:<id>`). This supports the current no-auth demo flow while leaving room for future authenticated users.
- Stamp awarding is deterministic and idempotent. Each stamp has a stable key such as `place:<placeId>:visit` or `journey:<journeyId>:completed`; repeated actions do not duplicate existing stamps.
- Guide Mode is the source of passport earning. Manual visit actions award place/category stamps, and journey completion awards a completion stamp. No GPS, maps, payments, or external APIs are involved.
- Challenge progress is recalculated from passport state plus persisted journeys/places instead of being manually edited. Completed challenge stamps are also idempotent.
- Local impact is an educational estimate based on `Place.localImpact` and `Place.localImpactCategory`. It counts local-impact stops, supported categories, and a simple deterministic score; it does not claim verified economic spend.
- Demo local-impact metadata was added only to support meaningful S6 behavior. It remains `dataMode: "demo"` and should be replaced or reviewed before production use.

# S7 - 2026-09-12

- Admin endpoints are currently unprotected for local/demo use. No `ADMIN_API_TOKEN` is introduced or documented as required because the project has no auth/config pattern for admin identity yet; add token protection before public deployment.
- Place and route deletion is implemented as soft archive. Archived places are unpublished and excluded from public `/api/places` and journey planning; archived route edges are excluded from travel-time planning.
- Admin-entered data uses `datasetVersion: "admin-v1"` and `dataMode: "demo"` so it is distinguishable from seeded demo data while remaining usable in local demos.
- Guide/story text is stored in the existing `Content` model rather than adding text fields to `Place`.
- Route-edge management accepts place IDs and creates missing `RouteNode` records as needed, preserving the existing route graph model.
- Data quality warnings are deterministic checks over stored data, not AI review: missing accessibility, opening hours, guide content, local impact category, broken route edges, and incomplete published fields.

# S8 - 2026-09-12

- Admin write protection is optional and environment-based. When `ADMIN_API_TOKEN` is configured, admin write endpoints require the `X-Admin-Token` header; read-only admin summary, quality, place list, and route list endpoints remain open for local demos.
- No `VITE_` secret is introduced; the replacement frontend must keep admin credentials out of its build.
- S8 is final polish and deployment readiness, not new product scope. Existing deterministic planner, guide, passport, and admin data logic remain unchanged except for final hardening.
- Deployment documentation favors explicit environment setup: server `MONGODB_URI`, optional `ADMIN_API_TOKEN`, Vite proxy assumptions, MongoDB Atlas network/user setup, and local production preview commands.
# Live GPS + ORS routing - 2026-09-15

- ORS is server-only. `ORS_API_KEY` lives in `server/.env`, and the browser only calls `/api/routes/directions`.
- The only supported provider profile is `foot-walking`; arbitrary client profiles are rejected.
- Live routing is additive. Missing keys, ORS failures, timeouts, and rate limits do not fail journey creation; the existing deterministic RouteEdge/static estimate remains the fallback.
- Continuous GPS history is not stored. The app stores only chosen journey start/destination coordinates and the minimum route summary/geometry needed for the journey.
- Browser location permission is user-triggered only: Step 1 `Use my location` and active navigation `Navigate`.
- Arrival detection is advisory. The app shows a near-stop notice around 50 meters, but the user must still confirm arrival before the existing visit/passport logic runs.
- Leaflet/OpenStreetMap is used for browser display; ORS is used for walking route geometry/duration.

## Phase 1 Accounts - 2026-09-16

- Authentication uses a random opaque session token in an HttpOnly, SameSite cookie. MongoDB stores only a SHA-256 token hash in `UserSession`, allowing logout and server-side expiration without putting JWT secrets in the browser.
- Passwords use Node's built-in `scrypt` implementation with a per-password random salt. Plaintext passwords and password hashes are excluded from public response objects.
- `User` owns journeys and passports through the existing string identity fields (`user:<id>` for Passport). This avoids destructive migration of existing guest records while keeping `session:<sessionId>` available for guests.
- Guest claiming only updates unowned records matching the submitted guest session. It merges passport arrays by stable keys/IDs and is safe to repeat; records already owned by another user are never reassigned.
- Feed and the combined Profile + Passport page are deliberately deferred until Phase 1 authentication and ownership checks are verified.

## Phase 2 Feed - 2026-09-16

- Feed images use Cloudinary through a server-only signed upload adapter. The browser never receives the Cloudinary API secret, and MongoDB stores only the remote URL and public ID.
- Uploads use `multer` memory storage with one file, JPEG/PNG/WebP MIME and extension checks, image signature checks, and a 5 MB maximum. There is no local media directory or base64 persistence.
- Feed posts are public and published by default in this phase. Private/pending/archived states remain in the model so moderation and future visibility work can be added without changing the record shape.
- A linked journey is checked against the authenticated user's owner ID. A linked place must be in that journey's ordered stop list; the link is descriptive and never treated as GPS verification.
- Public post presentation uses a deliberately small author/place/journey projection. Email, password material, and private journey fields are never populated into Feed responses.
- Owners delete their own posts and the existing token-protected admin path can delete any post. Remote media cleanup is best effort so a Cloudinary outage cannot leave the database record in an ambiguous state.
- Feed is a separate navigation tab. Passport remains separate until the later Profile + Passport phase.

## Phase 3 Profile and Passport - 2026-09-16

- Profile data is aggregated server-side at `/api/profile` so the browser requests the current cookie identity without sending a selectable `userId`. This keeps user, Passport, journey, and own Feed data under one ownership boundary.
- The existing `/api/auth/me` projection and `authRepository.updateProfile` validation are reused. Profile updates whitelist display name, language, and avatar URL; passwords, roles, ownership, timestamps, and Passport counters remain outside the endpoint.
- Passport remains a separate persistence and calculation model, but its data-driven presentation is embedded in Profile. Awarding continues to come only from Guide Mode visit/completion operations, preserving stable stamp keys and idempotency.
- Guest access is intentionally preserved as a welcome state. No account is created automatically, and the existing registration-time guest claim remains the only migration path from `session:<id>` to `user:<id>`.
- The Profile endpoint includes a bounded first page of the authenticated user's Feed posts. Feed upload and deletion behavior stay in the existing Feed API; Profile does not duplicate upload logic.
