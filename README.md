# QudsPath — المرحلتان S0 وS1

مرشد شخصي لزيارة القدس. تؤسس هذه النسخة React وExpress وMongoDB، وتضيف طبقة بيانات الأماكن والمسارات والمصادر والمحتوى وPlaces API حقيقية. الرحلات والخرائط والمصادقة والذكاء الاصطناعي خارج نطاقها.

## المتطلبات والتثبيت

- Node.js **24.14.1** هو الإصدار المستخدم للتحقق؛ المجال المدعوم `>=22.12.0 <25`، والإصدار المختار في `.nvmrc`.
- npm، واتصال إنترنت لتنزيل الاعتماديات أول مرة.
- MongoDB محلي، أو Docker، أو قاعدة تطوير متاحة. يوجد خيار MongoDB مؤقت أدناه لتجربة S0.

نفّذ الأوامر من جذر المشروع:

```sh
npm ci
```

على Windows إذا منع PowerShell تشغيل `npm.ps1`، استخدم `npm.cmd` و`npx.cmd` بدل `npm` و`npx` في جميع الأوامر؛ لا يلزم تعديل سياسة تنفيذ النظام.

انسخ إعداد الخادم. في PowerShell:

```powershell
Copy-Item server/.env.example server/.env
```

على macOS/Linux:

```sh
cp server/.env.example server/.env
```

## قاعدة البيانات

اختر **طريقة واحدة**:

1. MongoDB مثبت محليًا: شغّل خدمته على `127.0.0.1:27017`.
2. Docker، ببيانات محفوظة في volume:

   ```sh
   docker run --name qudspath-mongo -p 127.0.0.1:27017:27017 -v qudspath-mongo-data:/data/db -d mongo:8.0
   ```

   لاحقًا استخدم `docker start qudspath-mongo` و`docker stop qudspath-mongo`.
3. تجربة مؤقتة بلا تثبيت MongoDB أو Docker، في نافذة منفصلة:

   ```sh
   npm run db:temporary
   ```

   هذا يشغّل عملية `mongod` حقيقية بواسطة `mongodb-memory-server`؛ يتطلب تنزيل binary من MongoDB في أول تشغيل. انتظر رسالة `Temporary MongoDB ready` واترك النافذة مفتوحة. البيانات مؤقتة وتُحذف عند الإيقاف؛ استخدم قاعدة مستديمة بدءًا من أعمال البيانات في S1. هذا الخيار للتطوير والاختبار فقط، وقد يتطلب نظام Linux مكتبات تشغيل MongoDB.
4. قاعدة تطوير بعيدة: ضع URI الخاص بها في `server/.env` وتحقق من صلاحيات المستخدم والسماح بعنوان الشبكة. لا تشارك هذا الملف.

## إعداد البيئة

| المتغير | الافتراضي/المثال | الغرض |
| --- | --- | --- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/qudspath` | مطلوب في `server/.env`؛ لا يدخل الواجهة |
| `HOST` | `127.0.0.1` | عنوان استماع الخادم محليًا |
| `PORT` | `3001` | منفذ Express |
| `MONGODB_TIMEOUT_MS` | `2000` | مهلة اتصال وفحص DB، بحد أقصى 10000ms |
| `MONGODB_RETRY_MS` | `3000` | إعادة محاولة الاتصال الأولي، بحد أقصى 60000ms |
| `API_PROXY_TARGET` | `http://127.0.0.1:3001` | اختياري في `client/.env`، إعداد proxy داخل Vite فقط |

الخادم يقرأ `.env` نسبة إلى مجلده، وتسبق متغيرات النظام القيم في الملف. إعداد ناقص أو غير صالح يوقف التشغيل برسالة واضحة. غياب قاعدة البيانات نفسها يبقي HTTP عاملًا ويعيد `503` مع إعادة الاتصال تلقائيًا.

