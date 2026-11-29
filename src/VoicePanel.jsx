import { useEffect, useRef, useState } from 'react';
import { Mic, Keyboard, Check, X, Loader2, TriangleAlert, Undo2, ArrowRight, CircleCheck } from 'lucide-react';
import { api } from './api.js';
import { listen, speak, stopSpeaking, canBrowserListen, canRecord } from './speech.js';
import { RxBadge, expiryLabel, expiryState } from './ui.jsx';
import { t, EXAMPLES, qty } from './i18n.js';

export const LANGS = [
  { code: 'hi-IN', key: 'hi', label: 'हिंदी' },
  { code: 'te-IN', key: 'te', label: 'తెలుగు' },
  { code: 'en-IN', key: 'en', label: 'English' },
];
const HOLD_MS = 400;

/**
 * reply: 'hi-IN' | 'te-IN' | 'en-IN'  (screen text + spoken answer)
 * speak: 'same' | 'hi-IN' | 'te-IN' | 'en-IN' | 'auto'  (what the recogniser listens for; auto needs Sarvam)
 */
export default function VoicePanel({ wide, onHighlight, sarvam, reply, setReply, speak: speakPref, setSpeak }) {
  const engine = sarvam && canRecord ? 'sarvam' : 'browser';
  const canListen = engine === 'sarvam' || canBrowserListen;
  const [phase, setPhase] = useState('idle'); // idle | listening | thinking
  const [transcript, setTranscript] = useState('');
  const [result, setResult] = useState(null);
  const [typing, setTyping] = useState(!canListen);
  const [typed, setTyped] = useState('');
  const [err, setErr] = useState('');
  const [examples, setExamples] = useState(false);
  const [heard, setHeard] = useState(null); // language Sarvam detected in the last clip
  const stopRef = useRef(null);
  const downAt = useRef(0);
  const scrollRef = useRef(null);
  const k = (LANGS.find((l) => l.code === reply) || LANGS[0]).key;
  const auto = speakPref === 'auto' && engine === 'sarvam';
  const speakCode = auto ? 'unknown' : speakPref === 'same' || speakPref === 'auto' || !speakPref ? reply : speakPref;
  const exampleLang = (LANGS.find((l) => l.code === (auto ? heard || reply : speakCode)) || LANGS.find((l) => l.code === reply)).key;
  const pending = result?.kind === 'confirm' && result.pending;

  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [result]);

  async function send(text, extra = {}) {
    setTranscript(text);
    setErr('');
    setExamples(false);
    setPhase('thinking');
    try {
      show(await api('/api/voice', { method: 'POST', body: { text, replyLang: k, pendingId: result?.pending?.id, ...extra } }));
    } catch (e) {
      setErr(e.message);
    } finally { setPhase('idle'); }
  }
  async function tapConfirm(yes) {
    setPhase('thinking');
    try { show(await api('/api/confirm', { method: 'POST', body: { id: result.pending.id, yes, replyLang: k } })); }
    catch (e) { setErr(e.message); }
    finally { setPhase('idle'); }
  }
  function show(r) {
    setResult(r);
    speak(r.say, reply, engine);
    onHighlight(r.highlightRack || r.item?.rack);
  }

  const errText = (e) => ({
    'not-allowed': t(k, 'micDenied'), 'service-not-allowed': t(k, 'micDenied'), 'no-speech': t(k, 'notHeard'),
    'audio-capture': t(k, 'micBusy'), network: t(k, 'netDown'),
  }[e] || (String(e).startsWith('stt') ? t(k, 'speechDown') : t(k, 'notHeard')));

  function start() {
    setErr('');
    setTranscript('');
    stopSpeaking();
    setPhase('listening');
    stopRef.current = listen({
      engine,
      // auto-detect is unreliable on a 1-word clip, so a yes/no answer uses the language just heard
      lang: auto && pending && heard ? heard : speakCode,
      onInterim: setTranscript,
      onState: (st) => st === 'thinking' && setPhase('thinking'),
      onFinal: (text, detected) => { if (detected && LANGS.some((l) => l.code === detected)) setHeard(detected); send(text); },
      onError: (e) => {
        setErr(errText(e));
        if (e === 'not-allowed' || e === 'service-not-allowed' || String(e).startsWith('stt')) setTyping(true);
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
  // keyboard: Enter/Space toggle (pointer clicks are already handled by pointerdown)
  const onKeyClick = (e) => { if (e.detail === 0) { if (phase === 'listening') stop(); else if (phase === 'idle') start(); } };

  const showExamples = (!result && phase === 'idle' && !err) || examples;

  return (
    <section aria-label="Ask by voice" className={`flex flex-col gap-2.5 ${wide ? 'flex-1 min-w-0 p-4 bg-tag border-l border-line min-h-0' : 'flex-1 min-h-0 px-4 pt-3 pb-4'}`}>
      <div>
        <div role="radiogroup" aria-label={t(k, 'replyIn')} className="grid grid-cols-3 rounded-xl bg-tag border border-line p-1 gap-1">
          {LANGS.map((l) => (
            <button key={l.code} role="radio" aria-checked={reply === l.code} onClick={() => setReply(l.code)}
              className={`rounded-lg py-2.5 text-lg font-semibold ${reply === l.code ? 'bg-ink text-tag' : 'text-ink-2 hover:bg-ground'}`}>
              {l.label}
            </button>
          ))}
        </div>
        <label className="mt-1.5 flex items-center gap-2 text-sm text-ink-2">
          <Mic className="size-4 shrink-0" aria-hidden />
          <span className="shrink-0">{t(k, 'iSpeak')}:</span>
          <select value={auto ? 'auto' : speakPref === 'auto' || !speakPref ? 'same' : speakPref} onChange={(e) => setSpeak(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-ink-2/60 bg-tag px-2 py-2 text-ink font-medium">
            {engine === 'sarvam' && <option value="auto">{t(k, 'autoDetect')}</option>}
            <option value="same">{t(k, 'sameAsReply')}</option>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </label>
      </div>

      {!canListen && <Note tone="amber">{t(k, 'noMic')}</Note>}
      {sarvam === false && canListen && <p className="text-xs text-ink-2">{t(k, 'sarvamOff')}</p>}

      <div ref={scrollRef} className="flex-1 flex flex-col gap-3 min-h-0 overflow-y-auto -mx-1 px-1 py-1">
        {transcript && (
          <p className="text-ink-2 text-base"><span className="text-sm">{t(k, 'youSaid')}{auto && heard ? ` (${LANGS.find((l) => l.code === heard).label})` : ''}:</span> <span className="text-ink font-medium">“{transcript}”</span></p>
        )}
        <div aria-live="polite" className="flex flex-col gap-3">
          {err && <Note tone="out">{err}</Note>}
          {phase === 'thinking' && <p className="flex items-center gap-2 text-lg text-ink-2"><Loader2 className="size-5 motion-safe:animate-spin" aria-hidden />{t(k, 'checking')}</p>}
          {result && phase === 'idle' && <Answer r={result} k={k} onPick={(it) => send(transcript || it.brand, { itemId: it.id })} onUndo={() => send('undo')} />}
        </div>
        {showExamples && phase === 'idle' && (
          <div>
            <p className="text-sm text-ink-2 mb-2">{t(k, 'trySaying')}</p>
            <ul className="flex flex-col gap-2">
              {EXAMPLES[exampleLang].map((ex) => (
                <li key={ex}><button onClick={() => send(ex)} className="w-full text-left rounded-xl border border-line bg-tag px-4 py-3 text-lg hover:border-ink-2">“{ex}”</button></li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {pending && phase === 'idle' && (
        <div className="grid grid-cols-2 gap-2 shrink-0">
          <button onClick={() => tapConfirm(true)} className="rounded-xl bg-chem text-tag text-xl font-bold py-5 flex items-center justify-center gap-2 active:bg-chem-dark"><Check className="size-7" aria-hidden />{t(k, 'yesSave')}</button>
          <button onClick={() => tapConfirm(false)} className="rounded-xl bg-tag border-2 border-ink text-xl font-bold py-5 flex items-center justify-center gap-2"><X className="size-7" aria-hidden />{t(k, 'noCancel')}</button>
        </div>
      )}

      {typing ? (
        <form onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { send(typed.trim()); setTyped(''); } }} className="flex gap-2 shrink-0">
          <input value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={t(k, 'typeInstead')} placeholder={t(exampleLang, 'typePlaceholder')} autoFocus={canListen}
            className="flex-1 min-w-0 rounded-xl border-2 border-ink-2/70 bg-tag px-3 py-3 text-lg focus:border-chem focus-visible:outline-none" />
          <button disabled={phase === 'thinking'} className="rounded-xl bg-ink text-tag px-5 text-lg font-semibold disabled:bg-ink-2">{t(k, 'ask')}</button>
        </form>
      ) : (
        <div className="flex justify-center gap-6 shrink-0">
          <button onClick={() => setTyping(true)} className="inline-flex items-center gap-2 text-ink-2 underline underline-offset-4 py-3">
            <Keyboard className="size-4" aria-hidden />{t(k, 'typeInstead')}
          </button>
          {result && !showExamples && (
            <button onClick={() => setExamples(true)} className="text-ink-2 underline underline-offset-4 py-3">{t(k, 'showExamples')}</button>
          )}
        </div>
      )}

      {canListen && (
        <button
          onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={onUp} onClick={onKeyClick} onContextMenu={(e) => e.preventDefault()}
          aria-label={phase === 'listening' ? t(k, 'tapToStop') : `${t(k, 'speak')}: ${t(k, 'holdOrTap')}`} aria-pressed={phase === 'listening'}
          disabled={phase === 'thinking'}
          className={`select-none touch-none shrink-0 rounded-2xl flex items-center justify-center gap-4 font-bold shadow-[0_6px_16px_-6px_rgb(14_31_24/0.45)] ${wide ? 'h-20' : pending ? 'h-20' : 'h-28'} ${phase === 'listening' ? 'bg-out text-tag' : phase === 'thinking' ? 'bg-ink-2 text-tag' : 'bg-chem text-tag active:bg-chem-dark'}`}>
          {phase === 'listening' ? <Bars /> : phase === 'thinking' ? <Loader2 className="size-9 motion-safe:animate-spin" aria-hidden /> : <Mic className="size-10" strokeWidth={2.25} aria-hidden />}
          <span className="flex flex-col items-start leading-tight">
            <span className="text-2xl">{phase === 'listening' ? t(k, 'listening') : phase === 'thinking' ? t(k, 'checking') : t(k, 'speak')}</span>
            <span className="text-sm font-medium">{phase === 'listening' ? t(k, 'tapToStop') : t(k, 'holdOrTap')}</span>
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

/** The shelf tag the helper is about to look for. */
function Tag({ it, k, compact }) {
  const exp = expiryState(it.expiry);
  const big = !compact && it.qty > 0;
  return (
    <article className="rounded-xl bg-tag border border-line overflow-hidden shadow-[0_2px_8px_-4px_rgb(14_31_24/0.25)]">
      <div className={`h-2 ${it.qty === 0 ? 'bg-out' : exp !== 'ok' ? 'bg-amber' : 'bg-chem'}`} />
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
            <div className={`tag-code ${it.rack.length > 2 ? 'text-5xl' : big ? 'text-[6.5rem]' : 'text-6xl'}`}>{it.rack}</div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-lg pb-1">
            <dt className="text-ink-2">{t(k, 'shelf')}</dt><dd className="font-bold tag-num">{it.shelf}</dd>
            <dt className="text-ink-2">{t(k, 'inStock')}</dt>
            <dd className={`font-bold tag-num ${it.qty === 0 ? 'text-out' : ''}`}>{it.qty === 0 ? t(k, 'outOfStock') : qty(it.qty, it.unit, k)}</dd>
            <dt className="text-ink-2">{t(k, 'expiry')}</dt>
            <dd className={`font-bold tag-num ${exp === 'ok' ? '' : 'text-amber'}`}>{expiryLabel(it.expiry, k)}</dd>
          </dl>
        </div>
      </div>
    </article>
  );
}

/** What a confirm WILL change: old value -> new value, in large type. */
function Diff({ d, k }) {
  const row = (label, [a, b], fmt = (x) => x, code) => a !== b && (
    <div className="flex items-baseline gap-3 flex-wrap">
      <span className="text-ink-2 w-20 shrink-0">{label}</span>
      <span className={`${code ? 'tag-code text-4xl' : 'text-2xl font-bold tag-num'} text-ink-2 line-through decoration-2`}>{fmt(a)}</span>
      <ArrowRight className="size-6 self-center" aria-label="to" />
      <span className={`${code ? 'tag-code text-6xl' : 'text-3xl font-extrabold tag-num'}`}>{fmt(b)}</span>
    </div>
  );
  return (
    <article className="rounded-xl bg-tag border-2 border-ink overflow-hidden">
      <div className="h-2 bg-mark" />
      <div className="p-4 flex flex-col gap-2">
        <header className="flex items-center justify-between gap-2">
          <h2 className="text-2xl font-bold">{d.brand}</h2>
          <span className="rounded-full bg-amber-wash text-amber px-2.5 py-1 text-sm font-semibold whitespace-nowrap">{t(k, 'notSavedYet')}</span>
        </header>
        {row(t(k, 'rack'), d.rack, undefined, true) || (
          <div className="flex items-baseline gap-3"><span className="text-ink-2 w-20 shrink-0">{t(k, 'rack')}</span><span className="tag-code text-4xl">{d.rack[0]}</span></div>
        )}
        {row(t(k, 'inStock'), d.qty, (n) => qty(n, d.unit, k))}
        {row(t(k, 'shelf'), d.shelf)}
      </div>
    </article>
  );
}

function Answer({ r, k, onPick, onUndo }) {
  const it = r.item;
  return (
    <div className="flex flex-col gap-3">
      {r.kind === 'saved' && (
        <p className="flex items-center gap-2 rounded-xl bg-chem text-tag px-4 py-3 text-xl font-bold"><CircleCheck className="size-7" aria-hidden />{t(k, r.undone ? 'undone' : 'saved')}</p>
      )}
      {r.kind === 'cancelled' && (
        <p className="self-start rounded-full bg-tag border border-line px-3 py-1.5 font-semibold text-ink-2">{t(k, 'nothingChanged')}</p>
      )}

      {r.kind === 'confirm' && r.pending?.diff ? <Diff d={r.pending.diff} k={k} /> : it && <Tag it={it} k={k} compact={r.kind === 'saved'} />}

      {/* the card already shows the facts; the sentence is spoken, and kept for screen readers */}
      <p className={it && ['item', 'saved'].includes(r.kind) && !r.pending ? 'sr-only' : 'text-lg leading-snug'}>{r.say}</p>

      {r.alternatives?.length > 0 && (
        <div className="rounded-xl border-2 border-amber bg-amber-wash p-3">
          <p className="font-semibold">{t(k, 'sameSalt')}</p>
          <ul className="mt-1">
            {r.alternatives.map((a) => (
              <li key={a.id} className="flex justify-between items-center gap-2 text-lg py-0.5">
                <span>{a.brand} {!!a.rx && <RxBadge />}</span>
                <span className="tag-num"><b className="tag-code text-2xl">{a.rack}</b>, {qty(a.qty, a.unit, k)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 font-bold text-amber flex gap-2 items-start"><TriangleAlert className="size-5 shrink-0 mt-0.5" aria-hidden />
            <span>{t(k, 'safety')}.{k !== 'en' && <span className="block font-medium">{r.safety || 'Please check before substituting.'}</span>}</span>
          </p>
        </div>
      )}

      {r.kind === 'saved' && !r.undone && (
        <button onClick={onUndo} className="self-start inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-tag px-4 py-3 text-lg font-semibold"><Undo2 className="size-5" aria-hidden />{t(k, 'wrongUndo')}</button>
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
          <h3 className="font-bold px-3 pt-3">{t(k, r.listKind === 'low' ? 'listLow' : 'listExpiring')}</h3>
          <ul className="divide-y divide-line">
            {r.list.map((i) => (
              <li key={i.id} className="px-3 py-2 flex justify-between gap-2 items-baseline">
                <span>{i.brand}</span>
                <span className="tag-num text-ink-2"><b className="tag-code text-xl text-ink">{i.rack}</b>, {qty(i.qty, i.unit, k)} {t(k, 'left')}, {expiryLabel(i.expiry, k)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
