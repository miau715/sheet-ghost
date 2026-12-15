// A short two-note chime for new notifications, made with the Web Audio API (no sound file).
// Browsers only allow sound after the page has been used (a click or key press), so the first
// notifications after opening the page may stay silent.
let context = null;

export function playChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    context = context || new Ctx();
    if (context.state === 'suspended') context.resume().catch(() => {});
    const start = context.currentTime;
    [[880, 0], [1320, 0.09]].forEach(([freq, delay]) => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, start + delay);
      gain.gain.linearRampToValueAtTime(0.12, start + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + delay + 0.25);
      osc.connect(gain).connect(context.destination);
      osc.start(start + delay);
      osc.stop(start + delay + 0.3);
    });
  } catch { /* no audio */ }
}