لا تضع أسرارًا في أي متغير يبدأ بـ`VITE_` لأنه يدخل حزمة المتصفح. لا تحتاج الواجهة إلى URI MongoDB. ملفات `.env` والبناء والاعتماديات وتقارير الاختبار مستثناة من Git، وتُحفظ ملفات الأمثلة و`package-lock.json` فقط.

## التشغيل والتحقق

بعد تشغيل MongoDB:

```sh
npm run dev
```

- الواجهة: http://127.0.0.1:5173
- API: http://127.0.0.1:3001/api/health
- يستخدم المتصفح `/api/health` على نفس أصل الواجهة، ويحوّله Vite إلى Express. لا يلزم CORS محليًا.
- لتشغيل كل خدمة منفردة: `npm run dev:server` و`npm run dev:client` في نافذتين.
- للإيقاف: `Ctrl+C`؛ أوقف نافذة قاعدة البيانات المؤقتة منفردة أيضًا.

```sh
curl -i http://127.0.0.1:3001/api/health
```

في Windows استخدم `curl.exe` لتجنب alias PowerShell.

عند نجاح ping حقيقي:

```json
{ "status": "ready", "server": "up", "database": "up" }
```

يعاد HTTP `200`. عند غياب MongoDB يعاد HTTP `503`:

```json
{ "status": "unavailable", "server": "up", "database": "down" }
```

كل طلب يفحص الحالة الحالية مع `Cache-Control: no-store`؛ لا تُخزن نتيجة الإقلاع باعتبارها جاهزية دائمة. تعرض الصفحة آخر تحقق، وتجدد الحالة عند فتحها أو الضغط على **إعادة المحاولة**. أوقف DB ثم أعد المحاولة لتظهر رسالة قاعدة البيانات، وأوقف Express لتظهر رسالة تعذر الاتصال. انقطاع الخادم يمنع معرفة حالة DB، لذا تعرض الواجهة «لم يمكن التحقق». طلب الواجهة محدود بـ12 ثانية.

## البناء والاختبارات

```sh
npm run build
npm test
npm run test:integration
npx playwright install chromium
npm run test:e2e
```

- `build`: ينتج `client/dist`.
- `test`: اختبارات health معزولة تحقن حالة DB، وتتحقق من `200/503` والتحولات والأخطاء وعدم تسريب التفاصيل؛ بالإضافة إلى اختبار apiClient عبر HTTP محلي للنجاح والفشل والمهلة. **هذه وحدها لا تثبت اتصال MongoDB حقيقيًا**.
- `test:integration`: يشغّل `mongod` حقيقيًا مؤقتًا ويختبر عدم توفره أولًا، ثم الاتصال التلقائي، ثم إيقافه، ثم استعادته. تنزيل binary أول مرة مطلوب، ولا تُستخدم قاعدة المستخدم أو بياناته.
- `test:e2e`: يحتاج Chromium والمنافذ **5173 و3001 فارغة**، لذا أوقف `npm run dev` أولًا. يشغّل Vite وExpress وMongoDB مؤقتة، ويفحص واجهة الهاتف عبر proxy الحقيقي، وفشل DB واستعادتها ثم توقف الخادم. اختبار المهلة فقط يحاكي استجابة لا تنتهي. الصور في `test-results/`.
- لمعاينة البناء: شغّل API باستخدام `npm start -w server`، ثم `npm run preview -w client` وافتح http://127.0.0.1:4173. يعمل proxy هنا أيضًا. هذه معاينة محلية، وليست إعداد نشر.

## معالجة المشاكل

