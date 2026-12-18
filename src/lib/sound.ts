const SOUND_STORAGE_KEY = "doodle:soundEnabled";

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const saved = localStorage.getItem(SOUND_STORAGE_KEY);
  return saved === null ? true : saved === "true";
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = "sine",
  gainPeak = 0.12,
  delaySec = 0,
  endFreq?: number,
) {
  if (!isSoundEnabled()) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq),
      now + durationSec,
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export const sfx = {
  pop: () => playTone(520, 0.07, "triangle", 0.1, 0, 740),
  tick: () => playTone(760, 0.055, "triangle", 0.08, 0, 420),
  urgentTick: () => playTone(1120, 0.06, "square", 0.06),
  go: () => {
    playTone(523.25, 0.14, "triangle", 0.09, 0);
    playTone(659.25, 0.14, "triangle", 0.09, 0.045);
    playTone(783.99, 0.14, "triangle", 0.09, 0.09);
  },
  guessed: () => {
    playTone(523.25, 0.14, "triangle", 0.14, 0); // C5
    playTone(659.25, 0.14, "triangle", 0.14, 0.09); // E5
    playTone(783.99, 0.24, "triangle", 0.16, 0.18); // G5
  },
  skip: () => {
    playTone(360, 0.12, "sine", 0.1, 0, 220);
  },
  roundStart: () => {
    playTone(440, 0.1, "triangle", 0.1, 0);
    playTone(587.33, 0.16, "triangle", 0.12, 0.08);
  },
  gameOver: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => playTone(n, 0.22, "triangle", 0.13, i * 0.1));
  },
  wrong: () => {
    playTone(240, 0.12, "sawtooth", 0.08, 0, 175);
    playTone(170, 0.16, "sawtooth", 0.08, 0.09, 130);
  },
};