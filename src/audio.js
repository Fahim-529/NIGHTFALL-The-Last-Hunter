/* ============================================================================
 * NIGHTFALL: The Last Hunter — Web Audio API Procedural Sound Synthesizer
 * File: src/audio.js
 *
 * Generates all sound effects mathematically in real time using oscillators,
 * noise buffers, biquad filters, and gain envelopes — zero external audio files.
 * Press M at any time to mute or unmute.
 * ============================================================================ */

class AudioSystem {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.muted = false;
  }

  /**
   * Lazily initializes or resumes the AudioContext after user input,
   * complying with Chrome/Brave browser autoplay rules.
   */
  ensureContext() {
    if (this.muted) return false;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.65;
        this.masterGain.connect(this.ctx.destination);
        this._buildNoiseBuffer();
      } catch (e) {
        return false;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return !!this.ctx;
  }

  _buildNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.5;
    this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.65, this.ctx.currentTime);
    }
    return this.muted;
  }

  /**
   * Helper: plays filtered white noise burst.
   */
  _playNoise(duration, filterType, startFreq, endFreq, peakGain, delay = 0, q = 1.0) {
    if (!this.ensureContext() || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(30, startFreq), t0);
    if (endFreq !== startFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  /**
   * Helper: plays a shaped oscillator tone sweep.
   */
  _playTone(type, startFreq, endFreq, duration, peakGain, delay = 0) {
    if (!this.ensureContext()) return;
    const t0 = this.ctx.currentTime + delay;

    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), t0);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  /**
   * Heavy 12-gauge shotgun blast followed by pump-action rack.
   */
  playShotgun() {
    if (!this.ensureContext()) return;
    // Sub punch
    this._playTone('sine', 155, 34, 0.24, 0.65);
    // Mid body crack
    this._playTone('triangle', 260, 55, 0.14, 0.35);
    // Explosive gunpowder burst
    this._playNoise(0.32, 'lowpass', 3200, 260, 0.62, 0, 0.8);
    this._playNoise(0.09, 'highpass', 1400, 900, 0.28, 0, 1.2);

    // Pump-action rack 0.30s after shot (back-clack, forward-clack)
    this._playNoise(0.06, 'bandpass', 1800, 1200, 0.15, 0.30, 3.0);
    this._playNoise(0.07, 'bandpass', 1400, 2100, 0.17, 0.40, 3.0);
  }

  /**
   * Single shotgun shell slid into the tubular magazine.
   */
  playShellInsert() {
    if (!this.ensureContext()) return;
    this._playNoise(0.055, 'bandpass', 2100, 2800, 0.16, 0, 3.5);
    this._playTone('triangle', 520, 760, 0.045, 0.10, 0.015);
  }

  /**
   * Dry firing-pin click when magazine & reserve are empty.
   */
  playEmptyClick() {
    if (!this.ensureContext()) return;
    this._playTone('square', 1150, 420, 0.035, 0.18);
    this._playNoise(0.03, 'highpass', 2600, 2600, 0.14);
  }

  /**
   * Jungle footstep tailored to sneak, walk, or sprint.
   */
  playFootstep(mode) {
    if (!this.ensureContext()) return;
    if (mode === 'SNEAK') {
      this._playNoise(0.05, 'bandpass', 650, 420, 0.045, 0, 1.5);
    } else if (mode === 'SPRINT') {
      this._playTone('sine', 95, 42, 0.07, 0.14);
      this._playNoise(0.08, 'lowpass', 1100, 450, 0.12);
    } else {
      this._playTone('sine', 80, 38, 0.055, 0.08);
      this._playNoise(0.065, 'lowpass', 850, 380, 0.075);
    }
  }

  /**
   * Wet impact thud when shotgun pellets strike a zombie.
   */
  playZombieHit(isBrute = false) {
    if (!this.ensureContext()) return;
    const pitch = isBrute ? 95 : 135 + Math.random() * 35;
    this._playTone('triangle', pitch, 45, 0.09, 0.18);
    this._playNoise(0.07, 'bandpass', 900, 450, 0.14, 0, 1.6);
  }

  /**
   * Guttural groan when a zombie dies.
   */
  playZombieDeath(type) {
    if (!this.ensureContext()) return;
    if (type === 'BRUTE') {
      this._playTone('sawtooth', 95, 36, 0.42, 0.24);
      this._playNoise(0.32, 'lowpass', 500, 140, 0.22);
    } else {
      const base = type === 'RUNNER' ? 175 : 130;
      this._playTone('sawtooth', base, 52, 0.24, 0.15);
      this._playNoise(0.18, 'bandpass', 700, 260, 0.13, 0, 2.0);
    }
  }

  /**
   * Bush Ambusher lunging out of foliage with a vicious growl.
   */
  playAmbusherJump() {
    if (!this.ensureContext()) return;
    // Foliage rustle burst
    this._playNoise(0.22, 'bandpass', 1600, 650, 0.28, 0, 1.2);
    // Raspy feral snarl
    this._playTone('sawtooth', 190, 95, 0.28, 0.24, 0.03);
    this._playTone('square', 142, 78, 0.24, 0.12, 0.05);
  }

  /**
   * Screamer special ability: unmistakable, spine-chilling high-pitched shriek!
   */
  playScreamerScream() {
    if (!this.ensureContext()) return;
    const t0 = this.ctx.currentTime;
    const duration = 1.15;

    // Dual detuned sawtooth oscillators with rapid eerie vibrato
    const freqs = [590, 622];
    freqs.forEach((baseF, idx) => {
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(baseF * 0.72, t0);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.48, t0 + 0.22);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.12, t0 + duration);

      // Vibrato LFO
      lfo.frequency.value = 22 + idx * 5;
      lfoGain.gain.value = 34;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'bandpass';
      filter.frequency.value = 1450;
      filter.Q.value = 2.2;

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.24, t0 + 0.09);
      gain.gain.setValueAtTime(0.22, t0 + 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + duration + 0.04);
      lfo.stop(t0 + duration + 0.04);
    });

    // Breathy vocal distortion layer
    this._playNoise(1.05, 'bandpass', 1800, 1250, 0.25, 0.02, 2.8);
  }

  /**
   * Explosive barrel detonation: massive bass shockwave + fiery roar.
   */
  playExplosion() {
    if (!this.ensureContext()) return;
    this._playTone('sine', 130, 24, 0.65, 0.78);
    this._playTone('sawtooth', 92, 28, 0.45, 0.36);
    this._playNoise(0.75, 'lowpass', 2400, 140, 0.72, 0, 0.7);
    this._playNoise(0.28, 'bandpass', 1200, 420, 0.35, 0.05, 1.4);
  }

  /**
   * Brute smashing through a breakable fallen log.
   */
  playLogBreak() {
    if (!this.ensureContext()) return;
    this._playTone('triangle', 115, 42, 0.22, 0.34);
    this._playNoise(0.18, 'bandpass', 1100, 380, 0.32, 0, 1.8);
    this._playNoise(0.12, 'highpass', 1600, 900, 0.18, 0.06, 1.5);
  }

  /**
   * Hunter damaged by zombie attack or explosion.
   */
  playPlayerHurt() {
    if (!this.ensureContext()) return;
    this._playTone('sawtooth', 180, 62, 0.22, 0.34);
    this._playNoise(0.16, 'lowpass', 950, 260, 0.26);
  }

  /**
   * Pickup collected (ammo or medkit).
   */
  playPickup(type) {
    if (!this.ensureContext()) return;
    if (type === 'AMMO') {
      this._playNoise(0.06, 'bandpass', 2200, 3000, 0.18, 0, 3.0);
      this._playTone('triangle', 440, 660, 0.09, 0.18, 0.03);
    } else {
      this._playTone('sine', 523.25, 659.25, 0.14, 0.20, 0);
      this._playTone('sine', 659.25, 783.99, 0.18, 0.20, 0.09);
    }
  }

  /**
   * Atmospheric dread tone when a new wave begins.
   */
  playWaveStart() {
    if (!this.ensureContext()) return;
    this._playTone('sawtooth', 110, 82.4, 0.65, 0.14, 0);
    this._playTone('sine', 220, 164.8, 0.70, 0.16, 0.04);
  }
}

window.AudioSystem = AudioSystem;
