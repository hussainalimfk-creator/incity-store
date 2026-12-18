# inCity Store

Minimalist, bilingual (**Arabic RTL / English LTR**) luxury watch & lifestyle e-commerce storefront built for high-converting Meta Ads campaigns, paired with a **100% mobile-first Admin Dashboard** designed for one-handed operation on **Samsung Galaxy S23 Ultra**.

## Key Features

- **Bilingual Storefront (Auto-Detect AR/EN):** Automatically adapts to the shopper's Facebook/mobile browser language (`RTL` Arabic / `LTR` English) with an instant toggle.
- **Cash-on-Delivery (COD) Fast Checkout:** Frictionless checkout with dynamic delivery fees configurable by the owner from mobile (defaults: Baghdad `5,000 IQD`, Other Governorates `7,000 IQD`).
- **Meta Pixel + Conversions API (CAPI):** Full standard e-commerce events (`PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout`, `Purchase`) with shared `event_id` deduplication and hashed server-side PII.
- **S23 Ultra Mobile-First Admin Dashboard (`/admin`, PWA-ready):**
  - One-tap **Google Sign-In** (owner + authorized team allowlist).
  - Add/edit products & unlimited categories directly from mobile.
  - **Automatic Client-Side WebP Compression** for phone camera photos (~4 MB → ~60 KB) before upload.
  - **1-Tap Smart Iraqi/Arabic → Luxury English Auto-Translation** with a built-in horology & fashion glossary.
  - **Future-Ready Variants & Attributes:** Simple mode for watches today; one toggle enables size/color variants and per-variant stock for clothing & accessories tomorrow.
  - Real-time COD order inbox with 1-tap Call, WhatsApp, and status updates.

## Documentation & Multi-Account Handoff

- [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) — Live milestone checklist and progress tracker.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — System design, Firestore schema, security rules, and Meta Pixel + CAPI flow.
- [`docs/HANDOFF.md`](docs/HANDOFF.md) — Complete handoff instructions to resume development seamlessly from any other AI account or machine.
- [`docs/ADMIN_GUIDE_AR.md`](docs/ADMIN_GUIDE_AR.md) — Simple Arabic user guide for managing the store from a Galaxy S23 Ultra.

## Quick Local Run

```bash
bun install
bun run build
npm start
# Open http://localhost:8080
```
