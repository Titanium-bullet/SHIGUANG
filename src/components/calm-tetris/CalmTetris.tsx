import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import Board from "./ui/Board";
import MiniPiece from "./ui/MiniPiece";
import BreathingOrb from "./ui/BreathingOrb";
import TouchControls from "./ui/TouchControls";
import { randomIdleNote, useTetris, type Mode } from "./game/useTetris";
import { sound } from "./game/sound";
import { useMember } from "../../lib/membership";
import { toast } from "../../lib/toast";

const BLOBS = [
  { c: "#28433a", s: 46, x: "-8%", y: "-10%", d: "0s" },
  { c: "#2e5140", s: 40, x: "62%", y: "-6%", d: "-8s" },
  { c: "#493d2f", s: 52, x: "8%", y: "58%", d: "-16s" },
  { c: "#275044", s: 38, x: "66%", y: "56%", d: "-24s" },
];

function Aurora() {
  return (
    <div className="aurora">
      {BLOBS.map((b, i) => (
        <span
          key={i}
          style={{
            background: b.c,
            width: `${b.s}vmax`,
            height: `${b.s}vmax`,
            left: b.x,
            top: b.y,
            animationDelay: b.d,
          }}
        />
      ))}
    </div>
  );
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-3xl bg-[#16201d]/72 p-4 shadow-[0_20px_60px_-34px_rgba(0,0,0,0.85)] ring-1 ring-white/10 backdrop-blur-md ${className}`}
    >
      {children}
    </div>
  );
}

function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between rounded-2xl px-2 py-1.5 text-sm text-stone-300/85 transition hover:bg-white/7"
    >
      <span>{label}</span>
      <span
        className={`relative h-5 w-9 rounded-full transition-colors duration-300 ${
          on ? "bg-[#8fb5a8]" : "bg-white/16"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-[#ecf0e8] shadow transition-all duration-300 ${
            on ? "left-[18px]" : "left-0.5"
          }`}
        />
      </span>
    </button>
  );
}

