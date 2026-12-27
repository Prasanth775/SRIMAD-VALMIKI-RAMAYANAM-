"use client";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }

  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay resume errors if blocked
    });
  }

  return sharedAudioCtx;
}

/**
 * Synthesizes a soft, warm, natural paper-rustling sound (~950ms) using
 * the browser's built-in Web Audio API. Must be called from a user gesture.
 */
export function playPaperTurnSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const durationSec = 0.95;
    const sampleRate = ctx.sampleRate;
    const frameCount = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);

    // Generate soft pink-ish noise for natural paper fiber texture
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < frameCount; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.08) * 0.55;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    // Bandpass filter sweeps gently like a turning paper sheet
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    const now = ctx.currentTime;
    bandpass.frequency.setValueAtTime(950, now);
    bandpass.frequency.exponentialRampToValueAtTime(1650, now + 0.42);
    bandpass.frequency.exponentialRampToValueAtTime(800, now + durationSec);
    bandpass.Q.setValueAtTime(0.85, now);

    // Warm lowpass to remove any harsh high-frequency hiss
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(2400, now);

    // Gentle volume envelope synchronized with 1000ms page turn
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.085, now + 0.14);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.46);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    source.connect(bandpass);
    bandpass.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(ctx.destination);

    source.start(now);
    source.stop(now + durationSec);
  } catch {
    // Gracefully ignore audio errors in restricted environments
  }
}
