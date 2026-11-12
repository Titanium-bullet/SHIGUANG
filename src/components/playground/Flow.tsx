import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { usePlusGate } from "../../hooks/usePlusGate";
import { useOnScreen } from "../../hooks/useOnScreen";
import { useSettings } from "../../lib/settings";
import { usePersisted, uid } from "../../lib/storage";
import { kv } from "../../lib/store";
import { KEYS } from "../../lib/keys";
import { addDays, keyToDate, lastNDays } from "../../lib/time";
import { useToday } from "../../hooks/useToday";
import { toast } from "../../lib/toast";

type Session = { id: string; minutes: number; endedAt: number };

const DEFAULT_PRESETS = [15, 25, 45, 90];
const MAX_PRESETS = 10;
const DAY = 86_400_000;

/* ---------- 完成音效：Web Audio 合成风铃琶音（无音频文件） ---------- */

let audioCtx: AudioContext | null = null;

/** 必须在用户手势内调用一次以解锁音频（点「开始」时触发） */
function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") void audioCtx.resume();
  } catch {
    /* 无音频环境则静默 */
  }
}

function playChime() {
  const ctx = audioCtx;
  if (!ctx) return;
  // 长时间计时后浏览器可能把 AudioContext 挂起，主动恢复后再播
  if (ctx.state === "suspended") {
    void ctx.resume().then(() => scheduleChime(ctx));
    return;
  }
  if (ctx.state !== "running") return;
  scheduleChime(ctx);
}

function scheduleChime(ctx: AudioContext) {
  if (ctx.state !== "running") return;
  const now = ctx.currentTime;
  // C5-E5-G5-C6 上行琶音
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const at = now + i * 0.14;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.16, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 1.3);
  });
}

/* ---------- 挽留文案 ---------- */

const ENCOURAGE = [
  "分心只是路过，专注还在原地等你。",
  "这段星轨快走完了，别在最后一米停下。",
  "星核还亮着，别让它熄灭。",
  "深呼吸三次，我们继续。",
  "你现在放下的，是几分钟后那个完成的瞬间。",
  "回来，就当刚才什么都没发生。",
];

/* ---------- 画布 ---------- */

type Particle = { angle: number; speed: number; k: number; size: number };
type Spark = {
  angle: number;
  speed: number;
  size: number;
  color: [number, number, number];
  drag: number;
};

function makeParticles(): Particle[] {
  return Array.from({ length: 64 }, () => ({
    angle: Math.random() * Math.PI * 2,
    speed: (0.0009 + Math.random() * 0.0016) * (Math.random() < 0.5 ? -1 : 1),
    k: 0.25 + Math.random() * 0.75,
    size: 0.8 + Math.random() * 1.6,
  }));
}

const SPARK_COLORS: [number, number, number][] = [
  [253, 224, 71],
  [255, 255, 255],
  [249, 168, 212],
  [103, 232, 249],
];

function makeSparks(): Spark[] {
  return Array.from({ length: 44 }, () => ({
    angle: Math.random() * Math.PI * 2,
    speed: 0.06 + Math.random() * 0.22,
    size: 1 + Math.random() * 2.2,
    color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
    drag: 0.86 + Math.random() * 0.1,
  }));
}