- `503`: افحص تشغيل DB والمنفذ و`MONGODB_URI`؛ لا تعتبر تشغيل HTTP وحده نجاحًا لقاعدة البيانات. بعد الإصلاح انتظر بضع ثوانٍ ثم أعد المحاولة.
- تعذر الوصول إلى الخادم: افحص نافذة Express والمنفذ 3001. إذا غيّرته، انسخ `client/.env.example` إلى `client/.env` وعدّل `API_PROXY_TARGET` وأعد تشغيل Vite.
- منفذ مشغول: أوقف النسخة الأخرى أو غيّر منفذ الخادم؛ Vite يرفض الانتقال الصامت من 5173 لتبقى التعليمات دقيقة.
- تنزيل MongoDB أو Chromium محجوب: اسمح بتنزيل الأدوات عبر الشبكة المعتمدة. يمكن تشغيل التطبيق بقاعدة MongoDB مثبتة بدل المؤقتة؛ سجل فشل اختبارات التكامل بوضوح حتى تتاح أدواتها.
- المهلة: تحقق من الاتصال وعنوان DB. زيادة مهلة DB مقيدة كي تبقى أقل من مهلة الواجهة.

## Seed وPlaces API

تأكد أولًا أن `server/.env` يشير إلى قاعدة التطوير المقصودة. الأمر التالي لا يحذف collections أو بيانات موجودة؛ ينفذ upsert للـDataset التجريبية `demo-v1`:

```sh
npm run db:seed
```

تشغيله أكثر من مرة آمن ولا يكرر السجلات. الناتج المتوقع: مصدر واحد، 5 أماكن، 5 عقد طريق، 4 وصلات، و5 سجلات محتوى. كل البيانات موسومة `dataMode: "demo"`.

شغّل الخادم ثم اختبر:

```sh
curl http://127.0.0.1:3001/api/places
curl "http://127.0.0.1:3001/api/places?category=market&interest=walking"
```

انسخ `id` من القائمة لاختبار التفاصيل:

```sh
curl http://127.0.0.1:3001/api/places/PLACE_ID
```

توثيق العقد الكامل والأخطاء في [API](docs/API.md)، وشرح Models وGeoJSON والـDataset في [DATA](docs/DATA.md). اختبارات `npm test` معزولة، و`npm run test:integration` يشغّل MongoDB حقيقية مؤقتة ويختبر Models والـSeed والـAPI دون لمس Atlas.

## حالة التحقق من S1

التنفيذ البرمجي لطبقة البيانات وPlaces API موجود، لكن حالة القبول النهائية موثقة في `docs/PROGRESS.md`. لا تعتبر S1 مكتملة ما لم ينجح اتصال Atlas الحقيقي وSeed وقراءة Places API من القاعدة، بالإضافة إلى الاختبارات والبناء.

## متابعة العمل

اقرأ [سجل التقدم](docs/PROGRESS.md) و[القرارات التقنية](docs/DECISIONS.md). المهمة التالية **S2-01: عرض الأماكن من API داخل واجهة React**.
# S3 Journey Builder

S3 adds deterministic personalized day journeys without any AI or external maps provider. Start MongoDB, seed the demo dataset, then run the app:

```sh
npm run db:seed
npm run dev
```

Open http://127.0.0.1:5173 and use the journey builder form. The client calls `POST /api/journeys/preview` for an unsaved plan, then `POST /api/journeys` to save it, and reads the saved details with `GET /api/journeys/:id`.

Useful direct API smoke request:

```sh
curl.exe -X POST http://127.0.0.1:3001/api/journeys/preview ^
  -H "Content-Type: application/json" ^
  -d "{\"selectedDate\":\"2026-09-12\",\"startLocation\":\"Damascus Gate\",\"availableHours\":2,\"budgetMinor\":5000,\"preferredLanguage\":\"ar\",\"interests\":[\"walking\",\"culture\"],\"accessibilityRequirements\":[],\"pace\":\"balanced\",\"sessionId\":\"local-demo-session\"}"
```

The planner uses only stored places, route nodes, and route edges. Missing opening hours, route legs, costs, or accessibility facts are surfaced as estimates or warnings rather than invented as precise facts.

# S4 Journey Management

S4 adds a practical saved-journey management flow. From http://127.0.0.1:5173, use **Create Journey** to preview/save, then open **My Journeys** to list saved journeys, open details, mark a journey active or completed, and archive it.

Updated journey endpoints:

