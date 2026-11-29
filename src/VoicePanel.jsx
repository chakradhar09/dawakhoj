import { useRef, useState } from 'react';
import { api, prefs } from './api.js';
import { listen, speak, stopSpeaking, canBrowserListen, canRecord } from './speech.js';
import { RxBadge, expiryLabel } from './ui.jsx';

const LANGS = [
  { code: 'hi-IN', key: 'hi', label: 'हिंदी' },
  { code: 'te-IN', key: 'te', label: 'తెలుగు' },
  { code: 'en-IN', key: 'en', label: 'English' },
];
const HOLD_MS = 400;

export default function VoicePanel({ wide, onHighlight, sarvam }) {
  const engine = sarvam && canRecord ? 'sarvam' : 'browser';
  const canListen = engine === 'sarvam' || canBrowserListen;
  const [lang, setLangState] = useState(() => prefs.get('dawakhoj.lang') || 'hi-IN');
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState('');
  const [micErr, setMicErr] = useState('');
  const stopRef = useRef(null);
  const downAt = useRef(0);
  const L = LANGS.find((l) => l.code === lang);
  const setLang = (c) => { setLangState(c); prefs.set('dawakhoj.lang', c); };

  async function send(text, extra = {}) {
    setTranscript(text);
    setBusy(true);
    try {
      const r = await api('/api/voice', { method: 'POST', body: { text, lang: L.key, pendingId: result?.pending?.id, ...extra } });
      show(r);
    } catch (e) {
      show({ say: e.message, kind: 'message' });
    } finally { setBusy(false); }
  }
  async function tapConfirm(yes) {
    setBusy(true);
    try { show(await api('/api/confirm', { method: 'POST', body: { id: result.pending.id, yes, lang: L.key } })); }
    finally { setBusy(false); }
  }
  function show(r) {
    setResult(r);
    speak(r.say, lang, engine);
    onHighlight(r.highlightRack || r.item?.rack);
  }

  function start() {
    setMicErr('');
    setTranscript('');
    stopSpeaking();
    setListening(true);
    stopRef.current = listen({
      engine,
      lang,
      onInterim: setTranscript,
      onFinal: (t) => send(t),
      onError: (e) => setMicErr(e === 'not-allowed' ? 'Microphone permission denied. The phone needs HTTPS and mic permission.' : `Mic error: ${e}`),
      onState: (st) => { if (st === 'thinking') { setListening(false); setTranscript('…'); } },
      onEnd: () => setListening(false),
    });
  }
  const stop = () => stopRef.current?.();
  // hold-to-talk (release stops) or tap-to-start (stops after 1.5 s of silence; tap again to stop)
  const onDown = (e) => { e.preventDefault(); if (listening) return stop(); downAt.current = Date.now(); start(); };
  const onUp = () => { if (listening && Date.now() - downAt.current > HOLD_MS) stop(); };

  return (
    <section className={`flex flex-col gap-3 p-4 ${wide ? 'border-r border-slate-200 bg-white' : 'flex-1'}`} aria-label="Voice">
      <div className="flex gap-2" role="radiogroup" aria-label="Language">
        {LANGS.map((l) => (
          <button key={l.code} role="radio" aria-checked={lang === l.code} onClick={() => setLang(l.code)}
            className={`flex-1 rounded-xl py-3 text-lg font-semibold border-2 ${lang === l.code ? 'bg-teal-700 text-white border-teal-700' : 'bg-white border-slate-300'}`}>
            {l.label}
          </button>
        ))}
      </div>

      {sarvam === false && <p className="text-xs text-slate-500">Sarvam key not set, using browser speech.</p>}
      {!canListen && (
        <p className="rounded-lg bg-amber-100 border border-amber-300 p-3 text-amber-900 text-sm">
          This browser has no speech recognition (SpeechRecognition). Type below instead, or open this page in Chrome on Android for voice.
        </p>
      )}
      {micErr && <p role="alert" className="rounded-lg bg-red-100 p-3 text-red-800 text-sm">{micErr}</p>}

      <div className="min-h-12 rounded-xl bg-slate-100 px-4 py-3 text-lg" aria-live="polite">
        {transcript ? <span>“{transcript}”</span> : <span className="text-slate-500">{listening ? 'Listening…' : 'Say: “Dolo 650 kahan hai?”'}</span>}
      </div>

      <AnswerCard r={result} busy={busy} onConfirm={tapConfirm} onPick={(it) => send(transcript || it.brand, { itemId: it.id })} />

      <form onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { send(typed.trim()); setTyped(''); } }} className="flex gap-2">
        <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Type a question or stock update"
          placeholder="Type instead: Dolo 650 kahan hai?" className="flex-1 min-w-0 rounded-xl border border-slate-300 px-3 py-3 text-base" />
        <button disabled={busy} className="rounded-xl bg-slate-800 text-white px-4 font-semibold disabled:opacity-50">Ask</button>
      </form>

      {canListen && (
        <button
          onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={onUp} onContextMenu={(e) => e.preventDefault()}
          aria-label={listening ? 'Stop listening' : 'Hold or tap to talk'} aria-pressed={listening}
          className={`select-none touch-none rounded-3xl text-white font-bold flex flex-col items-center justify-center gap-2 ${wide ? 'h-40' : 'flex-1 min-h-[45dvh]'} ${listening ? 'bg-red-600 animate-pulse' : 'bg-teal-700 active:bg-teal-800'}`}>
          <svg viewBox="0 0 24 24" className="w-20 h-20" fill="currentColor" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V22h2v-3.08A7 7 0 0 0 19 12h-2Z" /></svg>
          <span className="text-2xl">{listening ? 'Listening… tap to stop' : 'Hold or tap to talk'}</span>
        </button>
      )}
    </section>
  );
}

