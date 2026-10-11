/**
 * 调·色盘 —— 水声音效（Web Audio 合成，无音频文件）。
 * 倒水/涮水用带通噪声扫频，滴落用下滑正弦，必须在用户手势里 unlock() 一次。
 */

class WaterSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  sfxOn = true;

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
      this.master.gain.value = 0.6;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  unlock() {
    this.ensure();
  }

  /** 带通噪声扫频：from→Hz 落到 to，模拟水柱/涮水 */
  private noise({
    dur,
    vol,
    from,
    to,
    q = 1.1,
    delay = 0,
  }: {
    dur: number;
    vol: number;
    from: number;
    to: number;
    q?: number;
    delay?: number;
  }) {
    const ctx = this.ensure();
    if (!ctx || !this.master || !this.sfxOn) return;
    if (!this.noiseBuf) {
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = q;
    bp.frequency.setValueAtTime(from, t);
    bp.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** 可滑音高的短音 */
  private tone(
    freq: number,
    opts: {
      dur?: number;
      vol?: number;
      type?: OscillatorType;
      slideTo?: number;
      delay?: number;
    } = {}
  ) {
    const { dur = 0.4, vol = 0.06, type = "sine", slideTo, delay = 0 } = opts;
    const ctx = this.ensure();
    if (!ctx || !this.master || !this.sfxOn) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2200;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur * 0.7);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** 选色入烧杯：轻快上挑的一声 */
  fill() {
    if (!this.sfxOn) return;
    this.tone(620, { dur: 0.18, vol: 0.045, type: "triangle", slideTo: 880 });
  }

  /** 倒颜料：水柱噪声 + 低频收尾 */
  pour() {
    if (!this.sfxOn) return;
    this.noise({ dur: 0.9, vol: 0.05, from: 1500, to: 480 });
    this.tone(240, { dur: 0.55, vol: 0.03, slideTo: 140, delay: 0.12 });
  }

  /** 颜料滴入水面的「咚」 */
  drip() {
    if (!this.sfxOn) return;
    this.tone(300, { dur: 0.3, vol: 0.08, slideTo: 130 });
  }

  /** 加清水：更轻更亮的涮 */
  rinse() {
    if (!this.sfxOn) return;
    this.noise({ dur: 0.65, vol: 0.035, from: 2100, to: 900, q: 0.8 });
  }

  /** 倒掉重调：水位泄空 */
  drain() {
    if (!this.sfxOn) return;
    this.noise({ dur: 0.75, vol: 0.045, from: 950, to: 240 });
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
    if (on) this.ensure();
  }
}

export const sound = new WaterSound();
