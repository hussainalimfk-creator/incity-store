import React, { useMemo, useState } from 'react';
import { Globe, Lock, Search, ShieldCheck, ShoppingBag, Truck, Check } from 'lucide-react';
import type { Category, Locale, Product, ProductVariant, StoreSettings } from '../types';
import { COPY, formatMoney, pickLang } from '../lib/i18n';
import { ProductDetail } from './ProductDetail';

interface StorefrontProps {
  categories: Category[];
  products: Product[];
  settings: StoreSettings;
  locale: Locale;
  onToggleLocale: () => void;
  cartCount: number;
  onOpenCart: () => void;
  onAddToCart: (product: Product, variant: ProductVariant | null, openCheckoutNow: boolean) => void;
  selectedProductSlug: string | null;
  onOpenProduct: (slug: string | null) => void;
  onOpenAdmin: () => void;
  loading: boolean;
}

export const Storefront: React.FC<StorefrontProps> = ({
  categories,
  products,
  settings,
  locale,
  onToggleLocale,
  cartCount,
  onOpenCart,
  onAddToCart,
  selectedProductSlug,
  onOpenProduct,
  onOpenAdmin,
  loading,
}) => {
  const t = COPY[locale];
  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.isActive)
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
    [categories]
  );

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.isActive) return false;
      if (activeCategoryId !== 'all' && p.categoryId !== activeCategoryId) return false;
      if (!q) return true;
      return (
        p.titleAr.toLowerCase().includes(q) ||
        p.titleEn.toLowerCase().includes(q) ||
        p.descriptionAr.toLowerCase().includes(q) ||
        p.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [products, activeCategoryId, searchQuery]);

  const selectedProduct = selectedProductSlug
    ? products.find((p) => p.slug === selectedProductSlug || p.id === selectedProductSlug)
    : undefined;

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const storeName = pickLang(settings.storeNameAr, settings.storeNameEn, locale) || 'inCity Store';

  function scrollToCatalog(categoryId?: string) {
    if (categoryId) setActiveCategoryId(categoryId);
    onOpenProduct(null);
    setTimeout(() => {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  }

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <header className="site-header">
        <div className="container header-inner">
          <button
            type="button"
            className="brand-mark"
            onClick={() => {
              setActiveCategoryId('all');
              onOpenProduct(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <img
              src="/images/incity-emblem.webp"
              alt={storeName}
              className="brand-emblem"
            />
            <span className="brand-text-col">
              <span className="brand-word">{storeName}</span>
              <span className="brand-sub">{t.brandSubtitle}</span>
            </span>
          </button>

          <nav className="header-nav" aria-label="Categories">
            <button
              type="button"
              className={`nav-link ${!selectedProduct && activeCategoryId === 'all' ? 'active' : ''}`}
              onClick={() => scrollToCatalog('all')}
            >
              {t.allProducts}
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`nav-link ${!selectedProduct && activeCategoryId === cat.id ? 'active' : ''}`}
                onClick={() => scrollToCatalog(cat.id)}
              >
                {pickLang(cat.nameAr, cat.nameEn, locale)}
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button
              id="lang-toggle-btn"
              type="button"
              className="icon-pill-btn"
              onClick={onToggleLocale}
              aria-label="Switch language"
            >
              <Globe size={15} />
              <span>{locale === 'ar' ? 'EN' : 'عربي'}</span>
            </button>

            <button
              id="header-bag-btn"
              type="button"
              className="icon-pill-btn bag-btn"
              onClick={onOpenCart}
              aria-label={t.bag}
            >
              <ShoppingBag size={16} />
              <span>{t.bag}</span>
              {cartCount > 0 && <span className="bag-count">{cartCount}</span>}
            </button>
          </div>
        </div>
      </header>

      {selectedProduct ? (
        <ProductDetail
          product={selectedProduct}
          category={categoryById.get(selectedProduct.categoryId)}
          settings={settings}
          locale={locale}
          onBack={() => onOpenProduct(null)}
          onAddToCart={onAddToCart}
        />
      ) : (
        <main style={{ flex: 1 }}>
          <section className="container hero">
            <div className="hero-frame">
              <div className="hero-content">
                <span className="hero-kicker">{t.heroKicker}</span>
                <h1 className="hero-title">{t.heroTitle}</h1>
                <p className="hero-body">
                  {pickLang(settings.taglineAr, settings.taglineEn, locale) || t.heroBody}
                </p>

                <div className="hero-cta-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => scrollToCatalog('all')}
                  >
                    {t.heroCta}
                  </button>
                  {activeCategories[0] && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => scrollToCatalog(activeCategories[0].id)}
                    >
                      {pickLang(activeCategories[0].nameAr, activeCategories[0].nameEn, locale)}
                    </button>
                  )}
                </div>

                <div className="trust-strip">
                  <span className="trust-item">
                    <Check size={15} /> {t.codBadge}
                  </span>
                  <span className="trust-item">
                    <Truck size={15} /> {t.fastDeliveryBadge}
                  </span>
                  <span className="trust-item">
                    <ShieldCheck size={15} /> {t.warrantyBadge}
                  </span>
                </div>
              </div>

              <div className="hero-media">
                <img
                  src="/images/hero.webp"
                  alt={storeName}
                  loading="eager"
                />
              </div>
            </div>
          </section>

          <section id="catalog-section" className="container">
            <div className="catalog-bar">
              <div className="category-pills" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategoryId === 'all'}
                  className={`cat-pill ${activeCategoryId === 'all' ? 'active' : ''}`}
                  onClick={() => setActiveCategoryId('all')}
                >
                  {t.allProducts}
                </button>
                {activeCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={activeCategoryId === cat.id}
                    className={`cat-pill ${activeCategoryId === cat.id ? 'active' : ''}`}
                    onClick={() => setActiveCategoryId(cat.id)}
                  >
                    {pickLang(cat.nameAr, cat.nameEn, locale)}
                  </button>
                ))}
              </div>

              <div className="search-box">
                <Search size={15} />
                <input
                  id="catalog-search"
                  type="search"
                  placeholder={t.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {loading ? (
              <div className="product-grid">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="product-card" style={{ opacity: 0.6 }}>
                    <div className="product-thumb" />
                    <div className="product-info">
                      <div style={{ height: 14, width: '65%', background: 'var(--bg-subtle)', borderRadius: 4 }} />
                      <div style={{ height: 16, width: '40%', background: 'var(--bg-subtle)', borderRadius: 4 }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className="empty-state">{t.emptyCatalog}</div>
            ) : (
              <div className="product-grid">
                {visibleProducts.map((product) => {
                  const cat = categoryById.get(product.categoryId);
                  const thumb =
                    product.imageUrls?.[0] || '/images/watch-men-obsidian.webp';
                  const title = pickLang(product.titleAr, product.titleEn, locale);
                  const totalStock =
                    product.hasVariants && product.variants?.length > 0
                      ? product.variants.reduce((sum, v) => sum + (v.stock || 0), 0)
                      : product.stock;
                  const discountPct =
                    product.compareAtPrice > product.price
                      ? Math.round(
                          ((product.compareAtPrice - product.price) /
                            product.compareAtPrice) *
                            100
                        )
                      : 0;

                  return (
                    <article key={product.id} className="product-card">
                      <div
                        className="product-thumb"
                        onClick={() => onOpenProduct(product.slug)}
                      >
                        <img src={thumb} alt={title} loading="lazy" />
                        {totalStock <= 0 ? (
                          <span className="product-badge sold-out">{t.outOfStock}</span>
                        ) : discountPct > 0 ? (
                          <span className="product-badge">
                            {t.saveLabel} {discountPct}%
                          </span>
                        ) : null}
                      </div>

                      <div className="product-info">
                        {cat && (
                          <span className="product-cat">
                            {pickLang(cat.nameAr, cat.nameEn, locale)}
                          </span>
                        )}
                        <h2
                          className="product-title"
                          onClick={() => onOpenProduct(product.slug)}
                        >
                          {title}
                        </h2>

                        <div className="price-row">
                          <span className="price-current">
                            {formatMoney(product.price, settings.currency, locale)}
                          </span>
                          {product.compareAtPrice > product.price && (
                            <span className="price-compare">
                              {formatMoney(
                                product.compareAtPrice,
                                settings.currency,
                                locale
                              )}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="btn btn-primary btn-block card-cta"
                          disabled={totalStock <= 0}
                          onClick={() => {
                            if (product.hasVariants && product.variants?.length > 0) {
                              onOpenProduct(product.slug);
                            } else {
                              onAddToCart(product, null, false);
                            }
                          }}
                        >
                          {product.hasVariants && product.variants?.length > 0
                            ? t.selectOption
                            : t.addToBag}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      )}

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="footer-brand">
            <img src="/images/incity-emblem.webp" alt={storeName} />
            <div>
              <strong style={{ fontFamily: 'var(--font-serif-en)', fontSize: 18 }}>
                {storeName}
              </strong>{' '}
              · {t.footerCodNote}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span>
              © {new Date().getFullYear()} {storeName}. {t.footerRights}.
            </span>
            <button
              id="footer-admin-btn"
              type="button"
              className="footer-admin-link"
              onClick={onOpenAdmin}
            >
              <Lock size={13} />
              <span>{t.adminLink}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
