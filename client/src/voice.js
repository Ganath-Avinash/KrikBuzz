// Voice questions use the browser's own speech recognition and speech synthesis: no audio goes to our server.
const Rec = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);
export const canListen = () => !!Rec();
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

// Starts one recognition. Calls onText(final transcript), onEnd(errorCode|null). Returns a stop function.
export function listen({ onText, onEnd }) {
  const R = Rec(); const r = new R();
  r.lang = navigator.language || 'en-IN'; r.interimResults = false; r.maxAlternatives = 1;
  let err = null;
  r.onresult = (e) => onText(e.results[0][0].transcript);
  r.onerror = (e) => { err = e.error || 'error'; };
  r.onend = () => onEnd(err);
  r.start();
  return () => r.stop();
}

export function speak(text) {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}
export const stopSpeaking = () => { if (canSpeak()) window.speechSynthesis.cancel(); };
