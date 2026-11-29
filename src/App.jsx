import { useEffect, useState, useCallback } from 'react';
import { LogOut } from 'lucide-react';
import { api, getToken, setToken, subscribe, prefs } from './api.js';
import VoicePanel, { LANGS } from './VoicePanel.jsx';
import Inventory from './Inventory.jsx';
import { t } from './i18n.js';

const Wordmark = ({ className = '' }) => (
  <span className={`font-extrabold tracking-tight ${className}`} style={{ fontStretch: '75%' }}>
    Dawa<span className="text-chem">Khoj</span>
  </span>
);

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
  const field = 'mt-1 w-full rounded-xl border-2 border-ink-2/70 bg-tag px-3 py-3 text-lg focus:border-chem focus-visible:outline-none';
  return (
    <main className="min-h-dvh grid place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl bg-tag border border-line overflow-hidden shadow-[0_4px_16px_-8px_rgb(14_31_24/0.3)]">
        <div className="h-2 bg-chem" />
        <div className="p-6 flex flex-col gap-4">
          <div>
            <Wordmark className="text-4xl" />
            <p className="text-ink-2 mt-1">Ask where a medicine is. Hear the rack.</p>
          </div>
          {demoPin && <p className="rounded-xl bg-chem-wash px-3 py-2.5 text-ink">Demo shop: use any email and PIN <b className="tag-num">{demoPin}</b>.</p>}
          <label className="block">
            <span className="font-medium">Email</span>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </label>
          <label className="block">
            <span className="font-medium">Shop PIN</span>
            <input type="password" inputMode="numeric" required autoComplete="current-password" value={pin} onChange={(e) => setPin(e.target.value)} className={field} />
          </label>
          {err && <p role="alert" className="rounded-xl bg-out-wash text-out px-3 py-2">{err}</p>}
          <button className="rounded-xl bg-chem text-tag text-xl font-bold py-4 active:bg-chem-dark">Open the shop</button>
        </div>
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
  const [tab, setTab] = useState('ask');
  // reply = screen + spoken answer; speak = what the mic listens for ('same' follows reply)
  const [reply, setReplyState] = useState(() => prefs.get('dawakhoj.reply') || prefs.get('dawakhoj.lang') || 'hi-IN');
  // 'auto' = Sarvam detects the spoken language; without a Sarvam key the panel falls back to the reply language
  const [speak, setSpeakState] = useState(() => prefs.get('dawakhoj.speak') || 'auto');
  const setReply = (c) => { setReplyState(c); prefs.set('dawakhoj.reply', c); };
  const setSpeak = (c) => { setSpeakState(c); prefs.set('dawakhoj.speak', c); };
  const k = (LANGS.find((l) => l.code === reply) || LANGS[0]).key;

  const load = useCallback(() => api('/api/items').then(setItems).catch(() => {}), []);
  useEffect(() => {
    if (!getToken()) return;
    api('/api/meta').then(setMeta).catch(() => {});
    load();
    return subscribe((e) => {
      setLive(true);
      if (e.type === 'items') load();
      if (e.type === 'highlight') setHighlight({ rack: e.rack, at: Date.now() });
    });
  }, [load]);

  if (!getToken()) return <Login />;

  const voice = <VoicePanel wide={wide} sarvam={meta?.sarvam} reply={reply} setReply={setReply} speak={speak} setSpeak={setSpeak} onHighlight={(rack) => rack && setHighlight({ rack, at: Date.now() })} />;
  const inventory = <Inventory items={items} highlight={highlight} reload={load} racks={meta?.racks || []} />;

  return (
    <div className={`${wide || tab === 'ask' ? 'h-dvh' : 'min-h-dvh'} flex flex-col`}>
      <header className="bg-tag border-b border-line px-4 py-2.5 flex items-center gap-3">
        <h1><Wordmark className="text-2xl" /></h1>
        <span className="flex items-center gap-1.5 text-sm text-ink-2" title={live ? 'Phone and desktop are in sync' : 'Connecting to the shop'}>
          <span className={`size-2.5 rounded-full ${live ? 'bg-chem' : 'bg-ink-2'}`} />{t(k, live ? 'live' : 'connecting')}
        </span>
        {!wide && (
          <nav className="ml-auto grid grid-cols-2 rounded-xl border border-line p-1 gap-1 bg-ground" aria-label="View">
            {['ask', 'stock'].map((v) => (
              <button key={v} onClick={() => setTab(v)} aria-pressed={tab === v}
                className={`rounded-lg px-3 py-2.5 font-semibold whitespace-nowrap ${tab === v ? 'bg-ink text-tag' : 'text-ink-2'}`}>
                {t(k, v === 'ask' ? 'tabAsk' : 'tabStock')}
              </button>
            ))}
          </nav>
        )}
        <button onClick={() => { setToken(null); location.reload(); }} aria-label="Log out"
          className={`${wide ? 'ml-auto' : ''} inline-flex items-center gap-2 rounded-lg p-3 text-ink-2 hover:bg-ground`}>
          {wide && meta?.user && <span className="text-sm">{meta.user}</span>}<LogOut className="size-5" aria-hidden />
        </button>
      </header>
      {wide ? (
        <main className="flex-1 min-h-0 grid grid-cols-[1fr_400px]">
          <div className="min-h-0 overflow-y-auto">{inventory}</div>
          <div className="min-h-0 flex">{voice}</div>
        </main>
      ) : <main className="flex-1 min-h-0 flex flex-col">{tab === 'ask' ? voice : inventory}</main>}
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
