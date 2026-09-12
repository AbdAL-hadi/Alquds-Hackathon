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
- The admin token is entered manually in the Admin UI for write actions and is not stored in a client environment variable. No `VITE_` secret is introduced.
- S8 is final polish and deployment readiness, not new product scope. Existing deterministic planner, guide, passport, and admin data logic remain unchanged except for final hardening.
- Deployment documentation favors explicit environment setup: server `MONGODB_URI`, optional `ADMIN_API_TOKEN`, Vite proxy assumptions, MongoDB Atlas network/user setup, and local production preview commands.
- `docs/DEMO.md` is the canonical live-demo script, including the backup plan for temporary MongoDB and the known limitations to state during presentation.

# Desktop Frontend Refresh - 2026-09-12

- The frontend now uses a lightweight History API router rather than adding a routing dependency. This keeps the client dependency surface unchanged while supporting desktop URLs for Home, Explore, Planner, Journey Results, My Journeys, Guide, Saved Places, Profile, Auth, Passport, and Admin sections.
- Figma MCP access to the provided file key returned `INVALID_ARGUMENT`, so the implementation follows the supplied design language and required node list but does not claim pixel-perfect fidelity. Exact Figma matching should be revisited when a node-specific accessible Figma URL or file permissions are available.
- Public data pages never invent missing values. Costs, opening hours, access facts, source data, and verification status remain explicitly unknown or demo when the API does not provide verified data.
- Authentication and profile routes are UI-ready only. They do not create fake users, store fake JWTs, or persist passwords.
- Saved Places uses localStorage only because there is no saved-place backend. This keeps the UI useful without introducing unsupported persistence contracts.
- Admin content editing is routed through the existing admin place update flow because the backend currently exposes guide content through place create/update payloads, not a standalone content endpoint. Admin Sources remains informational until a Source management API exists.
