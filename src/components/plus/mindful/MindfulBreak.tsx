import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { uid } from "../../../lib/storage";
import { formatDuration, useRestTimer } from "./useRestTimer";
import { selectActivity } from "./selector";
import { formatSessionTime, getMindfulStats } from "./stats";
import { MINDFUL_ACTIVITIES, MINDFUL_ACTIVITY_BY_ID } from "./activities";
import type { MindfulActivityDef } from "./activities/types";
import {
  makeSession,
  useCompassionRecords,
  useGratitudeRecords,
  useMindfulSessions,
  useMindfulSettings,
  type MindfulActivityId,
  type MindfulSettings,
} from "../../../lib/mindful";
import { askConfirm } from "../../../lib/confirm";

type PanelName = "settings" | "stats" | "history" | null;
type Stage = "idle" | "activity" | "residual";

const RING_LENGTH = 635; // 2πr, r = 101

function activityToken(id: MindfulActivityId) {
  const map: Record<MindfulActivityId, string> = {
    breathing: "BR", grounding: "54", gratitude: "GR", "body-scan": "BS",
    pmr: "PM", "self-compassion": "SC", "mindful-walk": "MW", somatic: "SA",
  };
  return map[id] ?? "--";
}

export default function MindfulBreak() {
  const [settings, setSettings] = useMindfulSettings();
  const [sessions, setSessions] = useMindfulSessions();
  const [gratitude, setGratitude] = useGratitudeRecords();
  const [, setCompassion] = useCompassionRecords();

  const [stage, setStage] = useState<Stage>("idle");
  const [active, setActive] = useState<{
    activityId: MindfulActivityId;
    actualDuration: number;
    totalDuration: number;
    startedAt: number;
  } | null>(null);
  const [finishInfo, setFinishInfo] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelName>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const autoRestartRef = useRef<number | null>(null);

  const totalSeconds = settings.restMinutes * 60;

  const prepareAudio = useCallback(() => {
    if (!settings.soundEnabled) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!audioRef.current) audioRef.current = new AC();
    audioRef.current.resume?.().catch(() => {});
  }, [settings.soundEnabled]);

  const playSoftChime = useCallback(() => {
    if (!settings.soundEnabled) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const context = audioRef.current || new AC();
    audioRef.current = context;
    context.resume?.().catch(() => {});
    const now = context.currentTime;
    [0, 0.38].forEach((offset, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(index ? 659.25 : 523.25, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.055, now + offset + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 1.25);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + 1.3);
    });
  }, [settings.soundEnabled]);

  // 完成回调不再走 hook 参数：state 转 completed 后由下方 effect 统一收尾，
  // 化解 timer → finishRest → startRest → timer 的声明环。
  const timer = useRestTimer(() => undefined);

  const startRest = (forced?: MindfulActivityDef) => {
    if (timer.state === "running" || timer.state === "paused") return;
    if (autoRestartRef.current) {
      window.clearTimeout(autoRestartRef.current);
      autoRestartRef.current = null;
    }
    setFinishInfo(null);
    const base = settings.restMinutes * 60;
    const total = forced ? Math.max(base, forced.minDuration) : base;
    const usage = sessions.reduce<Partial<Record<MindfulActivityId, number>>>((acc, s) => {
      const known = acc[s.activityId];
      if (known === undefined || known < s.completedAt) acc[s.activityId] = s.completedAt;
      return acc;
    }, {});
    const selection = forced
      ? { activityId: forced.id, actualDuration: Math.min(total, forced.idealDuration) }
      : selectActivity({
          activities: MINDFUL_ACTIVITIES,
          totalRestSeconds: total,
          settings,
          lastActivityId: (sessions[0]?.activityId ?? null) as MindfulActivityId | null,
          recentActivityIds: sessions.slice(0, 3).map((s) => s.activityId),
          activityLastCompleted: usage,
        });
    setActive({ ...selection, totalDuration: total, startedAt: Date.now() });
    setStage("activity");
    timer.start(total);
    prepareAudio();
  };

  // 计时器走完：记录会话 + 余韵呼吸 + 提示音 + 完成对话框。
  // useEffectEvent：由下方 effect 触发，永远看到最新 settings/sessions，不进依赖数组。
  const onRestCompleted = useEffectEvent(() => {
    setActive((prev) => {
      if (!prev) return prev;
      const record = makeSession({
        duration: prev.totalDuration,
        activityId: prev.activityId,
        actualActivityDuration: prev.actualDuration,
        completedAt: Date.now(),
      });
      setSessions((list) => [record, ...list].slice(0, 250));
      setStage("residual");
      playSoftChime();
      setFinishInfo(MINDFUL_ACTIVITY_BY_ID[prev.activityId].name);
      if (settings.autoStartNext) {
        autoRestartRef.current = window.setTimeout(() => {
          setFinishInfo(null);
          startRest();
        }, 4000);
      }
      return prev;
    });
  });

  useEffect(() => {
    if (timer.state === "completed" && stage === "activity") onRestCompleted();
  }, [timer.state, stage]);

  const resetRest = useCallback(() => {
    if (autoRestartRef.current) {
      window.clearTimeout(autoRestartRef.current);
      autoRestartRef.current = null;
    }
    setActive(null);
    setStage("idle");
    setFinishInfo(null);
    timer.reset(settings.restMinutes * 60);
  }, [settings.restMinutes, timer]);

  // 空闲/完成态下调整时长，立即反映到圆环
  useEffect(() => {
    if (timer.state === "idle" || timer.state === "completed") {
      timer.reset(settings.restMinutes * 60);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.restMinutes]);

  const activityComplete = useCallback(() => setStage("residual"), []);
  const saveGratitude = useCallback(
    (text: string) =>
      setGratitude((list) =>
        [{ id: uid(), text: text.slice(0, 100), createdAt: Date.now() }, ...list].slice(0, 30),
      ),
    [setGratitude],
  );
  const saveCompassion = useCallback(
    (text: string, step: string) =>
      setCompassion((list) =>
        [{ id: uid(), text: text.slice(0, 160), step, createdAt: Date.now() }, ...list].slice(0, 40),
      ),
    [setCompassion],
  );

  const stats = useMemo(() => getMindfulStats(sessions, MINDFUL_ACTIVITIES), [sessions]);
  const progress =
    timer.state === "idle"
      ? 0
      : Math.min(1, Math.max(0, 1 - timer.remainingSeconds / Math.max(1, timer.initialSeconds)));

  const shortNote =
    totalSeconds < 120
      ? "本次休息较短，将为你选择 1 分钟呼吸或其他轻量练习。"
      : totalSeconds < 180
        ? "这是一段短休息，练习会保持轻量且容易中断。"
        : "你可以随时暂停、跳过或只是安静地坐着。";

  const stateLabel =
    timer.state === "running" ? "正在休息" : timer.state === "paused" ? "暂停中" : timer.state === "completed" ? "这一轮完成" : "准备休息";
  const stateCaption =
    timer.state === "running"
      ? "把此刻交给呼吸"
      : timer.state === "paused"
        ? "可以慢一点"
        : timer.state === "completed"
          ? "你为自己留出了空间"
          : `${settings.restMinutes} 分钟留给自己`;

  return (
    <div className="space-y-5">
      {/* ── 计时器卡 ── */}
      <div className="glass noise relative overflow-hidden rounded-[2rem] p-6">
        <div className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-emerald-400/8 blur-[90px]" />
        <div className="absolute right-4 top-4 z-10 flex gap-1.5">
          {(["stats", "history", "settings"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPanel(p)}
              className="rounded-lg bg-white/5 px-2.5 py-1 text-[11px] text-white/50 transition-colors hover:bg-white/12 hover:text-white"
            >
              {p === "stats" ? "统计" : p === "history" ? "历史" : "设置"}
            </button>
          ))}
        </div>
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.2fr_0.8fr]">
          <div>
            <p className="text-[10px] tracking-[0.35em] text-white/30 uppercase">For Your Pause</p>
            <h3 className="mt-2 font-display text-3xl font-black leading-snug text-white">
              暂停，
              <br />
              回到此刻。
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-white/45">
              这是一个纯休息计时器。开始后，会按你的时间与偏好，安静地挑选一项正念练习。
            </p>
            <p className="mt-3 text-[11px] leading-relaxed text-emerald-200/50">{shortNote}</p>
          </div>

          <div className="relative mx-auto flex flex-col items-center">
            <div className="relative">
              <svg viewBox="0 0 220 220" className="h-52 w-52 -rotate-90">
                <circle cx="110" cy="110" r="101" fill="none" strokeWidth="6" className="stroke-white/8" />
                <circle
                  cx="110"
                  cy="110"
                  r="101"
                  fill="none"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={RING_LENGTH}
                  strokeDashoffset={RING_LENGTH - RING_LENGTH * progress}
                  className="stroke-cyan-300 transition-[stroke-dashoffset] duration-300 ease-linear"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] tracking-widest text-white/35">{stateLabel}</span>
                <time className="font-display text-4xl font-black tabular-nums text-white" aria-live="polite">
                  {formatDuration(timer.remainingSeconds)}
                </time>
                <span className="mt-1 text-[10px] text-white/35">{stateCaption}</span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              {(timer.state === "idle" || timer.state === "completed") && (
                <button
                  onClick={() => startRest()}
                  className="rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 py-2.5 text-sm font-medium text-black shadow-[0_0_24px_rgba(52,211,153,0.3)] transition-all hover:scale-[1.02]"
                >
                  开始休息
                </button>
              )}
              {timer.state === "running" && (
                <button onClick={timer.pause} className="rounded-2xl bg-white/8 px-5 py-2.5 text-xs text-white/70 transition-colors hover:bg-white/15">
                  暂停
                </button>
              )}
              {timer.state === "paused" && (
                <button onClick={timer.resume} className="rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 py-2.5 text-sm font-medium text-black transition-all hover:opacity-90">
                  继续休息
                </button>
              )}
              {timer.state !== "idle" && (
                <button onClick={resetRest} className="rounded-2xl bg-white/5 px-4 py-2.5 text-xs text-white/50 transition-colors hover:bg-white/10 hover:text-white/80">
                  重置
                </button>
              )}
            </div>

            <label className={`mt-4 flex w-56 flex-col items-center gap-1 ${timer.state === "running" || timer.state === "paused" ? "pointer-events-none opacity-40" : ""}`}>
              <span className="text-[10px] text-white/35">
                本次休息 <output className="text-white/70">{settings.restMinutes} 分钟</output>
              </span>
              <input
                type="range"
                min={1}
                max={20}
                value={settings.restMinutes}
                onChange={(e) => setSettings((s) => ({ ...s, restMinutes: Math.max(1, Math.min(20, Number(e.target.value))) }))}
                className="w-full accent-emerald-400"
              />
              <span className="text-[9px] text-white/25">1 - 20 分钟</span>
            </label>
          </div>

          <aside className="hidden lg:block">
            <span className="mb-3 block h-px w-10 bg-white/15" />
            <p className="text-xs leading-relaxed text-white/45">
              休息不是奖励。它是让注意力、身体与呼吸重新对齐的空间。
            </p>
            <button
              onClick={() => setPanel("settings")}
              className="mt-3 text-[11px] text-emerald-200/60 transition-colors hover:text-emerald-200"
            >
              调整活动偏好 →
            </button>
          </aside>
        </div>
      </div>

      {/* ── 练习舞台 ── */}
      <div className="glass noise relative min-h-[16rem] overflow-hidden rounded-[2rem] p-6">
        {stage === "idle" && (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <span className="mb-3 h-10 w-10 rounded-full border border-white/10 bg-white/4" />
            <p className="text-xs text-white/35">练习会在你开始休息后出现。</p>
          </div>
        )}

        {stage === "activity" && active && (() => {
          const { Component } = MINDFUL_ACTIVITY_BY_ID[active.activityId];
          return (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            >
              <Component
                durationSec={active.actualDuration}
                startedAt={active.startedAt}
                onComplete={activityComplete}
                settings={settings}
                onSaveGratitude={saveGratitude}
                onSaveCompassion={saveCompassion}
                gratitudeHistory={gratitude}
              />
            </motion.div>
          );
        })()}

        {stage === "residual" && (
          <div className="flex items-center justify-center gap-6 py-8">
            <div className="mindful-residual h-16 w-16 rounded-full bg-gradient-to-br from-emerald-400/70 to-cyan-500/70" />
            <div>
              <p className="text-[10px] tracking-widest text-white/35 uppercase">练习完成</p>
              <h3 className="mt-1 font-display text-lg text-white">剩下的时间，只要呼吸。</h3>
              <p className="mt-1 text-xs text-white/45">不必跟上节奏。让吸气来，让呼气走。</p>
            </div>
          </div>
        )}
      </div>

      {/* ── 面板（设置 / 统计 / 历史）── */}
      <AnimatePresence>
        {panel && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setPanel(null)}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: "104%" }}
              animate={{ x: 0 }}
              exit={{ x: "104%" }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-y-0 right-0 z-50 w-[24rem] max-w-[94vw] overflow-y-auto border-l border-white/10 bg-[#0b0b14]/97 p-5 backdrop-blur-xl"
              aria-label="正念休息面板"
            >
              {panel === "settings" && (
                <>
                  <PanelHead title="设置" eyebrow="你的节奏" onClose={() => setPanel(null)} />
                  <SectionLabel>默认休息时长</SectionLabel>
                  <div className="mt-2 flex flex-col gap-1">
                    <span className="text-xs text-white/70">{settings.restMinutes} 分钟</span>
                    <input
                      type="range" min={1} max={20} value={settings.restMinutes}
                      onChange={(e) => setSettings((s) => ({ ...s, restMinutes: Number(e.target.value) }))}
                      className="accent-emerald-400"
                    />
                    <div className="flex justify-between text-[9px] text-white/25"><span>1 分钟</span><span>20 分钟</span></div>
                  </div>
                  <SectionLabel>呼吸环默认节奏</SectionLabel>
                  <select
                    value={settings.breathingRhythm}
                    onChange={(e) => setSettings((s) => ({ ...s, breathingRhythm: e.target.value as MindfulSettings["breathingRhythm"] }))}
                    className="mt-2 h-9 w-full rounded-xl border border-white/10 bg-black/25 px-2 text-xs text-white/80 [color-scheme:dark] focus:outline-none"
                  >
                    <option value="relax">放松节奏：吸 4 / 呼 8</option>
                    <option value="4-7-8">4-7-8 节奏</option>
                    <option value="box">箱式呼吸：4 - 4 - 4 - 4</option>
                  </select>
                  <SectionLabel>偏好</SectionLabel>
                  <div className="space-y-2">
                    {([
                      ["allowStanding", "允许站立 / 行走活动", "仅在时间足够时纳入选择"],
                      ["soundEnabled", "完成提示音", "浏览器现场合成的柔和音色"],
                      ["autoStartNext", "自动开始下一轮", "结束后 4 秒自动开始"],
                    ] as const).map(([key, label, hint]) => (
                      <label key={key} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-white/4 px-3 py-2.5">
                        <span><strong className="block text-xs text-white/80">{label}</strong><small className="text-[10px] text-white/30">{hint}</small></span>
                        <input
                          type="checkbox"
                          checked={settings[key]}
                          onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.checked }))}
                          className="h-4 w-4 accent-emerald-400"
                        />
                      </label>
                    ))}
                  </div>
                  <SectionLabel>活动偏好</SectionLabel>
                  <div className="space-y-1.5">
                    {MINDFUL_ACTIVITIES.map((activity) => (
                      <div key={activity.id} className="flex items-center gap-2 rounded-xl bg-white/4 px-3 py-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/8 text-[9px] tracking-wide text-white/60">
                          {activityToken(activity.id)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className="block truncate text-xs text-white/80">{activity.name}</strong>
                          <small className="text-[9px] text-white/30">{activity.minDuration / 60} 分钟起</small>
                        </span>
                        <button
                          onClick={() => setSettings((s) => ({
                            ...s,
                            favorites: s.favorites.includes(activity.id)
                              ? s.favorites.filter((f) => f !== activity.id)
                              : [...s.favorites, activity.id],
                          }))}
                          title="标记喜欢（会被更常选中）"
                          className={`rounded-lg px-1.5 py-0.5 text-[11px] transition-colors ${
                            settings.favorites.includes(activity.id) ? "text-amber-300" : "text-white/25 hover:text-white/60"
                          }`}
                        >
                          ✦
                        </button>
                        <input
                          type="checkbox"
                          checked={settings.enabled[activity.id]}
                          onChange={(e) => setSettings((s) => ({ ...s, enabled: { ...s.enabled, [activity.id]: e.target.checked } }))}
                          title="启用 / 关闭"
                          className="h-4 w-4 accent-emerald-400"
                        />
                        <button
                          onClick={() => {
                            setPanel(null);
                            startRest(MINDFUL_ACTIVITY_BY_ID[activity.id]);
                          }}
                          className="rounded-lg bg-white/8 px-2 py-1 text-[10px] text-white/60 transition-colors hover:bg-white/15 hover:text-white"
                        >
                          试用
                        </button>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-[10px] leading-relaxed text-white/25">
                    活动说明基于相关研究，不替代医疗或心理治疗建议。如果任何练习让你不适，可以随时停止。
                  </p>
                </>
              )}

              {panel === "stats" && (
                <>
                  <PanelHead title="统计" eyebrow="留给自己的时间" onClose={() => setPanel(null)} />
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    {([["今日休息", stats.today], ["本周休息", stats.week], ["本月休息", stats.month]] as const).map(([label, value]) => (
                      <div key={label} className="rounded-2xl bg-white/4 px-2 py-3">
                        <strong className="font-display text-2xl font-black text-white tabular-nums">{value}</strong>
                        <p className="mt-0.5 text-[9px] text-white/35">{label}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-center text-xs text-white/50">
                    <b className="text-white">{stats.streak}</b> 天连续为自己留出片刻
                  </p>
                  <p className="mt-5 text-[10px] tracking-widest text-white/30 uppercase">练习分布</p>
                  <div className="mt-2 space-y-1.5">
                    {stats.distribution.map((item) => (
                      <div key={item.id} className="flex items-center gap-2">
                        <span className="w-24 shrink-0 truncate text-[10px] text-white/50">{item.name}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/6">
                          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" style={{ width: `${(item.count / stats.maxDistribution) * 100}%` }} />
                        </div>
                        <b className="w-5 text-right text-[10px] tabular-nums text-white/60">{item.count}</b>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {panel === "history" && (
                <>
                  <PanelHead title="历史记录" eyebrow="最近留下的暂停" onClose={() => setPanel(null)} />
                  {sessions.length ? (
                    <>
                      <ol className="mt-4 space-y-1.5">
                        {sessions.slice(0, 10).map((session) => {
                          const activity = MINDFUL_ACTIVITY_BY_ID[session.activityId];
                          return (
                            <li key={session.id} className="flex items-center gap-3 rounded-xl bg-white/4 px-3 py-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/8 text-[9px] tracking-wide text-white/60">
                                {activityToken(session.activityId)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <strong className="block truncate text-xs text-white/80">{activity?.name || "正念休息"}</strong>
                                <small className="text-[10px] text-white/35">
                                  {formatSessionTime(session.completedAt)} · 休息 {Math.round(session.duration / 60)} 分钟
                                </small>
                              </span>
                              <time className="text-[10px] tabular-nums text-white/40">
                                {formatDuration(session.actualActivityDuration || 0)}
                              </time>
                            </li>
                          );
                        })}
                      </ol>
                      <button
                        onClick={async () => {
                          if (!(await askConfirm("确定清空所有休息历史吗？这个操作无法恢复。"))) return;
                          if (!(await askConfirm("请再次确认：要永久删除这些本地记录吗？"))) return;
                          setSessions([]);
                        }}
                        className="mt-4 w-full rounded-xl bg-rose-400/10 py-2 text-xs text-rose-200/80 transition-colors hover:bg-rose-400/20"
                      >
                        清空历史记录
                      </button>
                    </>
                  ) : (
                    <div className="mt-16 text-center">
                      <span className="mx-auto mb-3 block h-10 w-10 rounded-full border border-white/10 bg-white/4" />
                      <h3 className="text-sm text-white/70">还没有完成的休息</h3>
                      <p className="mt-1 text-xs text-white/35">第一次暂停会从这里开始留下温柔的轨迹。</p>
                    </div>
                  )}
                </>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ── 完成对话框 ── */}
      <AnimatePresence>
        {finishInfo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: -14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="glass w-full max-w-sm rounded-3xl bg-[#0c0c16]/95 p-7 text-center"
            >
              <div className="mindful-residual mx-auto h-14 w-14 rounded-full bg-gradient-to-br from-emerald-400/70 to-cyan-500/70" />
              <p className="mt-4 text-[10px] tracking-widest text-white/35 uppercase">这一轮休息完成了</p>
              <h3 className="mt-2 font-display text-xl font-black text-white">
                休息结束。
                <br />
                准备好了吗？
              </h3>
              <p className="mt-2 text-xs text-white/45">
                {settings.autoStartNext
                  ? "自动下一轮已开启，将在 4 秒后开始。"
                  : `${finishInfo}已结束。给自己一点余韵，再决定下一步。`}
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <button onClick={() => { setFinishInfo(null); resetRest(); }} className="rounded-xl bg-white/5 px-4 py-2 text-xs text-white/60 transition-colors hover:bg-white/10 hover:text-white">
                  先回去
                </button>
                <button
                  onClick={() => { setFinishInfo(null); startRest(); }}
                  className="rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 text-xs font-medium text-black transition-all hover:opacity-90"
                >
                  再休息一轮
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PanelHead({ title, eyebrow, onClose }: { title: string; eyebrow: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between">
      <div>
        <p className="text-[10px] tracking-widest text-white/30 uppercase">{eyebrow}</p>
        <h2 className="mt-1 font-display text-xl font-black text-white">{title}</h2>
      </div>
      <button onClick={onClose} className="rounded-lg px-2 py-1 text-white/40 transition-colors hover:bg-white/10 hover:text-white">
        ✕
      </button>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="mt-5 mb-1 text-[10px] tracking-widest text-white/30 uppercase">{children}</p>;
}
