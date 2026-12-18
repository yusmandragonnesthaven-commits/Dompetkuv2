export type SoundKind = 'tap' | 'cash' | 'delete' | 'restore' | 'error';

let audioCtx: AudioContext | null = null;
let soundEnabled = true;

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peak = 0.08
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSound(kind: SoundKind): void {
  if (!soundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  try {
    switch (kind) {
      case 'tap':
        tone(ctx, 540, 0, 0.045, 'sine', 0.035);
        break;
      case 'cash':
        tone(ctx, 784, 0, 0.09, 'triangle', 0.07);
        tone(ctx, 1046.5, 0.07, 0.16, 'triangle', 0.08);
        break;
      case 'delete':
        tone(ctx, 360, 0, 0.08, 'sine', 0.06);
        tone(ctx, 250, 0.06, 0.12, 'sine', 0.05);
        break;
      case 'restore':
        tone(ctx, 523.25, 0, 0.08, 'sine', 0.06);
        tone(ctx, 659.25, 0.06, 0.12, 'sine', 0.07);
        break;
      case 'error':
        tone(ctx, 210, 0, 0.11, 'sawtooth', 0.04);
        tone(ctx, 175, 0.09, 0.14, 'sawtooth', 0.04);
        break;
    }
  } catch {
    // Ignore audio errors on restricted devices
  }
}
