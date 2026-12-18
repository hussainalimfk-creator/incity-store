export type Locale = 'ar' | 'en';

export interface AttributeKeyDef {
  key: string;
  labelAr: string;
  labelEn: string;
}

export interface Category {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  sortOrder: number;
  isActive: boolean;
  supportsVariants?: boolean;
  attributeKeys?: AttributeKeyDef[];
  updatedAt: string;
}

export interface ProductAttribute {
  labelAr: string;
  labelEn: string;
  valueAr: string;
  valueEn: string;
}

export interface ProductVariant {
  id: string;
  labelAr: string;
  labelEn: string;
  price: number;
  stock: number;
  sku?: string;
}

export interface Product {
  id: string;
  slug: string;
  categoryId: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  price: number;
  compareAtPrice: number;
  stock: number;
  isActive: boolean;
  isFeatured: boolean;
  imageUrls: string[];
  attributes: ProductAttribute[];
  hasVariants: boolean;
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface ShippingZone {
  id: string;
  labelAr: string;
  labelEn: string;
  fee: number;
}

export interface StoreSettings {
  storeNameAr: string;
  storeNameEn: string;
  taglineAr: string;
  taglineEn: string;
  currency: 'IQD' | 'USD';
  whatsappPhone: string;
  shippingZones: ShippingZone[];
  metaPixelId: string;
  metaCapiEnabled: boolean;
  metaTestEventCode: string;
  updatedAt: string;
}

export interface AdminSettingsPayload extends StoreSettings {
  hasMetaCapiToken: boolean;
  allowedAdminEmails: string[];
}

export interface CartItem {
  key: string; // `${productId}::${variantId}`
  productId: string;
  variantId: string;
  titleAr: string;
  titleEn: string;
  variantLabelAr: string;
  variantLabelEn: string;
  imageUrl: string;
  unitPrice: number;
  qty: number;
}

export type OrderStatus = 'new' | 'preparing' | 'delivered' | 'cancelled';

export interface OrderItemSnapshot {
  productId: string;
  variantId: string;
  titleAr: string;
  titleEn: string;
  variantLabelAr: string;
  variantLabelEn: string;
  imageUrl: string;
  qty: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  shippingZoneId: string;
  shippingZoneLabelAr: string;
  shippingZoneLabelEn: string;
  address: string;
  notes: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  shippingFee: number;
  total: number;
  currency: 'IQD' | 'USD';
  locale: Locale;
  metaEventId: string;
  capiStatus: string;
  createdAt: string;
  updatedAt: string;
}
