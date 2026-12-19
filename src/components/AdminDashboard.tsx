import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Globe,
  Languages,
  LogOut,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  Plus,
  Send,
  Settings as SettingsIcon,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdminSettingsPayload,
  Category,
  Locale,
  Order,
  OrderStatus,
  Product,
  ProductAttribute,
  ProductVariant,
  ShippingZone,
} from '../types';
import {
  auth,
  db,
  getStandaloneUrl,
  handleFirestoreError,
  isEmbeddedIframe,
  OperationType,
  signInWithGooglePopup,
  signOutAdmin,
} from '../lib/firebase';
import { COPY, formatMoney, pickLang } from '../lib/i18n';
import { compressMobileImage } from '../lib/imageCompressor';
import {
  getIraqiPhoneErrorMessage,
  validateIraqiMobile,
} from '../../shared/iraqPhone.js';

interface AdminDashboardProps {
  categories: Category[];
  products: Product[];
  locale: Locale;
  onToggleLocale: () => void;
  onBackToStore: () => void;
}

type AdminTab = 'orders' | 'products' | 'categories' | 'settings';

function slugify(input: string, fallbackPrefix: string): string {
  const clean = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  categories,
  products,
  locale,
  onToggleLocale,
  onBackToStore,
}) => {
  const t = COPY[locale];
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckLoading, setAdminCheckLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [needsStandaloneLink, setNeedsStandaloneLink] = useState(false);

  const [tab, setTab] = useState<AdminTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [pTitleAr, setPTitleAr] = useState('');
  const [pTitleEn, setPTitleEn] = useState('');
  const [pDescAr, setPDescAr] = useState('');
  const [pDescEn, setPDescEn] = useState('');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pCompareAt, setPCompareAt] = useState('');
  const [pStock, setPStock] = useState('10');
  const [pIsActive, setPIsActive] = useState(true);
  const [pIsFeatured, setPIsFeatured] = useState(true);
  const [pImages, setPImages] = useState<string[]>([]);
  const [pHasVariants, setPHasVariants] = useState(false);
  const [pVariants, setPVariants] = useState<ProductVariant[]>([]);
  const [pAttributes, setPAttributes] = useState<ProductAttribute[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoCompressionNote, setPhotoCompressionNote] = useState('');
  const [translating, setTranslating] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productMsg, setProductMsg] = useState('');

  // Category editor state
  const [showCatForm, setShowCatForm] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [cNameAr, setCNameAr] = useState('');
  const [cNameEn, setCNameEn] = useState('');
  const [cDescAr, setCDescAr] = useState('');
  const [cDescEn, setCDescEn] = useState('');
  const [cOrder, setCOrder] = useState('3');
  const [cSupportsVariants, setCSupportsVariants] = useState(false);
  const [cSaving, setCSaving] = useState(false);

  // Settings state
  const [settingsForm, setSettingsForm] = useState<AdminSettingsPayload | null>(null);
  const [capiTokenInput, setCapiTokenInput] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [settingsStatus, setSettingsStatus] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingCapi, setTestingCapi] = useState(false);
  const [capiTestMsg, setCapiTestMsg] = useState('');

  async function authedFetch(url: string, options: RequestInit = {}) {
    const u = auth.currentUser;
    if (!u) throw new Error('Not signed in');
    const token = await u.getIdToken();
    return fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
  }

  // Watch Firebase Auth state and verify admin access via backend bootstrap + Firestore admins/{uid}
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      setAuthError('');
      if (!u) {
        setIsAdmin(false);
        setOrders([]);
        setSettingsForm(null);
        return;
      }

      setAdminCheckLoading(true);
      try {
        const token = await u.getIdToken();
        const res = await fetch('/api/admin/bootstrap', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) {
          setIsAdmin(false);
          return;
        }
        // Confirm own admin doc via Web SDK under firestore.rules
        try {
          const snap = await getDoc(doc(db, 'admins', u.uid));
          setIsAdmin(snap.exists());
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `admins/${u.uid}`);
        }
      } catch {
        setIsAdmin(false);
      } finally {
        setAdminCheckLoading(false);
      }
    });
    return () => unsub();
  }, []);

  // Gate real-time orders onSnapshot strictly inside verified admin auth state
  useEffect(() => {
    if (!user || !isAdmin) {
      setOrders([]);
      return;
    }

    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Order[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Order, 'id'>),
        }));
        setOrders(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'orders');
        } catch {
          // logged structurally
        }
      }
    );

    // Fetch admin settings (including masked CAPI flag and team allowlist)
    authedFetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setSettingsForm(data);
      })
      .catch(() => {});

    return () => unsub();
  }, [user, isAdmin]);

  async function handleSignIn() {
    setAuthError('');
    const result = await signInWithGooglePopup();
    if (result.needsStandaloneTab) {
      setNeedsStandaloneLink(true);
      setAuthError(
        locale === 'ar'
          ? 'المعاينة المضمّنة تمنع نافذة تسجيل الدخول. افتح الرابط في المتصفح ثم سجّل الدخول.'
          : 'Popup sign-in was blocked. Open this page in a standalone browser tab to sign in.'
      );
    } else if (result.errorCode) {
      setAuthError(result.errorCode);
    }
  }

  // ---------- Orders Helpers ----------

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'new').length,
    [orders]
  );

  const deliveredRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'delivered')
        .reduce((sum, o) => sum + (Number(o.total) || 0), 0),
    [orders]
  );

  const filteredOrders = useMemo(
    () =>
      orderFilter === 'all'
        ? orders
        : orders.filter((o) => o.status === orderFilter),
    [orders, orderFilter]
  );

  async function handleOrderStatus(orderId: string, status: OrderStatus) {
    try {
      await authedFetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    } catch (err) {
      console.error(err);
    }
  }

  // ---------- Product Editor Helpers ----------

  function openNewProduct() {
    const defaultCat = categories[0];
    setEditingProduct(null);
    setPTitleAr('');
    setPTitleEn('');
    setPDescAr('');
    setPDescEn('');
    setPCategoryId(defaultCat?.id || 'mens-watches');
    setPPrice('');
    setPCompareAt('');
    setPStock('10');
    setPIsActive(true);
    setPIsFeatured(true);
    setPImages([]);
    setPHasVariants(Boolean(defaultCat?.supportsVariants));
    setPVariants([]);
    setPAttributes(
      (defaultCat?.attributeKeys || []).map((k) => ({
        labelAr: k.labelAr,
        labelEn: k.labelEn,
        valueAr: '',
        valueEn: '',
      }))
    );
    setPhotoCompressionNote('');
    setProductMsg('');
    setShowProductForm(true);
  }

  function openEditProduct(p: Product) {
    setEditingProduct(p);
    setPTitleAr(p.titleAr);
    setPTitleEn(p.titleEn);
    setPDescAr(p.descriptionAr);
    setPDescEn(p.descriptionEn);
    setPCategoryId(p.categoryId);
    setPPrice(String(p.price || ''));
    setPCompareAt(p.compareAtPrice ? String(p.compareAtPrice) : '');
    setPStock(String(p.stock ?? 0));
    setPIsActive(p.isActive);
    setPIsFeatured(p.isFeatured);
    setPImages(p.imageUrls || []);
    setPHasVariants(Boolean(p.hasVariants));
    setPVariants(p.variants || []);
    setPAttributes(p.attributes || []);
    setPhotoCompressionNote('');
    setProductMsg('');
    setShowProductForm(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []).slice(0, 5);
    if (files.length === 0) return;

    setUploadingPhoto(true);
    setPhotoCompressionNote('');
    const notes: string[] = [];

    try {
      for (const file of files) {
        const compressed = await compressMobileImage(file, 1000);
        const res = await authedFetch('/api/admin/images', {
          method: 'POST',
          body: JSON.stringify({
            mimeType: compressed.mimeType,
            dataBase64: compressed.dataBase64,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed');

        setPImages((prev) => [...prev, data.url]);
        const origKb = Math.max(1, Math.round(compressed.originalBytes / 1024));
        const compKb = Math.max(1, Math.round(compressed.compressedBytes / 1024));
        notes.push(`${origKb} KB → ${compKb} KB`);
      }
      setPhotoCompressionNote(
        locale === 'ar'
          ? `تم ضغط ورفع الصور بنجاح (${notes.join(' | ')})`
          : `Compressed & uploaded (${notes.join(' | ')})`
      );
    } catch (err: unknown) {
      setProductMsg(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  async function handleAutoTranslateProduct() {
    if (!pTitleAr.trim() && !pDescAr.trim()) return;
    setTranslating(true);
    setProductMsg('');
    try {
      const attrValuesAr = pAttributes.map((a) => a.valueAr || '');
      const variantLabelsAr = pVariants.map((v) => v.labelAr || '');
      const res = await authedFetch('/api/admin/translate', {
        method: 'POST',
        body: JSON.stringify({
          titleAr: pTitleAr,
          descriptionAr: pDescAr,
          items: [...attrValuesAr, ...variantLabelsAr],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Translate error');

      if (data.titleEn) setPTitleEn(data.titleEn);
      if (data.descriptionEn) setPDescEn(data.descriptionEn);
      if (Array.isArray(data.items)) {
        const attrCount = pAttributes.length;
        setPAttributes((prev) =>
          prev.map((a, idx) => ({
            ...a,
            valueEn: data.items[idx] || a.valueEn,
          }))
        );
        setPVariants((prev) =>
          prev.map((v, idx) => ({
            ...v,
            labelEn: data.items[attrCount + idx] || v.labelEn,
          }))
        );
      }
    } catch (err: unknown) {
      setProductMsg(err instanceof Error ? err.message : 'Translation failed');
    } finally {
      setTranslating(false);
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!pTitleAr.trim() || !pPrice) {
      setProductMsg(
        locale === 'ar' ? 'يرجى إدخال اسم المنتج والسعر.' : 'Please enter product title and price.'
      );
      return;
    }

    setSavingProduct(true);
    setProductMsg('');
    try {
      // Auto-translate English fields automatically if uncle left them blank!
      let finalTitleEn = pTitleEn.trim();
      let finalDescEn = pDescEn.trim();
      if (!finalTitleEn || (pDescAr.trim() && !finalDescEn)) {
        const res = await authedFetch('/api/admin/translate', {
          method: 'POST',
          body: JSON.stringify({
            titleAr: !finalTitleEn ? pTitleAr : undefined,
            descriptionAr: pDescAr.trim() && !finalDescEn ? pDescAr : undefined,
          }),
        });
        if (res.ok) {
          const tr = await res.json();
          if (!finalTitleEn) finalTitleEn = tr.titleEn || pTitleAr.trim();
          if (!finalDescEn) finalDescEn = tr.descriptionEn || pDescAr.trim();
        }
      }
      if (!finalTitleEn) finalTitleEn = pTitleAr.trim();

      const now = new Date().toISOString();
      const baseSlug = slugify(finalTitleEn, 'item');
      const idExists = products.some((item) => item.id === baseSlug);
      const productId = editingProduct?.id || (idExists ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug);
      const cleanVariants = pHasVariants
        ? pVariants
            .filter((v) => v.labelAr.trim() || v.labelEn.trim())
            .map((v, idx) => ({
              id: v.id || `var_${idx + 1}`,
              labelAr: v.labelAr.trim() || v.labelEn.trim(),
              labelEn: v.labelEn.trim() || v.labelAr.trim(),
              price: Math.max(0, Number(v.price) || Number(pPrice) || 0),
              stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
              sku: (v.sku || '').trim().slice(0, 40),
            }))
        : [];

      const totalStock = pHasVariants
        ? cleanVariants.reduce((sum, v) => sum + v.stock, 0)
        : Math.max(0, Math.floor(Number(pStock) || 0));

      const cleanAttrs = pAttributes
        .filter((a) => (a.labelAr || a.labelEn) && (a.valueAr || a.valueEn))
        .map((a) => ({
          labelAr: a.labelAr.trim() || a.labelEn.trim(),
          labelEn: a.labelEn.trim() || a.labelAr.trim(),
          valueAr: a.valueAr.trim() || a.valueEn.trim(),
          valueEn: a.valueEn.trim() || a.valueAr.trim(),
        }));

      const payload = {
        slug: editingProduct?.slug || productId,
        categoryId: pCategoryId || categories[0]?.id || 'mens-watches',
        titleAr: pTitleAr.trim().slice(0, 160),
        titleEn: finalTitleEn.slice(0, 160),
        descriptionAr: pDescAr.trim().slice(0, 2000),
        descriptionEn: finalDescEn.slice(0, 2000),
        price: Math.max(0, Number(pPrice) || 0),
        compareAtPrice: Math.max(0, Number(pCompareAt) || 0),
        stock: totalStock,
        isActive: pIsActive,
        isFeatured: pIsFeatured,
        imageUrls: pImages.length > 0 ? pImages : ['/images/watch-men-obsidian.webp'],
        attributes: cleanAttrs,
        hasVariants: pHasVariants && cleanVariants.length > 0,
        variants: cleanVariants,
        createdAt: editingProduct?.createdAt || now,
        updatedAt: now,
      };

      try {
        await setDoc(doc(db, 'products', productId), payload);
        authedFetch('/api/admin/cache/invalidate', { method: 'POST' }).catch(() => {});
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${productId}`);
      }

      setShowProductForm(false);
    } catch (err: unknown) {
      setProductMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSavingProduct(false);
    }
  }

  async function toggleProductActive(p: Product) {
    try {
      await updateDoc(doc(db, 'products', p.id), {
        isActive: !p.isActive,
        updatedAt: new Date().toISOString(),
      });
      authedFetch('/api/admin/cache/invalidate', { method: 'POST' }).catch(() => {});
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${p.id}`);
    }
  }

  async function handleDeleteProduct(p: Product) {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await deleteDoc(doc(db, 'products', p.id));
      authedFetch('/api/admin/cache/invalidate', { method: 'POST' }).catch(() => {});
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${p.id}`);
    }
  }

  // ---------- Category Helpers ----------

  function openNewCategory() {
    setEditingCat(null);
    setCNameAr('');
    setCNameEn('');
    setCDescAr('');
    setCDescEn('');
    setCOrder(String(categories.length + 1));
    setCSupportsVariants(false);
    setShowCatForm(true);
  }

  function openEditCategory(cat: Category) {
    setEditingCat(cat);
    setCNameAr(cat.nameAr);
    setCNameEn(cat.nameEn);
    setCDescAr(cat.descriptionAr || '');
    setCDescEn(cat.descriptionEn || '');
    setCOrder(String(cat.sortOrder || 1));
    setCSupportsVariants(Boolean(cat.supportsVariants));
    setShowCatForm(true);
  }

  async function handleTranslateCategory() {
    if (!cNameAr.trim()) return;
    const res = await authedFetch('/api/admin/translate', {
      method: 'POST',
      body: JSON.stringify({ titleAr: cNameAr, descriptionAr: cDescAr }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.titleEn) setCNameEn(data.titleEn);
      if (data.descriptionEn) setCDescEn(data.descriptionEn);
    }
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!cNameAr.trim()) return;
    setCSaving(true);
    try {
      let nameEn = cNameEn.trim();
      if (!nameEn) {
        const res = await authedFetch('/api/admin/translate', {
          method: 'POST',
          body: JSON.stringify({ titleAr: cNameAr }),
        });
        if (res.ok) {
          const tr = await res.json();
          nameEn = tr.titleEn || cNameAr.trim();
        }
      }
      const id = editingCat?.id || slugify(nameEn, 'cat');
      const payload = {
        slug: editingCat?.slug || id,
        nameAr: cNameAr.trim().slice(0, 100),
        nameEn: (nameEn || cNameAr.trim()).slice(0, 100),
        descriptionAr: cDescAr.trim().slice(0, 240),
        descriptionEn: (cDescEn.trim() || cDescAr.trim()).slice(0, 240),
        sortOrder: Math.max(1, Number(cOrder) || 1),
        isActive: editingCat ? editingCat.isActive : true,
        supportsVariants: cSupportsVariants,
        attributeKeys:
          editingCat?.attributeKeys ||
          (cSupportsVariants
            ? [
                { key: 'material', labelAr: 'الخامة / القماش', labelEn: 'Material' },
                { key: 'fit', labelAr: 'القصّة', labelEn: 'Fit' },
              ]
            : [
                { key: 'material', labelAr: 'الخامة', labelEn: 'Material' },
                { key: 'warranty', labelAr: 'الضمان', labelEn: 'Warranty' },
              ]),
        updatedAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'categories', id), payload);
        authedFetch('/api/admin/cache/invalidate', { method: 'POST' }).catch(() => {});
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
      }
      setShowCatForm(false);
    } finally {
      setCSaving(false);
    }
  }

  async function handleDeleteCategory(cat: Category) {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await deleteDoc(doc(db, 'categories', cat.id));
      authedFetch('/api/admin/cache/invalidate', { method: 'POST' }).catch(() => {});
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${cat.id}`);
    }
  }

  // ---------- Settings Helpers ----------

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settingsForm) return;
    setSettingsStatus('');

    let normalizedWhatsapp = settingsForm.whatsappPhone.trim();
    if (normalizedWhatsapp) {
      const waCheck = validateIraqiMobile(normalizedWhatsapp);
      if (!waCheck.valid) {
        setSettingsStatus(`⚠️ ${getIraqiPhoneErrorMessage(waCheck.reason, locale)}`);
        return;
      }
      normalizedWhatsapp = waCheck.e164;
    }

    setSavingSettings(true);
    try {
      const res = await authedFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          ...settingsForm,
          whatsappPhone: normalizedWhatsapp,
          metaCapiAccessToken: capiTokenInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');
      setSettingsForm(data);
      setCapiTokenInput('');
      setSettingsStatus(t.settingsSaved);
    } catch (err: unknown) {
      setSettingsStatus(`⚠️ ${err instanceof Error ? err.message : 'Save error'}`);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleTestCapi() {
    setTestingCapi(true);
    setCapiTestMsg('');
    try {
      const res = await authedFetch('/api/admin/meta/test', {
        method: 'POST',
        body: JSON.stringify({ eventSourceUrl: window.location.origin + '/' }),
      });
      const data = await res.json();
      if (data.status === 'sent') {
        setCapiTestMsg(
          locale === 'ar'
            ? `تم إرسال الحدث التجريبي بنجاح إلى Meta (event_id: ${data.eventId})`
            : `Test event sent to Meta successfully (event_id: ${data.eventId})`
        );
      } else {
        setCapiTestMsg(
          locale === 'ar'
            ? `الحالة: ${data.status} ${data.detail ? `— ${data.detail}` : '(تأكد من حفظ Pixel ID وتفعيل CAPI وإدخال Access Token أولاً)'}`
            : `Status: ${data.status} ${data.detail || ''}`
        );
      }
    } catch (err: unknown) {
      setCapiTestMsg(err instanceof Error ? err.message : 'Test error');
    } finally {
      setTestingCapi(false);
    }
  }

  function updateShippingZone(idx: number, patch: Partial<ShippingZone>) {
    if (!settingsForm) return;
    const next = settingsForm.shippingZones.map((z, i) => (i === idx ? { ...z, ...patch } : z));
    setSettingsForm({ ...settingsForm, shippingZones: next });
  }

  // ---------- Auth Gate Views ----------

  if (!authReady || adminCheckLoading) {
    return (
      <div className="auth-gate">
        <div className="auth-card">
          <strong>{t.adminTitle}</strong>
          <p className="field-hint">...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    const inIframe = isEmbeddedIframe();
    return (
      <div className="auth-gate">
        <div className="auth-card">
          <img
            src="/images/incity-logo-full.webp"
            alt="inCity Store"
            className="auth-brand-logo"
          />
          <h1 style={{ margin: 0, fontSize: 21 }}>{t.adminTitle}</h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14 }}>
            {t.adminSignInDesc}
          </p>

          {authError && (
            <div className="alert alert-error" role="alert">
              {authError}
            </div>
          )}

          <button
            id="admin-google-signin-btn"
            type="button"
            className="btn btn-primary btn-block"
            onClick={handleSignIn}
          >
            {t.signInWithGoogle}
          </button>

          {(needsStandaloneLink || inIframe) && (
            <a
              href={getStandaloneUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-block"
            >
              <ExternalLink size={15} />
              <span>{t.openInBrowserSignIn}</span>
            </a>
          )}

          <button type="button" className="btn btn-outline btn-sm" onClick={onBackToStore}>
            {t.backToStore}
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="auth-gate">
        <div className="auth-card">
          <img
            src="/images/incity-logo-full.webp"
            alt="inCity Store"
            className="auth-brand-logo"
          />
          <h1 style={{ margin: 0, fontSize: 20 }}>{t.unauthorizedTitle}</h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14 }}>
            {t.unauthorizedDesc}
          </p>
          <code style={{ padding: '8px 12px', background: 'var(--bg-subtle)', borderRadius: 8 }}>
            {user.email}
          </code>
          <div className="admin-action-row" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={signOutAdmin}>
              <LogOut size={15} />
              <span>{t.signOut}</span>
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onBackToStore}>
              {t.storeView}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currency = settingsForm?.currency || 'IQD';

  // ---------- Main Mobile-First S23 Ultra Admin UI ----------

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar-brand">
          <img src="/images/incity-emblem.webp" alt="inCity Store" />
          <div className="admin-topbar-title">
            <strong>{t.adminTitle}</strong>
            <span>{user.email}</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="icon-pill-btn" onClick={onToggleLocale}>
            <Globe size={15} />
            <span>{locale === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
          <button
            type="button"
            className="icon-pill-btn"
            onClick={onBackToStore}
            aria-label={t.storeView}
          >
            <Store size={15} />
          </button>
          <button
            type="button"
            className="icon-pill-btn"
            onClick={signOutAdmin}
            aria-label={t.signOut}
          >
            <LogOut size={15} />
          </button>
        </div>
      </header>

      <main className="admin-content">
        {/* ================= ORDERS TAB ================= */}
        {tab === 'orders' && (
          <>
            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">{t.statusNew}</span>
                <span className="kpi-value" style={{ color: 'var(--warning)' }}>
                  {newOrdersCount}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">{t.tabOrders}</span>
                <span className="kpi-value">{orders.length}</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">{t.statusDelivered}</span>
                <span className="kpi-value" style={{ fontSize: 14.5 }}>
                  {formatMoney(deliveredRevenue, currency, locale)}
                </span>
              </div>
            </div>

            <div className="category-pills">
              {(['all', 'new', 'preparing', 'delivered', 'cancelled'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`cat-pill ${orderFilter === st ? 'active' : ''}`}
                  onClick={() => setOrderFilter(st)}
                >
                  {st === 'all'
                    ? t.statusAll
                    : st === 'new'
                      ? t.statusNew
                      : st === 'preparing'
                        ? t.statusPreparing
                        : st === 'delivered'
                          ? t.statusDelivered
                          : t.statusCancelled}
                </button>
              ))}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="empty-state">
                {locale === 'ar' ? 'لا توجد طلبات في هذه القائمة حالياً.' : 'No orders in this filter yet.'}
              </div>
            ) : (
              filteredOrders.map((order) => {
                const digits = order.customerPhone.replace(/[^\d]/g, '');
                const waPhone = digits.startsWith('07') ? '964' + digits.slice(1) : digits;
                const waText =
                  locale === 'ar'
                    ? `مرحباً ${order.customerName}، بخصوص طلبك رقم ${order.orderNumber} من inCity Store بمبلغ ${formatMoney(order.total, order.currency, 'ar')}`
                    : `Hello ${order.customerName}, regarding your inCity Store order ${order.orderNumber} (${formatMoney(order.total, order.currency, 'en')})`;

                return (
                  <article key={order.id} className="admin-card">
                    <div className="admin-card-head">
                      <div>
                        <strong style={{ fontSize: 15.5 }}>{order.orderNumber}</strong>
                        <div className="field-hint">
                          {new Date(order.createdAt).toLocaleString(
                            locale === 'ar' ? 'ar-IQ' : 'en-GB',
                            { dateStyle: 'medium', timeStyle: 'short' }
                          )}
                        </div>
                      </div>
                      <span className={`status-chip status-${order.status}`}>
                        {order.status === 'new'
                          ? t.statusNew
                          : order.status === 'preparing'
                            ? t.statusPreparing
                            : order.status === 'delivered'
                              ? t.statusDelivered
                              : t.statusCancelled}
                      </span>
                    </div>

                    <div style={{ fontSize: 14, display: 'grid', gap: 4 }}>
                      <div>
                        <strong>{order.customerName}</strong> ·{' '}
                        <span dir="ltr">{order.customerPhone}</span>
                      </div>
                      <div style={{ color: 'var(--ink-secondary)' }}>
                        {pickLang(order.shippingZoneLabelAr, order.shippingZoneLabelEn, locale)} —{' '}
                        {order.address}
                      </div>
                      {order.notes && (
                        <div className="field-hint">📝 {order.notes}</div>
                      )}
                    </div>

                    <div className="summary-box" style={{ padding: 10 }}>
                      {order.items.map((it, idx) => (
                        <div key={idx} className="summary-row" style={{ fontSize: 13 }}>
                          <span>
                            {pickLang(it.titleAr, it.titleEn, locale)}
                            {(it.variantLabelAr || it.variantLabelEn) &&
                              ` (${pickLang(it.variantLabelAr, it.variantLabelEn, locale)})`}{' '}
                            × {it.qty}
                          </span>
                          <span>{formatMoney(it.unitPrice * it.qty, order.currency, locale)}</span>
                        </div>
                      ))}
                      <div className="summary-row total" style={{ fontSize: 14.5 }}>
                        <span>{t.total}</span>
                        <span>{formatMoney(order.total, order.currency, locale)}</span>
                      </div>
                    </div>

                    <div className="admin-action-row">
                      <a
                        href={`tel:${order.customerPhone}`}
                        className="btn btn-outline btn-sm"
                        style={{ flex: 1 }}
                      >
                        <Phone size={14} />
                        <span>{t.callCustomer}</span>
                      </a>
                      <a
                        href={`https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-accent btn-sm"
                        style={{ flex: 1 }}
                      >
                        <MessageCircle size={14} />
                        <span>{t.whatsappCustomer}</span>
                      </a>
                    </div>

                    <div className="admin-action-row">
                      {(['new', 'preparing', 'delivered', 'cancelled'] as OrderStatus[]).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            className={`btn btn-sm ${
                              order.status === st ? 'btn-primary' : 'btn-outline'
                            }`}
                            style={{ flex: 1, minWidth: 74, paddingInline: 8, fontSize: 12 }}
                            onClick={() => handleOrderStatus(order.id, st)}
                          >
                            {st === 'new'
                              ? t.statusNew
                              : st === 'preparing'
                                ? t.statusPreparing
                                : st === 'delivered'
                                  ? t.statusDelivered
                                  : t.statusCancelled}
                          </button>
                        )
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </>
        )}

        {/* ================= PRODUCTS TAB ================= */}
        {tab === 'products' && (
          <>
            {showProductForm ? (
              <form onSubmit={handleSaveProduct} className="admin-card">
                <div className="section-heading">
                  <h2>{editingProduct ? t.editProduct : t.addProduct}</h2>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setShowProductForm(false)}
                  >
                    <X size={15} />
                  </button>
                </div>

                {productMsg && (
                  <div className="alert alert-error" role="alert">
                    {productMsg}
                  </div>
                )}

                {/* Mobile Camera / Gallery Upload */}
                <div className="field">
                  <label>{t.uploadPhotos}</label>
                  <label
                    className="btn btn-outline btn-block"
                    style={{ borderStyle: 'dashed', cursor: 'pointer' }}
                  >
                    <Camera size={17} />
                    <span>{uploadingPhoto ? t.compressingPhotos : t.uploadPhotos}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingPhoto}
                      onChange={handlePhotoUpload}
                      style={{ display: 'none' }}
                    />
                  </label>
                  {photoCompressionNote && (
                    <span className="field-hint" style={{ color: 'var(--success)' }}>
                      ✓ {photoCompressionNote}
                    </span>
                  )}

                  {pImages.length > 0 && (
                    <div className="photo-strip" style={{ marginTop: 8 }}>
                      {pImages.map((url, idx) => (
                        <div key={url + idx} className="photo-tile">
                          <img src={url} alt="" />
                          <button
                            type="button"
                            className="photo-remove"
                            onClick={() => setPImages((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove image"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="field">
                  <label>{locale === 'ar' ? 'القسم' : 'Category'}</label>
                  <select
                    value={pCategoryId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setPCategoryId(nextId);
                      const chosen = categories.find((c) => c.id === nextId);
                      if (!editingProduct && chosen?.attributeKeys?.length) {
                        setPAttributes(
                          chosen.attributeKeys.map((k) => ({
                            labelAr: k.labelAr,
                            labelEn: k.labelEn,
                            valueAr: '',
                            valueEn: '',
                          }))
                        );
                      }
                      if (!editingProduct && chosen?.supportsVariants) {
                        setPHasVariants(true);
                      }
                    }}
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {pickLang(cat.nameAr, cat.nameEn, locale)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>{locale === 'ar' ? 'اسم المنتج (بالعربي)' : 'Product Title (Arabic)'}</label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    placeholder="مثال: ساعة رجالي ستيل ضد المي لون أسود"
                    value={pTitleAr}
                    onChange={(e) => setPTitleAr(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label>{locale === 'ar' ? 'وصف المنتج (بالعربي)' : 'Description (Arabic)'}</label>
                  <textarea
                    maxLength={2000}
                    placeholder="اكتب التفاصيل بطريقتك العادية (مثلاً: سير ستيل ضد المي، لونها ما يتغير، تجي وياها علبة فاخرة...)"
                    value={pDescAr}
                    onChange={(e) => setPDescAr(e.target.value)}
                  />
                </div>

                {/* 1-Tap Iraqi/Arabic -> Luxury English Translator */}
                <button
                  type="button"
                  className="btn btn-accent btn-block"
                  disabled={translating || (!pTitleAr.trim() && !pDescAr.trim())}
                  onClick={handleAutoTranslateProduct}
                >
                  <Sparkles size={16} />
                  <span>{translating ? t.translating : t.autoTranslate}</span>
                </button>

                <div className="field">
                  <label>
                    {locale === 'ar'
                      ? 'الاسم بالإنجليزية (تلقائي أو تعديل يدوي)'
                      : 'Product Title (English)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={160}
                    placeholder="Auto-filled when you tap Translate or Save"
                    value={pTitleEn}
                    onChange={(e) => setPTitleEn(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label>
                    {locale === 'ar' ? 'الوصف بالإنجليزية' : 'Description (English)'}
                  </label>
                  <textarea
                    dir="ltr"
                    maxLength={2000}
                    placeholder="Auto-filled in natural luxury English"
                    value={pDescEn}
                    onChange={(e) => setPDescEn(e.target.value)}
                  />
                </div>

                <div className="two-col">
                  <div className="field">
                    <label>
                      {locale === 'ar' ? `السعر (${currency})` : `Price (${currency})`}
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      required
                      min={0}
                      placeholder="75000"
                      value={pPrice}
                      onChange={(e) => setPPrice(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>
                      {locale === 'ar' ? 'السعر قبل الخصم (اختياري)' : 'Compare-at Price'}
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder="90000"
                      value={pCompareAt}
                      onChange={(e) => setPCompareAt(e.target.value)}
                    />
                  </div>
                </div>

                {!pHasVariants && (
                  <div className="field">
                    <label>{locale === 'ar' ? 'الكمية المتوفرة في المخزون' : 'Stock Quantity'}</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={pStock}
                      onChange={(e) => setPStock(e.target.value)}
                    />
                  </div>
                )}

                {/* Extensible Variants Toggle (for Clothing sizes / Multi-strap watches) */}
                <label className="switch-row">
                  <span>
                    <strong>
                      {locale === 'ar'
                        ? 'يحتوي مقاسات أو ألوان (متغيرات)'
                        : 'Has Sizes or Color Variants'}
                    </strong>
                    <div className="field-hint">
                      {locale === 'ar'
                        ? 'فعّل هذا الخيار للساعات بأكثر من لون أو للملابس مستقبلاً (M / L / XL)'
                        : 'Enable for multi-color watches or future clothing sizes'}
                    </div>
                  </span>
                  <input
                    type="checkbox"
                    checked={pHasVariants}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setPHasVariants(next);
                      if (next && pVariants.length === 0) {
                        setPVariants([
                          {
                            id: `var_${Date.now()}`,
                            labelAr: '',
                            labelEn: '',
                            price: Number(pPrice) || 0,
                            stock: 5,
                            sku: '',
                          },
                        ]);
                      }
                    }}
                    style={{ width: 22, height: 22 }}
                  />
                </label>

                {pHasVariants && (
                  <div className="form-stack">
                    {pVariants.map((v, idx) => (
                      <div key={v.id + idx} className="summary-box">
                        <div className="two-col">
                          <input
                            type="text"
                            placeholder={locale === 'ar' ? 'الخيار بالعربي (مثل: أسود / L)' : 'Arabic label'}
                            value={v.labelAr}
                            onChange={(e) =>
                              setPVariants((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, labelAr: e.target.value } : it
                                )
                              )
                            }
                            style={{ padding: 8, borderRadius: 8, border: '1px solid var(--border-strong)' }}
                          />
                          <input
                            type="text"
                            dir="ltr"
                            placeholder="English label (e.g. Black / L)"
                            value={v.labelEn}
                            onChange={(e) =>
                              setPVariants((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, labelEn: e.target.value } : it
                                )
                              )
                            }
                            style={{ padding: 8, borderRadius: 8, border: '1px solid var(--border-strong)' }}
                          />
                        </div>
                        <div className="two-col">
                          <input
                            type="number"
                            inputMode="numeric"
                            placeholder={locale === 'ar' ? 'السعر' : 'Price'}
                            value={v.price}
                            onChange={(e) =>
                              setPVariants((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, price: Number(e.target.value) } : it
                                )
                              )
                            }
                            style={{ padding: 8, borderRadius: 8, border: '1px solid var(--border-strong)' }}
                          />
                          <div className="input-action-row">
                            <input
                              type="number"
                              inputMode="numeric"
                              placeholder={locale === 'ar' ? 'الكمية' : 'Stock'}
                              value={v.stock}
                              onChange={(e) =>
                                setPVariants((prev) =>
                                  prev.map((it, i) =>
                                    i === idx ? { ...it, stock: Number(e.target.value) } : it
                                  )
                                )
                              }
                              style={{ padding: 8, borderRadius: 8, border: '1px solid var(--border-strong)' }}
                            />
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              style={{ paddingInline: 10 }}
                              aria-label={t.remove}
                              onClick={() =>
                                setPVariants((prev) => prev.filter((_, i) => i !== idx))
                              }
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        setPVariants((prev) => [
                          ...prev,
                          {
                            id: `var_${Date.now()}_${prev.length}`,
                            labelAr: '',
                            labelEn: '',
                            price: Number(pPrice) || 0,
                            stock: 5,
                            sku: '',
                          },
                        ])
                      }
                    >
                      <Plus size={14} />
                      <span>{locale === 'ar' ? 'إضافة خيار / مقاس آخر' : 'Add Variant'}</span>
                    </button>
                  </div>
                )}

                {/* Flexible Specs */}
                <div className="field">
                  <label>{locale === 'ar' ? 'مواصفات مختصرة (اختياري)' : 'Specifications (Optional)'}</label>
                  {pAttributes.map((attr, idx) => (
                    <div key={idx} className="two-col" style={{ marginBottom: 6 }}>
                      <input
                        type="text"
                        placeholder={locale === 'ar' ? 'اسم المواصفة (مثل: السوار)' : 'Spec name'}
                        value={attr.labelAr}
                        onChange={(e) =>
                          setPAttributes((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? { ...it, labelAr: e.target.value, labelEn: it.labelEn || e.target.value }
                                : it
                            )
                          )
                        }
                      />
                      <div className="input-action-row">
                        <input
                          type="text"
                          placeholder={locale === 'ar' ? 'القيمة (مثل: ستيل ضد الصدأ)' : 'Value'}
                          value={attr.valueAr}
                          onChange={(e) =>
                            setPAttributes((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, valueAr: e.target.value } : it
                              )
                            )
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ paddingInline: 10 }}
                          aria-label={t.remove}
                          onClick={() =>
                            setPAttributes((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      setPAttributes((prev) => [
                        ...prev,
                        { labelAr: '', labelEn: '', valueAr: '', valueEn: '' },
                      ])
                    }
                  >
                    <Plus size={14} />
                    <span>{locale === 'ar' ? 'إضافة مواصفة' : 'Add Specification'}</span>
                  </button>
                </div>

                <label className="switch-row">
                  <span>{locale === 'ar' ? 'ظاهر للزبائن في المتجر' : 'Visible in Storefront'}</span>
                  <input
                    type="checkbox"
                    checked={pIsActive}
                    onChange={(e) => setPIsActive(e.target.checked)}
                    style={{ width: 22, height: 22 }}
                  />
                </label>

                <div className="two-col">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setShowProductForm(false)}
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={savingProduct || uploadingPhoto}
                  >
                    {savingProduct ? t.saving : t.saveProduct}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="section-heading">
                  <h2>
                    {t.tabProducts} ({products.length})
                  </h2>
                  <button
                    id="admin-add-product-btn"
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={openNewProduct}
                  >
                    <Plus size={16} />
                    <span>{t.addProduct}</span>
                  </button>
                </div>

                {products.map((p) => (
                  <div key={p.id} className="admin-card">
                    <div className="admin-product-row">
                      <img
                        src={p.imageUrls?.[0] || '/images/watch-men-obsidian.webp'}
                        alt={pickLang(p.titleAr, p.titleEn, locale)}
                      />
                      <div style={{ display: 'grid', gap: 4 }}>
                        <strong style={{ fontSize: 15 }}>
                          {pickLang(p.titleAr, p.titleEn, locale)}
                        </strong>
                        <div className="field-hint">
                          {formatMoney(p.price, currency, locale)} ·{' '}
                          {locale === 'ar' ? `المخزون: ${p.stock}` : `Stock: ${p.stock}`}
                          {p.hasVariants ? ` · ${p.variants.length} ${locale === 'ar' ? 'خيارات' : 'variants'}` : ''}
                        </div>
                        <div className="admin-action-row" style={{ marginTop: 4 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => openEditProduct(p)}
                          >
                            <Pencil size={13} />
                            <span>{locale === 'ar' ? 'تعديل' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => toggleProductActive(p)}
                          >
                            {p.isActive ? <Eye size={13} /> : <EyeOff size={13} />}
                            <span>
                              {p.isActive
                                ? locale === 'ar'
                                  ? 'ظاهر'
                                  : 'Visible'
                                : locale === 'ar'
                                  ? 'مخفي'
                                  : 'Hidden'}
                            </span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => handleDeleteProduct(p)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}
          </>
        )}

        {/* ================= CATEGORIES TAB ================= */}
        {tab === 'categories' && (
          <>
            <div className="section-heading">
              <h2>{t.tabCategories}</h2>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openNewCategory}
              >
                <Plus size={16} />
                <span>{t.addCategory}</span>
              </button>
            </div>

            <div className="alert alert-info">
              {locale === 'ar'
                ? 'يمكنك إضافة أقسام جديدة في أي وقت مثل (ملابس رجالية، إكسسوارات) وتفعيل خيار المقاسات والألوان تلقائياً لها.'
                : 'Add unlimited future categories (e.g. Clothing, Accessories) anytime without code changes.'}
            </div>

            {showCatForm && (
              <form onSubmit={handleSaveCategory} className="admin-card">
                <div className="field">
                  <label>{locale === 'ar' ? 'اسم القسم بالعربي' : 'Category Name (Arabic)'}</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: ملابس رجالية أو إكسسوارات"
                    value={cNameAr}
                    onChange={(e) => setCNameAr(e.target.value)}
                  />
                </div>

                <button
                  type="button"
                  className="btn btn-accent btn-sm"
                  onClick={handleTranslateCategory}
                >
                  <Languages size={14} />
                  <span>{t.autoTranslate}</span>
                </button>

                <div className="field">
                  <label>{locale === 'ar' ? 'اسم القسم بالإنجليزية' : 'Category Name (English)'}</label>
                  <input
                    type="text"
                    dir="ltr"
                    placeholder="e.g. Men's Apparel"
                    value={cNameEn}
                    onChange={(e) => setCNameEn(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label>{locale === 'ar' ? 'ترتيب الظهور' : 'Display Order'}</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={cOrder}
                    onChange={(e) => setCOrder(e.target.value)}
                  />
                </div>

                <label className="switch-row">
                  <span>
                    {locale === 'ar'
                      ? 'تفعيل المقاسات والألوان افتراضياً (مناسب للملابس)'
                      : 'Default to Size/Color Variants (Clothing)'}
                  </span>
                  <input
                    type="checkbox"
                    checked={cSupportsVariants}
                    onChange={(e) => setCSupportsVariants(e.target.checked)}
                    style={{ width: 22, height: 22 }}
                  />
                </label>

                <div className="two-col">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setShowCatForm(false)}
                  >
                    {t.cancel}
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={cSaving}>
                    {cSaving ? t.saving : t.saveSettings}
                  </button>
                </div>
              </form>
            )}

            {categories
              .slice()
              .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
              .map((cat) => (
                <div key={cat.id} className="admin-card">
                  <div className="admin-card-head">
                    <div>
                      <strong>{cat.nameAr}</strong>
                      <div className="field-hint">{cat.nameEn}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => openEditCategory(cat)}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => handleDeleteCategory(cat)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </>
        )}

        {/* ================= SETTINGS TAB ================= */}
        {tab === 'settings' && settingsForm && (
          <form onSubmit={handleSaveSettings} className="form-stack">
            {settingsStatus && (
              <div
                className={`alert ${settingsStatus.startsWith('⚠️') ? 'alert-error' : 'alert-success'}`}
                role={settingsStatus.startsWith('⚠️') ? 'alert' : 'status'}
              >
                {!settingsStatus.startsWith('⚠️') && (
                  <CheckCircle2 size={15} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
                )}
                {settingsStatus}
              </div>
            )}

            {/* Store Branding & Currency */}
            <div className="admin-card">
              <h3 style={{ margin: 0, fontSize: 16 }}>
                {locale === 'ar' ? 'هوية المتجر والعملة' : 'Store Identity & Currency'}
              </h3>
              <div className="two-col">
                <div className="field">
                  <label>{locale === 'ar' ? 'اسم المتجر (عربي)' : 'Store Name (AR)'}</label>
                  <input
                    type="text"
                    value={settingsForm.storeNameAr}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, storeNameAr: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label>{locale === 'ar' ? 'اسم المتجر (إنجليزي)' : 'Store Name (EN)'}</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settingsForm.storeNameEn}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, storeNameEn: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="two-col">
                <div className="field">
                  <label>{locale === 'ar' ? 'العملة' : 'Currency'}</label>
                  <select
                    value={settingsForm.currency}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        currency: e.target.value === 'USD' ? 'USD' : 'IQD',
                      })
                    }
                  >
                    <option value="IQD">IQD (دينار عراقي)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <div className="field">
                  <label>{locale === 'ar' ? 'رقم واتساب المتجر' : 'Store WhatsApp'}</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    maxLength={24}
                    placeholder="07733396587 / +964..."
                    value={settingsForm.whatsappPhone}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, whatsappPhone: e.target.value })
                    }
                  />
                  {settingsForm.whatsappPhone.trim() &&
                    (() => {
                      const check = validateIraqiMobile(settingsForm.whatsappPhone);
                      return check.valid ? (
                        <span className="field-hint" style={{ color: 'var(--success)' }} dir="ltr">
                          ✓ {check.displayInternational}
                        </span>
                      ) : (
                        <span className="field-hint" style={{ color: 'var(--danger)' }}>
                          {getIraqiPhoneErrorMessage(check.reason, locale)}
                        </span>
                      );
                    })()}
                </div>
              </div>
            </div>

            {/* Editable Delivery Zones (Baghdad 5,000 / Governorates 7,000) */}
            <div className="admin-card">
              <div className="section-heading">
                <h3 style={{ margin: 0, fontSize: 16 }}>
                  {locale === 'ar' ? 'مناطق وأجور التوصيل' : 'Delivery Zones & Fees'}
                </h3>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    setSettingsForm({
                      ...settingsForm,
                      shippingZones: [
                        ...settingsForm.shippingZones,
                        { id: `zone_${Date.now()}`, labelAr: '', labelEn: '', fee: 7000 },
                      ],
                    })
                  }
                >
                  <Plus size={14} />
                  <span>{locale === 'ar' ? 'منطقة' : 'Zone'}</span>
                </button>
              </div>

              {settingsForm.shippingZones.map((zone, idx) => (
                <div key={zone.id + idx} className="summary-box">
                  <div className="zone-card-head">
                    <strong style={{ fontSize: 13.5 }}>
                      {locale === 'ar' ? `منطقة توصيل #${idx + 1}` : `Delivery Zone #${idx + 1}`}
                    </strong>
                    {settingsForm.shippingZones.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }}
                        onClick={() =>
                          setSettingsForm({
                            ...settingsForm,
                            shippingZones: settingsForm.shippingZones.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        <Trash2 size={13} />
                        <span>{t.remove}</span>
                      </button>
                    )}
                  </div>
                  <div className="two-col">
                    <input
                      type="text"
                      placeholder="الاسم بالعربي (مثل: بغداد)"
                      value={zone.labelAr}
                      onChange={(e) => updateShippingZone(idx, { labelAr: e.target.value })}
                      style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border-strong)' }}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="English (e.g. Baghdad)"
                      value={zone.labelEn}
                      onChange={(e) => updateShippingZone(idx, { labelEn: e.target.value })}
                      style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border-strong)' }}
                    />
                  </div>
                  <div className="input-action-row">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder={locale === 'ar' ? `أجور التوصيل (${currency})` : `Fee (${currency})`}
                      value={zone.fee}
                      onChange={(e) =>
                        updateShippingZone(idx, { fee: Math.max(0, Number(e.target.value) || 0) })
                      }
                      style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border-strong)' }}
                    />
                    <span className="field-hint" style={{ flexShrink: 0, fontWeight: 600 }}>
                      {currency}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Meta Pixel & Conversions API (CAPI) */}
            <div className="admin-card">
              <h3 style={{ margin: 0, fontSize: 16 }}>
                {locale === 'ar'
                  ? 'ربط Meta Pixel و Conversions API (CAPI)'
                  : 'Meta Pixel & Conversions API (CAPI)'}
              </h3>

              <div className="field">
                <label>Meta Pixel ID</label>
                <input
                  type="text"
                  dir="ltr"
                  inputMode="numeric"
                  placeholder="123456789012345"
                  value={settingsForm.metaPixelId}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, metaPixelId: e.target.value })
                  }
                />
                <span className="field-hint">
                  {locale === 'ar'
                    ? 'يفعّل تلقائياً PageView و ViewContent و AddToCart و InitiateCheckout و Purchase'
                    : 'Automatically tracks PageView, ViewContent, AddToCart, InitiateCheckout, and Purchase'}
                </span>
              </div>

              <label className="switch-row">
                <span>
                  <strong>Conversions API (CAPI)</strong>
                  <div className="field-hint">
                    {locale === 'ar'
                      ? 'يرسل أحداث الشراء من السيرفر لمنع فقدان التتبع على iOS بدون تكرار (مجاني من Meta)'
                      : 'Server-side event deduplication for higher ad match quality (free)'}
                  </div>
                </span>
                <input
                  type="checkbox"
                  checked={settingsForm.metaCapiEnabled}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, metaCapiEnabled: e.target.checked })
                  }
                  style={{ width: 22, height: 22 }}
                />
              </label>

              <div className="field">
                <label>
                  Meta CAPI Access Token{' '}
                  {settingsForm.hasMetaCapiToken && (
                    <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                      ({locale === 'ar' ? 'محفوظ ومشفّر ✓' : 'Saved ✓'})
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  placeholder={
                    settingsForm.hasMetaCapiToken
                      ? '•••••••••••• (اتركه فارغاً للإبقاء على الحالي)'
                      : 'EAA...'
                  }
                  value={capiTokenInput}
                  onChange={(e) => setCapiTokenInput(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Meta Test Event Code ({locale === 'ar' ? 'للاختبار فقط' : 'Optional Testing'})</label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="TEST12345"
                  value={settingsForm.metaTestEventCode}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, metaTestEventCode: e.target.value })
                  }
                />
              </div>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={testingCapi}
                onClick={handleTestCapi}
              >
                <Send size={14} />
                <span>
                  {testingCapi
                    ? '...'
                    : locale === 'ar'
                      ? 'إرسال حدث تجريبي إلى Meta CAPI'
                      : 'Send Live Meta CAPI Test Event'}
                </span>
              </button>

              {capiTestMsg && <div className="alert alert-info">{capiTestMsg}</div>}
            </div>

            {/* Authorized Admin Emails (Add Uncle's Gmail here) */}
            <div className="admin-card">
              <h3 style={{ margin: 0, fontSize: 16 }}>
                {locale === 'ar' ? 'حسابات الإدارة المصرح لها (Gmail)' : 'Authorized Admin Emails'}
              </h3>
              <p className="field-hint" style={{ margin: 0 }}>
                {locale === 'ar'
                  ? 'أضف إيميل Google الخاص بعمك هنا ليدخل للوحة التحكم بضغطة واحدة من هاتفه S23 Ultra.'
                  : 'Add the store owner’s Gmail here so they can sign in with one tap from their phone.'}
              </p>

              <div className="input-action-row">
                <input
                  type="email"
                  dir="ltr"
                  placeholder="uncle@gmail.com"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  style={{ minHeight: 42, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-strong)' }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ minHeight: 42, paddingInline: 12 }}
                  onClick={() => {
                    const clean = newAdminEmail.trim().toLowerCase();
                    if (!clean || !clean.includes('@')) return;
                    if (!settingsForm.allowedAdminEmails.includes(clean)) {
                      setSettingsForm({
                        ...settingsForm,
                        allowedAdminEmails: [...settingsForm.allowedAdminEmails, clean],
                      });
                    }
                    setNewAdminEmail('');
                  }}
                >
                  <Plus size={15} />
                </button>
              </div>

              <div className="form-stack" style={{ gap: 6 }}>
                {settingsForm.allowedAdminEmails.map((em) => (
                  <div key={em} className="switch-row">
                    <span dir="ltr" style={{ fontSize: 13.5 }}>
                      {em}
                    </span>
                    {em !== 'hussainalimfk@gmail.com' && (
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() =>
                          setSettingsForm({
                            ...settingsForm,
                            allowedAdminEmails: settingsForm.allowedAdminEmails.filter(
                              (x) => x !== em
                            ),
                          })
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <button
              id="admin-save-settings-btn"
              type="submit"
              className="btn btn-primary btn-block"
              disabled={savingSettings}
            >
              {savingSettings ? t.saving : t.saveSettings}
            </button>

            <div className="admin-card" style={{ textAlign: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>
                {locale === 'ar' ? 'ملفات شعار inCity Store المطوّر (عالي الدقة)' : 'inCity Store Brand Kit (HD Transparent PNG)'}
              </h3>
              <img
                src="/images/incity-logo-full.webp"
                alt="inCity Store Logo"
                className="auth-brand-logo"
                style={{ width: 150 }}
              />
              <div className="two-col">
                <a
                  href="/images/incity-logo-full.png"
                  download="inCity-Store-Logo-Full.png"
                  className="btn btn-outline btn-sm"
                >
                  {locale === 'ar' ? 'تحميل الشعار الكامل PNG' : 'Download Full Logo'}
                </a>
                <a
                  href="/images/incity-emblem.png"
                  download="inCity-Store-Emblem.png"
                  className="btn btn-outline btn-sm"
                >
                  {locale === 'ar' ? 'تحميل الأيقونة الشفافة PNG' : 'Download Emblem PNG'}
                </a>
              </div>
            </div>
          </form>
        )}
      </main>

      {/* Thumb-Friendly Bottom Nav for Galaxy S23 Ultra */}
      <nav className="admin-bottom-nav" aria-label="Admin Navigation">
        <button
          type="button"
          className={`admin-nav-btn ${tab === 'orders' ? 'active' : ''}`}
          onClick={() => setTab('orders')}
        >
          <ShoppingBag size={20} />
          <span>{t.tabOrders}</span>
          {newOrdersCount > 0 && <span className="nav-dot-badge">{newOrdersCount}</span>}
        </button>

        <button
          type="button"
          className={`admin-nav-btn ${tab === 'products' ? 'active' : ''}`}
          onClick={() => setTab('products')}
        >
          <Package size={20} />
          <span>{t.tabProducts}</span>
        </button>

        <button
          type="button"
          className={`admin-nav-btn ${tab === 'categories' ? 'active' : ''}`}
          onClick={() => setTab('categories')}
        >
          <FolderKanban size={20} />
          <span>{t.tabCategories}</span>
        </button>

        <button
          type="button"
          className={`admin-nav-btn ${tab === 'settings' ? 'active' : ''}`}
          onClick={() => setTab('settings')}
        >
          <SettingsIcon size={20} />
          <span>{t.tabSettings}</span>
        </button>
      </nav>
    </div>
  );
};
