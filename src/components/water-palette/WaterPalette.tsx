import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useInView } from "framer-motion";
import { Check, Copy, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { mixPigment, TUBE_CAP_ML } from "./game/mixer";
import { sound } from "./game/sound";

/**
 * 调·色盘 —— 按 Downloads/minimalist-color-mixing-widget 的标准实现：
 * 圆形调色盘 + 环形颜料孔 + 双试管（拖拽装色 / 倒入 / 吸回）+ 盘心色码复制。
 * 混色走 RYB 减法（game/mixer.ts），蓝+黄=绿。布局与参考件一致：盘左管右。
 */

type TubeId = "A" | "B";
interface Tube {
  id: TubeId;
  color: string | null;
  volume: number;
}

const PIGMENTS = [
  { id: "red", name: "红", hex: "#D7263D" },
  { id: "yellow", name: "黄", hex: "#F4C430" },
  { id: "blue", name: "蓝", hex: "#1F5FBF" },
  { id: "green", name: "绿", hex: "#2E8B57" },
  { id: "black", name: "黑", hex: "#15161A" },
  { id: "white", name: "白", hex: "#EDEDEA" },
];

/** 颜料孔环半径（占调色盘宽度百分比，440px 基准下 160px） */
const RING_PCT = 36.4;

/** 调·色盘 —— 仅在接近视口时才真正挂载（同静·方块的懒挂载壳） */
export default function WaterPalette() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const inView = useInView(mountRef, { margin: "240px" });
  return (
    <div ref={mountRef} className="relative">
      {inView ? <Game /> : <div className="h-[540px] rounded-[2rem] bg-white/[0.03]" />}
    </div>
  );
}

