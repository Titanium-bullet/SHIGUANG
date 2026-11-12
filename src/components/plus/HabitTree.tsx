import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { todayKey } from "../../lib/habits";
import { daysBetween } from "../../lib/lab";
import { KEYS } from "../../lib/keys";
import { lastNDays } from "../../lib/time";
import { useOnScreen } from "../../hooks/useOnScreen";
import { safeWrite, usePersisted, uid } from "../../lib/storage";
import { kv } from "../../lib/store";
import { useSettings } from "../../lib/settings";
import { askConfirm } from "../../lib/confirm";
import { usePlusGate } from "../../hooks/usePlusGate";
import { toast } from "../../lib/toast";

/* ============ 自定义树习惯 ============ */

export type TreeHabit = {
  id: string;
  title: string;
  emoji: string;
};

const EMOJIS = ["📚", "🏃", "🧘", "✍️", "🎸", "🎨", "💧", "☀️", "🌙", "🌱", "⚡", "🔥"];

/** 追加的树习惯列表（与六件事无关，完全自定义），存 aurora-tree-habits-v1 */
function useTreeHabits() {
  const [habits, setHabits] = usePersisted<TreeHabit[]>(KEYS.treeHabits.key, []);
  const add = (title: string, emoji: string) => {
    const h: TreeHabit = { id: uid(), title: title.trim(), emoji };
    setHabits((prev) => [...prev, h]);
    return h;
  };
  const rename = (id: string, title: string) =>
    setHabits((prev) => prev.map((x) => (x.id === id ? { ...x, title: title.trim() } : x)));
  const remove = (id: string) => {
    setHabits((prev) => prev.filter((x) => x.id !== id));
    // 同步清理这棵树的浇水与日志数据，避免残留
    try {
      const water = JSON.parse(kv.get(WATER_KEY) ?? "{}");
      delete water[id];
      safeWrite(WATER_KEY, JSON.stringify(water));
      const log = JSON.parse(kv.get(KEYS.treeLog.key) ?? "{}");
      for (const day of Object.keys(log)) {
        log[day] = (log[day] ?? []).filter((t: string) => t !== id);
        if (log[day].length === 0) delete log[day];
      }
      safeWrite(KEYS.treeLog.key, JSON.stringify(log));
    } catch {
      /* ignore */
    }
  };
  return { habits, add, rename, remove };
}

/* ============ 数据层 ============ */

type TreeStats = {
  totalDays: number;
  currentStreak: number;
  maxStreak: number;
  breaks: number;
  daysSinceWater: number;
  wateredToday: boolean;
  dead: boolean;
  parched: boolean;
  week: boolean[];
};

const WATER_KEY = KEYS.treeWater.key; // treeId -> "YYYY-MM-DD" 最后浇水日

/** 满配示范树：365 天参天大树的 stats（生长剧场与空态 demo 共用） */
const FULL_GROWN_STATS: TreeStats = {
  totalDays: 365,
  currentStreak: 200,
  maxStreak: 200,
  breaks: 3,
  daysSinceWater: 0,
  wateredToday: true,
  dead: false,
  parched: false,
  week: Array.from({ length: 7 }, () => true),
};

/** 剧场字幕节点：[进度百分比, 文案] */
const SHOWCASE_NOTES: [number, string][] = [
  [0, "第 1 天 · 一粒种子埋进了土里"],
  [5, "第 7 天 · 嫩芽破土，第一片叶子展开"],
  [20, "第 30 天 · 幼苗长出了自己的枝干"],
  [45, "第 90 天 · 树冠成形，绿叶成片"],
  [65, "第 180 天 · 枝头冒出了第一批花苞"],
  [80, "第 250 天 · 繁花盛放，蝴蝶也来了"],
  [95, "第 365 天 · 金果压枝——参天古树，一年了"],
];

/* ---- 剧场控件（空态 demo 与主视图共用） ---- */

