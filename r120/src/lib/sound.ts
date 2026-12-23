let ac: AudioContext | undefined;
export function beep(f = 880, d = 0.12) { try { ac ??= new AudioContext(); void ac.resume(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.connect(g).connect(ac.destination); g.gain.setValueAtTime(0.25, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d); o.start(); o.stop(ac.currentTime + d); } catch { /* no audio here */ } }
export const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* not supported */ } };
export function say(t: string, ar: boolean, urgent = false) { const y = window.speechSynthesis; if (!y || (y.speaking && !urgent)) return; if (urgent) y.cancel(); const u = new SpeechSynthesisUtterance(t), v = y.getVoices().find((x) => x.lang.startsWith(ar ? 'ar' : 'en') && x.localService); if (v) u.voice = v; u.lang = ar ? 'ar-SA' : 'en-US'; u.rate = 1.08; y.speak(u); }
export const hush = () => window.speechSynthesis?.cancel();
