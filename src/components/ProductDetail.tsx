import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ShieldCheck, ShoppingBag, Truck, Zap } from 'lucide-react';
import type { Category, Locale, Product, ProductVariant, StoreSettings } from '../types';
import { COPY, formatMoney, pickLang } from '../lib/i18n';
import { trackViewContent } from '../lib/metaPixel';

interface ProductDetailProps {
  product: Product;
  category?: Category;
  settings: StoreSettings;
  locale: Locale;
  onBack: () => void;
  onAddToCart: (product: Product, variant: ProductVariant | null, openCheckoutNow: boolean) => void;
}

export const ProductDetail: React.FC<ProductDetailProps> = ({
  product,
  category,
  settings,
  locale,
  onBack,
  onAddToCart,
}) => {
  const t = COPY[locale];
  const images =
    product.imageUrls?.length > 0 ? product.imageUrls : ['/images/watch-men-obsidian.webp'];

  const [activeImage, setActiveImage] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product.hasVariants && product.variants?.length > 0
      ? (product.variants.find((v) => v.stock > 0) || product.variants[0]).id
      : ''
  );

  const selectedVariant =
    product.hasVariants && product.variants?.length > 0
      ? product.variants.find((v) => v.id === selectedVariantId) || product.variants[0]
      : null;

  const displayPrice =
    selectedVariant && selectedVariant.price > 0 ? selectedVariant.price : product.price;
  const availableStock = selectedVariant ? selectedVariant.stock : product.stock;
  const title = pickLang(product.titleAr, product.titleEn, locale);
  const description = pickLang(product.descriptionAr, product.descriptionEn, locale);

  useEffect(() => {
    setActiveImage(0);
    if (product.hasVariants && product.variants?.length > 0) {
      const firstAvail = product.variants.find((v) => v.stock > 0) || product.variants[0];
      setSelectedVariantId(firstAvail.id);
    } else {
      setSelectedVariantId('');
    }
    trackViewContent({
      productId: product.id,
      title: pickLang(product.titleEn, product.titleAr, 'en'),
      value: product.price,
      currency: settings.currency,
    });
  }, [product.id]);

  return (
    <main className="container detail-wrap">
      <button type="button" className="back-btn" onClick={onBack}>
        {locale === 'ar' ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
        <span>{t.backToStore}</span>
      </button>

      <div className="detail-grid">
        <div>
          <div className="gallery-main">
            <img src={images[activeImage] || images[0]} alt={title} />
          </div>

          {images.length > 1 && (
            <div className="gallery-thumbs">
              {images.map((imgUrl, idx) => (
                <button
                  key={imgUrl + idx}
                  type="button"
                  className={`gallery-thumb-btn ${idx === activeImage ? 'active' : ''}`}
                  onClick={() => setActiveImage(idx)}
                  aria-label={`Photo ${idx + 1}`}
                >
                  <img src={imgUrl} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="detail-info">
          {category && (
            <span className="hero-kicker">
              {pickLang(category.nameAr, category.nameEn, locale)}
            </span>
          )}

          <h1 className="detail-title">{title}</h1>

          <div className="price-row">
            <span className="detail-price">
              {formatMoney(displayPrice, settings.currency, locale)}
            </span>
            {product.compareAtPrice > displayPrice && (
              <span className="price-compare" style={{ fontSize: 15 }}>
                {formatMoney(product.compareAtPrice, settings.currency, locale)}
              </span>
            )}
            <span
              className="status-chip"
              style={{
                background: availableStock > 0 ? 'var(--success-soft)' : 'var(--danger-soft)',
                color: availableStock > 0 ? 'var(--success)' : 'var(--danger)',
              }}
            >
              {availableStock > 0 ? t.inStock : t.outOfStock}
            </span>
          </div>

          {description && <p className="detail-desc">{description}</p>}

          {product.hasVariants && product.variants?.length > 0 && (
            <div className="variant-section">
              <span className="variant-label">{t.chooseOptionPrompt}</span>
              <div className="variant-pills">
                {product.variants.map((variant) => {
                  const isSelected = selectedVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={variant.stock <= 0}
                      className={`variant-pill ${isSelected ? 'active' : ''}`}
                      onClick={() => setSelectedVariantId(variant.id)}
                    >
                      {pickLang(variant.labelAr, variant.labelEn, locale)}
                      {variant.price > 0 && variant.price !== product.price
                        ? ` (${formatMoney(variant.price, settings.currency, locale)})`
                        : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="detail-actions">
            <button
              id="detail-order-now-btn"
              type="button"
              className="btn btn-primary btn-block"
              disabled={availableStock <= 0}
              onClick={() => onAddToCart(product, selectedVariant, true)}
            >
              <Zap size={17} />
              <span>{t.orderNowCod}</span>
            </button>

            <button
              id="detail-add-bag-btn"
              type="button"
              className="btn btn-outline btn-block"
              disabled={availableStock <= 0}
              onClick={() => onAddToCart(product, selectedVariant, false)}
            >
              <ShoppingBag size={17} />
              <span>{t.addToBag}</span>
            </button>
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

          {product.attributes?.length > 0 && (
            <div className="specs-card">
              <h2 className="specs-heading">{t.specifications}</h2>
              <div className="specs-list">
                {product.attributes.map((attr, idx) => (
                  <div key={idx} className="spec-row">
                    <span className="spec-key">
                      {pickLang(attr.labelAr, attr.labelEn, locale)}
                    </span>
                    <span className="spec-val">
                      {pickLang(attr.valueAr, attr.valueEn, locale)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
