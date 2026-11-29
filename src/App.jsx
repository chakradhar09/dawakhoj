import { useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken, subscribe } from './api.js';
import VoicePanel from './VoicePanel.jsx';
import Inventory from './Inventory.jsx';

function Login() {
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [demoPin, setDemoPin] = useState(null);
  useEffect(() => { api('/api/config').then((c) => setDemoPin(c.demoPin)).catch(() => {}); }, []);
  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      const r = await api('/api/login', { method: 'POST', body: { email, pin } });
      setToken(r.token);
      location.reload();
    } catch (x) { setErr(x.message); }
  }
  return (
    <main className="min-h-dvh grid place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl shadow p-6 space-y-4">
        <h1 className="text-3xl font-bold text-teal-800">DawaKhoj</h1>
        <p className="text-slate-600">Shop login</p>
        {demoPin && <p className="rounded-lg bg-teal-50 border border-teal-200 p-3 text-teal-900">Demo mode: use any email and PIN <b>{demoPin}</b>.</p>}
        <label className="block">
          <span className="text-sm font-medium">Email</span>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 text-lg" />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Shop PIN</span>
          <input type="password" inputMode="numeric" required autoComplete="current-password" value={pin} onChange={(e) => setPin(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 text-lg" />
        </label>
        {err && <p role="alert" className="text-red-700 font-medium">{err}</p>}
        <button className="w-full rounded-xl bg-teal-700 text-white text-xl font-semibold py-4 hover:bg-teal-800">Log in</button>
      </form>
    </main>
  );
}

export default function App() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [highlight, setHighlight] = useState(null);
  const [live, setLive] = useState(false);
  const wide = useWide();
  const [tab, setTab] = useState('voice');

  const load = useCallback(() => api('/api/items').then(setItems).catch(() => {}), []);
  useEffect(() => {
    if (!getToken()) return;
    api('/api/meta').then(setMeta).catch(() => {});
    load();
    const off = subscribe((e) => {
      setLive(true);
      if (e.type === 'items') load();
      if (e.type === 'highlight') setHighlight({ rack: e.rack, at: Date.now() });
    });
    return off;
  }, [load]);

  if (!getToken()) return <Login />;

  const showVoice = wide || tab === 'voice';
  const showInv = wide || tab === 'inventory';
  return (
    <div className="min-h-dvh flex flex-col">
      <header className="bg-teal-800 text-white px-4 py-3 flex items-center gap-3 flex-wrap">
        <h1 className="text-2xl font-bold">DawaKhoj</h1>
        <span className={`text-xs rounded-full px-2 py-0.5 ${live ? 'bg-emerald-500' : 'bg-slate-500'}`}>{live ? 'Live' : 'Connecting…'}</span>
        {meta && <span className="text-xs text-teal-100">{meta.sarvam ? 'Voice: Sarvam AI' : 'Voice: browser'}</span>}
        {!wide && (
          <nav className="ml-auto flex rounded-lg overflow-hidden border border-teal-300" aria-label="View">
            {['voice', 'inventory'].map((t) => (
              <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`px-4 py-2 text-base font-semibold ${tab === t ? 'bg-white text-teal-800' : 'text-white'}`}>
                {t === 'voice' ? 'Voice' : 'Stock'}
              </button>
            ))}
          </nav>
        )}
        <button onClick={() => { setToken(null); location.reload(); }} className={`${wide ? 'ml-auto' : ''} text-sm underline text-teal-100`}>
          Log out{meta?.user ? ` (${meta.user})` : ''}
        </button>
      </header>
      <div className={`flex-1 ${wide ? 'grid grid-cols-[380px_1fr]' : 'flex flex-col'}`}>
        {showVoice && <VoicePanel wide={wide} sarvam={meta?.sarvam} onHighlight={(rack) => rack && setHighlight({ rack, at: Date.now() })} />}
        {showInv && <Inventory items={items} highlight={highlight} reload={load} racks={meta?.racks || []} />}
      </div>
    </div>
  );
}

function useWide() {
  const q = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const f = () => setWide(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return wide;
}
