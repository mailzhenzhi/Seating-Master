class LotterySoundSynthesizer {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;
  public bgmMuted: boolean = false;
  private lastTickTime: number = 0;
  private tensionTimerId: number | null = null;
  private isTensionActive: boolean = false;
  private tensionStep: number = 0;
  private tensionRemainingCount: number = 5;

  private getRawContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    return this.getRawContext();
  }

  public warmup(): void {
    this.getRawContext();
  }

  public playTick(pitchFactor: number = 1): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (now - this.lastTickTime < 0.028) return;
    this.lastTickTime = now;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      const baseFreq = Math.min(Math.max(680 * pitchFactor, 400), 1200);
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.025);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.028);
    } catch {

    }
  }

  public playCardFlip(indexOffset: number = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      const startFreq = 320 + Math.min(indexOffset * 18, 400);
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 1.8, now + 0.055);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.065);
    } catch {

    }
  }

  public playArrowShoot(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    try {

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.25);

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.27);
    } catch {

    }
  }

  public playBalloonPop(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    try {

      const bufferSize = Math.floor(ctx.sampleRate * 0.12);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.025));
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.45, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.11);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.09);

      oscGain.gain.setValueAtTime(0.35, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {

    }
  }

  public playSpotlight(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.07);

        gain.gain.setValueAtTime(0.18, now + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.28);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + idx * 0.07);
        osc.stop(now + idx * 0.07 + 0.3);
      } catch {

      }
    });
  }

  public playWinnerFanfare(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const startTime = now + idx * 0.08;
        const duration = idx === notes.length - 1 ? 0.45 : 0.18;

        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.22, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + duration + 0.02);
      } catch {

      }
    });

    this.playApplause('polite');
  }

  private triggerSingleClap(
    ctx: AudioContext,
    startTime: number,
    freqCenter = 1200,
    peakGain = 0.28
  ): void {
    try {
      const duration = 0.095;
      const sampleRate = ctx.sampleRate;
      const bufferSize = Math.floor(sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        const t = i / sampleRate;

        const burst =
          t < 0.008
            ? 1.0
            : t < 0.016
            ? 0.88
            : Math.exp(-(t - 0.016) * 48);
        data[i] = (Math.random() * 2 - 1) * burst;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freqCenter, startTime);
      filter.Q.setValueAtTime(2.0, startTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(peakGain, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      noise.start(startTime);
      noise.stop(startTime + duration + 0.01);
    } catch {

    }
  }

  public playApplause(style: 'cheer' | 'tease' | 'polite' = 'cheer'): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    if (style === 'tease') {

      const rhythmOffsets = [0.05, 0.25, 0.45, 0.58, 0.72];
      rhythmOffsets.forEach((offset) => {

        for (let k = 0; k < 6; k++) {
          const jitter = (Math.random() - 0.5) * 0.025;
          const freq = 900 + Math.random() * 750;
          this.triggerSingleClap(ctx, now + offset + Math.max(0, jitter), freq, 0.26);
        }
      });

      const clapCount = 70;
      for (let i = 0; i < clapCount; i++) {
        const progress = i / clapCount;
        const offset = 0.85 + progress * 2.35 + Math.random() * 0.08;
        const env = Math.sin(progress * Math.PI);
        const freq = 850 + Math.random() * 950;
        this.triggerSingleClap(ctx, now + offset, freq, 0.16 + env * 0.25);
      }
      return;
    }

    if (style === 'polite') {
      const clapCount = 35;
      for (let i = 0; i < clapCount; i++) {
        const progress = i / clapCount;
        const offset = 0.08 + progress * 1.5 + Math.random() * 0.05;
        const env = Math.sin(progress * Math.PI);
        const freq = 950 + Math.random() * 800;
        this.triggerSingleClap(ctx, now + offset, freq, 0.14 + env * 0.18);
      }
      return;
    }

    const clapCount = 95;
    for (let i = 0; i < clapCount; i++) {
      const progress = i / clapCount;
      const offset = 0.06 + progress * 3.4 + Math.random() * 0.06;
      const env = Math.sin(progress * Math.PI);
      const freq = 880 + Math.random() * 1000;
      this.triggerSingleClap(ctx, now + offset, freq, 0.18 + env * 0.28);
    }
  }

  public playGrandCelebration(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const melody = [
      { f: 523.25, t: 0, d: 0.12 },
      { f: 659.25, t: 0.12, d: 0.12 },
      { f: 783.99, t: 0.24, d: 0.12 },
      { f: 1046.5, t: 0.36, d: 0.55 },
    ];
    melody.forEach((n) => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.f, now + n.t);
        gain.gain.setValueAtTime(0.24, now + n.t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.02);
      } catch {

      }
    });

    this.playApplause('cheer');
  }

  public playFirstRowTragic(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const cheekyNotes = [
      { f: 587.33, fEnd: 698.46, t: 0.0, d: 0.11 },
      { f: 659.25, fEnd: 880.0, t: 0.14, d: 0.15 },
    ];
    cheekyNotes.forEach((cn) => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(cn.f, now + cn.t);
        osc.frequency.exponentialRampToValueAtTime(cn.fEnd, now + cn.t + cn.d);
        gain.gain.setValueAtTime(0.25, now + cn.t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + cn.t + cn.d);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + cn.t);
        osc.stop(now + cn.t + cn.d + 0.02);
      } catch {

      }
    });

    const notes = [
      { f: 349.23, t: 0.34, d: 0.24 },
      { f: 329.63, t: 0.6, d: 0.24 },
      { f: 311.13, t: 0.86, d: 0.24 },
      { f: 293.66, t: 1.12, d: 0.75, dropTo: 196 },
    ];

    notes.forEach((n) => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.f, now + n.t);
        if (n.dropTo) {
          osc.frequency.exponentialRampToValueAtTime(n.dropTo, now + n.t + n.d);
        }

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(480, now + n.t);
        filter.frequency.linearRampToValueAtTime(1150, now + n.t + 0.1);
        filter.frequency.linearRampToValueAtTime(420, now + n.t + n.d);

        gain.gain.setValueAtTime(0.22, now + n.t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.03);
      } catch {

      }
    });

    this.playApplause('tease');
  }

  public playBackRowCheer(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const notes = [
      { f: 523.25, t: 0, d: 0.09, type: 'triangle' as OscillatorType },
      { f: 659.25, t: 0.08, d: 0.09, type: 'triangle' as OscillatorType },
      { f: 783.99, t: 0.16, d: 0.09, type: 'triangle' as OscillatorType },
      { f: 1046.5, t: 0.24, d: 0.14, type: 'triangle' as OscillatorType },
      { f: 1318.5, t: 0.36, d: 0.7, type: 'triangle' as OscillatorType },
      { f: 1046.5, t: 0.36, d: 0.7, type: 'sine' as OscillatorType },
      { f: 1567.98, t: 0.5, d: 0.55, type: 'sine' as OscillatorType },
    ];

    notes.forEach((n) => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = n.type;
        osc.frequency.setValueAtTime(n.f, now + n.t);
        gain.gain.setValueAtTime(0.22, now + n.t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.02);
      } catch {

      }
    });

    this.playApplause('cheer');
  }

  public playSpecialCard(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const freqs = [440, 554.37, 659.25, 880, 1108.73, 1318.5, 1760];
    freqs.forEach((f, idx) => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = idx * 0.055;
        const d = idx === freqs.length - 1 ? 0.55 : 0.14;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + t);
        gain.gain.setValueAtTime(0.22, now + t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + t);
        osc.stop(now + t + d + 0.02);
      } catch {

      }
    });

    this.playApplause('cheer');
  }

  public playTenseCountdown(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const beats = [0, 0.16];
    beats.forEach((timeOffset) => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(95, now + timeOffset);
        osc.frequency.exponentialRampToValueAtTime(35, now + timeOffset + 0.12);

        gain.gain.setValueAtTime(0.38, now + timeOffset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + timeOffset + 0.13);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + timeOffset);
        osc.stop(now + timeOffset + 0.14);
      } catch {

      }
    });
  }

  public setBgmMuted(muted: boolean): void {
    this.bgmMuted = muted;
  }

  public startTensionBgm(remainingCount: number = 5): void {
    this.tensionRemainingCount = Math.max(1, Math.min(5, remainingCount));
    if (this.isTensionActive) return;

    this.isTensionActive = true;
    this.tensionStep = 0;

    const scheduleNextBeat = () => {
      if (!this.isTensionActive) return;

      if (!this.bgmMuted) {
        const ctx = this.getRawContext();
        if (ctx) {
          this.triggerTensionStep(ctx, this.tensionStep, this.tensionRemainingCount);
        }
      }

      this.tensionStep = (this.tensionStep + 1) % 8;

      const stepMs = 160 + this.tensionRemainingCount * 16;
      this.tensionTimerId = window.setTimeout(scheduleNextBeat, stepMs);
    };

    scheduleNextBeat();
  }

  public stopTensionBgm(): void {
    this.isTensionActive = false;
    if (this.tensionTimerId !== null) {
      clearTimeout(this.tensionTimerId);
      this.tensionTimerId = null;
    }
  }

  private triggerTensionStep(ctx: AudioContext, step: number, remaining: number): void {
    const now = ctx.currentTime;

    try {

      if (step === 0 || step === 1 || step === 4 || step === 5) {
        const isSecondBeat = step === 1 || step === 5;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        const startFreq = isSecondBeat ? 82 : 98;
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.13);

        const peak = isSecondBeat ? 0.22 : 0.28;
        gain.gain.setValueAtTime(peak, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      }

      const bassNotes = [110.0, 130.81, 164.81, 174.61, 164.81, 130.81, 123.47, 164.81];
      const pitchShift = remaining <= 2 ? 1.059463 : 1.0;
      const noteFreq = bassNotes[step % bassNotes.length] * pitchShift;

      const synthOsc = ctx.createOscillator();
      const synthFilter = ctx.createBiquadFilter();
      const synthGain = ctx.createGain();

      synthOsc.type = 'sawtooth';
      synthOsc.frequency.setValueAtTime(noteFreq, now);

      synthFilter.type = 'lowpass';
      synthFilter.frequency.setValueAtTime(step % 2 === 0 ? 520 : 360, now);
      synthFilter.Q.setValueAtTime(3.5, now);

      synthGain.gain.setValueAtTime(0.065, now);
      synthGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      synthOsc.connect(synthFilter);
      synthFilter.connect(synthGain);
      synthGain.connect(ctx.destination);

      synthOsc.start(now);
      synthOsc.stop(now + 0.16);

      const tickOsc = ctx.createOscillator();
      const tickGain = ctx.createGain();
      tickOsc.type = 'triangle';
      tickOsc.frequency.setValueAtTime(step % 2 === 0 ? 1480 : 1120, now);
      tickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.022);

      tickGain.gain.setValueAtTime(step % 2 === 0 ? 0.045 : 0.025, now);
      tickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);

      tickOsc.connect(tickGain);
      tickGain.connect(ctx.destination);
      tickOsc.start(now);
      tickOsc.stop(now + 0.026);
    } catch {

    }
  }
}

export const lotterySound = new LotterySoundSynthesizer();
