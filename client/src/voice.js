// Voice questions use the browser's own speech recognition and speech synthesis: no audio goes to our server.
const Rec = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);
export const canListen = () => !!Rec();
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

// Starts one recognition. onInterim(text) fires as words are recognised (live typing), onFinal(text) once the sentence is
// done, onEnd({ error, heard }) when it stops. Returns a stop function.
export function listen({ onStart, onInterim, onFinal, onEnd }) {
  const R = Rec(); const r = new R();
  r.lang = navigator.language || 'en-IN'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  let err = null; let heard = false;
  r.onstart = () => onStart?.();
  r.onresult = (e) => {
    let text = ''; let final = false;
    for (let i = e.resultIndex; i < e.results.length; i += 1) { text += e.results[i][0].transcript; if (e.results[i].isFinal) final = true; }
    heard = true;
    (final ? onFinal : onInterim)(text.trim());
  };
  r.onerror = (e) => { err = e.error || 'error'; };
  r.onend = () => onEnd({ error: err, heard });
  r.start();
  return () => r.stop();
}

export const voiceError = (code) => ({
  'not-allowed': 'Microphone is blocked. Allow it in the browser address bar, then try again.',
  'service-not-allowed': 'Microphone is blocked. Allow it in the browser address bar, then try again.',
  'audio-capture': 'No microphone found. Plug one in or check your system sound settings.',
  network: 'Voice needs an internet connection (the browser sends the audio to its speech service).',
  'language-not-supported': 'Your browser does not support voice in this language.',
}[code] || 'Could not hear that. Try again or type your question.');

export function speak(text) {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}
export const stopSpeaking = () => { if (canSpeak()) window.speechSynthesis.cancel(); };
