# inCity Store — Project Status Tracker

Last updated: 2026-12-18

## Current Status Summary
- **Store Name:** inCity Store
- **GitHub Repo:** `https://github.com/hussainalimfk-creator/incity-store`
- **GCP Project ID:** `geometric-haven-h5zxv` (Starter Tier — Free, Region: `europe-west1`)
- **Firestore Named Database:** `incity-store-db`
- **Firestore Rules Audit Score:** `4/5` (Released & Active)
- **Live Cloud Run URL:** `https://incity-store-706241801409.europe-west1.run.app`
- **Admin Dashboard URL (Mobile S23 Ultra):** `https://incity-store-706241801409.europe-west1.run.app/admin`

---

## Milestone Checklist

### Milestone 1 — Infrastructure & Repository Setup
- [x] Create public open-source GitHub repository (`hussainalimfk-creator/incity-store`)
- [x] Provision Google Cloud Starter Tier project (`geometric-haven-h5zxv`, `europe-west1`)
- [x] Bind `.firebaserc` and fetch `firebase-applet-config.json`
- [x] Create Firestore Enterprise database (`incity-store-db`, `--free-tier-limited`)
- [x] Enable Firebase Authentication (Google Sign-In)

### Milestone 2 — Backend, Data Model & Handoff Docs
- [x] Define extensible Firestore schema in `firebase-blueprint.json` (Watches + Variants for future Clothing/Accessories)
- [x] Build `server.js` (Express + Firebase Admin SDK, verified token auth, COD orders, Meta CAPI, WebP images, Smart Iraqi/Arabic → English translator, admin revocation sync)
- [x] Generate optimized studio WebP seed watch photos (`seed-assets/`)
- [x] Create `README.md`, `docs/PROJECT_STATUS.md`, `docs/ARCHITECTURE.md`, `docs/HANDOFF.md`, `docs/ADMIN_GUIDE_AR.md`

### Milestone 3 — Minimalist Storefront & Mobile Admin Dashboard
- [x] Build bilingual i18n engine (`ar` RTL / `en` LTR auto-detect) & Meta Pixel tracker
- [x] Build luxury watch storefront UI (Hero, Category Filter, Product Grid, Product Detail with Variants, COD Checkout Drawer)
- [x] Build Galaxy S23 Ultra Mobile-First Admin Dashboard (Orders real-time feed, Products CRUD + WebP camera compressor + 1-tap auto-translate, Categories CRUD, Settings + Shipping Zones + Meta Pixel/CAPI + Team Emails)

### Milestone 4 — Security Rules & Verification
- [x] Author strict `firestore.rules` aligned with `firebase-blueprint.json`
- [x] Audit `firestore.rules` with independent auditor — scored **4/5** (0 Critical, 0 Major, 0 Moderate)
- [x] Release verified ruleset to `cloud.firestore/incity-store-db`
- [x] Run TypeScript check (`npm run typecheck`), Vite production build (`npm run build`), and syntax check (`node --check server.js`)

### Milestone 5 — Live Cloud Run Deployment, Branding & Push
- [x] Deploy to Google Cloud Run (`incity-store`, `europe-west1`, Starter Tier)
- [x] Authorize live Cloud Run URLs in Firebase Auth domains
- [x] Redesign & integrate refined luxury **inCity Store** swan-and-gears logo across header, footer, admin dashboard, favicons, OG image, PWA icons (`192px`/`512px`), and midnight-navy + champagne-gold palette
- [x] Push final code & updated `docs/PROJECT_STATUS.md` + `docs/HANDOFF.md` to GitHub `main`

---

## Owner Post-Launch Quick Setup (From Mobile S23 Ultra)
- [ ] Sign in to `/admin` with `hussainalimfk@gmail.com` → **Settings** → add uncle's Gmail to **Authorized Admin Emails** & save
- [ ] Paste uncle's **Meta Pixel ID** (and optional **Conversions API Access Token** + **WhatsApp number**) in **Settings** & save
- [ ] On uncle's Galaxy S23 Ultra Chrome: open `/admin` → **Add to Home Screen** → sign in with uncle's Gmail → upload real watches!
- [ ] Optional: map a free custom `<subdomain>.cloud.run` URL (e.g. `incity-store.cloud.run` or `incity-watches.cloud.run`)
