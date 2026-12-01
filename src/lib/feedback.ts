/** iOS Safari has no Vibration API — feature-detect and fail silently. */
export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // ignore — vibration is a nice-to-have, never block the flow on it
  }
}

/** Short confirmation beep via Web Audio. No-op when muted or unsupported. */
export function playBeep(muted: boolean): void {
  if (muted) return;
  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextCtor) return;
    const ctx = new AudioContextCtor();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.frequency.value = 880;
    gain.gain.value = 0.2;
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.12);
    oscillator.onended = () => {
      void ctx.close();
    };
  } catch {
    // ignore — e.g. no AudioContext or autoplay restrictions
  }
}
