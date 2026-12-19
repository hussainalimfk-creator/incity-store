# inCity Store — Technical Architecture

## 1. Cost-Zero Architecture Overview

- **Frontend:** React 19 + TypeScript + Vite + Vanilla CSS (Zero CSS framework bloat, fast First Contentful Paint for mobile Meta ad traffic).
- **Backend:** Express.js (`server.js`) running on Node.js (`Cloud Run` Starter Tier, `europe-west1`, `$0/month`).
- **Database:** Firestore Enterprise named database (`incity-store-db`, `--free-tier-limited`).
- **Authentication:** Firebase Authentication (Google Sign-In only via `signInWithPopup`; backend verifies ID tokens with `firebase-admin/auth`).
- **Image Pipeline:** Client-side HTML5 Canvas resizes S23 Ultra camera photos (max `1000px`) and compresses them to `WebP` (~40–100 KB) before uploading to `POST /api/admin/images`. Stored in Firestore `product_images` and served via `GET /api/images/:id` through a 48 MB server-side in-memory LRU cache with request coalescing, `ETag` (`304`), and `Cache-Control: public, max-age=31536000, immutable`.
- **Server-Side Caching Layer:** Public storefront traffic reads active catalog & settings from cached `GET /api/storefront` (5-minute TTL + `ETag` + request coalescing, zero client Firestore reads per shopper), and Meta CAPI/order shipping reads use a 5-minute cached store config — cutting Firestore reads by 95%+. Admin catalog & settings writes invalidate the cache immediately via `PUT /api/admin/settings` and `POST /api/admin/cache/invalidate`.

---

## 2. Firestore Data Model (`incity-store-db`)

| Collection | Client Read | Client Write | Purpose |
|---|---|---|---|
| `categories/{id}` | Public | Admin only (validated) | Unlimited categories (Watches today; Clothing/Accessories later) with suggested attribute schemas |
| `products/{id}` | Public | Admin only (validated) | Bilingual products (`titleAr/En`, `descriptionAr/En`), specs (`attributes[]`), and `hasVariants` + `variants[]` for sizes/colors |
| `orders/{id}` | Admin only | Server only (`false`) | COD orders created via `POST /api/orders` (server-verified pricing & shipping fee) and updated via `PATCH /api/admin/orders/:id` |
| `product_images/{id}` | Server only (`false`) | Server only (`false`) | Compressed WebP product photos served via `/api/images/:id` |
| `store_settings/public` | Public | Server only (`false`) | Store branding, currency (`IQD`/`USD`), editable shipping zones (Baghdad `5000`, Governorates `7000`), and public `metaPixelId` |
| `store_secrets/integrations` | Server only (`false`) | Server only (`false`) | Protected Meta CAPI Access Token and `allowedAdminEmails[]` allowlist — never exposed to browsers |
| `admins/{uid}` | Own doc only | Server only (`false`) | Verified admin membership documents bootstrapped atomically via `POST /api/admin/bootstrap` |

---

## 3. Meta Pixel + Conversions API (CAPI) Deduplication Flow

1. Storefront loads `metaPixelId` from `store_settings/public` and initializes Meta `fbq('init', metaPixelId)` + `PageView`.
2. Every conversion event (`ViewContent`, `AddToCart`, `InitiateCheckout`, `Purchase`) generates a unique `event_id` (e.g. `inc_pur_<uuid>`).
3. On COD checkout submission:
   - Frontend sends `POST /api/orders` including `metaEventId`, `_fbp`, and `_fbc` cookies.
   - Backend validates item prices & shipping fee, persists the order, hashes customer phone/name/city (`SHA-256`), and posts the server-side `Purchase` event to Meta Graph API `v21.0` using the **same `metaEventId`**.
   - Frontend simultaneously calls `fbq('track', 'Purchase', { value, currency, content_ids, content_type: 'product' }, { eventID: metaEventId })`.
4. Meta Events Manager automatically deduplicates browser + server events sharing `event_id`, maximizing Event Match Quality (EMQ) for COD campaigns.

---

## 4. Smart Arabic/Iraqi → Luxury English Translation Flow

1. Store owner types product title & description naturally in Arabic or Iraqi dialect on their S23 Ultra.
2. Tapping **"ترجمة تلقائية للإنجليزية"** calls `POST /api/admin/translate`.
3. Server pre-normalizes common Iraqi horology & apparel expressions (e.g. `ضد المي` → `مقاومة للماء`, `سير ستيل` → `سوار من الفولاذ المقاوم للصدأ`, `تجي وياها علبة` → `تأتي مع علبة فاخرة`), translates via free translation endpoint with automatic fallback to an offline curated luxury glossary, and polishes phrasing into clean commercial English.