function AnswerCard({ r, busy, onConfirm, onPick }) {
  if (busy) return <div className="rounded-2xl border-2 border-slate-200 p-4 text-slate-500 text-lg">Checking…</div>;
  if (!r) return null;
  const it = r.item;
  return (
    <div className="rounded-2xl border-2 border-teal-700 bg-white p-4 space-y-3" aria-live="polite">
      {it && (
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl font-bold">{it.brand}</h2>
            {!!it.rx && <RxBadge />}
            {it.qty === 0 && <span className="rounded bg-red-700 text-white text-sm font-bold px-2 py-0.5">OUT OF STOCK</span>}
          </div>
          <p className="text-slate-600">{it.salt} {it.strength}</p>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <Stat label="Rack" value={it.rack} big />
            <Stat label="Shelf" value={it.shelf} big />
            <Stat label={it.unit === 'strip' ? 'Strips' : it.unit} value={it.qty} big />
          </div>
          <p className="mt-2 text-lg">Expiry: <b>{expiryLabel(it.expiry)}</b></p>
        </div>
      )}
      <p className="text-lg">{r.say}</p>
      {r.alternatives?.length > 0 && (
        <div className="rounded-xl bg-amber-50 border-2 border-amber-400 p-3">
          <p className="font-semibold">Same salt (information only):</p>
          <ul className="list-disc ml-5">
            {r.alternatives.map((a) => <li key={a.id}>{a.brand}: rack <b>{a.rack}</b>, shelf {a.shelf}, {a.qty} {a.unit}s {a.rx ? '(Rx only)' : ''}</li>)}
          </ul>
          <p className="mt-1 font-bold text-amber-900">⚠ {r.safety || 'Please check before substituting.'}</p>
        </div>
      )}
      {r.kind === 'confirm' && r.pending && (
        <div className="flex gap-2">
          <button onClick={() => onConfirm(true)} className="flex-1 rounded-xl bg-emerald-700 text-white text-xl font-bold py-4">Confirm</button>
          <button onClick={() => onConfirm(false)} className="flex-1 rounded-xl bg-slate-200 text-xl font-bold py-4">Cancel</button>
        </div>
      )}
      {r.kind === 'ask' && (
        <div className="flex gap-2 flex-wrap">
          {r.options.map((o) => <button key={o.id} onClick={() => onPick(o)} className="flex-1 rounded-xl border-2 border-teal-700 text-lg font-semibold py-3 px-2">{o.brand}</button>)}
        </div>
      )}
      {r.kind === 'list' && (
        <div>
          <h3 className="font-semibold">{r.title}</h3>
          <ul className="divide-y">
            {r.list.map((i) => <li key={i.id} className="py-1 flex justify-between gap-2"><span>{i.brand}</span><span className="font-mono">{i.rack} · {i.qty} · {expiryLabel(i.expiry)}</span></li>)}
          </ul>
        </div>
      )}
      {r.parsed && <p className="text-xs text-slate-400">understood by {r.parsed.source === 'sarvam-llm' ? 'Sarvam AI' : 'keyword rules'}: {r.parsed.intent}{r.ms != null ? ` · ${r.ms} ms` : ''}</p>}
    </div>
  );
}

const Stat = ({ label, value, big }) => (
  <div className="rounded-xl bg-slate-100 py-2">
    <div className="text-xs uppercase text-slate-500">{label}</div>
    <div className={`${big ? 'text-3xl' : 'text-xl'} font-extrabold`}>{value}</div>
  </div>
);
