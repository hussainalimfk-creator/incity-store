import React, { useEffect, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import type {
  CartItem,
  Category,
  Locale,
  Product,
  ProductVariant,
  StoreSettings,
} from './types';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import { detectInitialLocale, pickLang } from './lib/i18n';
import { initMetaPixel, trackAddToCart } from './lib/metaPixel';
import { Storefront } from './components/Storefront';
import { CartDrawer } from './components/CartDrawer';
import { AdminDashboard } from './components/AdminDashboard';

const DEFAULT_SETTINGS: StoreSettings = {
  storeNameAr: 'inCity Store',
  storeNameEn: 'inCity Store',
  taglineAr: 'ساعات مختارة بعناية — أناقة هادئة وتفاصيل تدوم',
  taglineEn: 'Curated timepieces — quiet luxury in every detail',
  currency: 'IQD',
  whatsappPhone: '',
  shippingZones: [
    { id: 'baghdad', labelAr: 'بغداد', labelEn: 'Baghdad', fee: 5000 },
    { id: 'governorates', labelAr: 'باقي المحافظات', labelEn: 'Other Governorates', fee: 7000 },
  ],
  metaPixelId: '',
  metaCapiEnabled: false,
  metaTestEventCode: '',
  updatedAt: '',
};

function parseRoute(pathname: string): { mode: 'store' | 'admin'; productSlug: string | null } {
  if (pathname.startsWith('/admin')) {
    return { mode: 'admin', productSlug: null };
  }
  const match = pathname.match(/^\/product\/([^/]+)/);
  if (match) {
    return { mode: 'store', productSlug: decodeURIComponent(match[1]) };
  }
  return { mode: 'store', productSlug: null };
}

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>(() => detectInitialLocale());
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Sync HTML lang/dir & SEO title
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem('incity_locale', locale);
    } catch {
      // ignore storage errors
    }

    const storeName = pickLang(settings.storeNameAr, settings.storeNameEn, locale) || 'inCity Store';
    if (route.mode === 'admin') {
      document.title = `${storeName} — Admin`;
    } else if (route.productSlug) {
      const prod = products.find((p) => p.slug === route.productSlug || p.id === route.productSlug);
      document.title = prod
        ? `${pickLang(prod.titleAr, prod.titleEn, locale)} | ${storeName}`
        : storeName;
    } else {
      document.title =
        locale === 'ar'
          ? `${storeName} — ساعات رجالية ونسائية بأناقة هادئة`
          : `${storeName} — Quiet Luxury Watches`;
    }
  }, [locale, route, settings, products]);

  // Listen for browser back/forward navigation
  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Trigger initial server seed check and subscribe to public catalog & settings in Firestore
  useEffect(() => {
    fetch('/api/bootstrap-store').catch(() => {});

    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        setCategories(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'categories');
        } catch {
          // logged structurally
        }
      }
    );

    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        setProducts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        try {
          handleFirestoreError(err, OperationType.LIST, 'products');
        } catch {
          // logged structurally
        }
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'store_settings', 'public'),
      (snap) => {
        if (snap.exists()) {
          setSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as Partial<StoreSettings>) });
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, 'store_settings/public');
        } catch {
          // logged structurally
        }
      }
    );

    return () => {
      unsubCategories();
      unsubProducts();
      unsubSettings();
    };
  }, []);

  // Dynamically initialize Meta Pixel whenever Pixel ID is configured from Admin Settings
  useEffect(() => {
    if (route.mode === 'store' && settings.metaPixelId) {
      initMetaPixel(settings.metaPixelId);
    }
  }, [route.mode, settings.metaPixelId]);

  function navigate(path: string) {
    window.history.pushState({}, '', path);
    setRoute(parseRoute(path));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAddToCart(
    product: Product,
    variant: ProductVariant | null,
    openCheckoutNow: boolean
  ) {
    const variantId = variant?.id || '';
    const key = `${product.id}::${variantId}`;
    const unitPrice = variant && variant.price > 0 ? variant.price : product.price;

    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          variantId,
          titleAr: product.titleAr,
          titleEn: product.titleEn,
          variantLabelAr: variant?.labelAr || '',
          variantLabelEn: variant?.labelEn || '',
          imageUrl: product.imageUrls?.[0] || '/images/watch-men-obsidian.webp',
          unitPrice,
          qty: 1,
        },
      ];
    });

    trackAddToCart({
      productId: product.id,
      title: pickLang(product.titleEn, product.titleAr, 'en'),
      value: unitPrice,
      currency: settings.currency,
      qty: 1,
    });

    if (openCheckoutNow) {
      setCartOpen(true);
    } else {
      setCartOpen(true);
    }
  }

  function handleUpdateQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  }

  function handleRemoveCartItem(key: string) {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  if (route.mode === 'admin') {
    return (
      <AdminDashboard
        categories={categories}
        products={products}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
        onBackToStore={() => navigate('/')}
      />
    );
  }

  return (
    <>
      <Storefront
        categories={categories}
        products={products}
        settings={settings}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onAddToCart={handleAddToCart}
        selectedProductSlug={route.productSlug}
        onOpenProduct={(slug) => navigate(slug ? `/product/${encodeURIComponent(slug)}` : '/')}
        onOpenAdmin={() => navigate('/admin')}
        loading={loading}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        settings={settings}
        locale={locale}
      />
    </>
  );
};
