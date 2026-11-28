// Speech in/out. listen() is the one place to swap Web Speech for Sarvam AI later:
// keep the same callbacks (onInterim, onFinal, onError, onEnd) and the returned stop().
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canListen = !!SR;
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
const ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
const SILENCE_MS = 1500;

export function listen({ lang, onInterim, onFinal, onError, onEnd }) {
  if (!SR) { onError?.('not-supported'); onEnd?.(); return () => {}; }
  const rec = new SR();
  rec.lang = lang;
  rec.interimResults = true;
  // Chrome on Android repeats results in continuous mode; single-shot already stops on silence there.
  rec.continuous = !ANDROID;
  rec.maxAlternatives = 1;
  let text = '', silence, sent = false;
  const arm = () => { clearTimeout(silence); silence = setTimeout(() => rec.stop(), SILENCE_MS); };
  rec.onresult = (e) => {
    text = Array.from(e.results).map((r) => r[0].transcript).join(' ').trim();
    onInterim?.(text);
    arm();
  };
  rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') onError?.(e.error); };
  rec.onend = () => {
    clearTimeout(silence);
    if (text && !sent) { sent = true; onFinal?.(text); }
    onEnd?.();
  };
  rec.onstart = arm;
  try { rec.start(); } catch (err) { onError?.(err.message); onEnd?.(); }
  return () => { clearTimeout(silence); try { rec.stop(); } catch { /* already stopped */ } };
}

export function speak(text, lang) {
  if (!canSpeak || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const v = speechSynthesis.getVoices().find((x) => x.lang?.replace('_', '-').toLowerCase() === lang.toLowerCase());
  if (v) u.voice = v;
  u.rate = 1;
  speechSynthesis.speak(u);
}
