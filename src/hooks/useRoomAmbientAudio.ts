import { useCallback, useEffect, useRef, useState } from 'react';

interface AmbientAudioNodes {
  ctx: AudioContext;
  masterGain: GainNode;
  staticSource: AudioBufferSourceNode;
  chatterSource: AudioBufferSourceNode;
  staticFilter: BiquadFilterNode;
  chatterFilter: BiquadFilterNode;
  chatterGain: GainNode;
  lfoOsc: OscillatorNode;
}

export interface UseRoomAmbientAudioReturn {
  isPlaying: boolean;
  isMuted: boolean;
  startAudio: () => void;
  stopAudio: () => void;
  toggleMute: () => void;
  setMuted: (muted: boolean) => void;
  playJoinBlip: () => void;
}

const DEFAULT_MASTER_VOLUME = 0.9;

function createPinkNoiseBuffer(ctx: AudioContext, durationSeconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSeconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.22;
    b6 = white * 0.115926;
    // Normalized pink + subtle white noise floor for audible VoIP line static
    data[i] = Math.max(-0.95, Math.min(0.95, pink * 0.85 + white * 0.09));
  }

  return buffer;
}

export function useRoomAmbientAudio(): UseRoomAmbientAudioReturn {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMutedState] = useState(false);

  const nodesRef = useRef<AmbientAudioNodes | null>(null);
  const isMutedRef = useRef(false);
  const stoppedRef = useRef(false);
  const chatterTimeoutRef = useRef<number | null>(null);
  const closeTimeoutRef = useRef<number | null>(null);
  const unlockCleanupRef = useRef<(() => void) | null>(null);

  const clearChatterLoop = () => {
    if (chatterTimeoutRef.current !== null) {
      window.clearTimeout(chatterTimeoutRef.current);
      chatterTimeoutRef.current = null;
    }
  };

  const clearUnlockListeners = () => {
    if (unlockCleanupRef.current) {
      unlockCleanupRef.current();
      unlockCleanupRef.current = null;
    }
  };

  const scheduleChatterCadence = useCallback(() => {
    clearChatterLoop();
    const nodes = nodesRef.current;
    if (!nodes || stoppedRef.current) return;

    const { ctx, chatterFilter, chatterGain } = nodes;

    let phraseSyllablesRemaining = 4;

    const tick = () => {
      if (stoppedRef.current || !nodesRef.current) return;

      const now = ctx.currentTime;

      if (phraseSyllablesRemaining <= 0) {
        // Brief natural pause between speaking phrases (350ms - 820ms) so chatter continues across 8s
        chatterGain.gain.setTargetAtTime(0.015, now, 0.05);
        phraseSyllablesRemaining = 4 + Math.floor(Math.random() * 5);
        const pauseMs = 350 + Math.random() * 470;
        chatterTimeoutRef.current = window.setTimeout(tick, pauseMs);
        return;
      }

      phraseSyllablesRemaining -= 1;

      // Vocal formant modulation between 300Hz and 900Hz
      const formantHz = 310 + Math.random() * 570;
      const syllablePeak = 0.28 + Math.random() * 0.2;
      const syllableDurationSec = 0.13 + Math.random() * 0.17;

      chatterFilter.frequency.setTargetAtTime(formantHz, now, 0.03);
      chatterGain.gain.cancelScheduledValues(now);
      chatterGain.gain.setValueAtTime(Math.max(0.015, chatterGain.gain.value), now);
      chatterGain.gain.linearRampToValueAtTime(syllablePeak, now + 0.035);
      chatterGain.gain.setTargetAtTime(0.025, now + syllableDurationSec * 0.65, 0.04);

      const nextDelayMs = syllableDurationSec * 1000 + (25 + Math.random() * 75);
      chatterTimeoutRef.current = window.setTimeout(tick, nextDelayMs);
    };

    // Start vocal murmur right after handshake
    chatterTimeoutRef.current = window.setTimeout(tick, 260);
  }, []);

  const triggerHandshakeTone = (ctx: AudioContext, masterGain: GainNode) => {
    const now = ctx.currentTime;

    // 1. Audible digital line handshake chirp (0.04s - 0.30s)
    const carrier = ctx.createOscillator();
    const carrierGain = ctx.createGain();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(1480, now + 0.04);
    carrier.frequency.setValueAtTime(1920, now + 0.12);
    carrierGain.gain.setValueAtTime(0.0001, now);
    carrierGain.gain.linearRampToValueAtTime(0.09, now + 0.05);
    carrierGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    carrier.connect(carrierGain);
    carrierGain.connect(masterGain);
    carrier.start(now + 0.04);
    carrier.stop(now + 0.32);

    // 2. Crisp two-note conferencing connection chime within the first 1.5s
    const notes = [
      { freq: 523.25, start: 0.22, duration: 0.45, gain: 0.16 },
      { freq: 659.25, start: 0.44, duration: 0.92, gain: 0.14 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, now + note.start);
      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.linearRampToValueAtTime(note.gain, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.03);
    }
  };

  const stopAudio = useCallback(() => {
    stoppedRef.current = true;
    clearChatterLoop();
    clearUnlockListeners();
    setIsPlaying(false);

    const nodes = nodesRef.current;
    if (!nodes) return;
    nodesRef.current = null;

    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }

    const { ctx, masterGain, staticSource, chatterSource, lfoOsc } = nodes;
    try {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(0, now + 0.04);
    } catch {
      // Ignore audio param errors during teardown
    }

    closeTimeoutRef.current = window.setTimeout(() => {
      try {
        staticSource.stop();
      } catch {
        // Ignore already stopped
      }
      try {
        chatterSource.stop();
      } catch {
        // Ignore already stopped
      }
      try {
        lfoOsc.stop();
      } catch {
        // Ignore already stopped
      }
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
      closeTimeoutRef.current = null;
    }, 55);
  }, []);

  const startAudio = useCallback(() => {
    if (nodesRef.current) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    stoppedRef.current = false;

    const ctx = new AudioCtx();

    // Anti-clipping compressor -> masterGain -> speakers/headphones
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-10, ctx.currentTime);
    compressor.knee.setValueAtTime(12, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.005, ctx.currentTime);
    compressor.release.setValueAtTime(0.15, ctx.currentTime);

    const masterGain = ctx.createGain();
    const now = ctx.currentTime;
    const targetMaster = isMutedRef.current ? 0 : DEFAULT_MASTER_VOLUME;
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(targetMaster, now + 0.1);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Track 1: Connection Static & Line Handshake (bandpass 800Hz-2200Hz)
    const staticBuffer = createPinkNoiseBuffer(ctx, 3.0);
    const staticSource = ctx.createBufferSource();
    staticSource.buffer = staticBuffer;
    staticSource.loop = true;

    const staticFilter = ctx.createBiquadFilter();
    staticFilter.type = 'bandpass';
    staticFilter.frequency.setValueAtTime(1400, now);
    staticFilter.Q.setValueAtTime(1.0, now);

    // Subtle slow drift on static bandpass center frequency (1000Hz - 1800Hz)
    const lfoOsc = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfoOsc.type = 'sine';
    lfoOsc.frequency.setValueAtTime(0.32, now);
    lfoGain.gain.setValueAtTime(420, now);
    lfoOsc.connect(lfoGain);
    lfoGain.connect(staticFilter.frequency);

    const staticGain = ctx.createGain();
    staticGain.gain.setValueAtTime(0.24, now);

    staticSource.connect(staticFilter);
    staticFilter.connect(staticGain);
    staticGain.connect(compressor);

    // Track 2: Simulated Room Chatter / Muffled Mic Murmur (300Hz-900Hz formants)
    const chatterBuffer = createPinkNoiseBuffer(ctx, 2.5);
    const chatterSource = ctx.createBufferSource();
    chatterSource.buffer = chatterBuffer;
    chatterSource.loop = true;

    const chatterFilter = ctx.createBiquadFilter();
    chatterFilter.type = 'bandpass';
    chatterFilter.frequency.setValueAtTime(520, now);
    chatterFilter.Q.setValueAtTime(2.4, now);

    const chatterWarmthLowpass = ctx.createBiquadFilter();
    chatterWarmthLowpass.type = 'lowpass';
    chatterWarmthLowpass.frequency.setValueAtTime(1200, now);

    const chatterGain = ctx.createGain();
    chatterGain.gain.setValueAtTime(0.02, now);

    chatterSource.connect(chatterFilter);
    chatterFilter.connect(chatterWarmthLowpass);
    chatterWarmthLowpass.connect(chatterGain);
    chatterGain.connect(compressor);

    staticSource.start(now);
    chatterSource.start(now);
    lfoOsc.start(now);

    nodesRef.current = {
      ctx,
      masterGain,
      staticSource,
      chatterSource,
      staticFilter,
      chatterFilter,
      chatterGain,
      lfoOsc,
    };

    setIsPlaying(true);

    const beginPlayback = () => {
      if (stoppedRef.current || !nodesRef.current) return;
      triggerHandshakeTone(ctx, masterGain);
      scheduleChatterCadence();
    };

    if (ctx.state === 'suspended') {
      void ctx.resume().then(beginPlayback).catch(() => {
        // Fallback: resume on next user pointer/key interaction if autoplay was blocked
      });

      const handleUnlock = () => {
        if (stoppedRef.current || !nodesRef.current) return;
        if (nodesRef.current.ctx.state === 'suspended') {
          void nodesRef.current.ctx.resume().then(() => {
            clearUnlockListeners();
            beginPlayback();
          });
        } else {
          clearUnlockListeners();
        }
      };

      window.addEventListener('pointerdown', handleUnlock, { passive: true });
      window.addEventListener('keydown', handleUnlock, { passive: true });
      unlockCleanupRef.current = () => {
        window.removeEventListener('pointerdown', handleUnlock);
        window.removeEventListener('keydown', handleUnlock);
      };
    } else {
      beginPlayback();
    }
  }, [scheduleChatterCadence]);

  const setMuted = useCallback((muted: boolean) => {
    isMutedRef.current = muted;
    setIsMutedState(muted);
    const nodes = nodesRef.current;
    if (!nodes || stoppedRef.current) return;
    try {
      const now = nodes.ctx.currentTime;
      nodes.masterGain.gain.cancelScheduledValues(now);
      nodes.masterGain.gain.setTargetAtTime(muted ? 0 : DEFAULT_MASTER_VOLUME, now, 0.03);
    } catch {
      // Ignore audio param errors
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted(!isMutedRef.current);
  }, [setMuted]);

  const playJoinBlip = useCallback(() => {
    const nodes = nodesRef.current;
    if (!nodes || stoppedRef.current || isMutedRef.current) return;
    const { ctx, masterGain } = nodes;
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.setValueAtTime(880, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  return {
    isPlaying,
    isMuted,
    startAudio,
    stopAudio,
    toggleMute,
    setMuted,
    playJoinBlip,
  };
}
