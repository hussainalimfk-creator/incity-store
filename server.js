import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import {
  validateIraqiMobile,
  getIraqiPhoneErrorMessage,
} from './shared/iraqPhone.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8')
);

const adminApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({ projectId: firebaseConfig.projectId });

const adminAuth = getAuth(adminApp);
const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);

const INITIAL_OWNER_EMAIL = (
  process.env.INITIAL_OWNER_EMAIL || 'hussainalimfk@gmail.com'
).toLowerCase();

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '1.5mb' }));

// ---------- Utility Helpers ----------

function nowIso() {
  return new Date().toISOString();
}

function sha256Hex(value) {
  if (!value) return undefined;
  const normalized = String(value).trim().toLowerCase();
  if (!normalized) return undefined;
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

function normalizePhoneDigits(phone) {
  const parsed = validateIraqiMobile(phone);
  if (parsed.valid) return parsed.digitsOnly;
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('07') && digits.length === 11) {
    return '964' + digits.slice(1);
  }
  if (digits.startsWith('00')) return digits.slice(2);
  return digits;
}

function generateOrderNumber() {
  const num = Math.floor(1000 + Math.random() * 9000);
  const stamp = Date.now().toString().slice(-3);
  return `INC-${stamp}${num}`.slice(0, 12);
}

// ---------- Iraqi / Arabic -> Luxury English Smart Translator ----------

const IRAQI_TO_MSA_PHRASES = [
  [/ضد المي/g, 'مقاومة للماء'],
  [/ضد الماي/g, 'مقاومة للماء'],
  [/مقاوم للمي/g, 'مقاوم للماء'],
  [/ما يروح لونه[ا]?/g, 'لون ثابت لا يتغير'],
  [/لونها ما يتغير/g, 'لون ثابت لا يتغير'],
  [/لونه ما يتغير/g, 'لون ثابت لا يتغير'],
  [/ما يصد[يأ]/g, 'مقاوم للصدأ'],
  [/سير ستيل/g, 'سوار من الفولاذ المقاوم للصدأ'],
  [/سير جلد/g, 'سوار جلد طبيعي'],
  [/سير ربل|سير سيليكون/g, 'سوار سيليكون رياضي'],
  [/سير مشبك|سير شبك/g, 'سوار شبكي ميلانيز'],
  [/ستيل/g, 'فولاذ مقاوم للصدأ'],
  [/تجي وياها علبة|يجي وياها بوكس|مع بوكس/g, 'تأتي مع علبة فاخرة'],
  [/بوكس/g, 'علبة فاخرة'],
  [/شغل درجة اولى|درجة أولى|درجة اولى/g, 'جودة عالية فاخرة'],
  [/فد شي كلش حلو|كلش حلوة|كلش أنيقة/g, 'أنيقة جداً'],
  [/رجالي/g, 'رجالية'],
  [/نسائي/g, 'نسائية'],
  [/شبابي/g, 'عصرية'],
  [/ساعة ايد|ساعة يد/g, 'ساعة يد'],
  [/مينا اسود|مينا أسود/g, 'ميناء أسود'],
  [/مينا اخضر|مينا أخضر/g, 'ميناء أخضر'],
  [/مينا ابيض|مينا أبيض/g, 'ميناء أبيض'],
  [/مينا لؤلؤي/g, 'ميناء عرق اللؤلؤ'],
  [/كوارتز/g, 'حركة كوارتز دقيقة'],
  [/اوتوماتيك|أوتوماتيك/g, 'حركة أوتوماتيكية'],
  [/ضمان سنة/g, 'ضمان لمدة سنة'],
  [/قماش بارد/g, 'قماش ناعم ومريح'],
  [/فري سايز/g, 'مقاس موحد'],
  [/قياس/g, 'مقاس'],
];

const FALLBACK_GLOSSARY = [
  ['ساعات رجالية', "Men's Watches"],
  ['ساعات نسائية', "Women's Watches"],
  ['ملابس رجالية', "Men's Apparel"],
  ['ملابس نسائية', "Women's Apparel"],
  ['ملابس', 'Apparel'],
  ['إكسسوارات', 'Accessories'],
  ['اكسسوارات', 'Accessories'],
  ['ساعة يد', 'Wristwatch'],
  ['ساعة', 'Watch'],
  ['رجالية', "Men's"],
  ['نسائية', "Women's"],
  ['مقاومة للماء', 'Water-Resistant'],
  ['مقاوم للماء', 'Water-Resistant'],
  ['الفولاذ المقاوم للصدأ', 'Stainless Steel'],
  ['فولاذ مقاوم للصدأ', 'Stainless Steel'],
  ['سوار جلد طبيعي', 'Genuine Leather Strap'],
  ['سوار شبكي ميلانيز', 'Milanese Mesh Bracelet'],
  ['سوار', 'Strap'],
  ['ميناء عرق اللؤلؤ', 'Mother-of-Pearl Dial'],
  ['ميناء أسود', 'Obsidian Black Dial'],
  ['ميناء أخضر', 'Emerald Green Dial'],
  ['ميناء أبيض', 'Ivory White Dial'],
  ['ميناء', 'Dial'],
  ['حركة كوارتز دقيقة', 'Precision Quartz Movement'],
  ['حركة أوتوماتيكية', 'Automatic Movement'],
  ['ضمان لمدة سنة', '1-Year Warranty'],
  ['تأتي مع علبة فاخرة', 'Includes Luxury Presentation Box'],
  ['لون ثابت لا يتغير', 'Fade-Resistant Finish'],
  ['جودة عالية فاخرة', 'Premium Quality'],
  ['ذهبي', 'Gold'],
  ['فضي', 'Silver'],
  ['أسود', 'Black'],
  ['بني', 'Espresso Brown'],
  ['أخضر', 'Emerald'],
  ['أبيض', 'White'],
  ['مقاس', 'Size'],
  ['لون', 'Color'],
  ['قطن', 'Cotton'],
  ['فاخرة', 'Luxury'],
  ['أنيقة', 'Elegant'],
  ['كلاسيكية', 'Classic'],
  ['عصرية', 'Modern'],
];

