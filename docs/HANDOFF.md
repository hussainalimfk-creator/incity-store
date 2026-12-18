# Agent & Multi-Account Handoff Guide (`inCity Store`)

> **للمستخدم (كيف تكمل الشغل من حساب ثاني إذا خلص الـ limit؟):**
> 1. افتح محادثة جديدة في حسابك الثاني واربط مستودع GitHub هذا: `hussainalimfk-creator/incity-store`.
> 2. اكتب للوكيل هذه الرسالة فقط:
>    **"اقرأ ملف `docs/HANDOFF.md` و`docs/PROJECT_STATUS.md` ثم نفّذ التعديل المطلوب: [اكتب التعديل هنا]"**
> 3. **ملاحظة مهمة بخصوص النشر على Google Cloud:** المشروع السحابي الحالي (`geometric-haven-h5zxv`) مربوط بحساب Google الشخصي `hussainalimfk@gmail.com`.
>    - لتعديل الكود وتطوير الميزات وحفظها في GitHub: تقدر تستخدم **أي حساب** بدون مشاكل.
>    - لنشر التعديلات الجديدة على نفس الرابط الحي في Google Cloud Run: يجب أن يكون النشر من نفس حساب Google (`hussainalimfk@gmail.com`) — أو يمكنك ربط نفس المستودع بحساب آخر ونشره على مشروع سحابي جديد بسهولة باستخدام نفس خطوات النشر أدناه.

---

## Locked Environment & Cloud Identifiers

- **Repository:** `https://github.com/hussainalimfk-creator/incity-store` (branch: `main`)
- **GCP Project ID:** `geometric-haven-h5zxv` (Google Cloud Starter Tier — Free)
- **Canonical Region:** `europe-west1`
- **Firestore Database ID:** `incity-store-db` (configured in `firebase-applet-config.json`)
- **Cloud Run Service Name:** `incity-store`
- **Live Storefront URL:** `https://incity-store-706241801409.europe-west1.run.app`
- **Live Admin Dashboard URL:** `https://incity-store-706241801409.europe-west1.run.app/admin`
- **Alternate Cloud Run URL:** `https://incity-store-tinggjc2dq-ew.a.run.app`
- **Initial Owner Email:** `hussainalimfk@gmail.com` (additional admin emails managed in Firestore `store_secrets/integrations` via Admin Dashboard → Settings)
- **Firestore Security Rules Score:** `4/5` (independently audited and deployed to `cloud.firestore/incity-store-db`)

---

## Key Architectural Invariants (DO NOT BREAK)

1. **Zero-Cost Starter Tier:** Do NOT add paid services, Secret Manager calls, Cloud Storage buckets, or `--max > 1` scaling unless the owner explicitly decides to upgrade billing.
2. **Mobile-First S23 Ultra Admin UX:** Every admin workflow MUST remain usable one-handed on a `~412px` mobile viewport with zero desktop-only tables or steps.
3. **Auth & Security Rules:**
   - Firebase Auth (Google Sign-In via `signInWithPopup`) ONLY — never replace with password/JWT auth.
   - `orders`, `admins`, `product_images`, `store_settings`, and `store_secrets` are server-owned for writes (`allow write: if false;` in `firestore.rules`).
   - Never expose `metaCapiAccessToken` to the browser.
4. **No Dockerfile:** Deploy directly via `gcloud alpha run deploy` with `--source . --no-build --base-image=nodejs22 --run-upload --max=1 --no-cpu-boost --region=europe-west1`.
5. **Extensible Schema:** Preserve `categories.attributeKeys` and `products.hasVariants` / `products.variants[]` so Clothing & Accessories can be added anytime without migrations.

---

## Common Maintenance Commands

```bash
# Install & verify locally
bun install
npm run typecheck
npm run build
node --check server.js

# Redeploy to Cloud Run (when signed into hussainalimfk@gmail.com)
CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy incity-store \
  --project=geometric-haven-h5zxv \
  --source . --no-build --base-image=nodejs22 --run-upload \
  --region=europe-west1 --allow-unauthenticated \
  --max=1 --no-cpu-boost --labels=managed-by=antigravity --quiet

# Release Firestore rules after any rule change
gcloud alpha firebase security-rules release cloud.firestore/incity-store-db \
  --source=firestore.rules --project=geometric-haven-h5zxv --quiet
```

---

## Current State & Next Steps (v1.0 Live)

- **Done:** Full storefront, bilingual auto-detection (`ar`/`en`), COD checkout with editable shipping zones (`Baghdad 5,000 IQD`, `Other Governorates 7,000 IQD`), S23 Ultra mobile Admin Dashboard, client-side WebP camera compression, 1-tap Iraqi/Arabic → English auto-translator, Meta Pixel + CAPI deduplication, audited Firestore rules (`4/5`), and live Cloud Run deployment.
- **Next optional enhancements (when requested by owner):**
  1. Map a free custom `.cloud.run` URL (e.g. `incity-store.cloud.run` or `incity-watches.cloud.run`) and re-authorize it in Firebase Auth.
  2. Add future Clothing/Accessories categories via Admin Dashboard → Categories (schema already supports variants & attributes).
  3. Optionally tighten `firestore.rules` catalog reads (`resource.data.isActive == true || isAdmin()`) alongside storefront `where('isActive', '==', true)` query if drafting unpublished products confidentially becomes important.
