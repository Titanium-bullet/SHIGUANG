import { useMemo, useState } from "react";
import { CircleOff, Puzzle, Target, Turtle, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { CategoryIcon, OutcomeIcon } from "./CategoryIcon";
import {
  OUTCOMES,
  STATUS_OPTIONS,
  computeOutcome,
  type Occurrence,
  type ReportResult,
  type ReportStatus,
} from "../../lib/timetable";
import { formatDuration } from "../../lib/timetable";
import { Field, Modal, inputClass } from "./ui";

export type ReportFormPayload = {
  date: string;
  status: ReportStatus;
  rating: number | null;
  procrastinated: boolean | null;
  actualMinutes: number | null;
  comment: string;
};

const STATUS_ICONS: Record<ReportStatus, LucideIcon> = {
  done: Target,
  partial: Puzzle,
  missed: CircleOff,
};

function faceLabel(r: number): string {
  if (r < 2) return "很勉强";
  if (r < 2.8) return "一般般";
  if (r < 3.6) return "还可以";
  if (r < 4.4) return "不错哦";
  return "超水平发挥";
}

/** 由父组件条件挂载（换 occurrence 即重挂载重置），不在内部用 effect 同步 */
export default function ReportModal({
  occurrence,
  onClose,
  onSubmit,
}: {
  occurrence: Occurrence;
  onClose: () => void;
  onSubmit: (payload: ReportFormPayload) => ReportResult | null;
}) {
  const [status, setStatus] = useState<ReportStatus | null>(occurrence.report?.status ?? null);
  const [rating, setRating] = useState(occurrence.report?.rating ? Number(occurrence.report.rating) : 3.5);
  const [procrastinated, setProcrastinated] = useState<boolean | null>(occurrence.report?.procrastinated ?? null);
  const [actualMinutes, setActualMinutes] = useState<number>(occurrence.report?.actualMinutes ?? 0);
  const [zero, setZero] = useState(occurrence.report?.actualMinutes === 0);
  const [comment, setComment] = useState(occurrence.report?.comment ?? "");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReportResult | null>(null);

  const preview = useMemo(() => {
    if (status !== "partial") return null;
    return computeOutcome({
      status,
      actualMinutes: zero ? 0 : actualMinutes,
      targetMinutes: occurrence.durationMinutes,
      procrastinated,
    });
  }, [occurrence, status, actualMinutes, zero, procrastinated]);

  const canSubmit = status !== null && (status !== "partial" || (procrastinated !== null && (zero || actualMinutes > 0)));

  function submit() {
    if (!status) {
      setError("先选择完成情况");
      return;
    }
    if (status === "partial" && procrastinated === null) {
      setError("还需要回答「是否拖延」");
      return;
    }
    const res = onSubmit({
      date: occurrence.date,
      status,
      rating,
      procrastinated,
      actualMinutes: status === "partial" ? (zero ? 0 : actualMinutes) : null,
      comment,
    });
    if (res === null) setError("提交失败，请再试一次");
    else setResult(res);
  }

  return (
    <Modal
      open
      onClose={onClose}
      width="max-w-xl"
      title={
        <span className="flex items-center gap-2">
          <CategoryIcon category={occurrence.category} size={18} />
          <span>完成报告 · {occurrence.title}</span>
        </span>
      }
      subtitle={
        <>
          {occurrence.date} {occurrence.startTime}–{occurrence.endTime} · 目标{" "}
          {formatDuration(occurrence.durationMinutes)}
          {occurrence.report ? " · 正在修改旧报告" : ""}
        </>
      }
    >
      {result ? (
        <div className="space-y-4 text-center">
          <div
            className="pop-in mx-auto grid h-24 w-24 place-items-center rounded-3xl"
            style={{
              background: `${OUTCOMES[result.outcome].color}22`,
              border: `1px solid ${OUTCOMES[result.outcome].color}66`,
            }}
          >
            <OutcomeIcon outcome={result.outcome} size={42} />
          </div>
          <div>
            <p className="text-lg font-semibold" style={{ color: OUTCOMES[result.outcome].color }}>
              {OUTCOMES[result.outcome].label}
            </p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-slate-300">{result.cheer}</p>
          </div>
          {result.shifted ? (
            <p className="mx-auto max-w-sm rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
              延迟 {result.delayMinutes} 分钟 ≥ 目标时长，日程已自动顺延到真实完成的时间。
            </p>
          ) : null}
          <p className="text-xs text-slate-400">本次自评 {rating.toFixed(1)} / 5.0</p>
          <button
            onClick={onClose}
            className="rounded-xl bg-gradient-to-r from-violet-500 to-sky-500 px-6 py-2 text-sm font-semibold text-white transition hover:brightness-110"
          >
            收下 ✨
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <section>
            <p className="mb-2 text-xs font-medium text-slate-300">1. 是否完成？</p>
            <div className="grid grid-cols-3 gap-2">
              {STATUS_OPTIONS.map((s) => {
                const active = s.key === status;
                const StatusIcon = STATUS_ICONS[s.key];
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setStatus(s.key)}
                    className={`rounded-2xl border px-2 py-3 text-center transition ${
                      active ? "text-white" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                    style={active ? { borderColor: s.color, background: `${s.color}22` } : undefined}
                  >
                    <div className="flex justify-center" style={{ color: s.color }}>
                      <StatusIcon size={22} strokeWidth={2.2} aria-hidden="true" />
                    </div>
                    <div className="mt-1 text-xs font-medium">{s.label}</div>
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <p className="mb-2 flex items-center justify-between text-xs font-medium text-slate-300">
              <span>2. 给自己打分（1.0 – 5.0）</span>
              <span className="text-slate-400">{rating.toFixed(1)}</span>
            </p>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-3">
              <input
                type="range"
                min={1}
                max={5}
                step={0.1}
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="flex-1"
              />
              <span className="w-20 text-right text-xs text-slate-400">{faceLabel(rating)}</span>
            </div>
          </section>

          {status === "partial" ? (
            <section className="pop-in space-y-4 rounded-2xl border border-violet-400/30 bg-violet-500/10 p-3">
              <p className="text-xs font-medium text-violet-100">
                3. 再回答两个追问（因为选择了「完成一些」）
              </p>
              <Field label="是否拖延？">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { v: true, label: "是，拖了", Icon: Turtle },
                    { v: false, label: "否，准时开始", Icon: Zap },
                  ].map((o) => (
                    <button
                      key={String(o.v)}
                      type="button"
                      onClick={() => setProcrastinated(o.v)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm transition ${
                        procrastinated === o.v
                          ? "border-amber-400/70 bg-amber-500/20 text-white"
                          : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      <o.Icon size={13} strokeWidth={2.4} aria-hidden="true" />
                      {o.label}
                    </button>
                  ))}
                </div>
              </Field>

              <Field label="实际工作了多少分钟？" hint="选「完全没做」则记 0 分钟">
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  {[10, 20, 30, 45, 60, 90].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setZero(false);
                        setActualMinutes(m);
                      }}
                      className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                        !zero && actualMinutes === m
                          ? "border-violet-400/70 bg-violet-500/20 text-white"
                          : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                      }`}
                    >
                      {m}分
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setZero((v) => !v)}
                    className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                      zero
                        ? "border-rose-400/70 bg-rose-500/20 text-white"
                        : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    完全没做
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  disabled={zero}
                  value={zero ? 0 : actualMinutes}
                  onChange={(e) => setActualMinutes(Math.max(0, Number(e.target.value)))}
                  className={`${inputClass} disabled:opacity-50`}
                  placeholder="分钟"
                />
              </Field>

              <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-xs leading-relaxed text-slate-300">
                <p className="mb-1 font-medium text-slate-200">判定规则预览</p>
                {zero || actualMinutes === 0 ? (
                  <p>
                    <OutcomeIcon outcome="failed" size={12} /> 完全没做 → 判定为{" "}
                    <b className="text-rose-300">任务失败</b>
                  </p>
                ) : preview && preview.delayMinutes >= occurrence.durationMinutes ? (
                  <p>
                    <OutcomeIcon outcome="delayed_done" size={12} /> 延迟 {preview.delayMinutes} 分钟 ≥ 目标{" "}
                    {occurrence.durationMinutes} 分钟 → 判定为
                    <b className="text-amber-300">延时完成</b>，且日程会自动顺延到真实完成的时间。
                  </p>
                ) : procrastinated ? (
                  <p>
                    <OutcomeIcon outcome="delayed_attempt" size={12} /> 有拖延但时间缩水 → 判定为{" "}
                    <b className="text-sky-300">延时尝试</b>
                  </p>
                ) : (
                  <p>
                    <OutcomeIcon outcome="half_done" size={12} /> 没拖延但时间缩水 → 判定为{" "}
                    <b className="text-violet-300">半完成</b>
                  </p>
                )}
              </div>
            </section>
          ) : null}

          <Field label="一句话复盘" hint="可选">
            <input
              className={inputClass}
              value={comment}
              maxLength={120}
              placeholder="下次想改进什么？"
              onChange={(e) => setComment(e.target.value)}
            />
          </Field>

          {error ? (
            <p className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            disabled={!canSubmit}
            onClick={submit}
            className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-sky-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/30 transition hover:brightness-110 disabled:opacity-60"
          >
            {occurrence.report ? "更新报告" : "提交报告"}
          </button>
        </div>
      )}
    </Modal>
  );
}