function Game() {
  const [tubes, setTubes] = useState<Tube[]>([
    { id: "A", color: null, volume: 0 },
    { id: "B", color: null, volume: 0 },
  ]);
  const [dish, setDish] = useState<{ color: string | null; volume: number }>({
    color: null,
    volume: 0,
  });
  const [drag, setDrag] = useState<{
    id: TubeId;
    x: number;
    y: number;
    sx: number;
    sy: number;
    moved: boolean;
  } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sfx, setSfx] = useState(true);

  const wellsRef = useRef(new Map<string, HTMLElement>());
  const centerRef = useRef<HTMLDivElement>(null);
  const tubesRef = useRef(tubes);
  const dishRef = useRef(dish);
  tubesRef.current = tubes;
  dishRef.current = dish;

  useEffect(() => sound.setSfx(sfx), [sfx]);
  useEffect(() => () => sound.setSfx(false), []);

  /** 装色 */
  const dye = useCallback((id: TubeId, hex: string) => {
    sound.unlock();
    sound.fill();
    setTubes((p) =>
      p.map((t) => (t.id === id ? { ...t, color: hex.toUpperCase(), volume: TUBE_CAP_ML } : t))
    );
  }, []);

  /** 倒入盘心 */
  const pour = useCallback((id: TubeId) => {
    const tube = tubesRef.current.find((t) => t.id === id);
    const d = dishRef.current;
    if (!tube?.color) return;
    sound.unlock();
    sound.pour();
    sound.drip();
    const res = mixPigment(d.color, d.volume, tube.color, tube.volume);
    setDish({ color: res.hex, volume: res.totalMl });
    setTubes((p) => p.map((t) => (t.id === id ? { ...t, color: null, volume: 0 } : t)));
  }, []);

  /** 空管吸回盘中的颜色 */
  const suck = useCallback((id: TubeId) => {
    const d = dishRef.current;
    if (!d.color || d.volume <= 0) return;
    sound.unlock();
    sound.rinse();
    const take = Math.min(TUBE_CAP_ML, d.volume);
    setTubes((p) => p.map((t) => (t.id === id ? { ...t, color: d.color, volume: take } : t)));
    const left = d.volume - take;
    setDish(left <= 0.5 ? { color: null, volume: 0 } : { color: d.color, volume: left });
  }, []);

  // 拖拽命中判定：目标圆心/半径在拖拽期间不变，开始时量一次存页面绝对
  // 坐标（滚动时只需读 scrollX/Y，不强制布局），pointermove 不再每次
  // 7× getBoundingClientRect
  const hitTargets = useCallback(() => {
    const targets: { px: number; py: number; r: number; key: string }[] = [];
    for (const p of PIGMENTS) {
      const el = wellsRef.current.get(p.id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      targets.push({
        px: rect.left + rect.width / 2 + window.scrollX,
        py: rect.top + rect.height / 2 + window.scrollY,
        r: rect.width / 2 + 14,
        key: `w:${p.hex}`,
      });
    }
    const el = centerRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      targets.push({
        px: rect.left + rect.width / 2 + window.scrollX,
        py: rect.top + rect.height / 2 + window.scrollY,
        r: rect.width / 2 + 16,
        key: "dish",
      });
    }
    return targets;
  }, []);

  const dragId = drag?.id ?? null;
  useEffect(() => {
    if (!dragId) return;
    const id: TubeId = dragId;
    const targets = hitTargets();
    const hit = (x: number, y: number): string | null => {
      for (const t of targets) {
        if (Math.hypot(x + window.scrollX - t.px, y + window.scrollY - t.py) < t.r) {
          return t.key;
        }
      }
      return null;
    };
    const move = (e: PointerEvent) => {
      setDrag((d) =>
        d
          ? {
              ...d,
              x: e.clientX,
              y: e.clientY,
              moved: d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6,
            }
          : d
      );
      setHover(hit(e.clientX, e.clientY));
    };
    const up = (e: PointerEvent) => {
      const target = hit(e.clientX, e.clientY);
      setDrag((d) => {
        const tapped = d ? !d.moved : false;
        const tube = tubesRef.current.find((t) => t.id === id);
        if (target?.startsWith("w:")) dye(id, target.slice(2));
        else if (target === "dish" || tapped) (tube?.color ? pour : suck)(id);
        return null;
      });
      setHover(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [dragId, dye, hitTargets, pour, suck]);

  const tap = useCallback(
    (id: TubeId) => {
      const tube = tubesRef.current.find((t) => t.id === id);
      (tube?.color ? pour : suck)(id);
    },
    [pour, suck]
  );

  const copy = async () => {
    if (!dish.color) return;
    try {
      await navigator.clipboard.writeText(dish.color);
    } catch {
      /* noop */
    }
    sound.unlock();
    sound.fill();
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const dragTube = drag ? tubes.find((t) => t.id === drag.id) : null;

  return (
    <div className="water-palette glass noise relative select-none overflow-hidden rounded-[2rem] p-5 sm:p-8">
      <div className="flex flex-col items-center gap-8 lg:flex-row lg:items-center lg:justify-center lg:gap-14">
        {/* 右：双试管架（移动端叠在调色盘下方） */}
        <div className="order-2">
          <div className="flex items-end gap-12 rounded-2xl border border-white/[0.05] bg-[#0e0f12] px-8 py-8 sm:px-10">
            {tubes.map((t) => {
              const fill = t.volume / TUBE_CAP_ML;
              return (
                <div
                  key={t.id}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    t.color
                      ? `试管装着${t.color}，点一下倒入盘心`
                      : "空试管：点盘边颜料装色，或在盘心上点一下吸回颜色"
                  }
                  onPointerDown={(e) => {
                    if (e.pointerType === "mouse" && e.button !== 0) return;
                    setDrag({
                      id: t.id,
                      x: e.clientX,
                      y: e.clientY,
                      sx: e.clientX,
                      sy: e.clientY,
                      moved: false,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      tap(t.id);
                    }
                  }}
                  className={`relative h-44 w-12 cursor-grab touch-none transition-opacity active:cursor-grabbing ${
                    drag?.id === t.id ? "opacity-20" : ""
                  }`}
                  style={{ touchAction: "none" }}
                >
                  <div className="absolute inset-0 overflow-hidden rounded-b-[24px] rounded-t-[5px] border border-white/15 bg-white/[0.03]">
                    <div
                      className="absolute inset-x-0 bottom-0 transition-all duration-500"
                      style={{
                        height: t.color ? `${fill * 100}%` : "0%",
                        backgroundColor: t.color ?? "transparent",
                      }}
                    />
                  </div>
                  <div className="absolute -top-[3px] left-1/2 h-2 w-[54px] -translate-x-1/2 rounded-full border border-white/20 bg-[#1f2127]" />
                </div>
              );
            })}
          </div>
        </div>

        {/* 左：调色盘 */}
        <div className="order-1 flex w-full flex-1 justify-center lg:w-auto">
          <div className="relative aspect-square w-[min(440px,92vw)] lg:w-[440px]">
            {/* 盘体：双层陶瓷边 */}
            <div className="absolute inset-0 rounded-full bg-[#1b1d23] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.05)]" />
            <div className="absolute inset-[6px] rounded-full border border-black/50 bg-[#191b20]" />
            <div className="absolute inset-[7px] rounded-full border border-white/[0.04]" />

            {/* 环形颜料孔 */}
            {PIGMENTS.map((p, i) => {
              const a = ((i * 360) / PIGMENTS.length - 90) * (Math.PI / 180);
              const x = Math.cos(a) * RING_PCT;
              const y = Math.sin(a) * RING_PCT;
              const on = hover === `w:${p.hex}`;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-label={`${p.name}色颜料，点一下装进空试管`}
                  title={p.name}
                  ref={(el) => {
                    if (el) wellsRef.current.set(p.id, el);
                    else wellsRef.current.delete(p.id);
                  }}
                  onClick={() => dye(tubes.find((t) => !t.color)?.id ?? "A", p.hex)}
                  className="absolute aspect-square w-[14.1%] -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                  style={{ left: `calc(50% + ${x}%)`, top: `calc(50% + ${y}%)` }}
                >
                  {/* 孔 */}
                  <span className="absolute inset-0 block rounded-full bg-[#0e0f12] shadow-[inset_0_3px_6px_rgba(0,0,0,0.9),0_1px_0_rgba(255,255,255,0.05)]" />
                  {/* 颜料 */}
                  <span
                    className={`absolute inset-[8%] block rounded-full transition-transform duration-200 ${
                      on ? "scale-110" : "hover:scale-105 active:scale-95"
                    }`}
                    style={{
                      backgroundColor: p.hex,
                      boxShadow: "inset 0 2px 4px rgba(0,0,0,0.25)",
                    }}
                  />
                </button>
              );
            })}

            {/* 中央混色盘 */}
            <div
              ref={centerRef}
              className={`absolute left-1/2 top-1/2 aspect-square w-[44.5%] -translate-x-1/2 -translate-y-1/2 transition-transform duration-200 ${
                hover === "dish" ? "scale-[1.04]" : ""
              }`}
            >
              <div className="absolute inset-0 rounded-full bg-[#0e0f12] shadow-[inset_0_6px_14px_rgba(0,0,0,0.95),0_1px_0_rgba(255,255,255,0.05)]" />
              <div
                className="absolute inset-[3.6%] rounded-full transition-colors duration-700"
                style={{
                  backgroundColor: dish.color ?? "#141519",
                  boxShadow: dish.color
                    ? "inset 0 3px 8px rgba(0,0,0,0.3)"
                    : "inset 0 3px 8px rgba(0,0,0,0.6)",
                }}
              />
            </div>

            {/* 重置 */}
            <button
              type="button"
              onClick={() => {
                sound.unlock();
                sound.drain();
                setDish({ color: null, volume: 0 });
              }}
              aria-label="倒掉盘中的颜色"
              className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.06] bg-[#15161b] text-stone-500 transition hover:text-stone-200 active:scale-90"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 角落：色码复制 + 音效开关 */}
      <div className="absolute bottom-4 right-5 flex items-center gap-2">
        <button
          onClick={() => setSfx((v) => !v)}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.07] bg-[#0e0f12] text-stone-500 transition hover:text-stone-200"
          aria-label={sfx ? "关闭音效" : "开启音效"}
          aria-pressed={sfx}
        >
          {sfx ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>
        <button
          onClick={copy}
          className="flex items-center gap-2.5 rounded-full border border-white/[0.07] bg-[#0e0f12] py-1.5 pl-2.5 pr-3 transition hover:border-white/15"
          aria-label={dish.color ? `复制颜色${dish.color}` : "盘中还没有颜色"}
        >
          <span
            className="h-4 w-4 rounded-full transition-colors duration-500"
            style={{ backgroundColor: dish.color ?? "#1f2127" }}
          />
          <span className="font-mono text-xs tracking-wider text-stone-400">
            {dish.color ?? "——————"}
          </span>
          {copied ? (
            <Check className="h-3 w-3 text-stone-200" />
          ) : (
            <Copy className="h-3 w-3 text-stone-600" />
          )}
        </button>
      </div>

      {/* 拖拽影子：Portal 到 body——面板的 backdrop-filter 会把内部 fixed 的基准
          从视口改成面板，导致影子偏离鼠标（参考件没有毛玻璃所以没踩到） */}
      {drag &&
        dragTube &&
        drag.moved &&
        createPortal(
          <div
            className="pointer-events-none fixed z-[70] h-36 w-10 -translate-x-1/2 -translate-y-[65%] rotate-[20deg]"
            style={{ left: drag.x, top: drag.y }}
          >
            <div className="relative h-full w-full overflow-hidden rounded-b-[20px] rounded-t-[5px] border border-white/30 bg-[#121317]/80">
              {dragTube.color && (
                <div
                  className="absolute inset-x-0 bottom-0"
                  style={{
                    height: `${(dragTube.volume / TUBE_CAP_ML) * 100}%`,
                    backgroundColor: dragTube.color,
                  }}
                />
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
