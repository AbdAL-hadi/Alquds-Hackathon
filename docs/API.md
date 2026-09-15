# QudsPath API — S1

جميع الردود JSON. عنوان التطوير المباشر `http://127.0.0.1:3001`، ومن الواجهة استخدم المسارات النسبية `/api/...` عبر Vite proxy. لا تُخزن ردود health مؤقتًا.

## `GET /api/health`

يفحص الخادم واتصال MongoDB الحالي عبر ping حقيقي.

```json
{
  "status": "ready",
  "server": "up",
  "database": "up"
}
```

الحالة `200` عند الجاهزية، و`503` مع `database: "down"` عند تعذر MongoDB.

## `GET /api/places`

يعيد الأماكن المنشورة فقط بترتيب ثابت حسب `slug`. الفلاتر الاختيارية:

- `category`: واحدة من `landmark`, `market`, `religious`, `museum`, `viewpoint`.
- `interest`: واحدة من `history`, `architecture`, `culture`, `food`, `spirituality`, `photography`, `walking`.

يمكن جمع الفلترين، وعندها يجب أن يطابق المكان كليهما.

```http
GET /api/places?category=market&interest=walking
```

```json
{
  "data": [
    {
      "id": "68c000000000000000000001",
      "slug": "demo-market-lane",
      "name": { "ar": "محطة السوق التجريبية", "en": "Demo Market Stop" },
      "description": { "ar": "بيانات عرض تجريبية.", "en": "Demo data." },
      "location": { "type": "Point", "coordinates": [35.23118, 31.77992] },
      "category": "market",
      "interests": ["walking", "culture", "food"],
      "visitMinutes": 20,
      "costMinor": null,
      "currency": null,
      "openingHours": null,
      "timezone": "Asia/Jerusalem",
      "isLocal": null,
      "dataMode": "demo"
    }
  ],
  "meta": { "count": 1, "datasetVersion": "demo-v1" }
}
```

فلتر مجهول أو مكرر يعيد `400`:

```json
{
  "error": {
    "code": "INVALID_FILTER",
    "message": "Invalid category or interest filter"
  }
}
```

## `GET /api/places/:id`

يقبل MongoDB ObjectId من 24 خانة hexadecimal. يعيد المكان المنشور مع محتواه المنشور والمصادر المرتبطة به. لا يعيد `__v` أو timestamps أو حالة النشر أو حقول الربط الداخلية.

```http
GET /api/places/68c000000000000000000001
```

```json
{
  "data": {
    "id": "68c000000000000000000001",
    "slug": "demo-market-lane",
    "name": { "ar": "محطة السوق التجريبية", "en": "Demo Market Stop" },
    "description": { "ar": "بيانات عرض تجريبية.", "en": "Demo data." },
    "location": { "type": "Point", "coordinates": [35.23118, 31.77992] },
    "category": "market",
    "interests": ["walking", "culture", "food"],
    "visitMinutes": 20,
    "costMinor": null,
    "currency": null,
    "openingHours": null,
    "timezone": "Asia/Jerusalem",
    "isLocal": null,
    "dataMode": "demo",
    "content": [
      {
        "id": "68c000000000000000000002",
        "language": "ar",
        "shortText": "محتوى تجريبي.",
        "detailedText": "محتوى تجريبي موسوم بوضوح.",
        "facts": [],
        "contentType": "factual",
        "revision": 1,
        "reviewedAt": null,
        "dataMode": "demo"
      }
    ],
    "sources": [
      {
        "id": "68c000000000000000000003",
        "key": "qudspath-demo-source-v1",
        "title": "QudsPath demonstration dataset",
        "publisher": "QudsPath development team",
        "url": null,
        "reference": "Synthetic fixture for software testing; not a verified historical source.",
        "accessedAt": "2026-09-11T00:00:00.000Z",
        "license": "Development use only",
        "permission": "Demo data only",
        "dataMode": "demo"
      }
    ]
  }
}
```

معرف صحيح لمكان غير موجود أو غير منشور يعيد `404 PLACE_NOT_FOUND`. معرف بصيغة غير صحيحة يعيد `400 INVALID_PLACE_ID`. إذا لم تكن MongoDB جاهزة، يعيد مسارا الأماكن `503` قبل تنفيذ الاستعلام:

```json
{
  "error": {
    "code": "DATABASE_UNAVAILABLE",
    "message": "Database unavailable"
  }
}
```

تعارض مفتاح فريد يعاد بأمان كـ`409 DUPLICATE_RESOURCE` دون تفاصيل MongoDB الداخلية.
## `POST /api/routes/directions`

Returns live walking directions from OpenRouteService when `ORS_API_KEY` is configured on the server. The ORS key is never accepted from, or returned to, the browser. This endpoint does not require MongoDB readiness.

Request:

```json
{
  "start": { "longitude": 35.23028, "latitude": 31.78153 },
  "end": { "longitude": 35.23204, "latitude": 31.77865 },
  "waypoints": [],
  "profile": "foot-walking"
}
```

Only `foot-walking` is currently allowed. Coordinates must be longitude/latitude pairs within normal WGS84 bounds.

Success:

```json
{
  "data": {
    "profile": "foot-walking",
    "distanceMeters": 420,
    "durationSeconds": 360,
    "geometry": { "type": "LineString", "coordinates": [] },
    "segments": [],
    "instructions": [],
    "source": "openrouteservice"
  }
}
```

Clean errors include `400 INVALID_DIRECTIONS_REQUEST`, `503 ORS_NOT_CONFIGURED`, `429 ORS_RATE_LIMITED`, `502 ORS_AUTH_FAILED`/`ORS_UNAVAILABLE`, and `504 ORS_TIMEOUT`. Provider stack traces, raw provider bodies, Authorization headers, and API keys are not returned.
