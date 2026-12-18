import type { Locale } from '../types';

export function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'ar';

  const params = new URLSearchParams(window.location.search);
  const urlLang = params.get('lang')?.toLowerCase();
  if (urlLang === 'ar' || urlLang === 'en') {
    return urlLang;
  }

  try {
    const saved = window.localStorage.getItem('incity_locale');
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }

  const navLangs = navigator.languages?.length
    ? navigator.languages
    : [navigator.language || 'ar'];

  for (const lang of navLangs) {
    const lower = lang.toLowerCase();
    if (lower.startsWith('ar')) return 'ar';
    if (lower.startsWith('en')) return 'en';
  }
  return 'ar';
}

export function formatMoney(amount: number, currency: 'IQD' | 'USD', locale: Locale): string {
  const num = Number(amount) || 0;
  if (currency === 'USD') {
    return `$${num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  }
  const formatted = Math.round(num).toLocaleString('en-US');
  return locale === 'ar' ? `${formatted} د.ع` : `${formatted} IQD`;
}

export function pickLang(ar: string | undefined, en: string | undefined, locale: Locale): string {
  if (locale === 'en') return (en && en.trim()) || (ar && ar.trim()) || '';
  return (ar && ar.trim()) || (en && en.trim()) || '';
}

export const COPY = {
  ar: {
    brandSubtitle: 'الساعات والأناقة الهادئة',
    allProducts: 'الكل',
    heroKicker: 'مجموعة مختارة بعناية',
    heroTitle: 'أناقة الوقت... ببساطة تدوم',
    heroBody:
      'ساعات رجالية ونسائية بتفاصيل مصقولة وحضور هادئ. اطلبها بثوانٍ مع الدفع عند الاستلام وتوصيل سريع لبغداد وجميع المحافظات.',
    heroCta: 'تصفح المجموعة',
    heroSecondary: 'ساعات رجالية',
    codBadge: 'الدفع عند الاستلام',
    fastDeliveryBadge: 'توصيل لبغداد والمحافظات',
    warrantyBadge: 'فحص قبل الاستلام',
    searchPlaceholder: 'ابحث عن ساعة أو موديل...',
    bag: 'السلة',
    emptyCatalog: 'لا توجد منتجات في هذا القسم حالياً.',
    outOfStock: 'نفد المخزون',
    saveLabel: 'خصم',
    addToBag: 'أضف للسلة',
    orderNowCod: 'اطلب الآن — الدفع عند الاستلام',
    selectOption: 'اختر الخيار',
    chooseOptionPrompt: 'اختر اللون أو المقاس المناسب',
    specifications: 'المواصفات',
    backToStore: 'العودة للمتجر',
    inStock: 'متوفر',
    yourBag: 'سلة المشتريات',
    emptyBag: 'سلتك فارغة حالياً',
    continueShopping: 'تصفح الساعات',
    subtotal: 'المجموع الفرعي',
    deliveryFee: 'أجور التوصيل',
    total: 'المجموع النهائي',
    checkoutTitle: 'إتمام الطلب (الدفع عند الاستلام)',
    fullName: 'الاسم الكامل',
    fullNamePlaceholder: 'مثال: علي حسين الكعبي',
    phone: 'رقم الهاتف (مع واتساب)',
    phonePlaceholder: '0770 000 0000',
    deliveryZone: 'المحافظة / منطقة التوصيل',
    address: 'العنوان وأقرب نقطة دالة',
    addressPlaceholder: 'مثال: الكرادة، قرب ساحة كهرمانة، زقاق ...',
    notes: 'ملاحظات إضافية (اختياري)',
    notesPlaceholder: 'مثال: وقت التوصيل المفضل أو تغليف هدية',
    confirmOrder: 'تأكيد الطلب الآن',
    placingOrder: 'جاري تثبيت طلبك...',
    orderConfirmedTitle: 'تم استلام طلبك بنجاح',
    orderConfirmedSub: 'سنتواصل معك قريباً لتأكيد التوصيل. الدفع يكون نقداً عند الاستلام.',
    orderNumberLabel: 'رقم الطلب',
    whatsappFollowup: 'متابعة الطلب عبر واتساب',
    done: 'العودة للمتجر',
    adminLink: 'إدارة المتجر',
    footerRights: 'جميع الحقوق محفوظة',
    footerCodNote: 'الدفع نقداً عند الاستلام — توصيل لبغداد والمحافظات',
    remove: 'حذف',
    validationError: 'يرجى ملء الاسم ورقم الهاتف والعنوان بشكل صحيح.',
    // Admin
    adminTitle: 'لوحة إدارة inCity Store',
    adminSignInDesc: 'سجّل الدخول بحساب Google المصرّح له لإدارة الطلبات والمنتجات والأقسام مباشرة من موبايلك.',
    signInWithGoogle: 'تسجيل الدخول بحساب Google',
    openInBrowserSignIn: 'افتح في المتصفح لتسجيل الدخول',
    unauthorizedTitle: 'حساب غير مصرّح له',
    unauthorizedDesc: 'هذا الحساب غير مضاف في قائمة مدراء المتجر. اطلب من مالك المتجر إضافة هذا البريد الإلكتروني من الإعدادات:',
    signOut: 'تسجيل الخروج',
    tabOrders: 'الطلبات',
    tabProducts: 'المنتجات',
    tabCategories: 'الأقسام',
    tabSettings: 'الإعدادات',
    statusAll: 'الكل',
    statusNew: 'جديد',
    statusPreparing: 'قيد التجهيز',
    statusDelivered: 'تم التوصيل',
    statusCancelled: 'ملغي',
    callCustomer: 'اتصال',
    whatsappCustomer: 'واتساب',
    addProduct: 'منتج جديد',
    editProduct: 'تعديل المنتج',
    autoTranslate: 'ترجمة تلقائية للإنجليزية',
    translating: 'جاري الترجمة...',
    uploadPhotos: 'رفع صور من الكاميرا أو الاستوديو',
    compressingPhotos: 'جاري ضغط الصور تلقائياً...',
    saveProduct: 'حفظ المنتج',
    saving: 'جاري الحفظ...',
    cancel: 'إلغاء',
    deleteConfirm: 'هل أنت متأكد من الحذف؟',
    addCategory: 'قسم جديد',
    saveSettings: 'حفظ الإعدادات',
    settingsSaved: 'تم حفظ الإعدادات بنجاح',
    storeView: 'عرض المتجر',
  },
  en: {
    brandSubtitle: 'Quiet Luxury Timepieces',
    allProducts: 'All',
    heroKicker: 'Curated Collection',
    heroTitle: 'Timeless Form. Quiet Precision.',
    heroBody:
      'Minimalist men’s and women’s watches chosen for enduring elegance. Order in seconds with Cash on Delivery across Baghdad and all governorates.',
    heroCta: 'Explore Collection',
    heroSecondary: "Men's Watches",
    codBadge: 'Cash on Delivery',
    fastDeliveryBadge: 'Iraq-Wide Delivery',
    warrantyBadge: 'Inspect on Delivery',
    searchPlaceholder: 'Search watches or models...',
    bag: 'Bag',
    emptyCatalog: 'No products available in this category yet.',
    outOfStock: 'Out of Stock',
    saveLabel: 'Save',
    addToBag: 'Add to Bag',
    orderNowCod: 'Order Now — Cash on Delivery',
    selectOption: 'Select Option',
    chooseOptionPrompt: 'Choose your preferred option',
    specifications: 'Specifications',
    backToStore: 'Back to Store',
    inStock: 'In Stock',
    yourBag: 'Your Bag',
    emptyBag: 'Your bag is currently empty',
    continueShopping: 'Explore Watches',
    subtotal: 'Subtotal',
    deliveryFee: 'Delivery',
    total: 'Total',
    checkoutTitle: 'Express Checkout (Cash on Delivery)',
    fullName: 'Full Name',
    fullNamePlaceholder: 'e.g. Ali Hussein',
    phone: 'Phone Number (WhatsApp)',
    phonePlaceholder: '0770 000 0000',
    deliveryZone: 'City / Delivery Zone',
    address: 'Delivery Address & Nearest Landmark',
    addressPlaceholder: 'Street, neighborhood, nearest landmark...',
    notes: 'Delivery Notes (Optional)',
    notesPlaceholder: 'Preferred delivery time or gift wrapping',
    confirmOrder: 'Confirm COD Order',
    placingOrder: 'Confirming your order...',
    orderConfirmedTitle: 'Order Confirmed',
    orderConfirmedSub: 'We will contact you shortly to confirm delivery. Pay in cash upon arrival.',
    orderNumberLabel: 'Order Reference',
    whatsappFollowup: 'Track via WhatsApp',
    done: 'Return to Store',
    adminLink: 'Admin',
    footerRights: 'All rights reserved',
    footerCodNote: 'Cash on Delivery — Baghdad & All Governorates',
    remove: 'Remove',
    validationError: 'Please enter a valid name, phone number, and delivery address.',
    // Admin
    adminTitle: 'inCity Store Admin',
    adminSignInDesc: 'Sign in with an authorized Google account to manage orders, catalog, delivery fees, and Meta Pixel from mobile.',
    signInWithGoogle: 'Sign in with Google',
    openInBrowserSignIn: 'Open in Browser to Sign In',
    unauthorizedTitle: 'Account Not Authorized',
    unauthorizedDesc: 'This Google account is not listed as a store administrator. Ask the store owner to add this email under Settings:',
    signOut: 'Sign Out',
    tabOrders: 'Orders',
    tabProducts: 'Products',
    tabCategories: 'Categories',
    tabSettings: 'Settings',
    statusAll: 'All',
    statusNew: 'New',
    statusPreparing: 'Preparing',
    statusDelivered: 'Delivered',
    statusCancelled: 'Cancelled',
    callCustomer: 'Call',
    whatsappCustomer: 'WhatsApp',
    addProduct: 'New Product',
    editProduct: 'Edit Product',
    autoTranslate: 'Auto-Translate to English',
    translating: 'Translating...',
    uploadPhotos: 'Upload from Camera or Gallery',
    compressingPhotos: 'Compressing photos...',
    saveProduct: 'Save Product',
    saving: 'Saving...',
    cancel: 'Cancel',
    deleteConfirm: 'Are you sure you want to delete this?',
    addCategory: 'New Category',
    saveSettings: 'Save Settings',
    settingsSaved: 'Settings saved successfully',
    storeView: 'View Store',
  },
} as const;
