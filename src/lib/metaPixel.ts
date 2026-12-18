declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

let initializedPixelId = '';

export function generateMetaEventId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `inc_${prefix}_${rand}`.slice(0, 72);
}

export function getMetaCookies(): { fbp?: string; fbc?: string } {
  if (typeof document === 'undefined') return {};
  const cookies = document.cookie.split(';').reduce<Record<string, string>>((acc, raw) => {
    const idx = raw.indexOf('=');
    if (idx > 0) {
      const k = raw.slice(0, idx).trim();
      const v = raw.slice(idx + 1).trim();
      acc[k] = decodeURIComponent(v);
    }
    return acc;
  }, {});

  // Also capture fbclid from URL if _fbc cookie is absent
  let fbc = cookies._fbc;
  if (!fbc && typeof window !== 'undefined') {
    const fbclid = new URLSearchParams(window.location.search).get('fbclid');
    if (fbclid) {
      fbc = `fb.1.${Date.now()}.${fbclid}`;
    }
  }
  return { fbp: cookies._fbp, fbc };
}

export function initMetaPixel(pixelId: string): void {
  const cleanId = (pixelId || '').replace(/[^\d]/g, '');
  if (!cleanId || typeof window === 'undefined') return;
  if (initializedPixelId === cleanId) return;

  if (!window.fbq) {
    const f = window as unknown as Record<string, unknown>;
    const n: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue: unknown[];
      push: (...args: unknown[]) => void;
      loaded: boolean;
      version: string;
    } = Object.assign(
      function (...args: unknown[]) {
        if (n.callMethod) {
          n.callMethod(...args);
        } else {
          n.queue.push(args);
        }
      },
      {
        queue: [] as unknown[],
        push: (...args: unknown[]) => {
          n.queue.push(args);
        },
        loaded: true,
        version: '2.0',
      }
    );
    f.fbq = n;
    if (!f._fbq) f._fbq = n;

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript?.parentNode) {
      firstScript.parentNode.insertBefore(script, firstScript);
    } else {
      document.head.appendChild(script);
    }
  }

  initializedPixelId = cleanId;
  window.fbq?.('init', cleanId);

  const pageEventId = generateMetaEventId('pv');
  window.fbq?.('track', 'PageView', {}, { eventID: pageEventId });
  relayServerEvent('PageView', pageEventId, {});
}

function relayServerEvent(
  eventName: 'PageView' | 'ViewContent' | 'AddToCart' | 'InitiateCheckout',
  eventId: string,
  customData: Record<string, unknown>
): void {
  if (typeof window === 'undefined') return;
  const { fbp, fbc } = getMetaCookies();
  fetch('/api/meta/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({
      eventName,
      eventId,
      eventSourceUrl: window.location.href,
      customData,
      fbp,
      fbc,
    }),
  }).catch(() => {
    // Non-blocking analytics relay
  });
}

export function trackViewContent(params: {
  productId: string;
  title: string;
  value: number;
  currency: string;
}): void {
  const eventId = generateMetaEventId('vc');
  const payload = {
    content_ids: [params.productId],
    content_name: params.title,
    content_type: 'product',
    value: params.value,
    currency: params.currency,
  };
  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'ViewContent', payload, { eventID: eventId });
  }
  relayServerEvent('ViewContent', eventId, payload);
}

export function trackAddToCart(params: {
  productId: string;
  title: string;
  value: number;
  currency: string;
  qty: number;
}): void {
  const eventId = generateMetaEventId('atc');
  const payload = {
    content_ids: [params.productId],
    content_name: params.title,
    content_type: 'product',
    value: params.value * params.qty,
    currency: params.currency,
    num_items: params.qty,
  };
  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'AddToCart', payload, { eventID: eventId });
  }
  relayServerEvent('AddToCart', eventId, payload);
}

export function trackInitiateCheckout(params: {
  contentIds: string[];
  value: number;
  currency: string;
  numItems: number;
}): void {
  const eventId = generateMetaEventId('ic');
  const payload = {
    content_ids: params.contentIds,
    content_type: 'product',
    value: params.value,
    currency: params.currency,
    num_items: params.numItems,
  };
  if (initializedPixelId && window.fbq) {
    window.fbq('track', 'InitiateCheckout', payload, { eventID: eventId });
  }
  relayServerEvent('InitiateCheckout', eventId, payload);
}

export function trackPurchaseBrowser(params: {
  eventId: string;
  contentIds: string[];
  value: number;
  currency: string;
  numItems: number;
  orderNumber: string;
}): void {
  if (!initializedPixelId || !window.fbq) return;
  window.fbq(
    'track',
    'Purchase',
    {
      content_ids: params.contentIds,
      content_type: 'product',
      value: params.value,
      currency: params.currency,
      num_items: params.numItems,
      order_id: params.orderNumber,
    },
    { eventID: params.eventId }
  );
}
