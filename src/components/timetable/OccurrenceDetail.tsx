import { useState } from "react";

import {
  OUTCOMES,
  absMinutes,
  formatDuration,
  repeatLabel,
  timeToMinutes,
  type Occurrence,
} from "../../lib/timetable";
import { CategoryIcon, OutcomeIcon } from "./CategoryIcon";
import { Modal, Pill } from "./ui";

/** 事项详情弹窗：首页总览卡与独立时间表页共用，编辑/报告/删除动作由父组件接线 */
export default function OccurrenceDetail({
  occ,
  nowAbs,
  onClose,
  onReport,
  onEdit,
  onDelete,
}: {
  occ: Occurrence;
  nowAbs: number;
  onClose: () => void;
  onReport: (occ: Occurrence) => void;
  onEdit?: (occ: Occurrence) => void;
  onDelete: (occ: Occurrence) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <Modal
      open
      onClose={() => {
        setConfirmDelete(false);
        onClose();
      }}
      title={
        <span className="flex items-center gap-2">
          <CategoryIcon category={occ.category} size={18} />
          {occ.title}
        </span>
      }
      subtitle={
        <span>
          {occ.date} · {occ.startTime}–{occ.endTime} · {formatDuration(occ.durationMinutes)} ·{" "}
          {repeatLabel(occ.repeat)}
          {occ.overridden ? " · 本次已单独调整" : ""}
        </span>
      }
    >
      <div className="space-y-4">
        {occ.note ? (
          <p className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">
            📝 {occ.note}
          </p>
        ) : null}

        {occ.report ? (
          <div
            className="rounded-2xl p-3"
            style={{
              background: `${OUTCOMES[occ.report.outcome].color}18`,
              border: `1px solid ${OUTCOMES[occ.report.outcome].color}55`,
            }}
          >
            <p
              className="flex items-center gap-1.5 text-sm font-semibold"
              style={{ color: OUTCOMES[occ.report.outcome].color }}
            >
              <OutcomeIcon outcome={occ.report.outcome} size={14} /> {OUTCOMES[occ.report.outcome].label}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              自评 {occ.report.rating ? Number(occ.report.rating).toFixed(1) : "–"} / 5.0
              {occ.report.procrastinated !== null
                ? ` · ${occ.report.procrastinated ? "有拖延" : "准时开始"}`
                : ""}
              {occ.report.actualMinutes !== null ? ` · 实际 ${occ.report.actualMinutes} 分钟` : ""}
            </p>
            {occ.report.comment ? (
              <p className="mt-1 text-xs text-slate-400">“{occ.report.comment}”</p>
            ) : null}
          </div>
        ) : (
          <Pill color="#fbbf24">
            {absMinutes(occ.date, timeToMinutes(occ.startTime) + occ.durationMinutes) <= nowAbs
              ? "✍️ 已结束：可拖动改时间，或写完成报告"
              : "⏳ 还没开始：直接拖动即可调整时间"}
          </Pill>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onReport(occ)}
            className="rounded-xl bg-gradient-to-r from-violet-500 to-sky-500 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
          >
            {occ.report ? "修改报告" : "写完成报告 ✍️"}
          </button>
          {onEdit ? (
            <button
              onClick={() => onEdit(occ)}
              className="rounded-xl border border-white/15 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10"
            >
              编辑 ✏️
            </button>
          ) : null}
          <button
            onClick={() => setConfirmDelete(true)}
            className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-200 transition hover:bg-rose-500/20"
          >
            {occ.repeat !== "none" ? "跳过这次" : "删除 🗑️"}
          </button>
        </div>

        {confirmDelete ? (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3">
            <p className="text-xs text-rose-100">
              {occ.repeat !== "none"
                ? "确定跳过这一次吗？（其它重复的日子不受影响）"
                : "确定删除这件事吗？"}
            </p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => onDelete(occ)}
                className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white"
              >
                确定
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-200"
              >
                再想想
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
