/**
 * Pure Web Audio API ambient sound synthesizer & completion chime for Study Focus Mode.
 * Zero external audio files or network fetches required.
 */

export type AmbientSoundType = 'off' | 'rain' | 'brown' | 'cafe';

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private currentType: AmbientSoundType = 'off';
  private volume = 0.45;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private clearActiveNodes() {
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
      } catch {
        // Ignore already stopped sources
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.activeNodes = [];
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Ignore
      }
      this.masterGain = null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, kind: 'pink' | 'brown'): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4; // 4s seamless loop
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (kind === 'brown') {
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = lastOut * 2.8;
        }
      } else {
        // Paul Kellet pink noise filter
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
          b6 = white * 0.115926;
        }
      }
    }
    return buffer;
  }

  public setSound(type: AmbientSoundType, nextVolume?: number) {
    if (typeof nextVolume === 'number') {
      this.volume = Math.min(1, Math.max(0, nextVolume));
    }

    if (type === 'off') {
      this.stop();
      return;
    }

    if (this.currentType === type && this.masterGain && this.ctx) {
      this.setVolume(this.volume);
      return;
    }

    this.clearActiveNodes();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(
      Math.max(0.0001, this.volume * 0.45),
      ctx.currentTime + 0.35
    );
    master.connect(ctx.destination);
    this.masterGain = master;

    if (type === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'pink');
      src.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 320;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;

      // Subtle slow rainfall swell
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.12;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(master);

      src.start();
      lfo.start();
      this.activeNodes = [src, hp, lp, lfo, lfoGain];
    } else if (type === 'brown') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'brown');
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;

      src.connect(lp);
      lp.connect(master);
      src.start();
      this.activeNodes = [src, lp];
    } else if (type === 'cafe') {
      // Layer 1: Warm room murmur (filtered brown)
      const murmur = ctx.createBufferSource();
      murmur.buffer = this.createNoiseBuffer(ctx, 'brown');
      murmur.loop = true;

      const murmurFilter = ctx.createBiquadFilter();
      murmurFilter.type = 'bandpass';
      murmurFilter.frequency.value = 260;
      murmurFilter.Q.value = 0.7;

      const murmurGain = ctx.createGain();
      murmurGain.gain.value = 0.85;

      // Layer 2: Soft distant ambience (bandpassed pink with gentle modulation)
      const chatter = ctx.createBufferSource();
      chatter.buffer = this.createNoiseBuffer(ctx, 'pink');
      chatter.loop = true;

      const chatterFilter = ctx.createBiquadFilter();
      chatterFilter.type = 'bandpass';
      chatterFilter.frequency.value = 780;
      chatterFilter.Q.value = 1.2;

      const chatterGain = ctx.createGain();
      chatterGain.gain.value = 0.32;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.18;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.08;
      lfo.connect(lfoDepth);
      lfoDepth.connect(chatterGain.gain);

      murmur.connect(murmurFilter);
      murmurFilter.connect(murmurGain);
      murmurGain.connect(master);

      chatter.connect(chatterFilter);
      chatterFilter.connect(chatterGain);
      chatterGain.connect(master);

      murmur.start();
      chatter.start();
      lfo.start();
      this.activeNodes = [
        murmur,
        murmurFilter,
        murmurGain,
        chatter,
        chatterFilter,
        chatterGain,
        lfo,
        lfoDepth,
      ];
    }

    this.currentType = type;
  }

  public setVolume(nextVolume: number) {
    this.volume = Math.min(1, Math.max(0, nextVolume));
    if (this.masterGain && this.ctx) {
      const target = Math.max(0.0001, this.volume * 0.45);
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(target, this.ctx.currentTime + 0.12);
    }
  }

  public stop() {
    this.clearActiveNodes();
    this.currentType = 'off';
  }
}

export const ambientAudio = new AmbientSoundEngine();

/**
 * Play a gentle 2-note chime via Web Audio API when Pomodoro timer completes.
 */
export function playSoftBellChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft harmonic chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.075, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  } catch {
    // Ignore audio context restrictions
  }
}
