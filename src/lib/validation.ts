import { ProductRecommendation, STUDIO_IMAGE_MAP } from '../types/wearly';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  REGION_PATTERN: /^[A-Z]{2,10}$/,
  MAX_ID_LEN: 128,
  MAX_DISPLAY_NAME: 100,
  MAX_EMAIL: 254,
  MAX_URL: 1024,
  MAX_CONV_TITLE: 140,
  MAX_PREVIEW: 280,
  MAX_MESSAGE_CONTENT: 8000,
  MAX_PREF_ARRAY: 15,
  MAX_PREF_STYLE_LEN: 60,
  MAX_PREF_COLOR_LEN: 40,
  MAX_PREF_BRAND_LEN: 60,
  MAX_LIFESTYLE_LEN: 120,
  MAX_NOTES_LEN: 500,
  MAX_OUTFIT_ITEMS: 8,
  MAX_PRODUCTS: 12,
  MAX_GROUNDING_SOURCES: 10,
  MAX_BOOKMARK_TITLE: 180,
  MAX_BOOKMARK_SUBTITLE: 240,
} as const;

export function makeSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'id';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${cleanPrefix}_${Date.now()}_${rand}`.slice(0, BLUEPRINT_LIMITS.MAX_ID_LEN);
}

export function sanitizeTagList(items: string[], maxItems: number, maxLen: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const trimmed = raw.trim().slice(0, maxLen);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildAffiliateRedirectUrl(product: {
  productUrl: string;
  name: string;
  retailer: string;
  isAffiliate: boolean;
}): string {
  const safeTarget = isSafeHttpUrl(product.productUrl)
    ? product.productUrl
    : `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(product.name)}`;

  const params = new URLSearchParams({
    url: safeTarget,
    product: product.name.slice(0, 140),
    retailer: product.retailer.slice(0, 80),
    affiliate: product.isAffiliate ? '1' : '0',
  });
  return `/api/go?${params.toString()}`;
}

export function resolveProductImage(product: Pick<ProductRecommendation, 'visualSlotKey' | 'category' | 'name'>): string | null {
  if (product.visualSlotKey && STUDIO_IMAGE_MAP[product.visualSlotKey]) {
    return STUDIO_IMAGE_MAP[product.visualSlotKey];
  }
  const lower = `${product.name} ${product.category}`.toLowerCase();
  if (lower.includes('polo') || lower.includes('knit shirt')) return STUDIO_IMAGE_MAP['beige-polo'];
  if (lower.includes('trouser') || lower.includes('chino') || lower.includes('pant')) return STUDIO_IMAGE_MAP['navy-trousers'];
  if (lower.includes('sneaker') || lower.includes('trainer') || lower.includes('shoe')) return STUDIO_IMAGE_MAP['white-sneakers'];
  if (lower.includes('watch')) return STUDIO_IMAGE_MAP['leather-watch'];
  if (lower.includes('coat') || lower.includes('jacket') || lower.includes('overshirt') || lower.includes('trench')) return STUDIO_IMAGE_MAP['tailored-coat'];
  if (lower.includes('bag') || lower.includes('crossbody') || lower.includes('tote')) return STUDIO_IMAGE_MAP['leather-bag'];
  return null;
}

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    // Preserve Firestore FieldValue sentinels (e.g., serverTimestamp()), Timestamp, Date, etc.
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}