function normalizeIraqiArabic(text) {
  let out = String(text || '').trim();
  for (const [pattern, replacement] of IRAQI_TO_MSA_PHRASES) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

function polishLuxuryEnglish(text, isTitle) {
  let out = String(text || '')
    .replace(/\bstainless steel bracelet\b/gi, 'Stainless Steel Bracelet')
    .replace(/\bstainless steel strap\b/gi, 'Stainless Steel Strap')
    .replace(/\bwater resistant\b/gi, 'Water-Resistant')
    .replace(/\bwaterproof\b/gi, 'Water-Resistant')
    .replace(/\bmother of pearl\b/gi, 'Mother-of-Pearl')
    .replace(/\bmen'?s watch\b/gi, "Men's Watch")
    .replace(/\bwomen'?s watch\b/gi, "Women's Watch")
    .replace(/\s+/g, ' ')
    .trim();

  if (isTitle && out.length > 0 && out.length <= 100) {
    const minor = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'of', 'in', 'on', 'with', 'to']);
    out = out
      .split(' ')
      .map((word, idx) => {
        if (!word) return word;
        if (idx > 0 && minor.has(word.toLowerCase())) return word.toLowerCase();
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }
  return out;
}

async function translateArabicToEnglish(rawText, isTitle = false) {
  const input = String(rawText || '').trim();
  if (!input) return '';
  // If already predominantly Latin/English, keep clean
  if (!/[\u0600-\u06FF]/.test(input)) return input;

  const normalized = normalizeIraqiArabic(input);

  // Attempt free Google Translate public endpoint (no key required)
  try {
    const url =
      'https://translate.googleapis.com/translate_a/single?client=gtx&sl=ar&tl=en&dt=t&q=' +
      encodeURIComponent(normalized);
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      headers: { 'User-Agent': 'inCityStore/1.0' },
    });
    if (res.ok) {
      const data = await res.json();
      const translated = Array.isArray(data?.[0])
        ? data[0].map((seg) => seg?.[0] || '').join('')
        : '';
      if (translated.trim()) {
        return polishLuxuryEnglish(translated, isTitle);
      }
    }
  } catch {
    // Fallback to MyMemory
  }

  // Fallback 2: MyMemory public translation API
  try {
    const mmUrl =
      'https://api.mymemory.translated.net/get?langpair=ar|en&q=' +
      encodeURIComponent(normalized.slice(0, 480));
    const res = await fetch(mmUrl, { signal: AbortSignal.timeout(4500) });
    if (res.ok) {
      const data = await res.json();
      const translated = data?.responseData?.translatedText || '';
      if (translated.trim() && !translated.includes('MYMEMORY WARNING')) {
        return polishLuxuryEnglish(translated, isTitle);
      }
    }
  } catch {
    // Fallback to glossary
  }

  // Fallback 3: Curated Horology & Fashion Glossary
  let result = normalized;
  for (const [ar, en] of FALLBACK_GLOSSARY) {
    result = result.split(ar).join(` ${en} `);
  }
  return polishLuxuryEnglish(result, isTitle);
}

// ---------- Auth & Admin Verification Middleware ----------

async function verifyCaller(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    const err = new Error('Missing Bearer token');
    err.status = 401;
    throw err;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    const err = new Error('Empty Bearer token');
    err.status = 401;
    throw err;
  }
  try {
    return await adminAuth.verifyIdToken(idToken);
  } catch {
    const err = new Error('Invalid or expired Firebase ID token');
    err.status = 401;
    throw err;
  }
}

async function requireAdmin(req, res, next) {
  try {
    const decoded = await verifyCaller(req);
    if (!decoded.email_verified) {
      return res.status(403).json({
        error: 'Forbidden: verified Google email is required.',
      });
    }
    const adminSnap = await db.collection('admins').doc(decoded.uid).get();
    if (!adminSnap.exists) {
      return res.status(403).json({
        error: 'Forbidden: account is not authorized as an inCity Store admin.',
      });
    }
    req.user = decoded;
    req.adminRecord = adminSnap.data();
    return next();
  } catch (err) {
    return res.status(err.status || 401).json({ error: err.message || 'Unauthorized' });
  }
}

// ---------- Server-Side In-Memory Cache Layer (Cost-Zero Free-Tier Optimizer) ----------

const CONFIG_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes (invalidated immediately on admin settings save)
const STOREFRONT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes (invalidated immediately on admin catalog edits)
const IMAGE_CACHE_MAX_BYTES = 48 * 1024 * 1024; // 48 MB cap inside Cloud Run memory
const IMAGE_CACHE_MAX_ITEMS = 600;

class ImageLruCache {
  constructor(maxBytes, maxItems) {
    this.maxBytes = maxBytes;
    this.maxItems = maxItems;
    this.map = new Map();
    this.totalBytes = 0;
    this.hits = 0;
    this.misses = 0;
  }

  get(id) {
    const entry = this.map.get(id);
    if (!entry) {
      this.misses += 1;
      return null;
    }
    this.hits += 1;
    // Refresh recency (move to tail)
    this.map.delete(id);
    this.map.set(id, entry);
    return entry;
  }

  set(id, entry) {
    if (!entry || !entry.buffer || entry.byteLength > this.maxBytes) return;
    const prev = this.map.get(id);
    if (prev) {
      this.totalBytes -= prev.byteLength;
      this.map.delete(id);
    }
    this.map.set(id, entry);
    this.totalBytes += entry.byteLength;

    while (this.totalBytes > this.maxBytes || this.map.size > this.maxItems) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.map.get(oldestKey);
      this.map.delete(oldestKey);
      if (oldest) this.totalBytes -= oldest.byteLength;
    }
  }

  delete(id) {
    const prev = this.map.get(id);
    if (!prev) return;
    this.totalBytes -= prev.byteLength;
    this.map.delete(id);
  }

  stats() {
    return {
      items: this.map.size,
      bytes: this.totalBytes,
      hits: this.hits,
      misses: this.misses,
    };
  }
}

const imageCache = new ImageLruCache(IMAGE_CACHE_MAX_BYTES, IMAGE_CACHE_MAX_ITEMS);
const inFlightImages = new Map();

let configCache = null; // { settings, secrets, expiresAt }
let inFlightConfig = null;

let storefrontCache = null; // { jsonString, etag, expiresAt, productCount, categoryCount }
let inFlightStorefront = null;

function computeWeakEtag(input) {
  return `W/"${crypto.createHash('sha1').update(input).digest('hex').slice(0, 16)}"`;
}

