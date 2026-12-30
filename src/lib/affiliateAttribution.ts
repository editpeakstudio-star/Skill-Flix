import type { StoredReferralAttribution } from '../types';

const ATTR_COOKIE_NAME = 'sf_ref_attr';
const VISITOR_COOKIE_NAME = 'sf_visitor_id';
const ATTR_STORAGE_KEY = 'skillflix_ref_attribution_v1';
const VISITOR_STORAGE_KEY = 'skillflix_visitor_id_v1';
const SEEN_CODES_KEY = 'skillflix_seen_aff_codes_v1';
const CLICK_GUARD_KEY = 'skillflix_last_click_guard_v1';

export const REFERRAL_CODE_REGEX = /^[A-Z0-9]{4,20}$/;

export function normalizeReferralCode(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
}

export function isValidReferralCode(code: string): boolean {
  return REFERRAL_CODE_REGEX.test(code);
}

export function buildReferralUrl(code: string, configuredSiteUrl?: string): string {
  const base = (configuredSiteUrl || '').trim().replace(/\/+$/, '');
  const origin =
    base && (base.startsWith('https://') || base.startsWith('http://'))
      ? base
      : typeof window !== 'undefined'
        ? window.location.origin
        : '';
  return `${origin}/?ref=${encodeURIComponent(code)}`;
}

export function buildCourseReferralUrl(
  code: string,
  courseSlug: string,
  configuredSiteUrl?: string
): string {
  const cleanSlug = courseSlug.trim().replace(/^\/+|\/+$/g, '');
  if (!cleanSlug || !isValidReferralCode(normalizeReferralCode(code))) {
    return '';
  }
  const base = (configuredSiteUrl || '').trim().replace(/\/+$/, '');
  const origin =
    base && (base.startsWith('https://') || base.startsWith('http://'))
      ? base
      : typeof window !== 'undefined'
        ? window.location.origin
        : '';
  return `${origin}/course/${encodeURIComponent(cleanSlug)}?ref=${encodeURIComponent(
    normalizeReferralCode(code)
  )}`;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name: string, value: string, maxAgeDays: number): void {
  if (typeof document === 'undefined') return;
  const maxAgeSec = Math.max(60, Math.round(maxAgeDays * 86400));
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const secureFlag = isHttps ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax${secureFlag}`;
}

function clearCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

function safeRandomId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
  }
  const rand = Math.random().toString(36).slice(2, 12);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function getOrCreateVisitorId(): string {
  const fromCookie = readCookie(VISITOR_COOKIE_NAME);
  if (fromCookie && /^[a-zA-Z0-9_-]{8,128}$/.test(fromCookie)) {
    return fromCookie;
  }
  try {
    const fromStorage = localStorage.getItem(VISITOR_STORAGE_KEY);
    if (fromStorage && /^[a-zA-Z0-9_-]{8,128}$/.test(fromStorage)) {
      writeCookie(VISITOR_COOKIE_NAME, fromStorage, 365);
      return fromStorage;
    }
  } catch {
    // ignore storage errors
  }
  const fresh = safeRandomId('vis');
  writeCookie(VISITOR_COOKIE_NAME, fresh, 365);
  try {
    localStorage.setItem(VISITOR_STORAGE_KEY, fresh);
  } catch {
    // ignore storage errors
  }
  return fresh;
}

export function generateClickId(): string {
  return safeRandomId('clk');
}

export function getActiveAttribution(): StoredReferralAttribution | null {
  let raw: string | null = readCookie(ATTR_COOKIE_NAME);
  if (!raw) {
    try {
      raw = localStorage.getItem(ATTR_STORAGE_KEY);
    } catch {
      raw = null;
    }
  }
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as StoredReferralAttribution;
    if (
      !parsed ||
      typeof parsed.referralCode !== 'string' ||
      !isValidReferralCode(parsed.referralCode) ||
      typeof parsed.affiliateId !== 'string' ||
      !parsed.affiliateId ||
      typeof parsed.expiresAt !== 'string'
    ) {
      clearAttribution();
      return null;
    }
    const expiresMs = new Date(parsed.expiresAt).getTime();
    if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
      clearAttribution();
      return null;
    }
    return parsed;
  } catch {
    clearAttribution();
    return null;
  }
}

/**
 * Saves referral attribution using a cookie + localStorage mirror.
 * Strictly preserves an existing valid (non-expired) attribution so another
 * affiliate's link never accidentally overwrites the original partner.
 */
export function saveAttributionIfEmpty(
  payload: Omit<StoredReferralAttribution, 'expiresAt'>,
  windowDays = 30
): { saved: boolean; active: StoredReferralAttribution } {
  const existing = getActiveAttribution();
  if (existing) {
    return { saved: false, active: existing };
  }
  const safeDays = Math.min(365, Math.max(1, Math.round(windowDays || 30)));
  const expiresAt = new Date(Date.now() + safeDays * 86400 * 1000).toISOString();
  const next: StoredReferralAttribution = {
    ...payload,
    windowDays: safeDays,
    expiresAt,
  };
  const serialized = JSON.stringify(next);
  writeCookie(ATTR_COOKIE_NAME, serialized, safeDays);
  try {
    localStorage.setItem(ATTR_STORAGE_KEY, serialized);
  } catch {
    // ignore storage errors
  }
  return { saved: true, active: next };
}

export function clearAttribution(): void {
  clearCookie(ATTR_COOKIE_NAME);
  try {
    localStorage.removeItem(ATTR_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Tracks whether this browser visitor has previously visited a specific affiliate code.
 * Returns true for first-time visit, false for repeat visit.
 */
export function checkAndMarkUniqueVisit(referralCode: string): boolean {
  try {
    const raw = localStorage.getItem(SEEN_CODES_KEY);
    const seen: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    if (seen[referralCode]) {
      return false;
    }
    seen[referralCode] = new Date().toISOString();
    localStorage.setItem(SEEN_CODES_KEY, JSON.stringify(seen));
    return true;
  } catch {
    return true;
  }
}

/**
 * Tracks whether this browser visitor has previously visited a specific course via a specific affiliate code.
 */
export function checkAndMarkUniqueCourseVisit(referralCode: string, courseId: string): boolean {
  try {
    const raw = localStorage.getItem(SEEN_CODES_KEY);
    const seen: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    const key = `${referralCode}::${courseId}`;
    if (seen[key]) {
      return false;
    }
    seen[key] = new Date().toISOString();
    localStorage.setItem(SEEN_CODES_KEY, JSON.stringify(seen));
    return true;
  } catch {
    return true;
  }
}

/**
 * Prevents duplicate rapid click writes caused by StrictMode double-effects
 * or accidental refreshes within 15 seconds on the exact same referral URL.
 */
export function shouldRecordClickNow(referralCode: string, landingPath: string): boolean {
  try {
    const key = `${referralCode}|${landingPath}`;
    const raw = sessionStorage.getItem(CLICK_GUARD_KEY);
    if (raw) {
      const prev = JSON.parse(raw) as { key: string; ts: number };
      if (prev.key === key && Date.now() - prev.ts < 15000) {
        return false;
      }
    }
    sessionStorage.setItem(CLICK_GUARD_KEY, JSON.stringify({ key, ts: Date.now() }));
    return true;
  } catch {
    return true;
  }
}
