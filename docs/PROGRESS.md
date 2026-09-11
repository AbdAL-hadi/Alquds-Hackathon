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
