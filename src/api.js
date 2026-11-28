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

/**
 * Live sync: server pushes {type:'items'} and {type:'highlight', rack} over SSE.
 * Some proxies (Cloudflare quick tunnels) hold the stream back, so if no SSE message
 * arrives within 4 s, switch to polling /api/state every 1.5 s.
 */
export function subscribe(onEvent) {
  const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
  let gotSse = false, poll, last;
  es.onmessage = (e) => { gotSse = true; onEvent(JSON.parse(e.data)); };
  const fallback = setTimeout(() => {
    if (gotSse) return;
    es.close();
    const tick = async () => {
      try {
        const s = await api('/api/state');
        if (!last) onEvent({ type: 'hello', mode: 'polling' });
        else {
          if (s.version !== last.version) onEvent({ type: 'items' });
          if (s.highlight && s.highlight.at !== last.highlight?.at) onEvent({ type: 'highlight', rack: s.highlight.rack });
        }
        last = s;
      } catch { /* offline for a moment: next tick retries */ }
    };
    tick();
    poll = setInterval(tick, 1500);
  }, 4000);
  return () => { es.close(); clearTimeout(fallback); clearInterval(poll); };
}