```sh
GET /api/journeys?userId=USER_ID
GET /api/journeys?sessionId=SESSION_ID
GET /api/journeys/JOURNEY_ID
PATCH /api/journeys/JOURNEY_ID/status
```

Allowed persisted statuses are `planned`, `active`, `completed`, and `archived`. Listing returns summary fields only: id, title, status, created/updated timestamps, estimated duration/cost, stops count, and warnings count. Details returns the full saved journey.

Status update example:

```sh
curl.exe -X PATCH http://127.0.0.1:3001/api/journeys/JOURNEY_ID/status ^
  -H "Content-Type: application/json" ^
  -d "{\"status\":\"active\"}"
```

Verification:

```sh
npm.cmd run test -w server
npm.cmd run test -w client
npm.cmd run test:integration
npm.cmd run build
```

Known limitations: there is still no authentication, so the local UI uses a development `sessionId`; archive is implemented as a status transition rather than hard delete; journey summaries are intentionally compact and require the details endpoint for ordered stops.

# S5 Living Guide / Guided Journey Experience

S5 turns a saved journey into an interactive guide. Create and save a journey, open **My Journeys**, open details, then use **Start Journey** to enter Guide Mode. Guide Mode shows the current stop, next stop, progress, remaining estimated time, deterministic guide text from stored place/content data, warnings, and accessibility notes.

Guide/progress endpoints:

```sh
POST /api/journeys/JOURNEY_ID/start
GET /api/journeys/JOURNEY_ID/guide
PATCH /api/journeys/JOURNEY_ID/progress
POST /api/journeys/JOURNEY_ID/stops/STOP_ID/visit
POST /api/journeys/JOURNEY_ID/stops/STOP_ID/skip
POST /api/journeys/JOURNEY_ID/complete
```

Starting a journey sets it to `active`. Visiting or skipping stops advances progress. Completing the journey sets status to `completed`. Archived journeys are locked and return `409` for modification attempts.

Guide mode remains deterministic: it uses the saved journey stops plus existing published content/place descriptions. It does not use GPS, maps, AI generation, or external APIs.

Known limitations: progress is manual, not location-aware; guide content is only as rich as the current demo content; local tips are reserved in the response shape but empty until a data source exists; no authentication is present yet.

# S6 Jerusalem Passport + Local Impact

S6 adds a digital Jerusalem Passport linked to the current `userId` or local demo `sessionId`. In the local UI, open **Jerusalem Passport** after using Guide Mode. Visiting stops and completing journeys awards deterministic stamps, updates challenge progress, and recalculates local impact.

Passport endpoints:

```sh
GET /api/passport?userId=USER_ID
GET /api/passport?sessionId=SESSION_ID
GET /api/passport/challenges
POST /api/passport/recalculate
```

Stamp types include `place_visit`, `journey_completed`, `culture`, `history`, `food`, `market`, `accessibility`, and `walking`. Stamp awarding is idempotent by stamp key, so repeating the same visit action does not duplicate the same place/type stamp.

Challenges:

- Visit 3 cultural places
- Complete one full Jerusalem day journey
- Visit a market/local business stop
- Complete a walking-focused journey
- Visit places from at least 3 different categories

Local impact is calculated from visited places marked with `localImpact`, grouped by `localImpactCategory` (`food`, `crafts`, `market`, `culture`, `heritage`). The response includes local stops visited, categories supported, an estimated score, and a short message.

Known limitations: this is not a payment or donation feature; impact is an educational estimate based on demo metadata. There is still no authentication, GPS, maps, or external API integration.

# S7 Admin / Data Management

S7 adds a practical admin/data layer for demo maintenance. Open **Admin** in the local app to see summary cards, data quality warnings, places, route edges, and a simple place create/edit form.

Admin endpoints:

```sh
GET /api/admin/summary
GET /api/admin/quality
GET /api/admin/places
POST /api/admin/places
PATCH /api/admin/places/PLACE_ID
PATCH /api/admin/places/PLACE_ID/publish
DELETE /api/admin/places/PLACE_ID
GET /api/admin/routes
POST /api/admin/routes
PATCH /api/admin/routes/ROUTE_ID
DELETE /api/admin/routes/ROUTE_ID
```