const p2 = (n: number) => String(n).padStart(2, "0");
const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${p2(Math.floor(s / 60))}:${p2(s % 60)}`;
};
const fmtUp = (ms: number) => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  if (h >= 1) return `${h}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)}`;
  return `${p2(Math.floor(s / 60))}:${p2(s % 60)}`;
};

function Core({
  frac,
  running,
  absorb = true,
  celebrateId,
}: {
  frac: number;
  running: boolean;
  absorb?: boolean;
  celebrateId: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const elapsed = useRef(0);
  const celebrateAt = useRef(-1e9);
  const sparks = useRef<Spark[]>(makeSparks());
  const { motionOn } = useSettings();
  // 离屏暂停：滚出视野就停 rAF，别跟同页其他动画抢帧（静·方块流畅度优先）
  const { visibleRef, wakeRef } = useOnScreen(ref);

  // 最新 props 走 ref，画布循环不再随倒计时 tick 重建（否则每 250ms 卡一下）
  const live = useRef({ frac, running, absorb });
  live.current = { frac, running, absorb };

  useEffect(() => {
    if (celebrateId > 0) {
      celebrateAt.current = performance.now();
      sparks.current = makeSparks();
    }
  }, [celebrateId]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const particles = makeParticles();
    let last = performance.now();

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (t: number, dt: number) => {
      const { frac, running, absorb } = live.current;
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) / 2 - 16;
      ctx.clearRect(0, 0, w, h);

      // 轨道环
      ctx.beginPath();
      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.lineWidth = 5;
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      // 进度弧
      if (frac > 0) {
        const g = ctx.createLinearGradient(cx - R, cy, cx + R, cy);
        g.addColorStop(0, "#22d3ee");
        g.addColorStop(0.5, "#a78bfa");
        g.addColorStop(1, "#e879f9");
        ctx.beginPath();
        ctx.strokeStyle = g;
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.shadowBlur = 14;
        ctx.shadowColor = "rgba(167,139,250,0.8)";
        ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // 粒子
      for (const p of particles) {
        p.angle += p.speed * dt;
        const r = absorb ? R - 26 - (R - 86) * frac * p.k : R - 26;
        const x = cx + Math.cos(p.angle) * r;
        const y = cy + Math.sin(p.angle) * r;
        const near = Math.max(0.15, Math.min(1, (r - 58) / 60));
        ctx.beginPath();
        ctx.fillStyle = `rgba(196,181,253,${0.75 * near})`;
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 呼吸星核
      const breath = running ? 1 + 0.07 * Math.sin(t / 650) : 1 + 0.025 * Math.sin(t / 1600);
      const coreR = 50 * breath;
      const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, coreR);
      core.addColorStop(0, running ? "rgba(232,121,249,0.55)" : "rgba(124,58,237,0.4)");
      core.addColorStop(0.55, "rgba(124,58,237,0.22)");
      core.addColorStop(1, "rgba(124,58,237,0)");
      ctx.beginPath();
      ctx.fillStyle = core;
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.shadowBlur = 18;
      ctx.shadowColor = "rgba(232,121,249,0.9)";
      ctx.arc(cx, cy, 7 * breath, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // 完成庆典：三圈金环扩散 + 粒子礼花（celebrateAt 记录的是 performance.now 时间戳）
      const since = performance.now() - celebrateAt.current;
      if (since >= 0 && since < 2600) {
        const p = since / 2600;
        for (let i = 0; i < 3; i++) {
          const rp = Math.max(0, p - i * 0.09);
          if (rp <= 0) continue;
          const rr = rp * R * 1.9;
          const alpha = (1 - rp) * 0.5;
          ctx.beginPath();
          ctx.strokeStyle = `rgba(253,224,71,${alpha})`;
          ctx.lineWidth = 2.4 - i * 0.6;
          ctx.arc(cx, cy, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (const s of sparks.current) {
          const d = s.speed * since * Math.pow(s.drag, since / 100);
          const alpha = Math.max(0, 1 - p) * 0.9;
          const x = cx + Math.cos(s.angle) * d;
          const y = cy + Math.sin(s.angle) * d + p * p * 26; // 轻微下坠
          ctx.beginPath();
          ctx.fillStyle = `rgba(${s.color[0]},${s.color[1]},${s.color[2]},${alpha})`;
          ctx.arc(x, y, s.size * (1 - p * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    // resize 防抖：拖拽窗口时每秒几十次事件，重设 backing store 是重活
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resize();
        if (!motionOn) draw(elapsed.current, 0);
      }, 150);
    };

    resize();
    window.addEventListener("resize", onResize);

    if (!motionOn) {
      draw(elapsed.current, 0);
    } else {
      const tick = (t: number) => {
        // 恢复绘制时长间隔钳制到 100ms：离屏暂停后回来不跳帧
        const dt = Math.min(t - last, 100);
        last = t;
        elapsed.current += dt;
        draw(elapsed.current, dt);
        raf = 0;
        if (visibleRef.current) raf = requestAnimationFrame(tick);
      };
      const kick = () => {
        if (raf === 0 && visibleRef.current) raf = requestAnimationFrame(tick);
      };
      wakeRef.current = kick;
      kick();
    }

    return () => {
      wakeRef.current = () => {};
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
    };
  }, [motionOn, visibleRef, wakeRef]);

  return (
    <canvas
      ref={ref}
      className="pointer-events-none h-[min(78vw,24rem)] w-[min(78vw,24rem)]"
    />
  );
}

/* ---------- 主组件 ---------- */

export default function Flow() {
  const { isPlus, gate } = usePlusGate();
  const [mode, setMode] = useState<"focus" | "stopwatch">("focus");

  // 专注（倒计时）
  const [preset, setPreset] = useState(25);
  const [phase, setPhase] = useState<"idle" | "running" | "paused">("idle");
  const [endAt, setEndAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  // 暂停计时：pausedAt 记最近一次暂停时刻，pausedTotal 累计暂停总时长（结束记录时扣除）
  const [pausedAt, setPausedAt] = useState(0);
  const [pausedTotal, setPausedTotal] = useState(0);

  // 预设（全部可删）
  const [presets, setPresets] = usePersisted<number[]>(
    KEYS.focusPresets.key,
    DEFAULT_PRESETS
  );

  // 旧数据迁移：旧格式只存自定义项（甚至为空数组），并入默认四档（一次性）
  useEffect(() => {
    try {
      if (kv.get(KEYS.focusPresetsMigrated.key)) return;
      kv.set(KEYS.focusPresetsMigrated.key, "1");
      if (presets.length === 0) {
        setPresets(DEFAULT_PRESETS);
      } else if (!presets.includes(15)) {
        setPresets([
          ...DEFAULT_PRESETS,
          ...presets.filter((x) => !DEFAULT_PRESETS.includes(x)),
        ]);
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [draftMin, setDraftMin] = useState("30");

  // 秒表：swNow 由 tick 定时更新，渲染期不再直接读 Date.now()（保持渲染纯净）
  const [swBase, setSwBase] = useState(0);
  const [swStart, setSwStart] = useState<number | null>(null);
  const [swNow, setSwNow] = useState(0);

  // 挽留弹窗 & 完成庆典
  const [confirm, setConfirm] = useState<null | "pause" | "finish">(null);
  const [encourage, setEncourage] = useState(0);
  const [celebrateId, setCelebrateId] = useState(0);
  const [celebrating, setCelebrating] = useState(false);

  const [sessions, setSessions] = usePersisted<Session[]>(KEYS.focus.key, []);

  const total = preset * 60_000;
  const focusFrac = phase === "idle" ? 0 : Math.min(1, (total - remaining) / total);

  const swElapsed = swBase + (swStart !== null ? swNow - swStart : 0);
  const swFrac = (swElapsed % 60_000) / 60_000;

  const finish = useCallback(
    (minutes: number) => {
      setSessions((prev) => [...prev, { id: uid(), minutes, endedAt: Date.now() }]);
    },
    [setSessions]
  );

  // 倒计时 tick
  useEffect(() => {
    if (mode !== "focus" || phase !== "running") return;
    const t = window.setInterval(() => {
      const left = endAt - Date.now();
      if (left <= 0) {
        finish(preset);
        playChime();
        setCelebrateId((n) => n + 1);
        setCelebrating(true);
        window.setTimeout(() => setCelebrating(false), 2600);
        toast(`专注 ${preset} 分钟完成 ✨ 干得漂亮`);
        // 专注已自然完成，挽留弹窗（若有）已过时：关掉，防止后续误点造成双记
        setConfirm(null);
        setPhase("idle");
        setRemaining(0);
        return;
      }
      setRemaining(left);
    }, 250);
    return () => window.clearInterval(t);
  }, [mode, phase, endAt, preset, finish]);

  // 秒表 tick：每 200ms 推进一次 swNow（驱使渲染读取最新时刻）
  useEffect(() => {
    if (swStart === null) return;
    const t = window.setInterval(() => setSwNow(Date.now()), 200);
    return () => window.clearInterval(t);
  }, [swStart]);

  const switchMode = (m: "focus" | "stopwatch") => {
    if (m === mode) return;
    setPhase("idle");
    setRemaining(0);
    setSwBase(0);
    setSwStart(null);
    setConfirm(null);
    setMode(m);
  };

  const start = () => {
    if (!gate("专注星核")) return;
    ensureAudio(); // 用户手势内解锁音频
    if (phase === "idle" || remaining <= 0) {
      // 全新一段；remaining<=0 的 paused 残局（倒计时已走完）也按重开处理，
      // 绝不能用负数 remaining 拼出过去的 endAt（会导致完成分支双记）
      setRemaining(total);
      setEndAt(Date.now() + total);
      setStartedAt(Date.now());
      setPausedTotal(0);
    } else {
      setPausedTotal((p) => p + (Date.now() - pausedAt));
      setEndAt(Date.now() + remaining);
    }
    setPhase("running");
  };

  // 专注模式下：暂停 / 结束 都先弹挽留窗；计时在窗后仍在走
  const askPause = () => {
    setEncourage(Math.floor(Math.random() * ENCOURAGE.length));
    setConfirm("pause");
  };
  const askFinish = () => {
    setEncourage(Math.floor(Math.random() * ENCOURAGE.length));
    setConfirm("finish");
  };

  const doPause = () => {
    // 钳为非负：倒计时恰好在弹窗期间走完时，避免把负数 remaining 带进后续续跑
    setRemaining(Math.max(0, endAt - Date.now()));
    setPausedAt(Date.now());
    setPhase("paused");
  };

  const stopEarly = () => {
    // 实际专注 = 总时长 - 暂停累计（含弹窗期间仍处 paused 的尾段）
    const pausedMs =
      pausedTotal + (phase === "paused" ? Date.now() - pausedAt : 0);
    const ms = Date.now() - startedAt - pausedMs;
    if (ms >= 60_000) {
      finish(Math.round(ms / 60_000));
      toast(`记录了 ${Math.round(ms / 60_000)} 分钟专注`);
    }
    setPhase("idle");
    setRemaining(0);
  };

  // 秒表操作
  const swToggle = () => {
    if (!isPlus && swStart === null && swBase === 0) return void gate("秒表");
    ensureAudio();
    if (swStart !== null) {
      setSwBase(swElapsed);
      setSwStart(null);
    } else {
      const now = Date.now();
      setSwNow(now); // 立即对齐，避免首个 tick 前的 200ms 用旧值
      setSwStart(now);
    }
  };
  const swReset = () => {
    setSwBase(0);
    setSwStart(null);
  };
  const swLog = () => {
    const minutes = Math.floor(swElapsed / 60_000);
    if (minutes < 1) return;
    finish(minutes);
    toast(`秒表已记入 ${minutes} 分钟专注`);
    swReset();
  };

  // 预设管理（全部可删）
  const addPreset = () => {
    const n = Math.round(Number(draftMin));
    if (!Number.isFinite(n) || n < 1 || n > 180) {
      toast("请输入 1-180 之间的分钟数");
      return;
    }
    if (presets.includes(n)) {
      toast(`${n} 分钟已经有了`);
      return;
    }
    if (presets.length >= MAX_PRESETS) {
      toast(`预设上限 ${MAX_PRESETS} 个，先删一个吧`);
      return;
    }
    setPresets((prev) => [...prev, n]);
    setPreset(n);
    setPhase("idle");
    toast(`已添加 ${n} 分钟预设`);
  };

  const removePreset = (n: number) => {
    setPresets((prev) => prev.filter((x) => x !== n));
    if (preset === n) {
      const next = presets.find((x) => x !== n);
      setPreset(next ?? 25);
    }
    toast(`已删除 ${n} 分钟预设`);
  };

  // 本周统计：memo 化——倒计时每 250ms 的 tick 不再全量重扫 sessions 历史
  const today = useToday();
  const week = useMemo(
    () =>
      lastNDays(7, today).map((k) => {
        const dayStart = keyToDate(k).getTime();
        const mins = sessions
          .filter((s) => s.endedAt >= dayStart && s.endedAt < dayStart + DAY)
          .reduce((a, s) => a + s.minutes, 0);
        return { label: "一二三四五六日"[keyToDate(k).getDay()], mins };
      }),
    [sessions, today]
  );
  const weekTotal = week.reduce((a, d) => a + d.mins, 0);
  const maxMins = Math.max(30, ...week.map((d) => d.mins));
  // 「7 天内次数」与上面的 week 一致按日历日算，跨零点由 today 驱动重算
  const count = useMemo(() => {
    const windowStart = keyToDate(addDays(today, -6)).getTime();
    return sessions.filter((s) => s.endedAt >= windowStart).length;
  }, [sessions, today]);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      {/* 星核计时器 */}
      <div className="glass noise relative flex flex-col items-center overflow-hidden rounded-[2rem] p-6 sm:p-8">
        <div
          className="pointer-events-none absolute -left-20 -top-20 h-56 w-56"
          style={{
            background: "radial-gradient(circle, rgba(124,58,237,0.16), transparent 70%)",
          }}
        />

        {/* 模式切换 */}
        <div className="relative mb-6 flex rounded-full bg-white/5 p-1">
          {(
            [
              { key: "focus", label: "专注" },
              { key: "stopwatch", label: "秒表" },
            ] as const
          ).map((m) => (
            <button
              key={m.key}
              onClick={() => switchMode(m.key)}
              className={`relative rounded-full px-5 py-1.5 text-xs transition-colors ${
                mode === m.key ? "text-white" : "text-white/40 hover:text-white/70"
              }`}
            >
              {mode === m.key && (
                <motion.span
                  layoutId="flow-mode"
                  className="absolute inset-0 rounded-full bg-white/12"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <span className="relative">{m.label}</span>
            </button>
          ))}
        </div>

        {mode === "focus" && (
          <div className="relative mb-6 flex flex-wrap items-center justify-center gap-2">
            {presets.map((m) => (
              <span key={m} className="group relative">
                <button
                  onClick={() => phase === "idle" && setPreset(m)}
                  disabled={phase !== "idle"}
                  className={`rounded-full px-4 py-1.5 text-xs transition-all ${
                    preset === m && phase === "idle"
                      ? "bg-white text-black"
                      : "bg-white/5 text-white/45 hover:bg-white/10 hover:text-white disabled:opacity-40 disabled:hover:bg-white/5"
                  }`}
                >
                  {m} 分钟
                </button>
                <button
                  onClick={() => removePreset(m)}
                  aria-label={`删除 ${m} 分钟预设`}
                  className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white/25 text-[9px] leading-none text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white/45"
                >
                  ×
                </button>
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={180}
                value={draftMin}
                onChange={(e) => setDraftMin(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addPreset()}
                aria-label="自定义分钟数"
                className="h-8 w-16 rounded-full border border-white/10 bg-black/25 px-3 text-center text-xs text-white/85 tabular-nums [color-scheme:dark] focus:border-violet-400/50 focus:outline-none"
              />
              <button
                onClick={addPreset}
                aria-label="保存自定义时长"
                title="保存为预设"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 text-sm font-bold text-white transition-transform hover:scale-110"
              >
                ＋
              </button>
            </span>
          </div>
        )}

        <div className="relative flex items-center justify-center">
          <Core
            frac={mode === "focus" ? focusFrac : swFrac}
            running={mode === "focus" ? phase === "running" : swStart !== null}
            absorb={mode === "focus"}
            celebrateId={celebrateId}
          />
          <div className="absolute flex flex-col items-center">
            <AnimatePresence>
              {celebrating && (
                <motion.p
                  initial={{ opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: -14, scale: 1 }}
                  exit={{ opacity: 0, y: -26 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="font-display mb-3 text-2xl font-black text-amber-200 drop-shadow-[0_0_16px_rgba(251,191,36,0.6)]"
                >
                  专注完成 ✨
                </motion.p>
              )}
            </AnimatePresence>
            <p className="text-5xl font-bold text-white tabular-nums drop-shadow-[0_2px_12px_rgba(5,5,11,0.9)] sm:text-6xl">
              {mode === "focus"
                ? phase === "idle"
                  ? `${p2(preset)}:00`
                  : fmt(remaining)
                : fmtUp(swElapsed)}
            </p>
            <p className="mt-2 text-xs tracking-[0.3em] text-white/40 uppercase">
              {mode === "focus"
                ? phase === "running"
                  ? "Flowing"
                  : phase === "paused"
                    ? "Paused"
                    : "Ready"
                : swStart !== null
                  ? "Timing"
                  : swBase > 0
                    ? "Paused"
                    : "Ready"}
            </p>
          </div>
        </div>

        <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
          {mode === "focus" ? (
            <>
              {phase !== "running" ? (
                <button
                  onClick={start}
                  className="animate-gradient rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 px-8 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(124,58,237,0.4)] transition-transform duration-300 hover:scale-105"
                >
                  {phase === "paused" ? "继续" : "开始专注"}
                  {!isPlus && phase === "idle" && (
                    <span className="ml-1.5 text-[9px] text-amber-300/80">Plus</span>
                  )}
                </button>
              ) : (
                <>
                  <button
                    onClick={askPause}
                    className="glass rounded-full px-8 py-3 text-sm font-medium text-white/85 transition-all hover:border-white/30 hover:bg-white/10"
                  >
                    暂停
                  </button>
                  <button
                    onClick={askFinish}
                    className="rounded-full px-5 py-3 text-xs text-white/40 transition-colors hover:text-rose-300"
                  >
                    结束并记录
                  </button>
                </>
              )}
              {phase === "paused" && (
                <button
                  onClick={() => {
                    setPhase("idle");
                    setRemaining(0);
                  }}
                  className="rounded-full px-5 py-3 text-xs text-white/40 transition-colors hover:text-rose-300"
                >
                  重置
                </button>
              )}
            </>
          ) : (
            <>
              <button
                onClick={swToggle}
                className={
                  swStart !== null
                    ? "glass rounded-full px-8 py-3 text-sm font-medium text-white/85 transition-all hover:border-white/30 hover:bg-white/10"
                    : "animate-gradient rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-500 px-8 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(34,211,238,0.35)] transition-transform duration-300 hover:scale-105"
                }
              >
                {swStart !== null ? "暂停" : swBase > 0 ? "继续" : "开始计时"}
                {!isPlus && swStart === null && swBase === 0 && (
                  <span className="ml-1.5 text-[9px] text-amber-300/80">Plus</span>
                )}
              </button>
              {swElapsed >= 60_000 && (
                <button
                  onClick={swLog}
                  className="rounded-full bg-white/10 px-5 py-3 text-xs font-medium text-white/80 transition-all hover:bg-white/20"
                >
                  记入专注 · {Math.floor(swElapsed / 60_000)} 分钟
                </button>
              )}
              {swElapsed > 0 && (
                <button
                  onClick={swReset}
                  className="rounded-full px-5 py-3 text-xs text-white/40 transition-colors hover:text-rose-300"
                >
                  重置
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* 本周曲线 */}
      <div className="glass relative flex flex-col overflow-hidden rounded-[2rem] p-6">
        <div
          className="pointer-events-none absolute -right-20 -bottom-20 h-48 w-48"
          style={{
            background: "radial-gradient(circle, rgba(34,211,238,0.13), transparent 70%)",
          }}
        />
        <div className="relative mb-6">
          <p className="text-xs tracking-[0.25em] text-white/35 uppercase">
            This Week
          </p>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-4xl font-semibold text-white tabular-nums">
              {weekTotal}
            </span>
            <span className="text-sm text-white/40">分钟 · {count} 段</span>
          </div>
        </div>

        <div className="relative flex flex-1 items-end gap-2.5">
          {week.map((d, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-2">
              <motion.div
                initial={{ height: 2 }}
                whileInView={{ height: `${Math.max(3, (d.mins / maxMins) * 140)}px` }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                title={`${d.mins} 分钟`}
                className={`w-full rounded-full ${
                  d.mins > 0
                    ? "bg-gradient-to-t from-violet-500 to-cyan-400"
                    : "bg-white/8"
                }`}
              />
              <span className="text-[10px] text-white/30">{d.label}</span>
            </div>
          ))}
        </div>

        {sessions.length > 0 && (
          <button
            onClick={() => setSessions([])}
            className="relative mt-6 self-start text-[11px] text-white/25 transition-colors hover:text-rose-300"
          >
            清空专注记录
          </button>
        )}
      </div>

      {/* 挽留弹窗（仅专注模式） */}
      <AnimatePresence>
        {confirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={() => setConfirm(null)}
            className="fixed inset-0 z-[65] flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="glass relative w-full max-w-sm overflow-hidden rounded-[2rem] p-8 text-center"
            >
              <div
                className="pointer-events-none absolute -right-16 -top-16 h-44 w-44"
                style={{
                  background:
                    "radial-gradient(circle, rgba(124,58,237,0.2), transparent 70%)",
                }}
              />
              <motion.div
                animate={{ scale: [1, 1.18, 1], opacity: [0.8, 1, 0.8] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                className="relative mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-2xl shadow-[0_0_26px_rgba(232,121,249,0.5)]"
              >
                ✦
              </motion.div>
              <h3 className="font-display relative text-2xl font-bold text-white">
                再坚持一下
              </h3>
              <p className="relative mt-4 min-h-[3rem] text-sm leading-relaxed text-white/60">
                {ENCOURAGE[encourage]}
              </p>
              <div className="relative mt-7 flex flex-col gap-3">
                <button
                  onClick={() => setConfirm(null)}
                  className="animate-gradient rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 py-3 text-sm font-bold text-black transition-transform duration-300 hover:scale-[1.03]"
                >
                  继续计时
                </button>
                <button
                  onClick={() => {
                    if (confirm === "pause") doPause();
                    else stopEarly();
                    setConfirm(null);
                  }}
                  className="rounded-full border border-rose-300/30 py-2.5 text-xs text-rose-200/70 transition-colors hover:bg-rose-300/10 hover:text-rose-200"
                >
                  坚定取消
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
