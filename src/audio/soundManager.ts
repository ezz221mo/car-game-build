/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { VehicleDesignId } from '../game/vehicles';

export interface AudioSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  engineVolume: number; // 0..1
  isMuted: boolean;
}

interface EngineProfile {
  /** Fundamental frequency bounds (Hz) */
  idleHz: number;
  redlineHz: number;
  /** Harmonic Fourier amplitudes [1st..8th harmonic] -> creates genuine cylinder/firing timbre */
  harmonics: number[];
  /** Secondary bank / sub-order oscillator ratio relative to fundamental */
  subRatio: number;
  subGain: number;
  subWave: OscillatorType;
  /** Nonlinear cylinder bite / exhaust warmth */
  drive: number;
  /** Exhaust lowpass & intake resonance formant characteristics */
  filterBaseHz: number;
  filterSpanHz: number;
  filterQ: number;
  /** Gear count & RPM curve character */
  gears: number;
  /** Passive turbocharger / hybrid induction whine level even before nitrous boost */
  inductionGain: number;
  inductionBaseHz: number;
  /** Exhaust loudness trim to stay comfortable on Android speakers */
  gainTrim: number;
}

const ENGINE_PROFILES: Record<VehicleDesignId, EngineProfile> = {
  race_41: {
    // Punchy naturally aspirated Inline-4 Sport Coupe
    idleHz: 52,
    redlineHz: 176,
    harmonics: [1.0, 0.62, 0.34, 0.18, 0.08],
    subRatio: 0.5,
    subGain: 0.38,
    subWave: 'triangle',
    drive: 1.4,
    filterBaseHz: 340,
    filterSpanHz: 760,
    filterQ: 1.8,
    gears: 5,
    inductionGain: 0,
    inductionBaseHz: 520,
    gainTrim: 0.96,
  },
  turbo_99: {
    // Buzzy Rally Turbo I4 with distinct compressor spool whistle
    idleHz: 56,
    redlineHz: 192,
    harmonics: [0.92, 0.78, 0.42, 0.32, 0.16, 0.09],
    subRatio: 0.5,
    subGain: 0.32,
    subWave: 'sine',
    drive: 2.1,
    filterBaseHz: 380,
    filterSpanHz: 940,
    filterQ: 2.7,
    gears: 5,
    inductionGain: 0.016,
    inductionBaseHz: 780,
    gainTrim: 0.94,
  },
  falcon_x: {
    // Silky Touring Inline-6 (prominent 3rd harmonic purr)
    idleHz: 58,
    redlineHz: 198,
    harmonics: [0.85, 0.36, 0.88, 0.24, 0.32, 0.14],
    subRatio: 1.5,
    subGain: 0.24,
    subWave: 'sine',
    drive: 1.5,
    filterBaseHz: 420,
    filterSpanHz: 980,
    filterQ: 2.2,
    gears: 6,
    inductionGain: 0.004,
    inductionBaseHz: 600,
    gainTrim: 0.94,
  },
  velocity_r: {
    // Throaty GT Endurance V6 with brassy midrange bite
    idleHz: 54,
    redlineHz: 204,
    harmonics: [0.88, 0.52, 0.74, 0.46, 0.22, 0.16],
    subRatio: 0.75,
    subGain: 0.36,
    subWave: 'triangle',
    drive: 2.4,
    filterBaseHz: 410,
    filterSpanHz: 1020,
    filterQ: 3.1,
    gears: 6,
    inductionGain: 0.006,
    inductionBaseHz: 640,
    gainTrim: 0.92,
  },
  nitro_v8: {
    // Heavy Cross-Plane Muscle V8 + Supercharger whine
    idleHz: 42,
    redlineHz: 158,
    harmonics: [1.0, 0.76, 0.48, 0.64, 0.38, 0.22, 0.14],
    subRatio: 0.5,
    subGain: 0.62,
    subWave: 'sawtooth',
    drive: 3.6,
    filterBaseHz: 260,
    filterSpanHz: 680,
    filterQ: 2.4,
    gears: 5,
    inductionGain: 0.015,
    inductionBaseHz: 920,
    gainTrim: 0.96,
  },
  apex_07: {
    // Razor-sharp Italian Flat-Plane V8 exotic scream
    idleHz: 64,
    redlineHz: 238,
    harmonics: [0.68, 0.94, 0.54, 0.82, 0.42, 0.52, 0.22],
    subRatio: 1.004,
    subGain: 0.28,
    subWave: 'sawtooth',
    drive: 2.6,
    filterBaseHz: 480,
    filterSpanHz: 1240,
    filterQ: 3.4,
    gears: 6,
    inductionGain: 0.008,
    inductionBaseHz: 760,
    gainTrim: 0.88,
  },
  storm_gt: {
    // Mechanical Flat-6 Boxer rasp (dual-bank slight detune)
    idleHz: 55,
    redlineHz: 214,
    harmonics: [0.84, 0.58, 0.78, 0.36, 0.54, 0.28],
    subRatio: 1.506,
    subGain: 0.31,
    subWave: 'sawtooth',
    drive: 2.8,
    filterBaseHz: 400,
    filterSpanHz: 1060,
    filterQ: 3.2,
    gears: 6,
    inductionGain: 0.008,
    inductionBaseHz: 700,
    gainTrim: 0.9,
  },
  phantom_rs: {
    // Dark Stealth Twin-Turbo V8 (low menacing rumble + dual turbine hiss)
    idleHz: 46,
    redlineHz: 184,
    harmonics: [0.96, 0.64, 0.4, 0.56, 0.34, 0.18],
    subRatio: 0.5,
    subGain: 0.52,
    subWave: 'triangle',
    drive: 2.9,
    filterBaseHz: 300,
    filterSpanHz: 840,
    filterQ: 2.9,
    gears: 6,
    inductionGain: 0.022,
    inductionBaseHz: 1040,
    gainTrim: 0.92,
  },
  titan_r: {
    // Aggressive GT3 V10 (strong 5th-order harmonic howl)
    idleHz: 60,
    redlineHz: 226,
    harmonics: [0.74, 0.42, 0.58, 0.28, 0.94, 0.38, 0.46],
    subRatio: 1.25,
    subGain: 0.26,
    subWave: 'triangle',
    drive: 2.7,
    filterBaseHz: 450,
    filterSpanHz: 1180,
    filterQ: 3.6,
    gears: 6,
    inductionGain: 0.006,
    inductionBaseHz: 820,
    gainTrim: 0.88,
  },
  vortex_12: {
    // Singing Naturally Aspirated V12 Hypercar
    idleHz: 68,
    redlineHz: 256,
    harmonics: [0.65, 0.82, 0.88, 0.44, 0.68, 0.58, 0.3],
    subRatio: 2.0,
    subGain: 0.22,
    subWave: 'sine',
    drive: 2.2,
    filterBaseHz: 520,
    filterSpanHz: 1380,
    filterQ: 3.0,
    gears: 7,
    inductionGain: 0.01,
    inductionBaseHz: 940,
    gainTrim: 0.85,
  },
  blaze_f1: {
    // High-RPM Formula Open-Wheel Hybrid screamer (7 quick gears)
    idleHz: 78,
    redlineHz: 292,
    harmonics: [0.58, 0.86, 0.72, 0.9, 0.52, 0.64, 0.42, 0.26],
    subRatio: 1.5,
    subGain: 0.25,
    subWave: 'sawtooth',
    drive: 2.5,
    filterBaseHz: 600,
    filterSpanHz: 1520,
    filterQ: 3.8,
    gears: 7,
    inductionGain: 0.02,
    inductionBaseHz: 1180,
    gainTrim: 0.82,
  },
  thunder_x: {
    // LMP Prototype Hybrid (deep endurance growl + futuristic MGU turbine sweep)
    idleHz: 52,
    redlineHz: 218,
    harmonics: [0.9, 0.68, 0.56, 0.78, 0.46, 0.34, 0.22],
    subRatio: 0.5,
    subGain: 0.44,
    subWave: 'sawtooth',
    drive: 2.6,
    filterBaseHz: 390,
    filterSpanHz: 1160,
    filterQ: 3.1,
    gears: 7,
    inductionGain: 0.026,
    inductionBaseHz: 1280,
    gainTrim: 0.88,
  },
};

function createDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const k = Math.max(0.5, amount);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return curve;
}

class SoundManager {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineBusGain: GainNode | null = null;

  private isMuted: boolean = false;
  private masterVolume: number = 0.85;
  private sfxVolume: number = 0.9;
  private engineVolume: number = 0.68;

  // Multi-layer per-vehicle racing engine nodes
  private activeEngineVehicleId: VehicleDesignId | null = null;
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineShaper: WaveShaperNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineMixGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private lastGear: number = 1;
  private smoothedRpmHz: number = 60;

  // Tire scrub noise nodes (steering friction & braking)
  private scrubSource: AudioBufferSourceNode | null = null;
  private scrubFilter: BiquadFilterNode | null = null;
  private scrubGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.engineBusGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.engineBusGain.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.syncBusVolumes();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private buildVehiclePeriodicWave(ctx: AudioContext, profile: EngineProfile): PeriodicWave {
    const n = profile.harmonics.length + 1;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    real[0] = 0;
    imag[0] = 0;
    for (let i = 0; i < profile.harmonics.length; i++) {
      // Blend sine & cosine components slightly for asymmetric piston combustion warmth
      imag[i + 1] = profile.harmonics[i];
      real[i + 1] = profile.harmonics[i] * (i % 2 === 0 ? 0.14 : -0.1);
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  private syncBusVolumes() {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.engineBusGain) {
      return;
    }
    const t = this.ctx.currentTime;
    const effectiveMaster = this.isMuted ? 0 : this.masterVolume;
    this.masterGain.gain.setTargetAtTime(effectiveMaster, t, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, t, 0.03);
    this.engineBusGain.gain.setTargetAtTime(this.engineVolume, t, 0.03);
  }

  public unlock() {
    this.ensureContext();
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    this.syncBusVolumes();
    if (muted) {
      this.stopEngine();
      this.stopBrake();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  public setMasterVolume(val: number) {
    this.masterVolume = Math.max(0, Math.min(1, val));
    this.syncBusVolumes();
  }

  public setSfxVolume(val: number) {
    this.sfxVolume = Math.max(0, Math.min(1, val));
    this.syncBusVolumes();
  }

  public setEngineVolume(val: number) {
    this.engineVolume = Math.max(0, Math.min(1, val));
    this.syncBusVolumes();
  }

  public getSettings(): AudioSettings {
    return {
      masterVolume: this.masterVolume,
      sfxVolume: this.sfxVolume,
      engineVolume: this.engineVolume,
      isMuted: this.isMuted,
    };
  }

  public playClick() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(780, t + 0.045);

      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.055);
    } catch {
      // Ignore
    }
  }

