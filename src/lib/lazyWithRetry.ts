import { type ComponentType, lazy } from 'react';

const CHUNK_RELOAD_KEY = 'sf_chunk_reload_at';

export function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err || '');
  return /dynamically imported module|loading chunk|loading css chunk|failed to fetch|error loading dynamically imported module|importing a module script failed/i.test(
    msg
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  retries = 2,
  delayMs = 450
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const mod = await importer();
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
          } catch {
            // ignore restricted storage
          }
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (!isChunkLoadError(err) || attempt === retries) {
          break;
        }
        await new Promise((resolve) => window.setTimeout(resolve, delayMs * (attempt + 1)));
      }
    }

    if (typeof window !== 'undefined' && isChunkLoadError(lastError)) {
      try {
        const lastReloadRaw = window.sessionStorage.getItem(CHUNK_RELOAD_KEY);
        const lastReloadAt = lastReloadRaw ? Number(lastReloadRaw) : 0;
        const now = Date.now();
        // Guard against infinite reload loops: at most one automatic reload per 15s
        if (!lastReloadAt || now - lastReloadAt > 15000) {
          window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
          window.location.reload();
          return new Promise<{ default: T }>(() => {});
        }
      } catch {
        // ignore storage restrictions and surface via ErrorBoundary
      }
    }

    throw lastError;
  });
}
