const KEY = 'dawakhoj.token';
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } },
};

let token = store.get(KEY);
export const getToken = () => token;
export const setToken = (t) => { token = t; store.set(KEY, t); };
export const prefs = store;

export async function api(path, { method = 'GET', body, raw } = {}) {
  const res = await fetch(path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && !raw ? { 'Content-Type': 'application/json' } : {}) },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  if (res.status === 401 && path !== '/api/login') { setToken(null); location.reload(); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

/** Live sync: server pushes {type:'items'} and {type:'highlight', rack}. EventSource reconnects by itself. */
export function subscribe(onEvent) {
  const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
  es.onmessage = (e) => onEvent(JSON.parse(e.data));
  return () => es.close();
}