function invalidateConfigCache() {
  configCache = null;
}

function invalidateStorefrontCache() {
  storefrontCache = null;
}

async function getStoreConfigCached({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && configCache && now < configCache.expiresAt) {
    return configCache;
  }
  if (!forceRefresh && inFlightConfig) {
    return inFlightConfig;
  }

  const fetchPromise = (async () => {
    const [settingsSnap, secretsSnap] = await Promise.all([
      db.collection('store_settings').doc('public').get(),
      db.collection('store_secrets').doc('integrations').get(),
    ]);
    const entry = {
      settings: settingsSnap.data() || {},
      secrets: secretsSnap.data() || {},
      expiresAt: Date.now() + CONFIG_CACHE_TTL_MS,
    };
    configCache = entry;
    return entry;
  })();

  inFlightConfig = fetchPromise;
  try {
    return await fetchPromise;
  } finally {
    if (inFlightConfig === fetchPromise) {
      inFlightConfig = null;
    }
  }
}

async function getStorefrontCached() {
  const now = Date.now();
  if (storefrontCache && now < storefrontCache.expiresAt) {
    return { entry: storefrontCache, cacheStatus: 'HIT' };
  }
  if (inFlightStorefront) {
    const entry = await inFlightStorefront;
    return { entry, cacheStatus: 'HIT' };
  }

  const fetchPromise = (async () => {
    await ensureSeeded();
    const [catSnap, prodSnap, config] = await Promise.all([
      db.collection('categories').where('isActive', '==', true).get(),
      db.collection('products').where('isActive', '==', true).get(),
      getStoreConfigCached(),
    ]);

    const categories = catSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));

    const products = prodSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const payload = {
      categories,
      products,
      settings: config.settings,
      cachedAt: nowIso(),
    };
    const jsonString = JSON.stringify(payload);
    const entry = {
      jsonString,
      etag: computeWeakEtag(jsonString),
      expiresAt: Date.now() + STOREFRONT_CACHE_TTL_MS,
      productCount: products.length,
      categoryCount: categories.length,
    };
    storefrontCache = entry;
    return entry;
  })();

  inFlightStorefront = fetchPromise;
  try {
    const entry = await fetchPromise;
    return { entry, cacheStatus: 'MISS' };
  } finally {
    if (inFlightStorefront === fetchPromise) {
      inFlightStorefront = null;
    }
  }
}

// ---------- Meta Conversions API (CAPI) Helper ----------

