// Web Audio API based notification sound synthesizer
// Does not depend on external mp3 files, ensuring 100% reliable zero-latency playback

let audioCtx: AudioContext | null = null;
let soundEnabled = true;

// Initialize or resume AudioContext after user gesture
export function initAudio(): AudioContext | null {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch (e) {
    return null;
  }
}

// Unlock audio on first user interaction
if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    initAudio();
    window.removeEventListener('click', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
    window.removeEventListener('touchstart', unlockAudio);
  };
  window.addEventListener('click', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });
  window.addEventListener('touchstart', unlockAudio, { once: true });
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const stored = localStorage.getItem('magistr_notification_sound_enabled');
  if (stored !== null) {
    return stored === 'true';
  }
  return true;
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
  if (typeof window !== 'undefined') {
    localStorage.setItem('magistr_notification_sound_enabled', String(enabled));
  }
}

/**
 * Play a clear, pleasant two-tone chime for notifications
 * @param type Optional sound style: 'alert' | 'success' | 'reminder'
 */
export function playNotificationSound(type: 'alert' | 'success' | 'reminder' = 'alert'): void {
  if (!isSoundEnabled()) return;

  try {
    const ctx = initAudio();
    if (!ctx) return;

    const now = ctx.currentTime;
    
    // Create master gain
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.25, now);
    masterGain.connect(ctx.destination);

    if (type === 'success') {
      // Pleasant rising major triad: C6 (1046Hz) -> E6 (1318Hz) -> G6 (1568Hz)
      const notes = [1046.5, 1318.5, 1567.98];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);

        noteGain.gain.setValueAtTime(0, now + idx * 0.08);
        noteGain.gain.linearRampToValueAtTime(0.3, now + idx * 0.08 + 0.02);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.35);

        osc.connect(noteGain);
        noteGain.connect(masterGain);

        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.36);
      });
    } else if (type === 'reminder') {
      // Urgent soft double pulse: 784Hz -> 784Hz
      [0, 0.14].forEach((delay) => {
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(783.99, now + delay);

        noteGain.gain.setValueAtTime(0, now + delay);
        noteGain.gain.linearRampToValueAtTime(0.35, now + delay + 0.015);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.16);

        osc.connect(noteGain);
        noteGain.connect(masterGain);

        osc.start(now + delay);
        osc.stop(now + delay + 0.17);
      });
    } else {
      // Default modern app notification chime: 587.33Hz (D5) -> 880Hz (A5)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      const gain2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now);
      gain1.gain.setValueAtTime(0, now);
      gain1.gain.linearRampToValueAtTime(0.3, now + 0.02);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc1.connect(gain1);
      gain1.connect(masterGain);

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880, now + 0.09);
      gain2.gain.setValueAtTime(0, now + 0.09);
      gain2.gain.linearRampToValueAtTime(0.35, now + 0.11);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc2.connect(gain2);
      gain2.connect(masterGain);

      osc1.start(now);
      osc1.stop(now + 0.29);
      osc2.start(now + 0.09);
      osc2.stop(now + 0.46);
    }
  } catch (err) {
    // Non-critical audio error, fail silently
    console.warn("Could not play notification sound:", err);
  }
}
