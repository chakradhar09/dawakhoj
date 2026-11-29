// Speech in/out. Two engines behind the same listen()/speak() calls:
//  - 'sarvam': record a clip (MediaRecorder), server sends it to Sarvam Saaras; replies via Sarvam Bulbul.
//  - 'browser': Web Speech API (SpeechRecognition + speechSynthesis). Used when no Sarvam key is set.
import { api, getToken } from './api.js';

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canBrowserListen = !!SR;
export const canRecord = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
const ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
const SILENCE_MS = 1500;

/** Start listening. Returns stop(). Callbacks: onInterim(text), onFinal(text), onError(code), onEnd(). */
export function listen({ engine, lang, ...cb }) {
  return engine === 'sarvam' ? listenSarvam({ lang, ...cb }) : listenBrowser({ lang, ...cb });
}

function listenBrowser({ lang, onInterim, onFinal, onError, onEnd }) {
  if (!SR) { onError?.('not-supported'); onEnd?.(); return () => {}; }
  const rec = new SR();
  rec.lang = lang;
  rec.interimResults = true;
  // Chrome on Android repeats results in continuous mode; single-shot already stops on silence there.
  rec.continuous = !ANDROID;
  let text = '', silence, sent = false, failed = false;
  const arm = () => { clearTimeout(silence); silence = setTimeout(() => rec.stop(), SILENCE_MS); };
  rec.onresult = (e) => {
    text = Array.from(e.results).map((r) => r[0].transcript).join(' ').trim();
    onInterim?.(text);
    arm();
  };
  rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') { failed = true; onError?.(e.error); } };
  rec.onend = () => {
    clearTimeout(silence);
    if (text && !sent) { sent = true; onFinal?.(text); } else if (!text && !failed) onError?.('no-speech');
    onEnd?.();
  };
  rec.onstart = arm;
  try { rec.start(); } catch (err) { onError?.(err.message); onEnd?.(); }
  return () => { clearTimeout(silence); try { rec.stop(); } catch { /* already stopped */ } };
}

// ponytail: RMS thresholds tuned by ear for a phone at arm's length; the first 300 ms measure the shop's noise
// floor and raise both thresholds above it, so counter chatter does not keep the mic open for 12 s.
const SPEECH_RMS = 0.03, QUIET_RMS = 0.018, CALIBRATE_MS = 300, MAX_MS = 12000, NO_SPEECH_MS = 6000;

function listenSarvam({ lang, onFinal, onError, onEnd, onState }) {
  let stopped = false, rec, stream, ctx, timer;
  const cleanup = () => {
    clearInterval(timer);
    stream?.getTracks().forEach((t) => t.stop());
    ctx?.close().catch(() => {});
  };
  const stop = () => { if (stopped) return; stopped = true; clearInterval(timer); if (rec?.state === 'recording') rec.stop(); else { cleanup(); onEnd?.(); } };

  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      onError?.(e.name === 'NotAllowedError' ? 'not-allowed' : e.message);
      stopped = true; onEnd?.(); return;
    }
    if (stopped) { cleanup(); onEnd?.(); return; }
    const chunks = [];
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      cleanup();
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      if (!heard || blob.size < 2000) { onError?.('no-speech'); onEnd?.(); return; }
      onState?.('thinking');
      try {
        const { transcript, language } = await api(`/api/stt?lang=${lang}`, { method: 'POST', raw: blob });
        if (transcript) onFinal?.(transcript, language); else onError?.('no-speech');
      } catch (e) { onError?.(`stt: ${e.message}`); }
      onEnd?.();
    };
    // silence detection: stop 1.5 s after the speaker goes quiet
    ctx = new AudioContext();
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    const t0 = Date.now();
    let heard = false, quietSince = 0, floorSum = 0, floorN = 0, speechAt = SPEECH_RMS, quietAt = QUIET_RMS;
    timer = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length);
      const now = Date.now();
      if (now - t0 < CALIBRATE_MS) { floorSum += rms; floorN++; return; }
      if (floorN) { const f = floorSum / floorN; speechAt = Math.max(SPEECH_RMS, f * 2.5); quietAt = Math.max(QUIET_RMS, f * 1.5); floorN = 0; }
      if (rms > speechAt) { heard = true; quietSince = 0; } else if (heard && rms < quietAt) quietSince ||= now;
      if ((heard && quietSince && now - quietSince > SILENCE_MS) || now - t0 > MAX_MS || (!heard && now - t0 > NO_SPEECH_MS)) stop();
    }, 100);
    rec.start();
  })();
  return stop;
}

let audioEl;
/** Speak the reply. Sarvam voice when available, browser voice otherwise or on any error. */
export async function speak(text, lang, engine) {
  if (!text) return;
  stopSpeaking();
  if (engine === 'sarvam') {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang }),
      });
      if (!res.ok) throw new Error(res.statusText);
      audioEl = new Audio(URL.createObjectURL(await res.blob()));
      await audioEl.play();
      return;
    } catch { /* fall through to the browser voice */ }
  }
  if (!canSpeak) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const v = speechSynthesis.getVoices().find((x) => x.lang?.replace('_', '-').toLowerCase() === lang.toLowerCase());
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (audioEl) { audioEl.pause(); URL.revokeObjectURL(audioEl.src); audioEl = null; }
  if (canSpeak) speechSynthesis.cancel();
}
