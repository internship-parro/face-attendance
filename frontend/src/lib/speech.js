const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
const MUTE_KEY = 'face_attendance_tts_muted';

let lastSpokenText = '';
let lastSpokenAt = 0;

export function isVoiceMuted() {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(MUTE_KEY) === 'true';
}

export function setVoiceMuted(muted) {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
  }
  if (muted && synth) {
    synth.cancel();
  }
}

export function speak(
  text,
  { interrupt = true, cooldownMs = 2500, rate = 1, pitch = 1 } = {}
) {
  if (isVoiceMuted()) return;
  if (!synth || !text || typeof SpeechSynthesisUtterance === 'undefined') {
    return;
  }

  const cleanText = text.trim();
  if (!cleanText) return;

  const now = Date.now();
  if (cleanText === lastSpokenText && now - lastSpokenAt < cooldownMs) {
    return;
  }

  lastSpokenText = cleanText;
  lastSpokenAt = now;

  if (interrupt) {
    synth.cancel();
  }

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = 'en-IN';
  utterance.rate = rate;
  utterance.pitch = pitch;

  const voices = synth.getVoices();
  const preferredVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));

  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }

  utterance.onerror = () => {};
  synth.speak(utterance);
}

export function stopSpeaking() {
  if (synth) {
    synth.cancel();
  }
}