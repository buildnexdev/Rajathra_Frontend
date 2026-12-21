/** Lightweight bus for global API status overlays (403/404/500/network). */

export type ApiStatusEvent = {
  kind: 'http' | 'network';
  status?: number;
  message?: string;
  url?: string;
  at: number;
};

type Listener = (event: ApiStatusEvent | null) => void;

const listeners = new Set<Listener>();
let current: ApiStatusEvent | null = null;
let lastKey = '';
let lastAt = 0;

const DEDUPE_MS = 2500;
const SHOW_STATUSES = new Set([403, 404, 408, 429, 500, 502, 503, 504]);

function notify() {
  listeners.forEach((fn) => fn(current));
}

export function publishApiStatus(event: Omit<ApiStatusEvent, 'at'> | null) {
  if (!event) {
    current = null;
    notify();
    return;
  }

  const key = `${event.kind}:${event.status || ''}:${event.message || ''}`;
  const now = Date.now();
  if (key === lastKey && now - lastAt < DEDUPE_MS) return;
  lastKey = key;
  lastAt = now;

  current = { ...event, at: now };
  notify();
}

export function clearApiStatus() {
  current = null;
  notify();
}

export function subscribeApiStatus(listener: Listener) {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}

/** Decide whether an axios error should open the global status UI. */
export function maybePublishAxiosError(error: any) {
  if (!error) return;

  if (!error.response) {
    if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
      publishApiStatus({
        kind: 'network',
        message: 'Unable to reach the server. Check your connection.',
        url: error?.config?.url,
      });
    }
    return;
  }

  const status = Number(error.response.status);
  if (!SHOW_STATUSES.has(status)) return;

  // Skip auth kick — login redirect handles 401
  if (status === 401) return;

  const message =
    error.response?.data?.message ||
    error.response?.data?.error ||
    error.message ||
    undefined;

  publishApiStatus({
    kind: 'http',
    status,
    message,
    url: error?.config?.url,
  });
}