function ShowcaseCaption({
  caption,
  progress,
}: {
  caption: string;
  progress: number;
}) {
  return (
    <div className="absolute bottom-3 left-1/2 z-10 w-[85%] -translate-x-1/2">
      <div className="glass rounded-2xl px-4 py-2.5 text-center">
        <p className="text-xs leading-relaxed text-white/75">{caption}</p>
        <div className="mt-2 h-0.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-[width] duration-200"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function ShowcaseTimeline({
  progress,
  onJump,
}: {
  progress: number;
  onJump: (day: number) => void;
}) {
  return (
    <div className="absolute left-2 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-3 sm:flex">
      {SHOWCASE_NOTES.map(([day, note]) => (
        <button
          key={day}
          onClick={() => onJump(day)}
          title={note}
          className={`flex h-7 items-center gap-1.5 rounded-full px-2 text-[9px] transition-all ${
            progress * 100 >= day
              ? "bg-emerald-400/20 text-emerald-200"
              : "bg-white/5 text-white/25 hover:text-white/50"
          }`}
        >
          <span className="h-1 w-1 rounded-full bg-current" />
          第 {Math.round((day / 100) * 365)} 天
        </button>
      ))}
    </div>
  );
}

function ShowcaseSpeed({
  duration,
  onChange,
}: {
  duration: number;
  onChange: (s: number) => void;
}) {
  return (
    <div className="glass rounded-2xl px-3 py-2.5">
      <p className="mb-1.5 text-[10px] tracking-widest text-white/30 uppercase">
        播放速度
      </p>
      <div className="flex gap-1.5">
        {[
          { s: 4000, l: "快 4s" },
          { s: 8000, l: "标准 8s" },
          { s: 15000, l: "慢 15s" },
        ].map((o) => (
          <button
            key={o.s}
            onClick={() => onChange(o.s)}
            className={`flex-1 rounded-lg py-1 text-[10px] transition-all ${
              duration === o.s
                ? "bg-emerald-400/25 text-emerald-200"
                : "bg-white/5 text-white/35 hover:text-white/60"
            }`}
          >
            {o.l}
          </button>
        ))}
      </div>
    </div>
  );
}

function computeStats(treeId: string): TreeStats {
  let lastWater = "";
  try {
    const all = JSON.parse(kv.get(WATER_KEY) ?? "{}");
    lastWater = all[treeId] ?? "";
  } catch {
    /* ignore */
  }

  if (!lastWater) {
    return {
      totalDays: 0, currentStreak: 0, maxStreak: 0, breaks: 0,
      daysSinceWater: Infinity, wateredToday: false, dead: false, parched: false,
      week: Array.from({ length: 7 }, () => false),
    };
  }

  // 从种下之日起逐日统计（浇水日=手动点按钮记录的日期）
  const now = new Date();
  const today = todayKey();

  // 简化：以最后浇水日为锚，当前连续 = 从最后浇水日往回连续有记录
  // 实际完整统计需要历史记录；此处用 aurora-tree-log-v1 存每日浇水记录
  let log: Record<string, string[]> = {};
  try {
    log = JSON.parse(kv.get(KEYS.treeLog.key) ?? "{}");
  } catch {
    /* ignore */
  }
  const myDays = Object.keys(log).filter((k) => (log[k] ?? []).includes(treeId)).sort();

  const daySet = new Set(myDays);
  const [y0, m0, d0] = (myDays[0] ?? lastWater).split("-").map(Number);
  const start = new Date(y0, m0 - 1, d0);

  let max = 0, run = 0, breaks = 0;
  for (let d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
    if (daySet.has(todayKey(d))) {
      run++;
      if (run > max) max = run;
    } else {
      if (run > 0 || d.getTime() !== start.getTime()) breaks++;
      run = 0;
    }
  }

  let cur = 0;
  const probe = new Date(now);
  if (!daySet.has(today)) probe.setDate(probe.getDate() - 1);
  for (;;) {
    if (daySet.has(todayKey(probe))) {
      cur++;
      probe.setDate(probe.getDate() - 1);
    } else break;
  }

  // daysBetween 内部 Math.round，跨夏令时安全；此处语义 = 今天与最后浇水日相差几天
  const daysSinceWater = daysBetween(lastWater, today);

  const week: boolean[] = lastNDays(7, today).map(
    (k) => (log[k] ?? []).includes(treeId)
  );

  return {
    totalDays: myDays.length,
    currentStreak: cur,
    maxStreak: max,
    breaks,
    daysSinceWater,
    wateredToday: lastWater === today,
    parched: daysSinceWater >= 4 && daysSinceWater < 14,
    dead: daysSinceWater >= 14,
    week,
  };
}

function waterTree(treeId: string) {
  try {
    const log = JSON.parse(kv.get(KEYS.treeLog.key) ?? "{}");
    const today = todayKey();
    log[today] = [...new Set([...(log[today] ?? []), treeId])];
    safeWrite(KEYS.treeLog.key, JSON.stringify(log));
    const water = JSON.parse(kv.get(WATER_KEY) ?? "{}");
    water[treeId] = today;
    safeWrite(WATER_KEY, JSON.stringify(water));
  } catch {
    /* ignore */
  }
}

const STAGES = [
  { min: 0, label: "种子", emoji: "🌱" },
  { min: 7, label: "幼苗", emoji: "🌿" },
  { min: 30, label: "小树", emoji: "🌳" },
  { min: 90, label: "成树", emoji: "🌲" },
  { min: 180, label: "开花树", emoji: "🌸" },
  { min: 365, label: "参天古树", emoji: "✨" },
];

function stageOf(days: number) {
  let s = STAGES[0];
  for (const st of STAGES) if (days >= st.min) s = st;
  return s;
}

/* ============ 画布 ============ */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Node = {
  angle: number; len: number; w: number; phase: number;
  depth: number; children: Node[]; leafSeed: number; bend: number;
  leaves?: LeafProp[];
};

type LeafProp = { angle: number; dist: number; fallAt: number; drift: number };

function buildTree(levels: number, rand: () => number): Node {
  const recurse = (depth: number): Node => {
    const tip = depth >= levels || rand() < 0.06;
    const children: Node[] = [];
    if (!tip) {
      const n = 2 + (rand() < 0.3 ? 1 : 0);
      for (let i = 0; i < n; i++) children.push(recurse(depth + 1));
    }
    return { angle: 0, len: 0.7 + rand() * 0.16, w: Math.max(1, (levels - depth) * 1.4),
             phase: rand() * Math.PI * 2, depth, children, leafSeed: Math.floor(rand() * 1e6),
             bend: (rand() - 0.5) * 0.4 };
  };
  const root = recurse(0);
  const assign = (node: Node) => {
    const n = node.children.length;
    node.children.forEach((c, i) => {
      c.angle = (i - (n - 1) / 2) * (0.5 + rand() * 0.25) + (rand() - 0.5) * 0.2;
      assign(c);
    });
  };
  assign(root);
  return root;
}

type Leaf = { x: number; y: number; ground: boolean; ph: number; size: number; spin: number };


/* ---- 枯萎颜色渐变工具（参考方案） ---- */
const lerpC = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
const mixC = (a: [number, number, number], b: [number, number, number], t: number) =>
  `rgb(${lerpC(a[0], b[0], t)},${lerpC(a[1], b[1], t)},${lerpC(a[2], b[2], t)})`;

// 叶色 ramp：绿[5种] → 干黄 → 枯褐，33 档
const LEAF_GREENS: [number, number, number][] = [
  [78, 154, 62], [99, 178, 74], [62, 132, 52], [117, 192, 90], [86, 159, 66],
];
const C_DRY: [number, number, number] = [215, 169, 63];
const C_DEAD: [number, number, number] = [138, 90, 43];
const C_FALLEN: [number, number, number] = [122, 83, 38];
const C_BARK: [number, number, number] = [107, 74, 47];
const C_BARK_LIGHT: [number, number, number] = [138, 100, 64];
const C_BARK_DEAD: [number, number, number] = [132, 124, 111];
const C_GROUND: [number, number, number] = [143, 175, 107];
const C_GROUND_DEAD: [number, number, number] = [156, 149, 133];

const RAMP_STEPS = 33;
// 每种绿叶 → 干黄 → 枯褐
const leafRamps = LEAF_GREENS.map((green) =>
  Array.from({ length: RAMP_STEPS }, (_, i) => {
    const t = i / (RAMP_STEPS - 1);
    return t < 0.5 ? mixC(green, C_DRY, t * 2) : mixC(C_DRY, C_DEAD, (t - 0.5) * 2);
  })
);
const fallRamp = Array.from({ length: RAMP_STEPS }, (_, i) =>
  mixC(C_DEAD, C_FALLEN, i / (RAMP_STEPS - 1))
);
const barkRamp = Array.from({ length: RAMP_STEPS }, (_, i) => ({
  main: mixC(C_BARK, C_BARK_DEAD, i / (RAMP_STEPS - 1)),
  light: mixC(C_BARK_LIGHT, C_BARK_DEAD, i / (RAMP_STEPS - 1)),
}));

function TreeCanvas({ stats, replayStart, waterAnimKey, replayMs }: {
  stats: TreeStats; replayStart: number | null; waterAnimKey: number; replayMs: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { motionOn } = useSettings();
  const treeRef = useRef<Node | null>(null);
  const randRef = useRef(mulberry32(20260829));
  const levels = Math.min(9, 4 + Math.floor(stats.maxStreak / 10));
  if (!treeRef.current) treeRef.current = buildTree(levels, randRef.current);

  // 剧场播放时长经 ref 读取：切速度时不重建动画循环，draw 每帧取最新值
  const replayMsRef = useRef(replayMs);
  replayMsRef.current = replayMs;

  // 离屏暂停：整树重绘开销大，滚出视野就停 rAF，别跟同页动画（如静·方块）抢帧
  const { visibleRef, wakeRef } = useOnScreen(canvasRef);

  const decay = stats.dead ? 0
    : stats.parched ? Math.max(0.25, 1 - (stats.daysSinceWater - 3) * 0.07) : 1;

  // 把 stats/decay 存 ref，避免 effect 因引用变化而频繁重建（剧场卡顿根因）
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const decayRef = useRef(decay);
  decayRef.current = decay;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0, w = 0, h = 0, trunkBaseY = 0;
    // 地面渐变只依赖 (trunkBase, h, _wither)，缓存到 resize 失效，不再每帧重建
    let groundGrad: CanvasGradient | null = null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const leafRand = mulberry32(777);
    const _stats = statsRef.current;
    const _decay = decayRef.current;
    // 成熟度（0→1，满 365 天）：树干上限、枝长占比、枝条粗细都随它加宽，
    // 参天大树明显更宽，幼树保持纤细
    const _maturity = Math.min(stats.totalDays, 365) / 365;
    // 纵向略收敛 + 画布加高（26/32rem）：树冠更宽的同时保证树顶不被画布裁掉
    const _branchLenK = 0.44 + _maturity * 0.1;
    const _branchWK = 1 + _maturity * 0.3;
    // wither: 0=健康 → 1=完全枯死（daysSinceWater 0→14 映射）
    const _wither = _stats.dead ? 1
      : _stats.parched ? Math.min(1, (_stats.daysSinceWater - 3) / 10)
      : 0;
    const _witherStep = Math.round(_wither * (RAMP_STEPS - 1));

    const fallingLeaves: Leaf[] = Array.from(
      { length: _stats.parched ? Math.min(14, _stats.daysSinceWater * 2) : _stats.breaks > 0 ? 3 : 0 },
      () => ({ x: leafRand(), y: leafRand(), ground: false, ph: leafRand() * 7, size: 2.5 + leafRand() * 2, spin: leafRand() * 7 })
    );
    const groundLeaves: Leaf[] = Array.from(
      { length: Math.min(12, _stats.breaks + (_stats.dead ? 8 : _stats.parched ? Math.floor((_stats.daysSinceWater - 3) * 0.8) : 0)) },
      () => ({ x: leafRand(), y: 0.85 + leafRand() * 0.13, ground: true, ph: leafRand() * 7, size: 2.5 + leafRand() * 2.5, spin: leafRand() * 7 })
    );

    const buds = Math.floor(_stats.maxStreak / 7);
    const blooms = Math.floor(_stats.maxStreak / 30) * 5;
    const golds = _stats.maxStreak >= 100 ? Math.floor(_stats.maxStreak / 100) * 6 : 0;

    type Flower = { t: number; kind: 0 | 1 | 2; size: number; ph: number };
    const flowers: Flower[] = [];
    for (let i = 0; i < buds + blooms + golds; i++) {
      const kind: 0 | 1 | 2 = i < golds ? 2 : i < golds + blooms ? 1 : 0;
      flowers.push({ t: leafRand(), kind, size: 2.4 + leafRand() * 2.2, ph: leafRand() * 7 });
    }

    const waterAt = waterAnimKey > 0 ? performance.now() : -1e9;

    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      groundGrad = null; // 尺寸变了，渐变缓存失效
    };
    resize();

    const tree = treeRef.current!;
    // 预生成每枝叶簇属性（确定性 seed，值与原先每帧重建的结果完全一致）
    const precomputeLeaves = (node: Node) => {
      if (node.children.length === 0) {
        const count = Math.floor(8 + _decay * 6);
        const seed = mulberry32(node.leafSeed);
        node.leaves = Array.from({ length: count }, () => ({
          angle: seed() * Math.PI * 2,
          dist: 2 + seed() * 8,
          fallAt: 0.08 + seed() * 0.76,
          drift: (seed() - 0.5) * 2,
        }));
      }
      for (const c of node.children) precomputeLeaves(c);
    };
    precomputeLeaves(tree);
    const tips: { x: number; y: number }[] = [];
    const leafColor = (i: number, leafWither: number): string => {
      const step = Math.round(leafWither * (RAMP_STEPS - 1));
      return leafRamps[i % 5][step];
    };

    const drawNode = (node: Node, x: number, y: number, absAngle: number, len: number, t: number, growth: number) => {
      const segP = Math.max(0, Math.min(1, growth * (levels + 1) - node.depth));
      if (segP <= 0) return;
      const sway = Math.sin(t * 0.0011 + node.phase + node.depth * 0.4) * 0.15 * (node.depth / levels);
      const a = absAngle + node.angle + sway;
      const l = len * node.len * segP;
      const x2 = x + Math.cos(a) * l;
      const y2 = y + Math.sin(a) * l;

      // 有机弯枝：控制点沿法线方向偏移，每根枝条有确定性弯度
      const mx = (x + x2) / 2 + Math.cos(a + Math.PI / 2) * l * node.bend;
      const my = (y + y2) / 2 + Math.sin(a + Math.PI / 2) * l * node.bend;

      ctx.beginPath();
      const barkC = _wither > 0.02
        ? (node.depth < 2 ? barkRamp[_witherStep].main : barkRamp[_witherStep].light)
        : `rgba(94,72,58,${0.55 + 0.35 * (1 - node.depth / levels)})`;
      ctx.strokeStyle = barkC;
      ctx.globalAlpha = _stats.dead ? 0.5 : 1;
      ctx.lineWidth = node.w * segP * _branchWK;
      ctx.lineCap = "round";
      ctx.moveTo(x, y); ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (node.children.length === 0) {
        const leafP = Math.max(0, Math.min(1, (growth - 0.5) / 0.5));
        if (leafP > 0) {
          const leafProps = node.leaves!;
          const count = leafProps.length;
          for (let i = 0; i < count; i++) {
            const lp = leafProps[i];
            const lx = Math.cos(lp.angle) * lp.dist;
            const ly = Math.sin(lp.angle) * lp.dist * 0.7;
            let alpha = 0.5 * leafP;
            let fill = leafColor(i, _wither);
            let px = x2 + lx;
            let py = y2 + ly;
            let rot = lp.angle;

            // 超过阈值的叶子开始飘落
            if (_wither > lp.fallAt) {
              const ft = Math.min(1, (_wither - lp.fallAt) / (1 - lp.fallAt));
              const fall = Math.pow(ft, 1.7);
              py = y2 + fall * (trunkBaseY - y2 + 18);
              px = x2 + lx + Math.sin(ft * 7 + lp.angle) * 16 * lp.drift * ft;
              rot = lp.angle + ft * 5 * lp.drift;
              alpha *= 1 - Math.max(0, (ft - 0.72) / 0.28);
              fill = fallRamp[Math.round(ft * (RAMP_STEPS - 1))];
            }

            if (alpha <= 0.01) continue;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(rot);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = fill;
            ctx.beginPath();
            ctx.ellipse(0, 0, 3.2 * leafP, 1.6 * leafP, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.globalAlpha = 1;
        }
        tips.push({ x: x2, y: y2 });
        return;
      }
      for (const c of node.children) drawNode(c, x2, y2, a, l, t, growth);
    };

    const drawFlower = (f: Flower, tip: { x: number; y: number }, t: number, flowerP: number) => {
      const tw = 0.92 + 0.08 * Math.sin(t * 0.002 + f.ph);
      const size = f.size * flowerP * tw;
      if (f.kind === 2) {
        ctx.strokeStyle = "rgba(120,90,50,0.6)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(tip.x + 1, tip.y + size * 0.8); ctx.stroke();
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath(); ctx.arc(tip.x + 1, tip.y + size * 1.2, size * 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.5)";
        ctx.beginPath(); ctx.arc(tip.x - size * 0.25, tip.y + size * 0.9, size * 0.25, 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === 1) {
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2 + f.ph;
          ctx.fillStyle = p % 2 === 0 ? "#f9a8d4" : "#fce7f3";
          ctx.save();
          ctx.translate(tip.x + Math.cos(pa) * size * 0.7, tip.y + Math.sin(pa) * size * 0.7);
          ctx.rotate(pa);
          ctx.beginPath(); ctx.ellipse(0, 0, size * 0.6, size * 0.35, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath(); ctx.arc(tip.x, tip.y, size * 0.3, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "#86efac";
        for (let s = 0; s < 3; s++) {
          const sa = (s / 3) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(tip.x + Math.cos(sa) * size * 0.4, tip.y + Math.sin(sa) * size * 0.4, size * 0.35, size * 0.2, sa, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#c4b5fd";
        ctx.beginPath(); ctx.arc(tip.x, tip.y, size * 0.5, 0, Math.PI * 2); ctx.fill();
      }
    };

    const drawWateringCan = (cx: number, cy: number, p: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(p * Math.PI) * 0.3 - 0.15);
      ctx.strokeStyle = "rgba(180,200,220,0.8)"; ctx.lineWidth = 2; ctx.lineCap = "round";
      ctx.beginPath();
      // roundRect 存在时返回 undefined，不能用 ?? 回退（会恒走回退把壶身画两遍）
      if (ctx.roundRect) ctx.roundRect(-12, -8, 20, 16, 3);
      else ctx.strokeRect(-12, -8, 20, 16);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(18, -10); ctx.stroke();
      ctx.beginPath(); ctx.arc(-4, 0, 8, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
      if (p < 0.8) {
        ctx.fillStyle = "rgba(103,232,249,0.6)";
        for (let d = 0; d < 3; d++) {
          const dp = (p * 1.5 + d * 0.3) % 1;
          ctx.beginPath(); ctx.arc(20 + dp * 4, -8 + dp * 18, 2 - dp, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      // growth: 从 replayStart（时间戳）到剧场时长后完成，与进度条同步
      const growth = replayStart !== null
        ? Math.max(0, Math.min(1, (Date.now() - replayStart) / replayMsRef.current)) ** 0.5
        : 1;

      const maturity = _maturity;
      const trunkH = (0.08 + maturity * 0.27) * h * growth;
      // 参天大树更宽：树干上限 24→34、增速 0.035→0.07（刚种下时仍是 9 宽的细苗）
      const trunkW = Math.min(34, 9 + stats.totalDays * 0.07) * growth;
      const trunkBase = h - 24;
      trunkBaseY = trunkBase;

      if (_stats.dead) { ctx.fillStyle = "rgba(80,70,60,0.06)"; ctx.fillRect(0, 0, w, h); }

      if (_stats.wateredToday && !_stats.dead) {
        const breath = 1 + 0.06 * Math.sin(t / 900);
        const cy = trunkBase - trunkH * 1.15;
        const g = ctx.createRadialGradient(w / 2, cy, 8, w / 2, cy, trunkH * 0.9 * breath);
        g.addColorStop(0, "rgba(103,232,249,0.12)");
        g.addColorStop(0.6, "rgba(52,211,153,0.06)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }

      if (_stats.parched) {
        ctx.font = "16px sans-serif";
        ctx.fillStyle = `rgba(251,191,36,${0.5 + 0.3 * Math.sin(t / 500)})`;
        ctx.textAlign = "left";
        ctx.fillText("💧", 16, 32);
      }

      if (!groundGrad) {
        groundGrad = ctx.createLinearGradient(0, trunkBase - 8, 0, h);
        groundGrad.addColorStop(0,
          _wither > 0.02
            ? mixC(C_GROUND, C_GROUND_DEAD, _wither).replace("rgb(", "rgba(").replace(")", ",0.1)")
            : "rgba(52,211,153,0.08)"
        );
        groundGrad.addColorStop(1, "rgba(0,0,0,0)");
      }
      ctx.fillStyle = groundGrad;
      ctx.beginPath(); ctx.ellipse(w / 2, trunkBase, trunkH * 0.9, 10, 0, 0, Math.PI * 2); ctx.fill();

      for (const gl of groundLeaves) {
        ctx.save();
        ctx.translate(gl.x * w, trunkBase + gl.y * 20 - 16);
        ctx.rotate(gl.spin);
        ctx.fillStyle = _stats.dead ? "rgba(120,100,70,0.3)" : "rgba(217,180,86,0.35)";
        ctx.beginPath(); ctx.ellipse(0, 0, gl.size, gl.size * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      tips.length = 0;
      ctx.beginPath();
      const trunkColor = _wither > 0.02 ? barkRamp[_witherStep].main : "rgba(94,72,58,0.9)";
      ctx.strokeStyle = trunkColor;
      ctx.globalAlpha = _stats.dead ? 0.5 : 1;
      ctx.lineWidth = trunkW; ctx.lineCap = "round";
      // 主干微弯，避免呆板的直线
      ctx.moveTo(w / 2, trunkBase);
      ctx.quadraticCurveTo(w / 2 + trunkH * 0.045, trunkBase - trunkH * 0.55, w / 2, trunkBase - trunkH);
      ctx.stroke();
      ctx.globalAlpha = 1;

      drawNode(tree, w / 2, trunkBase - trunkH, -Math.PI / 2, trunkH * _branchLenK, t, growth);

      const flowerP = Math.max(0, Math.min(1, (growth - 0.72) / 0.28));
      if (flowerP > 0 && tips.length > 0 && !_stats.dead) {
        for (const f of flowers) {
          const tip = tips[Math.floor(f.t * tips.length)];
          drawFlower(f, tip, t, flowerP);
        }
      }

      // 树冠柔光：给树冠罩一层低透明度氛围色
      if (tips.length > 0 && growth > 0.5 && !_stats.dead) {
        let ax = 0, ay = 0;
        for (const tp of tips) { ax += tp.x; ay += tp.y; }
        ax /= tips.length; ay /= tips.length;
        const glowR = Math.max(40, trunkH * 0.85);
        const glow = ctx.createRadialGradient(ax, ay, 10, ax, ay, glowR);
        glow.addColorStop(0, _stats.parched ? "rgba(251,191,36,0.06)" : "rgba(125,232,180,0.07)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(ax - glowR, ay - glowR, glowR * 2, glowR * 2);
      }

      // 古树星光：参天古树（≥365 天）的树冠点缀闪烁星屑
      if (_stats.maxStreak >= 365 && !_stats.dead && growth > 0.9 && tips.length > 0) {
        for (let i = 0; i < 10; i++) {
          const tp = tips[(i * 7 + 3) % tips.length];
          const twk = 0.5 + 0.5 * Math.sin(t / 260 + i * 1.9);
          ctx.globalAlpha = twk * 0.8;
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(tp.x + Math.sin(i * 3.1) * 5, tp.y - 2 - (i % 3) * 3, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      if (growth > 0.9 && fallingLeaves.length > 0) {
        for (const lf of fallingLeaves) {
          if (motionOn) { lf.y += lf.size * 0.002; if (lf.y > 0.85) lf.y = 0.1; }
          const lx = w / 2 + (lf.x - 0.5) * trunkH * 1.6 + Math.sin(t * 0.002 + lf.ph) * 14;
          const ly = trunkBase - trunkH * 0.5 + lf.y * trunkH * 0.6;
          ctx.save(); ctx.translate(lx, ly); ctx.rotate(Math.sin(t * 0.002 + lf.spin));
          ctx.fillStyle = _stats.dead ? "rgba(120,100,70,0.4)" : "rgba(217,180,86,0.4)";
          ctx.beginPath(); ctx.ellipse(0, 0, lf.size, lf.size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }

      if (_stats.dead) {
        ctx.font = "600 13px sans-serif";
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.textAlign = "center";
        ctx.fillText("枯萎 · 重新种下吧", w / 2, trunkBase - trunkH - 16);
      }

      const wSince = performance.now() - waterAt;
      if (wSince >= 0 && wSince < 1200) {
        drawWateringCan(w / 2 + trunkH * 0.5, trunkBase - trunkH * 0.3, wSince / 1200);
      }

      raf = 0;
      if (motionOn && visibleRef.current) raf = requestAnimationFrame(draw);
    };

    // 循环入口：仅在画布可见且未在跑时启动；滚回视野时由 useOnScreen 唤醒
    const kick = () => {
      if (motionOn && raf === 0 && visibleRef.current) {
        raf = requestAnimationFrame(draw);
      }
    };
    wakeRef.current = kick;

    // resize 防抖：拖拽窗口时每秒几十次事件，重设 backing store 是重活
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resize();
        if (motionOn) kick();
        else draw(performance.now());
      }, 150);
    };
    window.addEventListener("resize", onResize);

    if (!motionOn) draw(performance.now());
    else kick();

    return () => {
      wakeRef.current = () => {};
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
    };
    // 刻意不依赖 stats/decay：画布按挂载时快照绘制（trunkH 除外，见 draw 内），
    // 统计变化由右侧面板刷新呈现，避免每次浇水整棵树重挂
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motionOn, replayStart, waterAnimKey, levels]);

  return <canvas ref={canvasRef} className="relative h-[26rem] w-full sm:h-[32rem]" />;
}

/* ============ 主组件 ============ */

export default function HabitTree() {
  const { motionOn } = useSettings();
  const { isPlus, gate } = usePlusGate();
  const { habits, add, rename, remove } = useTreeHabits();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [growthShow, setGrowthShow] = useState(0);
  const [showcaseProgress, setShowcaseProgress] = useState(0);
  const [showcaseDuration, setShowcaseDuration] = useState(8000);
  const [waterKey, setWaterKey] = useState(0);
  const [statsTick, setStatsTick] = useState(0);

  const selected = habits.find((h) => h.id === selectedId) ?? habits[0] ?? null;
  // 全部树的 stats 一次算完（Map 缓存）：剧场进度每 100ms 触发的重渲染不再
  // 逐树 2×JSON.parse + 逐日循环重算；statsTick 是刻意的缓存失效开关
  // （computeStats 直读 kv，跨零点/浇水后需要推进重算）
  const statsById = useMemo(() => {
    const m = new Map<string, TreeStats>();
    for (const h of habits) m.set(h.id, computeStats(h.id));
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habits, statsTick]);
  const stats = selected ? statsById.get(selected.id) ?? null : null;

  // 种新习惯表单
  const [newTitle, setNewTitle] = useState("");
  const [newEmoji, setNewEmoji] = useState(EMOJIS[0]);

  const plant = () => {
    const t = newTitle.trim();
    if (!t) return;
    // 种树是 Plus 权益：免费用户点任何「种」入口都引导到会员卡
    if (!gate("习惯进化树")) return;
    const h = add(t, newEmoji);
    waterTree(h.id); // 种下当天算浇水
    setSelectedId(h.id);
    setNewTitle("");
    setStatsTick((n) => n + 1);
    setWaterKey((k) => k + 1);
    toast(`「${t}」种下了 🌱 每天来浇水`);
  };

  const water = () => {
    if (!selected) return;
    if (stats?.wateredToday) { toast("今天已经浇过水了 ✦"); return; }
    waterTree(selected.id);
    setStatsTick((n) => n + 1);
    setWaterKey((k) => k + 1);
    toast("浇水 ✧ 树又长了一点");
  };

  const wateredToday = stats?.wateredToday ?? false;
  const prevWatered = useRef(false);
  useEffect(() => {
    if (wateredToday && !prevWatered.current) setWaterKey((k) => k + 1);
    prevWatered.current = wateredToday;
  }, [wateredToday]);

  const totalDays = stats?.totalDays ?? 0;
  const prevStage = useRef(-1);
  useEffect(() => {
    const st = stageOf(totalDays);
    if (prevStage.current >= 0 && st.min > prevStage.current) {
      toast(`你的树升到了「${st.label}」${st.emoji}`);
    }
    prevStage.current = st.min;
  }, [totalDays]);

  // 剧场进度跟踪（必须位于所有提前 return 之前，保证 hook 顺序稳定）。
  // 进度归零在 startShowcase/jumpToShowcase 处理器里做，effect 只负责推进。
  useEffect(() => {
    if (!growthShow) return;
    const t0 = growthShow;
    const id = window.setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / showcaseDuration);
      setShowcaseProgress(p);
      if (p >= 1) window.clearInterval(id);
    }, 100);
    return () => window.clearInterval(id);
  }, [growthShow, showcaseDuration]);

  // 跨零点自动刷新：开着 App 过午夜时，缺水天数与今日浇水状态要及时更新
  const lastDayRef = useRef(todayKey());
  useEffect(() => {
    if (habits.length === 0) return;
    const id = window.setInterval(() => {
      if (todayKey() !== lastDayRef.current) {
        lastDayRef.current = todayKey();
        setStatsTick((n) => n + 1);
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [habits.length]);

  // 重命名 / 移除
  const [renaming, setRenaming] = useState(false);
  const [renameText, setRenameText] = useState("");
  const startRename = () => {
    if (!selected) return;
    setRenameText(selected.title);
    setRenaming(true);
  };
  const commitRename = () => {
    const t = renameText.trim();
    if (selected && t && t !== selected.title) {
      rename(selected.id, t);
      toast("已重命名 ✎");
    }
    setRenaming(false);
  };
  const removeTree = async () => {
    if (!selected) return;
    const ok = await askConfirm(
      `确定移除「${selected.title}」的树吗？浇水记录会一并删除，无法恢复。`
    );
    if (!ok) return;
    remove(selected.id);
    setSelectedId(null);
    setStatsTick((n) => n + 1);
    toast("树已移除 🍂");
  };

  /* --- 剧场控制（须在空态 return 之前定义，空态 demo 与主视图共用） --- */

  // 跳转到剧场某天数节点
  const jumpToShowcase = (day: number) => {
    if (!growthShow) return;
    const target = (day / 100) * showcaseDuration;
    setGrowthShow(Date.now() - target);
    setShowcaseProgress(day / 100);
  };

  // 进入/退出生长剧场（无动画时明确提示，而不是静默无反应）
  const toggleShowcase = () => {
    if (!motionOn) {
      toast("生长剧场需要动效支持，请先在导航栏打开动画 ✦");
      return;
    }
    if (growthShow) {
      setGrowthShow(0);
    } else {
      setShowcaseProgress(0);
      setGrowthShow(Date.now());
    }
  };

  // 根据进度选当前字幕
  const showcaseCaption = (() => {
    let note = SHOWCASE_NOTES[0][1];
    for (const [d, n] of SHOWCASE_NOTES) {
      if (showcaseProgress * 100 >= d) note = n;
    }
    return note;
  })();

  /* --- 空态：直接展示参天大树 demo；剧场免费看；种树引导开通 Plus --- */
  if (habits.length === 0) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
        {/* demo 画布 */}
        <div className="glass noise relative overflow-hidden rounded-[2rem] p-4">
          <div className="pointer-events-none absolute -left-20 -top-20 h-56 w-56"
            style={{ background: "radial-gradient(circle, rgba(52,211,153,0.1), transparent 70%)" }} />
          <div className="absolute right-4 top-4 z-10 flex items-center gap-2 rounded-full bg-black/40 px-3 py-1.5 backdrop-blur-sm">
            <span className="text-sm">🌳</span>
            <span className="text-[11px] font-medium text-white/70">参天古树 · 示范</span>
          </div>
          <TreeCanvas
            key={growthShow ? `show-${growthShow}` : "demo"}
            stats={FULL_GROWN_STATS}
            replayStart={growthShow || null}
            waterAnimKey={waterKey}
            replayMs={showcaseDuration}
          />
          {growthShow && (
            <ShowcaseCaption caption={showcaseCaption} progress={showcaseProgress} />
          )}
          {growthShow && (
            <ShowcaseTimeline progress={showcaseProgress} onJump={jumpToShowcase} />
          )}
        </div>

        {/* 右列 */}
        <div className="flex flex-col gap-4">
          <div className="glass relative flex-1 overflow-hidden rounded-[2rem] p-5">
            <div className="pointer-events-none absolute -right-14 -bottom-14 h-36 w-36"
              style={{ background: "radial-gradient(circle, rgba(52,211,153,0.12), transparent 70%)" }} />
            <h3 className="font-display relative text-lg font-bold text-white">
              一年后，它长这样
            </h3>
            <p className="relative mt-2 text-xs leading-relaxed text-white/50">
              每天来浇一次水：7 天结花苞、30 天繁花盛放、100 天金果压枝——
              坚持一年，就是左边这棵参天大树。
            </p>
            <div className="relative mt-4 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-base font-semibold text-white tabular-nums">365</p>
                <p className="text-[9px] text-white/35">天</p>
              </div>
              <div>
                <p className="text-base font-semibold text-white tabular-nums">200</p>
                <p className="text-[9px] text-white/35">天连续</p>
              </div>
              <div>
                <p className="text-base font-semibold text-white">✨</p>
                <p className="text-[9px] text-white/35">金果满枝</p>
              </div>
            </div>
            <p className="relative mt-4 text-[10px] leading-relaxed text-white/25">
              断签会落叶、4 天不浇缺水——它诚实地映照你的坚持。
            </p>
          </div>

          {isPlus ? (
            /* Plus 用户：种植表单 */
            <div className="glass relative overflow-hidden rounded-2xl p-4">
              <p className="mb-2 text-[10px] tracking-widest text-white/30 uppercase">
                种下你的第一棵树
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    onClick={() => setNewEmoji(e)}
                    className={`flex h-8 w-8 items-center justify-center rounded-xl text-base transition-all ${
                      newEmoji === e ? "bg-white/15 ring-1 ring-white/30" : "bg-white/5 opacity-50 hover:opacity-80"
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && plant()}
                  placeholder="想养成什么习惯？"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white/85 placeholder:text-white/25 focus:border-emerald-300/50 focus:outline-none"
                />
                <button
                  onClick={plant}
                  disabled={!newTitle.trim()}
                  className="h-10 shrink-0 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-4 text-sm font-medium text-black transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  种下
                </button>
              </div>
            </div>
          ) : (
            /* 免费用户：种树按钮引导开通（与其他 Plus 功能一致） */
            <button
              onClick={() => gate("习惯进化树")}
              className="rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 py-3 text-sm font-medium text-black shadow-[0_0_20px_rgba(52,211,153,0.35)] transition-all hover:scale-[1.02]"
            >
              种下你的第一棵树
              {!isPlus && (
                <span className="ml-1.5 text-[9px] text-amber-300/80">Plus</span>
              )}
            </button>
          )}

          {/* 生长剧场：免费可看 */}
          <button
            onClick={toggleShowcase}
            className="glass rounded-2xl py-2.5 text-xs text-white/70 transition-all hover:border-emerald-300/40 hover:text-emerald-200"
          >
            {growthShow ? "✕ 退出剧场" : "▶ 从种子长到参天大树"}
          </button>
          {growthShow > 0 && (
            <ShowcaseSpeed duration={showcaseDuration} onChange={setShowcaseDuration} />
          )}
        </div>
      </div>
    );
  }

  if (!selected || !stats) return null;
  const stage = stageOf(stats.totalDays);

  // 生长剧场：满配 stats 替换真实 stats，配合 growth 动画回放
  const showcaseStats: TreeStats = growthShow
    ? FULL_GROWN_STATS
    : stats;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
      {/* 画布 */}
      <div className="glass noise relative overflow-hidden rounded-[2rem] p-4">
        <div className="pointer-events-none absolute -left-20 -top-20 h-56 w-56"
          style={{ background: "radial-gradient(circle, rgba(52,211,153,0.1), transparent 70%)" }} />

        {habits.length > 1 && (
          <div className="absolute left-4 top-4 z-10 flex flex-wrap gap-1.5">
            {habits.map((h) => {
              const s = statsById.get(h.id)!;
              const st = stageOf(s.totalDays);
              return (
                <button
                  key={h.id}
                  onClick={() => setSelectedId(h.id)}
                  title={h.title}
                  className={`relative flex h-9 w-9 items-center justify-center rounded-xl text-sm transition-all ${
                    h.id === selected.id ? "bg-white/15 ring-1 ring-white/25" : "bg-white/5 opacity-50 hover:opacity-80"
                  }`}
                >
                  {s.dead ? "🥀" : st.emoji}
                  {!s.wateredToday && !s.dead && (
                    <span
                      title="今天还没浇水"
                      className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="absolute right-4 top-4 z-10 flex items-center gap-2 rounded-full bg-black/40 px-3 py-1.5 backdrop-blur-sm">
          <span className="text-sm">{stats.dead ? "🥀" : stage.emoji}</span>
          <span className={`text-[11px] font-medium ${stats.dead ? "text-white/40" : "text-white/70"}`}>
            {stats.dead ? "枯萎" : stage.label}
          </span>
        </div>

        <TreeCanvas
          key={growthShow ? `show-${growthShow}` : selected.id}
          stats={showcaseStats}
          replayStart={growthShow || null}
          waterAnimKey={waterKey}
          replayMs={showcaseDuration}
        />

        {/* 剧场字幕 + 进度 */}
        {growthShow && (
          <ShowcaseCaption caption={showcaseCaption} progress={showcaseProgress} />
        )}

        {/* 左侧时间轴标注（剧场模式下显示关键天数节点） */}
        {growthShow && (
          <ShowcaseTimeline progress={showcaseProgress} onJump={jumpToShowcase} />
        )}
      </div>

      {/* 右列 */}
      <div className="flex flex-col gap-4">
        <div className="glass relative flex-1 overflow-hidden rounded-[2rem] p-5">
          <div className="pointer-events-none absolute -right-14 -bottom-14 h-36 w-36"
            style={{
              background: stats.dead
                ? "radial-gradient(circle, rgba(120,100,80,0.15), transparent 70%)"
                : "radial-gradient(circle, rgba(52,211,153,0.12), transparent 70%)",
            }}
          />
          <div className="relative flex items-center gap-2">
            <span className="text-lg">{selected.emoji}</span>
            {renaming ? (
              <input
                autoFocus
                value={renameText}
                onChange={(e) => setRenameText(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitRename();
                  if (e.key === "Escape") setRenaming(false);
                }}
                className="h-7 min-w-0 flex-1 rounded-lg border border-emerald-300/40 bg-black/25 px-2 text-xs text-white/85 focus:outline-none"
              />
            ) : (
              <p className="min-w-0 flex-1 truncate text-xs text-white/50">{selected.title}</p>
            )}
            {!renaming && (
              <>
                <button
                  onClick={startRename}
                  title="重命名"
                  className="rounded-lg px-1.5 py-0.5 text-[11px] text-white/30 transition-colors hover:bg-white/10 hover:text-white/70"
                >
                  ✎
                </button>
                <button
                  onClick={() => void removeTree()}
                  title="移除这棵树"
                  className="rounded-lg px-1.5 py-0.5 text-[11px] text-white/30 transition-colors hover:bg-rose-400/15 hover:text-rose-200/80"
                >
                  🗑
                </button>
              </>
            )}
          </div>
          <div className="relative mt-3 flex items-baseline gap-2">
            <span className="font-display text-5xl font-black text-white tabular-nums">
              {showcaseStats.totalDays}
            </span>
            <span className="text-xs text-white/40">天</span>
            <span className="ml-auto text-lg">{stats.dead ? "🥀" : stage.emoji}</span>
          </div>

          {stats.dead ? (
            <div className="relative mt-4">
              <p className="rounded-xl bg-rose-400/10 px-3 py-2 text-[11px] leading-relaxed text-rose-200/80">
                这棵树枯萎了（{stats.daysSinceWater} 天没浇水）。浇一次水，救活它。
              </p>
            </div>
          ) : (
            <>
              {(() => {
                const idx = STAGES.indexOf(stage);
                const next = STAGES[idx + 1] ?? null;
                const p = next
                  ? Math.max(0, Math.min(1, (stats.totalDays - stage.min) / (next.min - stage.min)))
                  : 1;
                return (
                  <div className="relative mt-3">
                    <div className="flex justify-between text-[9px] text-white/30">
                      <span>{stage.emoji} {stage.label}</span>
                      <span>
                        {next
                          ? `距「${next.label} ${next.emoji}」还差 ${Math.max(0, next.min - stats.totalDays)} 天`
                          : "已是参天古树 ✨"}
                      </span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/8">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-400 to-emerald-300"
                        style={{ width: `${p * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })()}
              {stats.parched && (
                <p className="relative mt-3 rounded-xl bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200/80">
                  💧 {stats.daysSinceWater} 天没浇水了，叶子开始发黄
                </p>
              )}
              <div className="relative mt-4 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-base font-semibold text-white tabular-nums">{stats.currentStreak}</p>
                  <p className="text-[9px] text-white/35">当前连续</p>
                </div>
                <div>
                  <p className="text-base font-semibold text-white tabular-nums">{stats.maxStreak}</p>
                  <p className="text-[9px] text-white/35">最高连续</p>
                </div>
                <div>
                  <p className="text-base font-semibold text-white tabular-nums">
                    {Math.floor(stats.maxStreak / 7) + Math.floor(stats.maxStreak / 30) * 5 +
                      (stats.maxStreak >= 100 ? Math.floor(stats.maxStreak / 100) * 6 : 0)}
                  </p>
                  <p className="text-[9px] text-white/35">花与果</p>
                </div>
              </div>
              <div className="relative mt-4">
                <div className="flex justify-between text-[9px] text-white/30">
                  <span>连续 {stats.currentStreak} 天</span>
                  <span>纪录 {stats.maxStreak} 天</span>
                </div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/8">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300"
                    initial={{ width: 0 }}
                    animate={{ width: `${stats.maxStreak > 0 ? (stats.currentStreak / stats.maxStreak) * 100 : 0}%` }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>
              <div className="relative mt-3">
                <p className="text-[9px] text-white/30">近 7 天浇水</p>
                <div className="mt-1.5 flex gap-1.5">
                  {stats.week.map((ok, i) => (
                    <div
                      key={i}
                      title={i === 6 ? "今天" : `${6 - i} 天前`}
                      className={`h-4 flex-1 rounded-md transition-colors ${
                        ok
                          ? "bg-gradient-to-b from-cyan-400/70 to-emerald-400/70"
                          : "bg-white/6"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </>
          )}
          <p className="relative mt-4 text-[10px] leading-relaxed text-white/25">
            每天浇水 · 连续 7 天结花苞、30 天盛放、100 天结金果 · 4 天不浇缺水、14 天枯死
          </p>
        </div>

        {/* 浇水按钮 */}
        <button
          onClick={water}
          disabled={stats.wateredToday}
          className={`rounded-2xl py-3 text-sm font-medium transition-all ${
            stats.wateredToday
              ? "bg-white/5 text-white/25"
              : "bg-gradient-to-r from-cyan-400 to-emerald-400 text-black shadow-[0_0_20px_rgba(52,211,153,0.35)] hover:scale-[1.02]"
          }`}
        >
          {stats.wateredToday ? "今天已浇水 ✦" : "💧 浇水"}
        </button>

        <button
          onClick={toggleShowcase}
          className="glass rounded-2xl py-2.5 text-xs text-white/70 transition-all hover:border-emerald-300/40 hover:text-emerald-200"
        >
          {growthShow ? "✕ 退出剧场" : "▶ 从种子长到参天大树"}
        </button>

        {/* 剧场播放速度 */}
        {growthShow > 0 && (
          <ShowcaseSpeed duration={showcaseDuration} onChange={setShowcaseDuration} />
        )}

        {/* 再种一棵 */}
        <div className="glass relative overflow-hidden rounded-2xl p-3">
          <p className="mb-2 text-[10px] tracking-widest text-white/30 uppercase">再种一棵</p>
          <div className="flex gap-1.5">
            <select
              value={newEmoji}
              onChange={(e) => setNewEmoji(e.target.value)}
              className="h-8 w-16 rounded-lg border border-white/10 bg-black/25 text-center text-sm text-white/80 [color-scheme:dark] focus:outline-none"
            >
              {EMOJIS.map((e) => (
                <option key={e} value={e}>{e}</option>
              ))}
            </select>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && plant()}
              placeholder="习惯名"
              className="h-8 min-w-0 flex-1 rounded-lg border border-white/10 bg-black/25 px-2.5 text-xs text-white/80 placeholder:text-white/25 focus:border-emerald-300/50 focus:outline-none"
            />
            <button
              onClick={plant}
              disabled={!newTitle.trim()}
              className="h-8 shrink-0 rounded-lg bg-emerald-400/20 px-2.5 text-xs text-emerald-200 transition hover:bg-emerald-400/30 disabled:opacity-30"
            >
              种
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
