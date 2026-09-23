/** 五声音阶（C 宫），任意组合都不会难听 */
const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

class GentleSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientTimer: number | null = null;
  private drone: OscillatorNode[] = [];

  sfxOn = true;
  ambientOn = false;

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  unlock() {
    this.ensure();
  }

  private tone(
    freq: number,
    { dur = 1.2, vol = 0.12, type = "sine" as OscillatorType, delay = 0, detune = 0 } = {},
  ) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2200;
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  move() {
    if (!this.sfxOn) return;
    this.tone(392, { dur: 0.18, vol: 0.035, type: "sine" });
  }

  rotate() {
    if (!this.sfxOn) return;
    this.tone(523.25, { dur: 0.22, vol: 0.04, type: "triangle" });
  }

  land() {
    if (!this.sfxOn) return;
    this.tone(174.61, { dur: 0.5, vol: 0.07, type: "sine" });
    this.tone(261.63, { dur: 0.35, vol: 0.03, type: "sine", delay: 0.02 });
  }

  clear(count: number) {
    if (!this.sfxOn) return;
    const start = 3;
    for (let i = 0; i < count + 2; i++) {
      const f = PENTATONIC[Math.min(PENTATONIC.length - 1, start + i)];
      this.tone(f, { dur: 1.6, vol: 0.09, type: "sine", delay: i * 0.11 });
      this.tone(f * 2, { dur: 1.1, vol: 0.025, type: "sine", delay: i * 0.11 });
    }
  }

  hold() {
    if (!this.sfxOn) return;
    this.tone(329.63, { dur: 0.4, vol: 0.05, type: "sine" });
  }

  rest() {
    if (!this.sfxOn) return;
    this.tone(261.63, { dur: 1.8, vol: 0.07 });
    this.tone(329.63, { dur: 2.2, vol: 0.05, delay: 0.12 });
    this.tone(392.0, { dur: 2.6, vol: 0.04, delay: 0.24 });
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
    if (on) this.ensure();
  }

  setAmbient(on: boolean) {
    this.ambientOn = on;
    if (on) this.startAmbient();
    else this.stopAmbient();
  }

  private startAmbient() {
    const ctx = this.ensure();
    if (!ctx || !this.master || this.ambientTimer !== null) return;

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.0001;
    this.ambientGain.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 3);
    this.ambientGain.connect(this.master);

    // 低频铺底
    [130.81, 196.0].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      osc.detune.value = i === 0 ? -4 : 5;
      g.gain.value = 0.035;
      lfo.frequency.value = 0.06 + i * 0.02;
      lfoGain.gain.value = 0.02;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      osc.connect(g);
      g.connect(this.ambientGain!);
      osc.start();
      lfo.start();
      this.drone.push(osc, lfo);
    });

    const scheduleNote = () => {
      if (!this.ambientOn) return;
      const f = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
      const c = this.ensure();
      if (c && this.ambientGain) {
        const t = c.currentTime;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = "sine";
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.8);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 5);
        osc.connect(g);
        g.connect(this.ambientGain);
        osc.start(t);
        osc.stop(t + 5.2);
      }
      this.ambientTimer = window.setTimeout(scheduleNote, 3500 + Math.random() * 5000);
    };
    this.ambientTimer = window.setTimeout(scheduleNote, 1200);
  }

  private stopAmbient() {
    if (this.ambientTimer !== null) {
      clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
    const ctx = this.ctx;
    if (this.ambientGain && ctx) {
      this.ambientGain.gain.cancelScheduledValues(ctx.currentTime);
      this.ambientGain.gain.setValueAtTime(this.ambientGain.gain.value || 0.0001, ctx.currentTime);
      this.ambientGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.5);
    }
    const drones = this.drone;
    this.drone = [];
    window.setTimeout(() => {
      drones.forEach((o) => {
        try {
          o.stop();
        } catch {
          /* noop */
        }
      });
    }, 1800);
  }
}

export const sound = new GentleSound();