  /**
   * Vehicle-specific starter ignition + crisp exhaust flare when starting a race.
   */
  public playEngineStart(vehicleId: VehicleDesignId = 'race_41') {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.engineBusGain) return;

    const profile = ENGINE_PROFILES[vehicleId] || ENGINE_PROFILES.race_41;
    try {
      const t = ctx.currentTime;
      const wave = this.buildVehiclePeriodicWave(ctx, profile);

      // Starter crank & ignition bark
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.setPeriodicWave(wave);
      sub.type = profile.subWave;

      const crankHz = profile.idleHz * 0.72;
      const flareHz = profile.idleHz * 2.15;
      const settleHz = profile.idleHz * 1.08;

      osc.frequency.setValueAtTime(crankHz, t);
      osc.frequency.linearRampToValueAtTime(crankHz * 1.15, t + 0.14);
      osc.frequency.exponentialRampToValueAtTime(flareHz, t + 0.28);
      osc.frequency.exponentialRampToValueAtTime(settleHz, t + 0.58);

      sub.frequency.setValueAtTime(crankHz * profile.subRatio, t);
      sub.frequency.exponentialRampToValueAtTime(flareHz * profile.subRatio, t + 0.28);
      sub.frequency.exponentialRampToValueAtTime(settleHz * profile.subRatio, t + 0.58);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(profile.filterBaseHz * 0.9, t);
      filter.frequency.exponentialRampToValueAtTime(
        profile.filterBaseHz + profile.filterSpanHz * 0.55,
        t + 0.28
      );
      filter.frequency.exponentialRampToValueAtTime(profile.filterBaseHz, t + 0.58);
      filter.Q.setValueAtTime(profile.filterQ, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11 * profile.gainTrim, t + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);

      const subMix = ctx.createGain();
      subMix.gain.setValueAtTime(profile.subGain, t);

      osc.connect(filter);
      sub.connect(subMix);
      subMix.connect(filter);
      filter.connect(gain);
      gain.connect(this.engineBusGain);

      osc.start(t);
      sub.start(t);
      osc.stop(t + 0.64);
      sub.stop(t + 0.64);
    } catch {
      // Ignore
    }
  }

  public playCountdownBeep(isGo: boolean = false) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isGo ? 'sawtooth' : 'square';

      if (isGo) {
        const osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc.frequency.setValueAtTime(660, t);
        osc.frequency.exponentialRampToValueAtTime(880, t + 0.08);
        osc2.frequency.setValueAtTime(990, t);
        osc2.frequency.exponentialRampToValueAtTime(1320, t + 0.08);

        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

        osc.connect(gain);
        osc2.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc2.start(t);
        osc.stop(t + 0.43);
        osc2.stop(t + 0.43);
      } else {
        osc.frequency.setValueAtTime(440, t);
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.19);
      }
    } catch {
      // Ignore
    }
  }

  private playGearShift(profile: EngineProfile) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.engineBusGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const thumpHz = Math.max(85, profile.idleHz * 2.1);
      osc.frequency.setValueAtTime(thumpHz, t);
      osc.frequency.exponentialRampToValueAtTime(thumpHz * 0.52, t + 0.065);

      gain.gain.setValueAtTime(0.055 * profile.gainTrim, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

      osc.connect(gain);
      gain.connect(this.engineBusGain);
      osc.start(t);
      osc.stop(t + 0.075);
    } catch {
      // Ignore
    }
  }

  /**
   * 12-vehicle differentiated multi-layer engine synthesizer with custom harmonic PeriodicWaves,
   * cylinder saturation, dynamic 5/6/7-speed shifting, intake/turbo spool, and smooth RPM response.
   */
  public updateEngine(
    speedKmH: number,
    isAccelerating: boolean,
    boostLevel: number = 0,
    lateralIntensity: number = 0,
    isBraking: boolean = false,
    vehicleMaxSpeed: number = 420,
    vehicleId: VehicleDesignId = 'race_41'
  ) {
    if (this.isMuted) {
      this.stopEngine();
      this.stopBrake();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.engineBusGain) return;

    const profile = ENGINE_PROFILES[vehicleId] || ENGINE_PROFILES.race_41;
    if (this.activeEngineVehicleId && this.activeEngineVehicleId !== vehicleId) {
      this.stopEngine();
    }

    try {
      const t = ctx.currentTime;
      if (!this.engineOscMain || !this.engineOscSub || !this.engineFilter || !this.engineMixGain) {
        this.activeEngineVehicleId = vehicleId;
        this.engineOscMain = ctx.createOscillator();
        this.engineOscSub = ctx.createOscillator();
        this.engineShaper = ctx.createWaveShaper();
        this.engineFilter = ctx.createBiquadFilter();
        this.engineMixGain = ctx.createGain();

        const wave = this.buildVehiclePeriodicWave(ctx, profile);
        this.engineOscMain.setPeriodicWave(wave);
        this.engineOscSub.type = profile.subWave;

        this.engineShaper.curve = createDriveCurve(profile.drive);
        this.engineShaper.oversample = '2x';

        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.setValueAtTime(profile.filterBaseHz, t);
        this.engineFilter.Q.setValueAtTime(profile.filterQ, t);

        this.engineMixGain.gain.setValueAtTime(0.004, t);

        const subGainNode = ctx.createGain();
        subGainNode.gain.setValueAtTime(profile.subGain, t);

        this.engineOscMain.connect(this.engineShaper);
        this.engineOscSub.connect(subGainNode);
        subGainNode.connect(this.engineShaper);
        this.engineShaper.connect(this.engineFilter);
        this.engineFilter.connect(this.engineMixGain);
        this.engineMixGain.connect(this.engineBusGain);

        this.turboOsc = ctx.createOscillator();
        this.turboGain = ctx.createGain();
        this.turboOsc.type = 'sine';
        this.turboOsc.frequency.setValueAtTime(profile.inductionBaseHz, t);
        this.turboGain.gain.setValueAtTime(0, t);
        this.turboOsc.connect(this.turboGain);
        this.turboGain.connect(this.engineBusGain);

        this.engineOscMain.start(t);
        this.engineOscSub.start(t);
        this.turboOsc.start(t);
        this.lastGear = 1;
        this.smoothedRpmHz = profile.idleHz;
      }

      // Vehicle-specific 5 / 6 / 7 gear curve
      const cap = Math.max(400, vehicleMaxSpeed * 1.38);
      const norm = Math.max(0, Math.min(1, speedKmH / cap));
      const numGears = profile.gears;
      const gearWidth = 1 / numGears;
      const gear = Math.min(numGears, Math.max(1, Math.floor(norm * numGears) + 1));
      const gearFloor = Math.max(0, (gear - 1) * gearWidth * 0.88);
      const gearCeil = Math.min(1.0, gear * gearWidth * 1.04 + 0.05);

      if (gear > this.lastGear && isAccelerating && speedKmH > 45) {
        this.playGearShift(profile);
      }
      this.lastGear = gear;

      const rpmNorm = Math.max(
        0.12,
        Math.min(1.0, (norm - gearFloor) / Math.max(0.06, gearCeil - gearFloor))
      );

      const loadOffset = isAccelerating ? 12 : -5;
      const targetMainHz =
        profile.idleHz +
        (gear - 1) * ((profile.redlineHz - profile.idleHz) * 0.085) +
        rpmNorm * ((profile.redlineHz - profile.idleHz) * 0.66) +
        loadOffset +
        boostLevel * 14;

      this.smoothedRpmHz += (targetMainHz - this.smoothedRpmHz) * 0.35;

      const filterHz =
        profile.filterBaseHz +
        rpmNorm * profile.filterSpanHz +
        (isAccelerating ? 210 : -40) +
        boostLevel * 240;

      const targetVol =
        (0.036 + norm * 0.044 + (isAccelerating ? 0.028 : 0) + (boostLevel > 0 ? 0.012 : 0)) *
        profile.gainTrim;

      this.engineOscMain.frequency.setTargetAtTime(this.smoothedRpmHz, t, 0.045);
      this.engineOscSub.frequency.setTargetAtTime(this.smoothedRpmHz * profile.subRatio, t, 0.045);
      this.engineFilter.frequency.setTargetAtTime(Math.max(180, filterHz), t, 0.055);
      this.engineMixGain.gain.setTargetAtTime(targetVol, t, 0.065);

      if (this.turboOsc && this.turboGain) {
        const turboFreq =
          profile.inductionBaseHz + norm * 520 + boostLevel * 210 + (isAccelerating ? 85 : 0);
        const passiveSpool =
          profile.inductionGain > 0 && isAccelerating ? profile.inductionGain * (0.4 + norm * 0.6) : 0;
        const nitroSpool = boostLevel > 0 ? 0.018 + boostLevel * 0.012 : 0;
        this.turboOsc.frequency.setTargetAtTime(turboFreq, t, 0.06);
        this.turboGain.gain.setTargetAtTime(Math.max(passiveSpool, nitroSpool), t, 0.08);
      }

      // Mild continuous tire scrub only during heavy braking or high-G cornering
      const scrubStrength =
        isBraking && speedKmH > 30
          ? 0.065
          : lateralIntensity > 0.72 && speedKmH > 110
          ? Math.min(0.04, (lateralIntensity - 0.65) * 0.06)
          : 0;

      if (scrubStrength > 0.005) {
        this.ensureScrubLoop(scrubStrength, isBraking ? 1300 : 1750);
      } else if (this.scrubGain) {
        this.scrubGain.gain.setTargetAtTime(0, t, 0.05);
      }
    } catch {
      // Ignore
    }
  }

  private ensureScrubLoop(volume: number, freq: number) {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;

    if (!this.scrubSource) {
      const bufferSize = this.ctx.sampleRate;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, t);
      filter.Q.setValueAtTime(4.5, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, t);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(t);

      this.scrubSource = src;
      this.scrubFilter = filter;
      this.scrubGain = gain;
    }

    if (this.scrubFilter && this.scrubGain) {
      this.scrubFilter.frequency.setTargetAtTime(freq, t, 0.05);
      this.scrubGain.gain.setTargetAtTime(volume, t, 0.04);
    }
  }

  public stopEngine() {
    [this.engineOscMain, this.engineOscSub, this.turboOsc].forEach((osc) => {
      if (osc) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore
        }
      }
    });
    if (this.engineShaper) {
      try {
        this.engineShaper.disconnect();
      } catch {
        // Ignore
      }
    }
    this.activeEngineVehicleId = null;
    this.engineOscMain = null;
    this.engineOscSub = null;
    this.engineShaper = null;
    this.engineFilter = null;
    this.engineMixGain = null;
    this.turboOsc = null;
    this.turboGain = null;
  }

  public startBrake() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.ensureScrubLoop(0.065, 1320);
  }

  public stopBrake() {
    if (this.scrubSource) {
      try {
        this.scrubSource.stop();
        this.scrubSource.disconnect();
      } catch {
        // Ignore
      }
      this.scrubSource = null;
      this.scrubFilter = null;
      this.scrubGain = null;
    }
  }

  public playFinishLine() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        if (!this.sfxGain) return;
        const t = ctx.currentTime + idx * 0.075;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    } catch {
      // Ignore
    }
  }

  public playVictoryFanfare(isWinner: boolean) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const melody = isWinner
        ? [
            { f: 523.25, d: 0.12 },
            { f: 659.25, d: 0.12 },
            { f: 783.99, d: 0.12 },
            { f: 1046.5, d: 0.42 },
          ]
        : [
            { f: 587.33, d: 0.18 },
            { f: 523.25, d: 0.18 },
            { f: 440.0, d: 0.36 },
          ];

      let delay = 0;
      melody.forEach((note) => {
        if (!this.sfxGain) return;
        const t = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(note.f, t);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + note.d);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + note.d + 0.02);
        delay += note.d * 0.9;
      });
    } catch {
      // Ignore
    }
  }

  /** Collision audio intentionally removed per Phase 3.4 (visual feedback only). */
  public playBump() {
    // Removed: no vehicle-to-vehicle collision buzzer
  }

  /** Collision audio intentionally removed per Phase 3.4 (visual feedback only). */
  public playCrash() {
    // Removed: no harsh obstacle crash buzzer
  }

  /** Collision audio intentionally removed per Phase 3.4 (visual feedback only). */
  public playBarrierImpact() {
    // Removed: no roadside collision buzzer
  }

  public playFuelPickup() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(680, t + 0.12);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);
    } catch {
      // Ignore
    }
  }

  /** Rising pitched turbo power-up chime scaled by boost stack level (1..3) */
  public playBoost(stackLevel: number = 1) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const pitchMult = 1 + (stackLevel - 1) * 0.22;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc2.type = 'square';

      osc.frequency.setValueAtTime(360 * pitchMult, t);
      osc.frequency.exponentialRampToValueAtTime(1120 * pitchMult, t + 0.24);
      osc2.frequency.setValueAtTime(540 * pitchMult, t);
      osc2.frequency.exponentialRampToValueAtTime(1480 * pitchMult, t + 0.24);

      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.27);
      osc2.stop(t + 0.27);
    } catch {
      // Ignore
    }
  }

  /** Crisp dual-note retro arcade gold coin chime */
  public playCoinPickup() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(987.77, t); // B5
      osc.frequency.setValueAtTime(1318.51, t + 0.055); // E6

      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.2);
    } catch {
      // Ignore
    }
  }

  public playWeaponFire(
    style: 'mg' | 'laser_blue' | 'laser_red' | 'plasma' | 'energy' | 'rail' | 'missile' | 'rocket'
  ) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (style === 'mg') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.exponentialRampToValueAtTime(110, t + 0.055);
        gain.gain.setValueAtTime(0.085, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.065);
      } else if (style === 'laser_blue' || style === 'laser_red') {
        osc.type = 'sine';
        const fStart = style === 'laser_blue' ? 1180 : 940;
        const fEnd = style === 'laser_blue' ? 320 : 250;
        osc.frequency.setValueAtTime(fStart, t);
        osc.frequency.exponentialRampToValueAtTime(fEnd, t + 0.11);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.125);
      } else if (style === 'plasma' || style === 'energy') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(style === 'plasma' ? 620 : 480, t);
        osc.frequency.exponentialRampToValueAtTime(135, t + 0.16);
        gain.gain.setValueAtTime(0.13, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.18);
      } else if (style === 'rail') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1520, t);
        osc.frequency.exponentialRampToValueAtTime(210, t + 0.22);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.25);
      } else {
        // Missile / Heavy Rocket whoosh + punch
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(style === 'rocket' ? 190 : 280, t);
        osc.frequency.exponentialRampToValueAtTime(85, t + 0.26);
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.29);
      }
    } catch {
      // Ignore
    }
  }

  public playObstacleDestroy() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(175, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.18);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.21);
    } catch {
      // Ignore
    }
  }

  public playAmmoPickup() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.setValueAtTime(740, t + 0.05);
      osc.frequency.setValueAtTime(980, t + 0.1);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.19);
    } catch {
      // Ignore
    }
  }

  public playShieldActivate(isElectric: boolean) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isElectric ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(isElectric ? 340 : 280, t);
      osc.frequency.exponentialRampToValueAtTime(isElectric ? 960 : 720, t + 0.22);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    } catch {
      // Ignore
    }
  }

  public playShieldDeflect() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(860, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.12);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.14);
    } catch {
      // Ignore
    }
  }

  public playElectricZap() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1240, t);
      osc.frequency.exponentialRampToValueAtTime(240, t + 0.16);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.18);
    } catch {
      // Ignore
    }
  }

  public playRouteNotice(tone: 'shortcut' | 'balanced' | 'long' | 'penalty') {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tone === 'penalty' ? 'sawtooth' : 'triangle';
      if (tone === 'penalty') {
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.exponentialRampToValueAtTime(140, t + 0.24);
      } else {
        const f1 = tone === 'shortcut' ? 740 : tone === 'balanced' ? 580 : 480;
        osc.frequency.setValueAtTime(f1, t);
        osc.frequency.setValueAtTime(f1 * 1.25, t + 0.08);
      }
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    } catch {
      // Ignore
    }
  }
}

export const soundManager = new SoundManager();
