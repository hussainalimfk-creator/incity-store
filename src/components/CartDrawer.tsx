import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, Locale, StoreSettings } from '../types';
import { COPY, formatMoney, pickLang } from '../lib/i18n';
import {
  getIraqiPhoneErrorMessage,
  validateIraqiMobile,
} from '../../shared/iraqPhone.js';
import {
  generateMetaEventId,
  getMetaCookies,
  trackInitiateCheckout,
  trackPurchaseBrowser,
} from '../lib/metaPixel';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onClearCart: () => void;
  settings: StoreSettings;
  locale: Locale;
}

interface OrderConfirmation {
  orderNumber: string;
  total: number;
  currency: 'IQD' | 'USD';
  customerName: string;
  zoneLabel: string;
  itemsSummary: string;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onClearCart,
  settings,
  locale,
}) => {
  const t = COPY[locale];
  const zones = settings.shippingZones?.length
    ? settings.shippingZones
    : [
        { id: 'baghdad', labelAr: 'بغداد', labelEn: 'Baghdad', fee: 5000 },
        { id: 'governorates', labelAr: 'باقي المحافظات', labelEn: 'Other Governorates', fee: 7000 },
      ];

  const [selectedZoneId, setSelectedZoneId] = useState<string>(zones[0]?.id || 'baghdad');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  const phoneCheck = useMemo(() => validateIraqiMobile(customerPhone), [customerPhone]);
  const showPhoneError =
    !phoneCheck.valid &&
    customerPhone.trim().length > 0 &&
    (phoneTouched ||
      phoneCheck.reason === 'too_long' ||
      phoneCheck.reason === 'invalid_chars' ||
      phoneCheck.reason === 'fake_pattern');

  useEffect(() => {
    if (!zones.some((z) => z.id === selectedZoneId) && zones[0]) {
      setSelectedZoneId(zones[0].id);
    }
  }, [zones, selectedZoneId]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0),
    [items]
  );

  const selectedZone = zones.find((z) => z.id === selectedZoneId) || zones[0];
  const shippingFee = items.length > 0 ? Number(selectedZone?.fee || 0) : 0;
  const total = subtotal + shippingFee;

  useEffect(() => {
    if (open && items.length > 0 && !confirmation) {
      trackInitiateCheckout({
        contentIds: items.map((i) => i.productId),
        value: total,
        currency: settings.currency,
        numItems: items.reduce((s, i) => s + i.qty, 0),
      });
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setPhoneTouched(true);

    if (customerName.trim().length < 2) {
      setError(t.validationError);
      return;
    }
    if (!phoneCheck.valid) {
      setError(getIraqiPhoneErrorMessage(phoneCheck.reason, locale));
      return;
    }
    if (address.trim().length < 4) {
      setError(t.validationError);
      return;
    }

    setSubmitting(true);
    try {
      const metaEventId = generateMetaEventId('pur');
      const { fbp, fbc } = getMetaCookies();

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: phoneCheck.e164,
          shippingZoneId: selectedZone.id,
          address: address.trim(),
          notes: notes.trim(),
          locale,
          metaEventId,
          eventSourceUrl: window.location.href,
          fbp,
          fbc,
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            qty: i.qty,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t.validationError);
      }

      // Fire deduplicated browser Purchase event using the exact server metaEventId
      trackPurchaseBrowser({
        eventId: data.metaEventId || metaEventId,
        contentIds: items.map((i) => i.productId),
        value: data.total,
        currency: data.currency || settings.currency,
        numItems: items.reduce((s, i) => s + i.qty, 0),
        orderNumber: data.orderNumber,
      });

      const itemsSummary = items
        .map((i) => `${pickLang(i.titleAr, i.titleEn, locale)} × ${i.qty}`)
        .join('، ');

      setConfirmation({
        orderNumber: data.orderNumber,
        total: data.total,
        currency: data.currency || settings.currency,
        customerName: customerName.trim(),
        zoneLabel: pickLang(selectedZone.labelAr, selectedZone.labelEn, locale),
        itemsSummary,
      });

      onClearCart();
      setNotes('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.validationError);
    } finally {
      setSubmitting(false);
    }
  }

  function handleCloseAll() {
    setConfirmation(null);
    setError('');
    onClose();
  }

  const whatsappDigits = (settings.whatsappPhone || '').replace(/[^\d]/g, '');
  const whatsappLink =
    confirmation && whatsappDigits
      ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
          locale === 'ar'
            ? `مرحباً ${settings.storeNameAr}، هذا طلبي رقم ${confirmation.orderNumber}\nالاسم: ${confirmation.customerName}\nالمنتجات: ${confirmation.itemsSummary}\nالمجموع: ${formatMoney(confirmation.total, confirmation.currency, 'ar')}`
            : `Hello ${settings.storeNameEn}, my order reference is ${confirmation.orderNumber}\nName: ${confirmation.customerName}\nItems: ${confirmation.itemsSummary}\nTotal: ${formatMoney(confirmation.total, confirmation.currency, 'en')}`
        )}`
      : '';

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.yourBag}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCloseAll();
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-header">
          <h2>{confirmation ? t.orderConfirmedTitle : t.yourBag}</h2>
          <button
            type="button"
            className="icon-pill-btn"
            style={{ width: 36, height: 36, padding: 0 }}
            onClick={handleCloseAll}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {confirmation ? (
            <div className="admin-card" style={{ textAlign: 'center', padding: 24 }}>
              <CheckCircle2
                size={46}
                style={{ marginInline: 'auto', color: 'var(--success)' }}
              />
              <h3 style={{ margin: '6px 0 0', fontSize: 20 }}>{t.orderConfirmedTitle}</h3>
              <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14 }}>
                {t.orderConfirmedSub}
              </p>

              <div className="summary-box" style={{ textAlign: 'start', marginTop: 8 }}>
                <div className="summary-row">
                  <span>{t.orderNumberLabel}</span>
                  <strong>{confirmation.orderNumber}</strong>
                </div>
                <div className="summary-row">
                  <span>{t.deliveryZone}</span>
                  <span>{confirmation.zoneLabel}</span>
                </div>
                <div className="summary-row total">
                  <span>{t.total}</span>
                  <span>{formatMoney(confirmation.total, confirmation.currency, locale)}</span>
                </div>
              </div>

              {whatsappLink && (
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-accent btn-block"
                >
                  <MessageCircle size={18} />
                  <span>{t.whatsappFollowup}</span>
                </a>
              )}

              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={handleCloseAll}
              >
                {t.done}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <ShoppingBag size={34} style={{ marginInline: 'auto', marginBottom: 10, opacity: 0.45 }} />
              <p style={{ margin: '0 0 14px' }}>{t.emptyBag}</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleCloseAll}>
                {t.continueShopping}
              </button>
            </div>
          ) : (
            <>
              <div className="form-stack">
                {items.map((item) => (
                  <div key={item.key} className="cart-item">
                    <img
                      src={item.imageUrl || '/images/watch-men-obsidian.webp'}
                      alt={pickLang(item.titleAr, item.titleEn, locale)}
                    />
                    <div className="cart-item-meta">
                      <span className="cart-item-title">
                        {pickLang(item.titleAr, item.titleEn, locale)}
                      </span>
                      {(item.variantLabelAr || item.variantLabelEn) && (
                        <span className="cart-item-variant">
                          {pickLang(item.variantLabelAr, item.variantLabelEn, locale)}
                        </span>
                      )}
                      <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                        {formatMoney(item.unitPrice, settings.currency, locale)}
                      </span>

                      <div className="qty-controls">
                        <div className="qty-stepper">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, -1)}
                            aria-label="Decrease quantity"
                          >
                            <Minus size={13} />
                          </button>
                          <span>{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.key, 1)}
                            aria-label="Increase quantity"
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemove(item.key)}
                          style={{ color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }}
                        >
                          <Trash2 size={14} />
                          <span>{t.remove}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="summary-box">
                <div className="summary-row">
                  <span>{t.subtotal}</span>
                  <span>{formatMoney(subtotal, settings.currency, locale)}</span>
                </div>
                <div className="summary-row">
                  <span>
                    {t.deliveryFee} ({pickLang(selectedZone?.labelAr, selectedZone?.labelEn, locale)})
                  </span>
                  <span>{formatMoney(shippingFee, settings.currency, locale)}</span>
                </div>
                <div className="summary-row total">
                  <span>{t.total}</span>
                  <span>{formatMoney(total, settings.currency, locale)}</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="admin-card">
                <h3 style={{ margin: 0, fontSize: 15.5 }}>{t.checkoutTitle}</h3>

                {error && (
                  <div className="alert alert-error" role="alert">
                    {error}
                  </div>
                )}

                <div className="field">
                  <label htmlFor="cod-name">{t.fullName}</label>
                  <input
                    id="cod-name"
                    type="text"
                    required
                    maxLength={120}
                    placeholder={t.fullNamePlaceholder}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="cod-phone">{t.phone}</label>
                  <input
                    id="cod-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    dir="ltr"
                    required
                    maxLength={24}
                    placeholder="0773 339 6587 / +9647733396587"
                    value={customerPhone}
                    onBlur={() => setPhoneTouched(true)}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      if (error) setError('');
                    }}
                    style={
                      showPhoneError
                        ? { borderColor: 'var(--danger)' }
                        : phoneCheck.valid
                          ? { borderColor: 'var(--success)' }
                          : undefined
                    }
                  />
                  {phoneCheck.valid ? (
                    <span className="field-hint" style={{ color: 'var(--success)' }} dir="ltr">
                      ✓ {phoneCheck.displayInternational}
                    </span>
                  ) : showPhoneError ? (
                    <span className="field-hint" style={{ color: 'var(--danger)' }} role="alert">
                      {getIraqiPhoneErrorMessage(phoneCheck.reason, locale)}
                    </span>
                  ) : (
                    <span className="field-hint">
                      {locale === 'ar'
                        ? 'يقبل 07XXXXXXXXX أو +9647XXXXXXXXX أو 9647XXXXXXXXX'
                        : 'Accepts 07XXXXXXXXX, 9647XXXXXXXXX, or +9647XXXXXXXXX'}
                    </span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="cod-zone">{t.deliveryZone}</label>
                  <select
                    id="cod-zone"
                    value={selectedZoneId}
                    onChange={(e) => setSelectedZoneId(e.target.value)}
                  >
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {pickLang(z.labelAr, z.labelEn, locale)} —{' '}
                        {formatMoney(z.fee, settings.currency, locale)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="cod-address">{t.address}</label>
                  <textarea
                    id="cod-address"
                    required
                    maxLength={400}
                    placeholder={t.addressPlaceholder}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="cod-notes">{t.notes}</label>
                  <input
                    id="cod-notes"
                    type="text"
                    maxLength={400}
                    placeholder={t.notesPlaceholder}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <button
                  id="cod-submit-btn"
                  type="submit"
                  className="btn btn-primary btn-block"
                  disabled={submitting}
                >
                  {submitting
                    ? t.placingOrder
                    : `${t.confirmOrder} • ${formatMoney(total, settings.currency, locale)}`}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