`DELETE` archives records rather than hard-deleting them. Archived places are unpublished and excluded from public place listings and journey planning.

Data quality checks include missing accessibility data, opening hours, guide/story text, local impact metadata, broken route edges, and incomplete published places.

Admin token note: S7 introduced the admin surface, and S8 adds optional write protection. If `ADMIN_API_TOKEN` is set in `server/.env`, create/update/publish/archive actions must include the `X-Admin-Token` header. Read-only admin demo endpoints remain available without the token.

Demo data notes: places now include accessibility fields, local impact metadata, local tips, and route edges remain available for deterministic planning. Admin-created published places immediately become visible through `/api/places` and journey planning.

# S8 Final Demo Readiness

QudsPath is now a demo-ready React/Vite + Express + MongoDB application for creating guided Jerusalem day journeys.

Final local commands:

```sh
npm ci
Copy-Item server/.env.example server/.env
npm.cmd run db:seed
npm.cmd run dev
```

Open `http://127.0.0.1:5173/`.

Verification commands:

```sh
npm.cmd run test -w server
npm.cmd run test -w client
npm.cmd run test:integration
npm.cmd run build
```

Production-style local preview:

```sh
npm.cmd run build
npm.cmd start -w server
npm.cmd run preview -w client
```

Environment variables:

- `MONGODB_URI`: required by the server.
- `HOST`: server bind host, defaults to `127.0.0.1`.
- `PORT`: server port, defaults to `3001`.
- `MONGODB_TIMEOUT_MS`: bounded DB timeout.
- `MONGODB_RETRY_MS`: initial reconnect interval.
- `ADMIN_API_TOKEN`: optional; when set, admin write endpoints require `X-Admin-Token`.
- `API_PROXY_TARGET`: optional client dev/preview proxy target, never a secret.

Deployment notes:

- Deploy the server as a Node service with the server env vars above.
- Deploy the client as a Vite static build or run Vite preview for demos.
- For MongoDB Atlas, set network access/allowed IPs for the server environment and use a least-privileged database user.
- Do not put MongoDB credentials or admin tokens in `VITE_` or client env vars.

Demo script: see [docs/DEMO.md](docs/DEMO.md).

Final known limitations:

- Demo content is synthetic and should be reviewed before production.
- Admin auth is token-based, not role-based.
- No GPS, maps, payments, AI generation, or external data providers are used.
- Local impact is an educational estimate from stored metadata.

# Desktop Frontend Refresh

The client now uses a desktop-first routed React interface inside the existing Vite workspace. It keeps all S0-S8 APIs and adds practical web routes:

```sh
/
/about
/places
/places/:id
/planner
/journey
/journey/active
/journeys
/saved
/passport
/profile
/signin
/register
/forgot-password
/reset-password
/admin
/admin/places
/admin/places/new
/admin/places/:id/edit
/admin/content
/admin/sources
/admin/quality
```

Real API-backed pages:

- Home featured places, Explore, and Place Details use `GET /api/places`.
- Planner and Journey Results use `POST /api/journeys/preview` and `POST /api/journeys`.
- My Journeys and Guide Mode use the saved journey and guide APIs.
- Passport uses the passport APIs.
- Admin Overview, Places, Create/Edit, Content visibility, routes summary, and Quality use existing admin APIs.

UI-only or local-only pages:

- Auth pages are visual only: **AUTH UI READY - BACKEND AUTH PENDING**.
- Profile is visual/read-only until user/profile APIs exist.
- Saved Places uses browser localStorage only; no backend persistence is added.
- Admin Sources has an informational state because no standalone admin source endpoint exists yet.

Admin write actions still use `X-Admin-Token` only when the server has `ADMIN_API_TOKEN` configured. Never put that token in a `VITE_` variable.
