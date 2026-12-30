export type AdminActivityType =
  | 'order'
  | 'user'
  | 'course'
  | 'category'
  | 'inquiry'
  | 'content'
  | 'affiliate';

export interface AdminActivityEntry {
  id: string;
  type: AdminActivityType;
  title: string;
  detail: string;
  actor: string;
  timestamp: string;
}

const STORAGE_KEY = 'skillflix_admin_activity_v1';
const MAX_ENTRIES = 40;

export function readAdminActivity(): AdminActivityEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AdminActivityEntry[]) : [];
  } catch {
    return [];
  }
}

export function logAdminActivity(
  type: AdminActivityType,
  title: string,
  detail: string,
  actor = 'Admin'
): AdminActivityEntry[] {
  const entry: AdminActivityEntry = {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    title,
    detail,
    actor,
    timestamp: new Date().toISOString(),
  };
  const next = [entry, ...readAdminActivity()].slice(0, MAX_ENTRIES);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}
