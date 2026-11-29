import { useRef, useState } from 'react';
import { Mic, Keyboard, Check, X, Loader2, TriangleAlert } from 'lucide-react';
import { api } from './api.js';
import { listen, speak, stopSpeaking, canBrowserListen, canRecord } from './speech.js';
import { RxBadge, expiryLabel, expiryState } from './ui.jsx';
import { t, EXAMPLES } from './i18n.js';

export const LANGS = [
  { code: 'hi-IN', key: 'hi', label: 'हिंदी' },
  { code: 'te-IN', key: 'te', label: 'తెలుగు' },
  { code: 'en-IN', key: 'en', label: 'English' },
];
const HOLD_MS = 400;

export default function VoicePanel({ wide, onHighlight, sarvam, lang, setLang }) {
  const engine = sarvam && canRecord ? 'sarvam' : 'browser';
  const canListen = engine === 'sarvam' || canBrowserListen;
  const [phase, setPhase] = useState('idle'); // idle | listening | thinking
  const [transcript, setTranscript] = useState('');
  const [result, setResult] = useState(null);
  const [typing, setTyping] = useState(!canListen);
  const [typed, setTyped] = useState('');
  const [err, setErr] = useState('');
  const stopRef = useRef(null);
  const downAt = useRef(0);
  const L = LANGS.find((l) => l.code === lang) || LANGS[0];
  const k = L.key;

  async function send(text, extra = {}) {
    setTranscript(text);
    setErr('');
    setPhase('thinking');
    try {
      show(await api('/api/voice', { method: 'POST', body: { text, lang: k, pendingId: result?.pending?.id, ...extra } }));
    } catch (e) {
      setErr(e.message);
    } finally { setPhase('idle'); }
  }
  async function tapConfirm(yes) {
    setPhase('thinking');
    try { show(await api('/api/confirm', { method: 'POST', body: { id: result.pending.id, yes, lang: k } })); }
    catch (e) { setErr(e.message); }
    finally { setPhase('idle'); }
  }
  function show(r) {
    setResult(r);
    speak(r.say, lang, engine);
    onHighlight(r.highlightRack || r.item?.rack);
  }

  function start() {
    setErr('');
    setTranscript('');
    stopSpeaking();
    setPhase('listening');
    stopRef.current = listen({
      engine,
      lang,
      onInterim: setTranscript,
      onState: (st) => st === 'thinking' && setPhase('thinking'),
      onFinal: (text) => send(text),
      onError: (e) => {
        const stt = String(e).startsWith('stt');
        setErr(e === 'not-allowed' ? t(k, 'micDenied') : e === 'no-speech' ? t(k, 'notHeard') : stt ? t(k, 'speechDown') : String(e));
        if (stt) setTyping(true);
      },
      onEnd: () => setPhase((p) => (p === 'listening' ? 'idle' : p)),
    });
  }
  const stop = () => stopRef.current?.();
  // hold-to-talk (release stops) or tap-to-start (stops 1.5 s after you go quiet; tap again to stop)
  const onDown = (e) => {
    e.preventDefault();
    if (phase === 'listening') return stop();
    if (phase === 'thinking') return;
    downAt.current = Date.now();
    start();
  };
  const onUp = () => { if (phase === 'listening' && Date.now() - downAt.current > HOLD_MS) stop(); };

  return (
    <section aria-label="Ask by voice" className={`flex flex-col gap-3 ${wide ? 'flex-1 min-w-0 p-4 bg-tag border-l border-line min-h-0' : 'flex-1 min-h-0 px-4 pt-3 pb-4'}`}>
      <div role="radiogroup" aria-label="Language" className="grid grid-cols-3 rounded-xl bg-tag border border-line p-1 gap-1">
        {LANGS.map((l) => (
          <button key={l.code} role="radio" aria-checked={lang === l.code} onClick={() => setLang(l.code)}
            className={`rounded-lg py-2.5 text-lg font-semibold ${lang === l.code ? 'bg-ink text-tag' : 'text-ink-2 hover:bg-ground'}`}>
            {l.label}
          </button>
        ))}
      </div>

      {!canListen && <Note tone="amber">{t(k, 'noMic')}</Note>}
      {sarvam === false && canListen && <p className="text-xs text-ink-2">Sarvam key not set, using browser speech.</p>}

      <div className="flex-1 flex flex-col gap-3 min-h-0 overflow-y-auto -mx-1 px-1 py-1" aria-live="polite">
        {transcript && (
          <p className="text-ink-2 text-base"><span className="text-sm">{t(k, 'youSaid')}:</span> <span className="text-ink font-medium">“{transcript}”</span></p>
        )}
        {err && <Note tone="out">{err}</Note>}
        {phase === 'thinking' && <p className="flex items-center gap-2 text-lg text-ink-2"><Loader2 className="size-5 animate-spin" aria-hidden />{t(k, 'checking')}</p>}
        {result && phase !== 'thinking' && <Answer r={result} k={k} onConfirm={tapConfirm} onPick={(it) => send(transcript || it.brand, { itemId: it.id })} />}
        {!result && phase === 'idle' && !err && (
          <div className="mt-1">
            <p className="text-sm text-ink-2 mb-2">{t(k, 'trySaying')}</p>
            <ul className="flex flex-col gap-2">
              {EXAMPLES[k].map((ex) => (
                <li key={ex}><button onClick={() => send(ex)} className="w-full text-left rounded-xl border border-line bg-tag px-4 py-3 text-lg hover:border-ink-2">“{ex}”</button></li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {typing ? (
        <form onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { send(typed.trim()); setTyped(''); } }} className="flex gap-2">
          <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={t(k, 'typeInstead')} placeholder={t(k, 'typePlaceholder')} autoFocus={canListen}
            className="flex-1 min-w-0 rounded-xl border-2 border-line bg-tag px-3 py-3 text-lg focus:border-chem focus-visible:outline-none" />
          <button disabled={phase === 'thinking'} className="rounded-xl bg-ink text-tag px-5 text-lg font-semibold disabled:opacity-40">{t(k, 'ask')}</button>
        </form>
      ) : (
        <button onClick={() => setTyping(true)} className="self-center inline-flex items-center gap-2 text-ink-2 underline underline-offset-4 py-1">
          <Keyboard className="size-4" aria-hidden />{t(k, 'typeInstead')}
        </button>
      )}

      {canListen && (
        <button
          onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={onUp} onContextMenu={(e) => e.preventDefault()}
          aria-label={phase === 'listening' ? t(k, 'tapToStop') : `${t(k, 'speak')}: ${t(k, 'holdOrTap')}`} aria-pressed={phase === 'listening'}
          disabled={phase === 'thinking'}
          className={`select-none touch-none rounded-2xl flex items-center justify-center gap-4 font-bold shadow-[0_6px_16px_-6px_rgb(14_31_24/0.45)] disabled:opacity-60 ${wide ? 'h-20 shrink-0' : 'h-28 shrink-0'} ${phase === 'listening' ? 'bg-out text-tag' : 'bg-chem text-tag active:bg-chem-dark'}`}>
          {phase === 'listening' ? <Bars /> : phase === 'thinking' ? <Loader2 className="size-9 animate-spin" aria-hidden /> : <Mic className="size-10" strokeWidth={2.25} aria-hidden />}
          <span className="flex flex-col items-start leading-tight">
            <span className="text-2xl">{phase === 'listening' ? t(k, 'listening') : phase === 'thinking' ? t(k, 'checking') : t(k, 'speak')}</span>
            <span className="text-sm font-medium opacity-90">{phase === 'listening' ? t(k, 'tapToStop') : t(k, 'holdOrTap')}</span>
          </span>
        </button>
      )}
    </section>
  );
}

function Bars() {
  return (
    <span className="flex items-end gap-1 h-9" aria-hidden>
      {[0, 150, 300, 450].map((d) => <span key={d} className="listen-bar w-1.5 h-full rounded-full bg-tag" style={{ animationDelay: `${d}ms` }} />)}
    </span>
  );
}

const Note = ({ tone, children }) => (
  <p role={tone === 'out' ? 'alert' : undefined} className={`flex gap-2 items-start rounded-xl px-3 py-2.5 text-base ${tone === 'out' ? 'bg-out-wash text-out' : 'bg-amber-wash text-amber'}`}>
    <TriangleAlert className="size-5 shrink-0 mt-0.5" aria-hidden />{children}
  </p>
);

/** The answer, laid out like the shelf tag the helper is about to look for. */
function Answer({ r, k, onConfirm, onPick }) {
  const it = r.item;
  const exp = it && expiryState(it.expiry);
  return (
    <div className="flex flex-col gap-3">
      {it && (
        <article className="rounded-xl bg-tag border border-line overflow-hidden shadow-[0_2px_8px_-4px_rgb(14_31_24/0.25)]">
          <div className={`h-2 ${it.qty === 0 ? 'bg-out' : exp !== 'ok' ? 'bg-mark' : 'bg-chem'}`} />
          <div className="p-4 flex flex-col gap-3">
            <header className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold leading-tight">{it.brand}</h2>
                <p className="text-ink-2">{it.salt} {it.strength}</p>
              </div>
              {!!it.rx && <RxBadge big />}
            </header>
            <div className="flex items-end gap-5 flex-wrap">
              <div>
                <div className="text-sm text-ink-2">{t(k, 'rack')}</div>
                <div className={`tag-code ${it.rack.length > 2 ? 'text-5xl' : 'text-[6.5rem]'}`}>{it.rack}</div>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-lg pb-1">
                <dt className="text-ink-2">{t(k, 'shelf')}</dt><dd className="font-bold tag-num">{it.shelf}</dd>
                <dt className="text-ink-2">{t(k, 'inStock')}</dt>
                <dd className={`font-bold tag-num ${it.qty === 0 ? 'text-out' : ''}`}>{it.qty === 0 ? t(k, 'outOfStock') : `${it.qty} ${it.unit}${it.qty === 1 ? '' : 's'}`}</dd>
                <dt className="text-ink-2">{t(k, 'expiry')}</dt>
                <dd className={`font-bold tag-num ${exp === 'ok' ? '' : 'text-amber'}`}>{expiryLabel(it.expiry)}</dd>
              </dl>
            </div>
          </div>
        </article>
      )}

      <p className="text-lg leading-snug">{r.say}</p>

      {r.alternatives?.length > 0 && (
        <div className="rounded-xl border-2 border-amber bg-amber-wash p-3">
          <p className="font-semibold">{t(k, 'sameSalt')}</p>
          <ul className="mt-1">
            {r.alternatives.map((a) => (
              <li key={a.id} className="flex justify-between items-center gap-2 text-lg py-0.5">
                <span>{a.brand} {!!a.rx && <RxBadge />}</span>
                <span className="tag-num"><b className="tag-code text-2xl">{a.rack}</b>, {a.qty} {a.unit}s</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 font-bold text-amber flex gap-2 items-start"><TriangleAlert className="size-5 shrink-0 mt-0.5" aria-hidden />
            <span>{t(k, 'safety')}.{k !== 'en' && <span className="block font-medium">{r.safety || 'Please check before substituting.'}</span>}</span>
          </p>
        </div>
      )}

      {r.kind === 'confirm' && r.pending && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => onConfirm(true)} className="rounded-xl bg-chem text-tag text-xl font-bold py-5 flex items-center justify-center gap-2 active:bg-chem-dark"><Check className="size-7" aria-hidden />{t(k, 'yesSave')}</button>
            <button onClick={() => onConfirm(false)} className="rounded-xl bg-tag border-2 border-ink text-xl font-bold py-5 flex items-center justify-center gap-2"><X className="size-7" aria-hidden />{t(k, 'noCancel')}</button>
          </div>
          <p className="text-sm text-ink-2 text-center">{t(k, 'saveNeedsYes')}</p>
        </div>
      )}

      {r.kind === 'ask' && (
        <div>
          <p className="text-sm text-ink-2 mb-1">{t(k, 'whichOne')}</p>
          <div className="grid grid-cols-2 gap-2">
            {r.options.map((o) => <button key={o.id} onClick={() => onPick(o)} className="rounded-xl bg-tag border-2 border-ink text-lg font-semibold py-4 px-2">{o.brand}</button>)}
          </div>
        </div>
      )}

      {r.kind === 'list' && (
        <div className="rounded-xl bg-tag border border-line">
          <h3 className="font-bold px-3 pt-3">{r.title}</h3>
          <ul className="divide-y divide-line">
            {r.list.map((i) => (
              <li key={i.id} className="px-3 py-2 flex justify-between gap-2 items-baseline">
                <span>{i.brand}</span>
                <span className="tag-num text-ink-2"><b className="tag-code text-xl text-ink">{i.rack}</b>, {i.qty} left, {expiryLabel(i.expiry)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {r.parsed && <p className="text-xs text-ink-2">Understood by {r.parsed.source === 'sarvam-llm' ? 'Sarvam AI' : 'keyword rules'}: {r.parsed.intent}{r.ms != null ? `, ${r.ms} ms` : ''}</p>}
    </div>
  );
}