async function sendMetaCapiEvent({
  eventName,
  eventId,
  eventSourceUrl,
  req,
  customer,
  customData,
  fbp,
  fbc,
}) {
  const { settings, secrets } = await getStoreConfigCached();

  if (!settings.metaPixelId || !settings.metaCapiEnabled || !secrets.metaCapiAccessToken) {
    return { status: 'skipped_unconfigured' };
  }

  const forwarded = req.headers['x-forwarded-for'];
  const clientIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
    req.socket?.remoteAddress ||
    undefined;
  const userAgent = req.headers['user-agent'] || undefined;

  const userData = {
    client_ip_address: clientIp,
    client_user_agent: userAgent,
    country: [sha256Hex('iq')],
  };

  if (fbp) userData.fbp = String(fbp).slice(0, 128);
  if (fbc) userData.fbc = String(fbc).slice(0, 128);

  if (customer?.phone) {
    const normalizedPhone = normalizePhoneDigits(customer.phone);
    if (normalizedPhone) userData.ph = [sha256Hex(normalizedPhone)];
  }
  if (customer?.name) {
    const parts = String(customer.name).trim().split(/\s+/);
    if (parts[0]) userData.fn = [sha256Hex(parts[0])];
    if (parts.length > 1) userData.ln = [sha256Hex(parts.slice(1).join(' '))];
  }
  if (customer?.city) {
    userData.ct = [sha256Hex(customer.city)];
  }

  const payload = {
    data: [
      {
        event_name: eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: 'website',
        event_source_url: eventSourceUrl || undefined,
        user_data: userData,
        custom_data: customData || {},
      },
    ],
  };

  if (settings.metaTestEventCode) {
    payload.test_event_code = String(settings.metaTestEventCode).trim();
  }

  const graphUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(
    settings.metaPixelId
  )}/events?access_token=${encodeURIComponent(secrets.metaCapiAccessToken)}`;

  try {
    const response = await fetch(graphUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        status: 'error',
        detail: body?.error?.message || `HTTP ${response.status}`,
      };
    }
    return { status: 'sent', eventsReceived: body?.events_received ?? 1 };
  } catch (err) {
    return { status: 'network_error', detail: err?.message || 'CAPI timeout' };
  }
}

// ---------- Idempotent Initial Store Seed ----------

let seedPromise = null;

async function ensureSeeded() {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const publicRef = db.collection('store_settings').doc('public');
      const secretsRef = db.collection('store_secrets').doc('integrations');
      const [publicSnap, secretsSnap] = await Promise.all([
        publicRef.get(),
        secretsRef.get(),
      ]);

      const ts = nowIso();

      if (!publicSnap.exists) {
        await publicRef.set({
          storeNameAr: 'inCity Store',
          storeNameEn: 'inCity Store',
          taglineAr: 'ساعات مختارة بعناية — أناقة هادئة وتفاصيل تدوم',
          taglineEn: 'Curated timepieces — quiet luxury in every detail',
          currency: 'IQD',
          whatsappPhone: '',
          shippingZones: [
            { id: 'baghdad', labelAr: 'بغداد', labelEn: 'Baghdad', fee: 5000 },
            {
              id: 'governorates',
              labelAr: 'باقي المحافظات',
              labelEn: 'Other Governorates',
              fee: 7000,
            },
          ],
          metaPixelId: '',
          metaCapiEnabled: false,
          metaTestEventCode: '',
          updatedAt: ts,
        });
      }

      if (!secretsSnap.exists) {
        await secretsRef.set({
          metaCapiAccessToken: '',
          allowedAdminEmails: [INITIAL_OWNER_EMAIL],
          updatedAt: ts,
        });
      }

      const catSnap = await db.collection('categories').limit(1).get();
      if (catSnap.empty) {
        const categories = [
          {
            id: 'mens-watches',
            slug: 'mens-watches',
            nameAr: 'ساعات رجالية',
            nameEn: "Men's Watches",
            descriptionAr: 'تصاميم فولاذية وكلاسيكية بلمسة عصرية دقيقة',
            descriptionEn: 'Brushed steel and classic dress silhouettes',
            sortOrder: 1,
            isActive: true,
            supportsVariants: false,
            attributeKeys: [
              { key: 'strap', labelAr: 'نوع السوار', labelEn: 'Strap' },
              { key: 'waterResistance', labelAr: 'مقاومة الماء', labelEn: 'Water Resistance' },
              { key: 'movement', labelAr: 'الحركة', labelEn: 'Movement' },
              { key: 'caseSize', labelAr: 'قطر الهيكل', labelEn: 'Case Size' },
            ],
            updatedAt: ts,
          },
          {
            id: 'womens-watches',
            slug: 'womens-watches',
            nameAr: 'ساعات نسائية',
            nameEn: "Women's Watches",
            descriptionAr: 'خطوط رفيعة ولمعان هادئ يليق بكل مناسبة',
            descriptionEn: 'Slender cases and luminous dials for every occasion',
            sortOrder: 2,
            isActive: true,
            supportsVariants: false,
            attributeKeys: [
              { key: 'strap', labelAr: 'نوع السوار', labelEn: 'Strap' },
              { key: 'waterResistance', labelAr: 'مقاومة الماء', labelEn: 'Water Resistance' },
              { key: 'movement', labelAr: 'الحركة', labelEn: 'Movement' },
              { key: 'caseSize', labelAr: 'قطر الهيكل', labelEn: 'Case Size' },
            ],
            updatedAt: ts,
          },
        ];

        for (const cat of categories) {
          const { id, ...data } = cat;
          await db.collection('categories').doc(id).set(data);
        }

        // Persist compressed seed images in Firestore product_images so /api/images/:id serves them
        const seedAssetsDir = path.join(__dirname, 'seed-assets');
        const assetMap = {
          'seed-men-obsidian': 'watch-men-obsidian.webp',
          'seed-men-leather': 'watch-men-leather.webp',
          'seed-women-pearl': 'watch-women-pearl.webp',
          'seed-women-emerald': 'watch-women-emerald.webp',
        };

        for (const [imgId, fileName] of Object.entries(assetMap)) {
          const filePath = path.join(seedAssetsDir, fileName);
          if (fs.existsSync(filePath)) {
            const buf = fs.readFileSync(filePath);
            await db.collection('product_images').doc(imgId).set({
              mimeType: 'image/webp',
              dataBase64: buf.toString('base64'),
              byteLength: buf.length,
              uploadedBy: 'system-seed',
              createdAt: ts,
            });
          }
        }

        const starterProducts = [
          {
            id: 'obsidian-steel-40',
            slug: 'obsidian-steel-40',
            categoryId: 'mens-watches',
            titleAr: 'ساعة أوبسيديان ستيل الرجالية',
            titleEn: 'Obsidian Brushed Steel 40mm',
            descriptionAr:
              'ساعة رجالية فاخرة بميناء أسود لامع وسوار من الفولاذ المقاوم للصدأ بتشطيب مصقول هادئ. مقاومة للماء للاستخدام اليومي وتأتي في علبة تقديم أنيقة مع ضمان سنة.',
            descriptionEn:
              'Refined men’s timepiece featuring a deep obsidian sunray dial and brushed 316L stainless steel bracelet. Everyday water-resistant construction presented in a signature gift box with a 1-year warranty.',
            price: 75000,
            compareAtPrice: 90000,
            stock: 14,
            isActive: true,
            isFeatured: true,
            imageUrls: ['/api/images/seed-men-obsidian'],
            attributes: [
              { labelAr: 'نوع السوار', labelEn: 'Strap', valueAr: 'فولاذ مقاوم للصدأ 316L', valueEn: '316L Stainless Steel' },
              { labelAr: 'مقاومة الماء', labelEn: 'Water Resistance', valueAr: '5 ATM (مقاومة للماء)', valueEn: '5 ATM Water-Resistant' },
              { labelAr: 'الحركة', labelEn: 'Movement', valueAr: 'كوارتز ياباني دقيق', valueEn: 'Japanese Quartz' },
              { labelAr: 'قطر الهيكل', labelEn: 'Case Size', valueAr: '40 ملم', valueEn: '40 mm' },
            ],
            hasVariants: false,
            variants: [],
            createdAt: ts,
            updatedAt: ts,
          },
          {
            id: 'atelier-rose-leather',
            slug: 'atelier-rose-leather',
            categoryId: 'mens-watches',
            titleAr: 'ساعة أتيليه جلد إسبريسو — روز غولد',
            titleEn: 'Atelier Champagne & Espresso Leather',
            descriptionAr:
              'تصميم كلاسيكي فائق النحافة بميناء شامبين دافئ وإطار روز غولد مع سوار جلد طبيعي بلون الإسبريسو الغني. مثالية للإطلالات الرسمية والمناسبات.',
            descriptionEn:
              'Ultra-slim dress watch pairing a warm champagne dial and rose-gold case with a hand-stitched espresso leather strap. Crafted for formal and evening wear.',
            price: 68000,
            compareAtPrice: 0,
            stock: 18,
            isActive: true,
            isFeatured: true,
            imageUrls: ['/api/images/seed-men-leather'],
            attributes: [
              { labelAr: 'نوع السوار', labelEn: 'Strap', valueAr: 'جلد طبيعي مطرّز', valueEn: 'Genuine Stitched Leather' },
              { labelAr: 'مقاومة الماء', labelEn: 'Water Resistance', valueAr: '3 ATM', valueEn: '3 ATM Splash-Resistant' },
              { labelAr: 'الحركة', labelEn: 'Movement', valueAr: 'كوارتز دقيق', valueEn: 'Precision Quartz' },
              { labelAr: 'قطر الهيكل', labelEn: 'Case Size', valueAr: '39 ملم', valueEn: '39 mm' },
            ],
            hasVariants: true,
            variants: [
              {
                id: 'strap-espresso',
                labelAr: 'سوار بني إسبريسو',
                labelEn: 'Espresso Brown Strap',
                price: 68000,
                stock: 10,
                sku: 'INC-AT-BRN',
              },
              {
                id: 'strap-obsidian',
                labelAr: 'سوار أسود كلاسيكي',
                labelEn: 'Classic Black Strap',
                price: 68000,
                stock: 8,
                sku: 'INC-AT-BLK',
              },
            ],
            createdAt: ts,
            updatedAt: ts,
          },
          {
            id: 'lumiere-pearl-mesh',
            slug: 'lumiere-pearl-mesh',
            categoryId: 'womens-watches',
            titleAr: 'ساعة لوميير لؤلؤي — سوار ميلانيز ذهبي',
            titleEn: 'Lumière Mother-of-Pearl Gold Mesh',
            descriptionAr:
              'ساعة نسائية ناعمة بميناء عرق اللؤلؤ الطبيعي وسوار ميلانيز ذهبي شبكي قابل للتعديل بسهولة دون الحاجة لفني ساعات. لون ثابت وأناقة يومية ناعمة.',
            descriptionEn:
              'Delicate women’s silhouette featuring an iridescent mother-of-pearl dial and a self-adjustable champagne-gold Milanese mesh bracelet with fade-resistant plating.',
            price: 62000,
            compareAtPrice: 75000,
            stock: 12,
            isActive: true,
            isFeatured: true,
            imageUrls: ['/api/images/seed-women-pearl'],
            attributes: [
              { labelAr: 'نوع السوار', labelEn: 'Strap', valueAr: 'شبكي ميلانيز ذهبي', valueEn: 'Gold Milanese Mesh' },
              { labelAr: 'مقاومة الماء', labelEn: 'Water Resistance', valueAr: '3 ATM', valueEn: '3 ATM Water-Resistant' },
              { labelAr: 'الحركة', labelEn: 'Movement', valueAr: 'كوارتز ياباني', valueEn: 'Japanese Quartz' },
              { labelAr: 'قطر الهيكل', labelEn: 'Case Size', valueAr: '32 ملم', valueEn: '32 mm' },
            ],
            hasVariants: false,
            variants: [],
            createdAt: ts,
            updatedAt: ts,
          },
          {
            id: 'vermeil-emerald-tank',
            slug: 'vermeil-emerald-tank',
            categoryId: 'womens-watches',
            titleAr: 'ساعة تانك زمردي الكلاسيكية',
            titleEn: 'Vermeil Emerald Tank Watch',
            descriptionAr:
              'ساعة نسائية مستطيلة مستوحاة من الكلاسيكيات الأوروبية بميناء أخضر زمردي عميق وإطار ذهبي مصقول وسوار جلد أسود رفيع.',
            descriptionEn:
              'Architectural rectangular tank timepiece finished with a deep emerald sunray dial, polished gold-tone case, and slender black calfskin strap.',
            price: 70000,
            compareAtPrice: 0,
            stock: 9,
            isActive: true,
            isFeatured: true,
            imageUrls: ['/api/images/seed-women-emerald'],
            attributes: [
              { labelAr: 'نوع السوار', labelEn: 'Strap', valueAr: 'جلد أسود ناعم', valueEn: 'Black Smooth Leather' },
              { labelAr: 'مقاومة الماء', labelEn: 'Water Resistance', valueAr: '3 ATM', valueEn: '3 ATM Splash-Resistant' },
              { labelAr: 'الحركة', labelEn: 'Movement', valueAr: 'كوارتز دقيق', valueEn: 'Precision Quartz' },
              { labelAr: 'قطر الهيكل', labelEn: 'Case Size', valueAr: '24 × 32 ملم', valueEn: '24 × 32 mm' },
            ],
            hasVariants: false,
            variants: [],
            createdAt: ts,
            updatedAt: ts,
          },
        ];

        for (const prod of starterProducts) {
          const { id, ...data } = prod;
          await db.collection('products').doc(id).set(data);
        }
      }
    } catch (err) {
      console.error('Seed check error:', err);
      seedPromise = null;
    }
  })();
  return seedPromise;
}

// ---------- Public API Endpoints ----------

app.get('/api/health', async (_req, res) => {
  await ensureSeeded();
  const imgStats = imageCache.stats();
  res.json({
    ok: true,
    service: 'incity-store',
    timestamp: nowIso(),
    cache: {
      storefrontCached: Boolean(storefrontCache && Date.now() < storefrontCache.expiresAt),
      configCached: Boolean(configCache && Date.now() < configCache.expiresAt),
      imageItems: imgStats.items,
      imageMB: Number((imgStats.bytes / (1024 * 1024)).toFixed(2)),
      imageHits: imgStats.hits,
      imageMisses: imgStats.misses,
    },
  });
});

app.get('/api/bootstrap-store', async (_req, res) => {
  await ensureSeeded();
  res.json({ ok: true });
});

// Cached public storefront bundle (categories + active products + public settings)
app.get('/api/storefront', async (req, res) => {
  try {
    const { entry, cacheStatus } = await getStorefrontCached();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.setHeader('ETag', entry.etag);
    res.setHeader('X-Cache', cacheStatus);

    if (req.headers['if-none-match'] === entry.etag) {
      return res.status(304).end();
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.send(entry.jsonString);
  } catch (err) {
    console.error('Storefront cache error:', err);
    return res.status(500).json({ error: 'Failed to load storefront catalog' });
  }
});

async function loadImageCached(id) {
  const cached = imageCache.get(id);
  if (cached) {
    return { entry: cached, cacheStatus: 'HIT' };
  }

  let fetchPromise = inFlightImages.get(id);
  if (fetchPromise) {
    const entry = await fetchPromise;
    return { entry, cacheStatus: entry ? 'HIT' : 'MISS' };
  }

  fetchPromise = (async () => {
    const snap = await db.collection('product_images').doc(id).get();
    if (!snap.exists) return null;
    const { mimeType, dataBase64 } = snap.data() || {};
    if (!dataBase64) return null;
    const buffer = Buffer.from(dataBase64, 'base64');
    const entry = {
      buffer,
      mimeType: mimeType || 'image/webp',
      byteLength: buffer.length,
      etag: computeWeakEtag(buffer),
    };
    imageCache.set(id, entry);
    return entry;
  })();

  inFlightImages.set(id, fetchPromise);
  try {
    const entry = await fetchPromise;
    return { entry, cacheStatus: 'MISS' };
  } finally {
    if (inFlightImages.get(id) === fetchPromise) {
      inFlightImages.delete(id);
    }
  }
}

app.get('/api/images/:id', async (req, res) => {
  try {
    const id = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id) return res.status(400).send('Invalid image id');

    const { entry, cacheStatus } = await loadImageCached(id);
    if (!entry) {
      return res.status(404).send('Image not found');
    }

    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', entry.etag);
    res.setHeader('X-Cache', cacheStatus);

    if (req.headers['if-none-match'] === entry.etag) {
      return res.status(304).end();
    }
    return res.send(entry.buffer);
  } catch (err) {
    console.error('Image serve error:', err);
    return res.status(500).send('Failed to load image');
  }
});

// Create COD Order (verifies prices & shipping fee from Firestore, triggers Meta CAPI Purchase)
app.post('/api/orders', async (req, res) => {
  try {
    await ensureSeeded();
    const {
      customerName,
      customerPhone,
      shippingZoneId,
      address,
      notes,
      items,
      locale,
      metaEventId,
      eventSourceUrl,
      fbp,
      fbc,
    } = req.body || {};

    if (!customerName || String(customerName).trim().length < 2) {
      return res.status(400).json({ error: 'Customer name is required' });
    }
    const phoneCheck = validateIraqiMobile(customerPhone);
    if (!phoneCheck.valid) {
      return res.status(400).json({
        error: getIraqiPhoneErrorMessage(phoneCheck.reason, locale === 'en' ? 'en' : 'ar'),
        code: `invalid_phone_${phoneCheck.reason}`,
      });
    }
    if (!address || String(address).trim().length < 4) {
      return res.status(400).json({ error: 'Delivery address is required' });
    }
    if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
      return res.status(400).json({ error: 'Cart items are required' });
    }

    const { settings } = await getStoreConfigCached();
    const zones = Array.isArray(settings.shippingZones) ? settings.shippingZones : [];
    const zone = zones.find((z) => z.id === shippingZoneId) || zones[0];
    if (!zone) {
      return res.status(400).json({ error: 'Invalid shipping zone' });
    }

    // Verify every product and variant price directly against Firestore
    const verifiedItems = [];
    let subtotal = 0;

    for (const rawItem of items) {
      const productId = String(rawItem?.productId || '').trim();
      const qty = Math.max(1, Math.min(20, Math.floor(Number(rawItem?.qty) || 1)));
      if (!productId) {
        return res.status(400).json({ error: 'Invalid item productId' });
      }
      const prodSnap = await db.collection('products').doc(productId).get();
      if (!prodSnap.exists) {
        return res.status(400).json({ error: `Product not found: ${productId}` });
      }
      const prod = prodSnap.data();
      if (!prod.isActive) {
        return res.status(400).json({ error: `Product unavailable: ${prod.titleEn}` });
      }

      let unitPrice = Number(prod.price) || 0;
      let variantId = '';
      let variantLabelAr = '';
      let variantLabelEn = '';

      if (prod.hasVariants && Array.isArray(prod.variants) && prod.variants.length > 0) {
        const chosen = prod.variants.find((v) => v.id === rawItem.variantId);
        if (!chosen) {
          return res.status(400).json({ error: `Please select a valid option for ${prod.titleEn}` });
        }
        unitPrice = Number(chosen.price) > 0 ? Number(chosen.price) : unitPrice;
        variantId = chosen.id;
        variantLabelAr = chosen.labelAr || '';
        variantLabelEn = chosen.labelEn || '';
      }

      subtotal += unitPrice * qty;
      verifiedItems.push({
        productId,
        variantId,
        titleAr: prod.titleAr || '',
        titleEn: prod.titleEn || '',
        variantLabelAr,
        variantLabelEn,
        imageUrl: Array.isArray(prod.imageUrls) && prod.imageUrls[0] ? prod.imageUrls[0] : '',
        qty,
        unitPrice,
      });
    }

    const shippingFee = Number(zone.fee) || 0;
    const total = subtotal + shippingFee;
    const currency = settings.currency || 'IQD';
    const orderNumber = generateOrderNumber();
    const resolvedEventId =
      typeof metaEventId === 'string' && metaEventId.trim().length >= 8
        ? metaEventId.trim().slice(0, 80)
        : `inc_pur_${crypto.randomUUID()}`;

    const ts = nowIso();
    const orderDoc = {
      orderNumber,
      status: 'new',
      customerName: String(customerName).trim().slice(0, 120),
      customerPhone: phoneCheck.e164,
      shippingZoneId: zone.id,
      shippingZoneLabelAr: zone.labelAr || '',
      shippingZoneLabelEn: zone.labelEn || '',
      address: String(address).trim().slice(0, 400),
      notes: String(notes || '').trim().slice(0, 400),
      items: verifiedItems,
      subtotal,
      shippingFee,
      total,
      currency,
      locale: locale === 'en' ? 'en' : 'ar',
      metaEventId: resolvedEventId,
      capiStatus: 'pending',
      createdAt: ts,
      updatedAt: ts,
    };

    const ref = await db.collection('orders').add(orderDoc);

    // Fire server-side Meta Conversions API Purchase event with matching event_id
    const capiResult = await sendMetaCapiEvent({
      eventName: 'Purchase',
      eventId: resolvedEventId,
      eventSourceUrl,
      req,
      customer: {
        name: orderDoc.customerName,
        phone: orderDoc.customerPhone,
        city: zone.labelEn || zone.labelAr,
      },
      customData: {
        currency,
        value: total,
        content_ids: verifiedItems.map((i) => i.productId),
        content_type: 'product',
        num_items: verifiedItems.reduce((sum, i) => sum + i.qty, 0),
        order_id: orderNumber,
      },
      fbp,
      fbc,
    });

    await ref.update({ capiStatus: capiResult.status, updatedAt: nowIso() });

    res.status(201).json({
      orderId: ref.id,
      orderNumber,
      subtotal,
      shippingFee,
      total,
      currency,
      metaEventId: resolvedEventId,
      capiStatus: capiResult.status,
    });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Could not place order. Please try again.' });
  }
});

// Relay non-purchase Meta CAPI events (ViewContent, AddToCart, InitiateCheckout) with event_id deduplication
app.post('/api/meta/event', async (req, res) => {
  try {
    const allowedEvents = new Set(['PageView', 'ViewContent', 'AddToCart', 'InitiateCheckout']);
    const { eventName, eventId, eventSourceUrl, customData, fbp, fbc } = req.body || {};
    if (!allowedEvents.has(eventName) || !eventId) {
      return res.status(400).json({ error: 'Unsupported event' });
    }
    const result = await sendMetaCapiEvent({
      eventName,
      eventId: String(eventId).slice(0, 80),
      eventSourceUrl,
      req,
      customData,
      fbp,
      fbc,
    });
    res.json(result);
  } catch (err) {
    console.error('Meta event relay error:', err);
    res.status(200).json({ status: 'ignored' });
  }
});

// ---------- Admin API Endpoints (Verified Firebase Auth ID Token) ----------

// Bootstrap / verify admin membership using verified Google Sign-In token
app.post('/api/admin/bootstrap', async (req, res) => {
  try {
    await ensureSeeded();
    const decoded = await verifyCaller(req);
    const email = String(decoded.email || '').toLowerCase();

    if (!email || !decoded.email_verified) {
      return res.status(403).json({ isAdmin: false, error: 'Verified Google email required' });
    }

    const adminRef = db.collection('admins').doc(decoded.uid);
    const existingAdmin = await adminRef.get();
    if (existingAdmin.exists) {
      return res.json({ isAdmin: true, admin: existingAdmin.data() });
    }

    const secretsRef = db.collection('store_secrets').doc('integrations');
    const result = await db.runTransaction(async (tx) => {
      const secretsSnap = await tx.get(secretsRef);
      const secretsData = secretsSnap.data() || { allowedAdminEmails: [INITIAL_OWNER_EMAIL] };
      const allowed = Array.isArray(secretsData.allowedAdminEmails)
        ? secretsData.allowedAdminEmails.map((e) => String(e).toLowerCase().trim())
        : [INITIAL_OWNER_EMAIL];

      if (!allowed.includes(INITIAL_OWNER_EMAIL)) {
        allowed.push(INITIAL_OWNER_EMAIL);
      }

      if (!allowed.includes(email)) {
        return { isAdmin: false };
      }

      const record = {
        uid: decoded.uid,
        email,
        role: email === INITIAL_OWNER_EMAIL ? 'owner' : 'manager',
        createdAt: nowIso(),
      };
      tx.set(adminRef, record);
      return { isAdmin: true, admin: record };
    });

    if (!result.isAdmin) {
      return res.status(403).json({
        isAdmin: false,
        email,
        error: 'This Google account is not in the authorized store admin list.',
      });
    }

    return res.json(result);
  } catch (err) {
    console.error('Admin bootstrap error:', err);
    return res.status(err.status || 500).json({ error: err.message || 'Bootstrap failed' });
  }
});

// Upload compressed WebP/JPEG image from S23 Ultra camera or gallery
app.post('/api/admin/images', requireAdmin, async (req, res) => {
  try {
    const { mimeType, dataBase64 } = req.body || {};
    const allowedMimes = new Set(['image/webp', 'image/jpeg', 'image/png']);
    if (!allowedMimes.has(mimeType)) {
      return res.status(400).json({ error: 'Only WebP, JPEG, or PNG images are supported' });
    }
    if (typeof dataBase64 !== 'string' || dataBase64.length < 32) {
      return res.status(400).json({ error: 'Invalid image payload' });
    }
    const cleanBase64 = dataBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
    const byteLength = Buffer.byteLength(cleanBase64, 'base64');
    if (byteLength > 650 * 1024) {
      return res.status(413).json({
        error: 'Compressed image exceeds 650 KB limit. Please try again with automatic compression.',
      });
    }

    const id = `img_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    await db.collection('product_images').doc(id).set({
      mimeType,
      dataBase64: cleanBase64,
      byteLength,
      uploadedBy: req.user.uid,
      createdAt: nowIso(),
    });

    const buffer = Buffer.from(cleanBase64, 'base64');
    imageCache.set(id, {
      buffer,
      mimeType,
      byteLength: buffer.length,
      etag: computeWeakEtag(buffer),
    });

    res.status(201).json({ id, url: `/api/images/${id}`, byteLength });
  } catch (err) {
    console.error('Image upload error:', err);
    res.status(500).json({ error: 'Failed to store image' });
  }
});

