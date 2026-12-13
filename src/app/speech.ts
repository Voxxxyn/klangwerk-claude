/**
 * Vorlesefunktion (Deutsch).
 *
 * Aufgenommene Sprecherstimmen liegen nicht vor (siehe ROADMAP.md). Daher wird
 * die Systemstimme (Web Speech API) verwendet. Auf dem iPad sind die deutschen
 * Stimmen (z. B. „Anna“) lokal installiert und funktionieren offline. Fehlt eine
 * deutsche Stimme, wird der Text als Untertitel angezeigt – er geht nie verloren.
 */
type CaptionFn = (text: string | null) => void;
let captionFn: CaptionFn = () => undefined;
let captionTimer: number | undefined;
let enabled = true;
let preferred: string | undefined;

export function setCaptionHandler(fn: CaptionFn) {
  captionFn = fn;
}
export function setSpeechEnabled(on: boolean) {
  enabled = on;
  if (!on) stopSpeaking();
}
export function setPreferredVoice(name?: string) {
  preferred = name;
}

export function germanVoices(): SpeechSynthesisVoice[] {
  if (!('speechSynthesis' in window)) return [];
  return speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('de'));
}

export function speechStatus(): { available: boolean; voices: number; local: number } {
  const v = germanVoices();
  return { available: 'speechSynthesis' in window && v.length > 0, voices: v.length, local: v.filter((x) => x.localService).length };
}

function pickVoice() {
  const v = germanVoices();
  return v.find((x) => x.name === preferred) ?? v.find((x) => x.localService && /anna|petra|helena|markus|yannick/i.test(x.name)) ?? v.find((x) => x.localService) ?? v[0];
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  captionFn(null);
}

/** Text vorlesen und gleichzeitig als Untertitel zeigen. */
export function say(text: string, opts: { rate?: number; force?: boolean } = {}) {
  clearTimeout(captionTimer);
  captionFn(text);
  const hide = () => {
    captionTimer = window.setTimeout(() => captionFn(null), 900);
  };
  if ((!enabled && !opts.force) || !('speechSynthesis' in window)) {
    captionTimer = window.setTimeout(() => captionFn(null), Math.max(2500, text.length * 70));
    return;
  }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  const v = pickVoice();
  if (v) u.voice = v;
  u.rate = opts.rate ?? 0.95;
  u.pitch = 1.05;
  u.onend = hide;
  u.onerror = () => {
    captionTimer = window.setTimeout(() => captionFn(null), Math.max(2500, text.length * 70));
  };
  speechSynthesis.speak(u);
}