function Overlay({
  title,
  desc,
  actions,
  plusHint = false,
}: {
  title: string;
  desc: string;
  actions: { label: string; onClick: () => void; primary?: boolean }[];
  plusHint?: boolean;
}) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
      <div className="fade-in w-full max-w-[260px] rounded-3xl bg-[#17211f]/88 p-6 text-center shadow-[0_24px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/14 backdrop-blur-xl">
        <h2 className="text-lg font-medium text-[#e2d8cd]">{title}</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-stone-400">{desc}</p>
        <div className="mt-5 space-y-2">
          {actions.map((a) => (
            <button
              key={a.label}
              onClick={a.onClick}
              className={`w-full rounded-full py-2.5 text-sm transition active:scale-[0.97] ${
                a.primary
                  ? "bg-[#8fb5a8] text-[#111815] shadow-[0_10px_28px_-12px_rgba(143,181,168,0.75)] hover:bg-[#9fc3b6]"
                  : "bg-white/6 text-stone-300 ring-1 ring-white/10 hover:bg-white/10"
              }`}
            >
              {a.label}
              {plusHint && a.primary && (
                <span className="ml-1.5 text-[9px] text-amber-600/90">Plus</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 游戏（仅在进入视口时真正挂载，键盘监听不泄漏到全页） */
export default function CalmTetris() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const inView = useInView(mountRef, { margin: "240px" });

  return (
    <div ref={mountRef} className="relative">
      {inView ? <Game /> : <div className="h-[480px] rounded-3xl bg-[#101714]" />}
    </div>
  );
}

function Game() {
  const { state, act, ghost } = useTetris();
  const { isPlus } = useMember();

  // 免费版：点开始 → 回页顶会员卡
  const guardedStart = () => {
    if (isPlus) return act({ type: "start" });
    toast("静·方块是拾光Plus 权益，看看能解锁什么 ↓");
    window.setTimeout(() => {
      document
        .getElementById("member-card")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 300);
  };
  const [sfx, setSfx] = useState(true);
  const [ambient, setAmbient] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [idleNote, setIdleNote] = useState(randomIdleNote);

  useEffect(() => sound.setSfx(sfx), [sfx]);
  useEffect(() => sound.setAmbient(ambient), [ambient]);
  useEffect(() => () => sound.setAmbient(false), []);

  useEffect(() => {
    if (state.status !== "playing" && state.status !== "clearing") return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [state.status]);

  useEffect(() => {
    const id = window.setInterval(() => setIdleNote(randomIdleNote()), 24000);
    return () => window.clearInterval(id);
  }, []);

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  const overlayOpen = state.status === "idle" || state.status === "paused" || state.status === "rest";

  const setMode = (mode: Mode) => {
    act({ type: "setMode", mode });
  };

  return (
    <div className="calm-tetris relative w-full max-w-5xl overflow-hidden rounded-3xl bg-[#101714] text-[#d6cfc5]">
      <Aurora />

      <main className="relative z-10 mx-auto flex w-full flex-col items-center gap-4 px-4 py-5 md:py-6">
        <header className="flex w-full items-baseline justify-between md:justify-center md:gap-4">
          <h1 className="text-[15px] tracking-[0.4em] text-[#d9d0c5] md:text-base">静 · 方 块</h1>
          <p className="text-[11px] tracking-wider text-stone-500">一次放下一块，就好</p>
        </header>

        <div className="flex w-full flex-col items-center gap-5 md:flex-row md:items-start md:justify-center md:gap-8">
          {/* 棋盘 */}
          <div className="relative">
            <Board
              board={state.board}
              current={state.current}
              ghost={ghost}
              clearing={state.clearing}
              dim={overlayOpen}
            />

            {state.note && (
              <div
                key={state.note.id}
                className="note-rise pointer-events-none absolute inset-x-0 top-1/3 z-10 text-center"
              >
                <span className="rounded-full bg-[#1d2925]/85 px-4 py-1.5 text-sm text-[#d8cec2] shadow-sm ring-1 ring-white/10 backdrop-blur">
                  {state.note.text}
                </span>
              </div>
            )}

            {state.status === "idle" && (
              <Overlay
                title="慢慢来"
                desc="没有倒计时，没有排行榜。方块会一直等你。"
                plusHint={!isPlus}
                actions={[
                  { label: "开始", onClick: guardedStart, primary: true },
                ]}
              />
            )}
            {state.status === "paused" && (
              <Overlay
                title="停一停也很好"
                desc="随时可以回来，进度都还在。"
                actions={[
                  { label: "继续", onClick: () => act({ type: "togglePause" }), primary: true },
                  { label: "重新开始", onClick: () => act({ type: "start" }) },
                ]}
              />
            )}
            {state.status === "rest" && (
              <Overlay
                title="堆得有点高了"
                desc="这不是失败。深吸一口气，我们清出一些空间。"
                actions={[
                  { label: "腾出空间，继续", onClick: () => act({ type: "breathe" }), primary: true },
                  { label: "从头开始", onClick: () => act({ type: "start" }) },
                ]}
              />
            )}
          </div>

          <div className="w-full max-w-[360px] md:hidden">
            <TouchControls
              act={act}
              disabled={state.status !== "playing" && state.status !== "clearing"}
            />
          </div>

          {/* 侧栏 */}
          <aside className="flex w-full max-w-[360px] flex-col gap-3 md:w-56">
            <div className="flex gap-3">
              <Panel className="flex-1">
                <p className="mb-2 text-[11px] tracking-[0.2em] text-stone-400">接下来</p>
                <div className="flex items-end gap-3 md:flex-col md:items-start">
                  {state.queue.slice(0, 3).map((k, i) => (
                    <MiniPiece key={`${k}-${i}`} pieceKey={k} cell={i === 0 ? 13 : 10} faded={i > 0} />
                  ))}
                </div>
              </Panel>
              <Panel className="flex-1">
                <p className="mb-2 text-[11px] tracking-[0.2em] text-stone-400">暂存 · C</p>
                <button
                  onClick={() => act({ type: "hold" })}
                  className="flex min-h-[46px] w-full items-center justify-start rounded-xl transition hover:bg-white/7"
                >
                  <MiniPiece pieceKey={state.hold} cell={13} faded={!state.canHold} />
                </button>
              </Panel>
            </div>

            <Panel>
              <div className="flex items-center justify-between text-stone-300/90">
                <div>
                  <p className="text-[11px] tracking-[0.2em] text-stone-500">消除</p>
                  <p className="text-xl font-light">{state.lines}</p>
                </div>
                <div>
                  <p className="text-[11px] tracking-[0.2em] text-stone-500">放下</p>
                  <p className="text-xl font-light">{Math.max(0, state.pieces)}</p>
                </div>
                <div>
                  <p className="text-[11px] tracking-[0.2em] text-stone-500">陪伴</p>
                  <p className="text-xl font-light tabular-nums">
                    {mm}:{ss}
                  </p>
                </div>
              </div>
            </Panel>

            <Panel>
              <BreathingOrb active={state.status !== "paused"} />
            </Panel>

            <Panel className="space-y-1">
              <div className="mb-1 flex rounded-2xl bg-black/18 p-1 text-[13px] ring-1 ring-white/5">
                {(
                  [
                    { id: "calm", label: "很慢" },
                    { id: "flow", label: "渐进" },
                  ] as { id: Mode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`flex-1 rounded-xl py-1.5 transition ${
                      state.mode === m.id
                        ? "bg-[#8fb5a8] text-[#101714] shadow-sm"
                        : "text-stone-500 hover:text-stone-300"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <Toggle on={sfx} onChange={setSfx} label="轻音效" />
              <Toggle on={ambient} onChange={setAmbient} label="环境轻音" />
              {(state.status === "playing" || state.status === "clearing") && (
                <button
                  onClick={() => act({ type: "togglePause" })}
                  className="mt-1 w-full rounded-full bg-white/7 py-2 text-sm text-stone-300 ring-1 ring-white/10 transition hover:bg-white/12 active:scale-[0.98]"
                >
                  暂停一下
                </button>
              )}
            </Panel>

            <p className="hidden px-2 text-center text-[12px] leading-relaxed text-stone-500 md:block">
              ← → 移动 ・ ↑ / Z 旋转 ・ ↓ 轻放
              <br />
              空格 落下 ・ C 暂存 ・ P 暂停
            </p>
            <p className="px-2 text-center text-[12px] italic text-stone-500">{idleNote}</p>
          </aside>
        </div>
      </main>
    </div>
  );
}