app.delete('/api/admin/images/:id', requireAdmin, async (req, res) => {
  try {
    const id = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id) return res.status(400).json({ error: 'Invalid image id' });
    await db.collection('product_images').doc(id).delete();
    imageCache.delete(id);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Image delete error:', err);
    res.status(500).json({ error: 'Failed to delete image' });
  }
});

// Update COD Order Status
app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const { status } = req.body || {};
    const validStatuses = new Set(['new', 'preparing', 'delivered', 'cancelled']);
    if (!id || !validStatuses.has(status)) {
      return res.status(400).json({ error: 'Invalid order status' });
    }
    const ref = db.collection('orders').doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Order not found' });
    }
    await ref.update({ status, updatedAt: nowIso() });
    res.json({ ok: true, id, status });
  } catch (err) {
    console.error('Order update error:', err);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// Get full Admin Settings (returns masked CAPI token flag + allowedAdminEmails)
app.get('/api/admin/settings', requireAdmin, async (_req, res) => {
  try {
    await ensureSeeded();
    const [pubSnap, secSnap] = await Promise.all([
      db.collection('store_settings').doc('public').get(),
      db.collection('store_secrets').doc('integrations').get(),
    ]);
    const pub = pubSnap.data() || {};
    const sec = secSnap.data() || {};
    res.json({
      ...pub,
      hasMetaCapiToken: Boolean(sec.metaCapiAccessToken),
      allowedAdminEmails: Array.isArray(sec.allowedAdminEmails)
        ? sec.allowedAdminEmails
        : [INITIAL_OWNER_EMAIL],
    });
  } catch (err) {
    console.error('Admin settings get error:', err);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

// Update Public Store Settings & Server-Only Secrets (Meta CAPI Token + Admin Emails)
app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const zones = Array.isArray(body.shippingZones)
      ? body.shippingZones
          .filter((z) => z && (z.labelAr || z.labelEn))
          .slice(0, 25)
          .map((z, idx) => ({
            id:
              String(z.id || `zone_${idx + 1}`)
                .toLowerCase()
                .replace(/[^a-z0-9_-]/g, '') || `zone_${idx + 1}`,
            labelAr: String(z.labelAr || z.labelEn || '').trim().slice(0, 80),
            labelEn: String(z.labelEn || z.labelAr || '').trim().slice(0, 80),
            fee: Math.max(0, Number(z.fee) || 0),
          }))
      : [];

    if (zones.length === 0) {
      return res.status(400).json({ error: 'At least one shipping zone is required' });
    }

    let normalizedWhatsapp = String(body.whatsappPhone || '').trim();
    if (normalizedWhatsapp) {
      const waCheck = validateIraqiMobile(normalizedWhatsapp);
      if (!waCheck.valid) {
        return res.status(400).json({
          error: getIraqiPhoneErrorMessage(waCheck.reason, 'ar'),
        });
      }
      normalizedWhatsapp = waCheck.e164;
    }

    const ts = nowIso();
    const publicUpdate = {
      storeNameAr: String(body.storeNameAr || 'inCity Store').trim().slice(0, 100),
      storeNameEn: String(body.storeNameEn || 'inCity Store').trim().slice(0, 100),
      taglineAr: String(body.taglineAr || '').trim().slice(0, 200),
      taglineEn: String(body.taglineEn || '').trim().slice(0, 200),
      currency: ['IQD', 'USD'].includes(body.currency) ? body.currency : 'IQD',
      whatsappPhone: normalizedWhatsapp,
      shippingZones: zones,
      metaPixelId: String(body.metaPixelId || '').replace(/[^\d]/g, '').slice(0, 40),
      metaCapiEnabled: Boolean(body.metaCapiEnabled),
      metaTestEventCode: String(body.metaTestEventCode || '').trim().slice(0, 64),
      updatedAt: ts,
    };

    const secretsRef = db.collection('store_secrets').doc('integrations');
    const existingSec = (await secretsRef.get()).data() || {};

    let allowedAdminEmails = Array.isArray(body.allowedAdminEmails)
      ? body.allowedAdminEmails
          .map((e) => String(e || '').trim().toLowerCase())
          .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      : existingSec.allowedAdminEmails || [INITIAL_OWNER_EMAIL];

    if (!allowedAdminEmails.includes(INITIAL_OWNER_EMAIL)) {
      allowedAdminEmails.unshift(INITIAL_OWNER_EMAIL);
    }
    allowedAdminEmails = Array.from(new Set(allowedAdminEmails)).slice(0, 10);

    const secretsUpdate = {
      allowedAdminEmails,
      metaCapiAccessToken:
        typeof body.metaCapiAccessToken === 'string' && body.metaCapiAccessToken.trim().length > 0
          ? body.metaCapiAccessToken.trim().slice(0, 512)
          : body.clearMetaCapiToken
            ? ''
            : existingSec.metaCapiAccessToken || '',
      updatedAt: ts,
    };

    await Promise.all([
      db.collection('store_settings').doc('public').set(publicUpdate, { merge: true }),
      secretsRef.set(secretsUpdate, { merge: true }),
    ]);

    invalidateConfigCache();
    invalidateStorefrontCache();

    // Revoke any non-owner admin documents whose email was removed from allowedAdminEmails
    const allAdmins = await db.collection('admins').get();
    const revokeOps = [];
    for (const adminDoc of allAdmins.docs) {
      const data = adminDoc.data() || {};
      const email = String(data.email || '').toLowerCase();
      if (data.role !== 'owner' && !allowedAdminEmails.includes(email)) {
        revokeOps.push(adminDoc.ref.delete());
      }
    }
    if (revokeOps.length > 0) {
      await Promise.all(revokeOps);
    }

    res.json({
      ...publicUpdate,
      hasMetaCapiToken: Boolean(secretsUpdate.metaCapiAccessToken),
      allowedAdminEmails,
    });
  } catch (err) {
    console.error('Settings update error:', err);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

// Immediately flush cached storefront catalog after admin product/category writes
app.post('/api/admin/cache/invalidate', requireAdmin, (_req, res) => {
  invalidateStorefrontCache();
  res.json({ ok: true, invalidatedAt: nowIso() });
});

// Smart Iraqi/Arabic -> English Auto-Translate Endpoint
app.post('/api/admin/translate', requireAdmin, async (req, res) => {
  try {
    const { titleAr, descriptionAr, items } = req.body || {};
    const out = {};

    if (typeof titleAr === 'string') {
      out.titleEn = await translateArabicToEnglish(titleAr, true);
    }
    if (typeof descriptionAr === 'string') {
      out.descriptionEn = await translateArabicToEnglish(descriptionAr, false);
    }
    if (Array.isArray(items)) {
      out.items = await Promise.all(
        items.slice(0, 20).map((str) => translateArabicToEnglish(String(str || ''), true))
      );
    }

    res.json(out);
  } catch (err) {
    console.error('Translate error:', err);
    res.status(500).json({ error: 'Translation failed' });
  }
});

// Send a live Meta CAPI Test Event directly from the Admin Settings screen
app.post('/api/admin/meta/test', requireAdmin, async (req, res) => {
  try {
    const eventId = `inc_test_${Date.now()}`;
    const result = await sendMetaCapiEvent({
      eventName: 'ViewContent',
      eventId,
      eventSourceUrl: req.body?.eventSourceUrl || `${req.protocol}://${req.get('host')}/`,
      req,
      customData: {
        currency: 'IQD',
        value: 75000,
        content_ids: ['incity-test-watch'],
        content_type: 'product',
      },
    });
    res.json({ eventId, ...result });
  } catch (err) {
    console.error('Meta CAPI test error:', err);
    res.status(500).json({ status: 'error', detail: err.message });
  }
});

// ---------- Static Frontend & SPA Fallback ----------

const distDir = path.join(__dirname, 'dist');
const distAssetsDir = path.join(distDir, 'assets');
if (fs.existsSync(distAssetsDir)) {
  app.use('/assets', express.static(distAssetsDir, { maxAge: '1y', immutable: true }));
}
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: '1d', index: false }));
}

app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(indexPath);
    }
  }
  return next();
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`inCity Store listening on http://localhost:${port}`);
  ensureSeeded().catch((err) => console.error('Initial seed warning:', err));
});
