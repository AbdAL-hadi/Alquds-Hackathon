# QudsPath API — S1

جميع الردود JSON. عنوان التطوير المباشر `http://127.0.0.1:3001`، ومن الواجهة استخدم المسارات النسبية `/api/...` عبر Vite proxy. لا تُخزن ردود health مؤقتًا.

## Authentication (Phase 1)

Authentication uses a persistent server-side session. Passwords are hashed with Node `scrypt`. The browser receives an HttpOnly, SameSite cookie named `qudspath_session`; only its hash is stored in `UserSession`.

### `POST /api/auth/register`

Accepts `displayName`, `email`, `password`, and an optional guest `sessionId`. A successful registration returns the public user object and sets the session cookie. If the guest session contains unclaimed data, its journeys and passport are claimed by the new user.

### `POST /api/auth/login`

Accepts `email` and `password`. Invalid credentials always return `401 INVALID_CREDENTIALS` with the generic message `Invalid email or password`.

### `POST /api/auth/logout`

Deletes the current server session and clears the cookie. Returns `204`.

### `GET /api/auth/me`

Returns the authenticated public user as `{ data: user }`, or `401 AUTHENTICATION_REQUIRED`.

### `PATCH /api/auth/me`

Authenticated users may update `displayName`, `preferredLanguage`, and `avatarUrl`. Email and password changes are not part of Phase 1.

Journey and passport endpoints use the authenticated cookie identity when present. Guest callers may continue using their `sessionId`; a client-supplied `userId` cannot select another authenticated user's records.

## Feed photo sharing (Phase 2)

`FeedPost` stores `authorId`, optional `journeyId` and `placeId`, a Cloudinary `imageUrl`, optional `storagePublicId` and caption, plus `visibility` and `status`. It never stores an image file or base64 payload. The server uses `multer` memory storage and accepts one JPEG, PNG, or WebP image no larger than 5 MB.

### `GET /api/feed?page=1&limit=10`

Returns published public posts newest first with pagination. Each post exposes a safe author object containing only `id` and `displayName`, an optional place name, an optional journey ID as context, the image URL, caption, and timestamps. Email, password fields, and private journey details are never included.

### `GET /api/feed/posts/:id`

Returns a public post. An authenticated owner may also read their own non-archived private post; other private posts return `404`.

### `POST /api/feed/posts`

Requires authentication and accepts `multipart/form-data` fields: `image`, optional `caption`, `journeyId`, and `placeId`. The journey must belong to the authenticated user. When a place is supplied with a journey, it must be present in that journey's `orderedStops`; this is a content link and does not claim GPS verification. Missing Cloudinary configuration returns `503 MEDIA_STORAGE_NOT_CONFIGURED`.

### `DELETE /api/feed/posts/:id`

The post owner may delete their post. A request carrying the configured `X-Admin-Token` may delete any post. The Feed record is removed and Cloudinary cleanup is attempted; the linked user, journey, passport, and place are never removed. Invalid files return a safe error, including `400 INVALID_IMAGE_TYPE` or `413 FILE_TOO_LARGE`.

Cloudinary configuration belongs only in `server/.env`: `MEDIA_PROVIDER`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. These values are never sent to React or logged.

## Profile + Passport (Phase 3)

### `GET /api/profile`

Requires the authenticated `qudspath_session` cookie. The server resolves the user ID from that cookie and returns `{ data: { user, passport, journeys, feedPosts, feedPostCount } }`. Journey rows are safe summaries with progress counts. Feed rows are limited to the current user's non-archived posts and expose no email, password material, session token, or storage secret. Query parameters cannot select another user's data.

### `PATCH /api/profile`

Requires authentication and accepts only safe profile fields: `displayName`, `preferredLanguage` (`ar` or `en`), and optional `avatarUrl`. The response is the same public user shape used by `/api/auth/me`; ownership, password, role, timestamp, and Passport fields are ignored and never returned.

The Profile client keeps the existing guest session and does not create an account automatically. Registering with the guest session still claims its unowned journeys and Passport stamps through the existing idempotent migration.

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
