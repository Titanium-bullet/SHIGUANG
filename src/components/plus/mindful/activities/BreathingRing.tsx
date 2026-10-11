import { useEffect, useRef, useState } from "react";
import type { MindfulActivityProps } from "./types";
import { ActivityClock, QuietButton, ScienceNote } from "./shared";

const SCIENCE = "约 6 次/分钟的慢速、节律性呼吸在研究中与更高的心率变异性相关。";

const RHYTHMS = {
  relax: {
    label: "放松节奏",
    phases: [
      { name: "吸气", seconds: 4, cls: "mindful-inhale" },
      { name: "呼气", seconds: 8, cls: "mindful-exhale" },
    ],
  },
  "4-7-8": {
    label: "4-7-8 节奏",
    phases: [
      { name: "吸气", seconds: 4, cls: "mindful-inhale" },
      { name: "屏息", seconds: 7, cls: "mindful-hold" },
      { name: "呼气", seconds: 8, cls: "mindful-exhale" },
    ],
  },
  box: {
    label: "箱式呼吸",
    phases: [
      { name: "吸气", seconds: 4, cls: "mindful-inhale" },
      { name: "屏息", seconds: 4, cls: "mindful-hold" },
      { name: "呼气", seconds: 4, cls: "mindful-exhale" },
      { name: "屏息", seconds: 4, cls: "mindful-hold" },
    ],
  },
} as const;

type RhythmId = keyof typeof RHYTHMS;

/** 相位内秒数倒计时（独立 250ms ticker，不牵动整卡） */
function PhaseSeconds({ endsAt }: { endsAt: number }) {
  const [seconds, setSeconds] = useState(() => Math.max(1, Math.ceil((endsAt - Date.now()) / 1000)));
  useEffect(() => {
    const id = window.setInterval(() => setSeconds(Math.max(1, Math.ceil((endsAt - Date.now()) / 1000))), 250);
    return () => window.clearInterval(id);
  }, [endsAt]);
  return <strong className="font-display text-2xl text-white tabular-nums">{seconds}</strong>;
}

export default function BreathingRing({ durationSec, startedAt, onComplete, settings }: MindfulActivityProps) {
  const endsAt = startedAt + durationSec * 1000;
  const finishedRef = useRef(false);
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  };

  const valid = (Object.keys(RHYTHMS) as RhythmId[]).includes(settings.breathingRhythm as RhythmId);
  const [rhythmId, setRhythmId] = useState<RhythmId>(valid ? (settings.breathingRhythm as RhythmId) : "relax");
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [cycles, setCycles] = useState(0);
  const [phaseEndsAt, setPhaseEndsAt] = useState(() => Date.now() + 1500);

  const rhythm = RHYTHMS[rhythmId];
  const phase = rhythm.phases[phaseIndex];

  // 相位推进：到点切换下一相位 / 记一轮 / 时间到结束
  useEffect(() => {
    if (finishedRef.current) return;
    setPhaseEndsAt(Date.now() + phase.seconds * 1000);
    const id = window.setTimeout(() => {
      if (Date.now() >= endsAt) return finish();
      if (phaseIndex >= rhythm.phases.length - 1) {
        setPhaseIndex(0);
        setCycles((c) => c + 1);
      } else {
        setPhaseIndex((i) => i + 1);
      }
    }, phase.seconds * 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rhythmId, phaseIndex]);

  const canFinish = cycles >= 3;
  const phaseCopy = phase.name === "屏息" ? "不需要用力，只是停留在这里。" : "让注意力停在每一次呼吸的感觉上。";

  return (
    <div aria-live="polite">
      <div className="flex items-center justify-between text-[11px] text-white/40">
        <span>呼吸环</span>
        <ActivityClock endsAt={endsAt} onExpire={finish} />
      </div>

      <div className="relative mx-auto my-6 flex h-48 w-48 items-center justify-center">
        <div className="mindful-halo absolute inset-0 rounded-full bg-emerald-400/10" />
        <div
          className={`mindful-orb flex h-36 w-36 flex-col items-center justify-center rounded-full bg-gradient-to-br from-emerald-400/80 to-cyan-500/80 shadow-[0_0_40px_rgba(52,211,153,0.35)] ${phase.cls}`}
        >
          <span className="text-xs text-black/70">{phase.name}</span>
          <PhaseSeconds endsAt={phaseEndsAt} />
        </div>
      </div>

      <p className="text-center text-xs text-white/45">{phaseCopy}</p>

      <div className="mt-4 flex justify-center gap-1.5" role="group" aria-label="选择呼吸节奏">
        {(Object.keys(RHYTHMS) as RhythmId[]).map((id) => (
          <button
            key={id}
            onClick={() => {
              setRhythmId(id);
              setPhaseIndex(0);
            }}
            className={`rounded-lg px-2.5 py-1 text-[11px] transition-colors ${
              id === rhythmId ? "bg-white/15 text-white" : "bg-white/5 text-white/40 hover:text-white/70"
            }`}
          >
            {RHYTHMS[id].label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex justify-center">
        <QuietButton onClick={finish} disabled={!canFinish}>
          {canFinish ? "结束本次呼吸练习" : "完成 3 个周期后可跳过"}
        </QuietButton>
      </div>

      <ScienceNote>{SCIENCE}</ScienceNote>
    </div>
  );
}
