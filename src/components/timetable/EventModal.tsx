import { useMemo, useState } from "react";
import { BookOpen, CalendarDays, Coffee, Dumbbell, Gamepad2, Hash, Repeat, Timer } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { CategoryIcon } from "./CategoryIcon";
import {
  CATEGORIES,
  DAY_END_MIN,
  DAY_START_MIN,
  REPEAT_OPTIONS,
  categoryOf,
  clampStartToWindow,
  type RepeatRule,
} from "../../lib/timetable";
import { minutesToTime, timeToMinutes } from "../../lib/timetable";
import { Field, Modal, inputClass } from "./ui";

export type EventFormValue = {
  title: string;
  category: string;
  repeat: string;
  startDate: string;
  startTime: string;
  durationMinutes: number;
  note: string;
};

const DURATION_PRESETS = [15, 25, 30, 45, 60, 90, 120, 180];

const TEMPLATES: { label: string; icon: LucideIcon; value: Partial<EventFormValue> }[] = [
  { label: "番茄专注", icon: Timer, value: { title: "番茄专注", category: "study", durationMinutes: 25 } },
  { label: "健身训练", icon: Dumbbell, value: { title: "健身训练", category: "fitness", durationMinutes: 60 } },
  { label: "午休小睡", icon: Coffee, value: { title: "午休小睡", category: "rest", durationMinutes: 30 } },
  { label: "游戏时间", icon: Gamepad2, value: { title: "游戏时间", category: "entertainment", durationMinutes: 60 } },
  { label: "阅读", icon: BookOpen, value: { title: "阅读", category: "study", durationMinutes: 45 } },
];

const REPEAT_ICONS: Record<string, LucideIcon> = { none: Hash, daily: Repeat, weekly: CalendarDays };

function nextQuarterHour(): string {
  const d = new Date();
  const rounded = Math.ceil((d.getHours() * 60 + d.getMinutes()) / 15) * 15;
  return minutesToTime(Math.max(DAY_START_MIN, Math.min(rounded, DAY_END_MIN - 15)));
}

/** 由父组件条件挂载（卸载即重置），不在内部用 effect 同步 initial */
export default function EventModal({
  mode,
  initial,
  onClose,
  onSubmit,
}: {
  mode: "create" | "edit";
  initial?: Partial<EventFormValue> | null;
  onClose: () => void;
  onSubmit: (value: EventFormValue) => string | null;
}) {
  const [value, setValue] = useState<EventFormValue>({
    title: initial?.title ?? "",
    category: initial?.category ?? "study",
    repeat: initial?.repeat ?? "none",
    startDate: initial?.startDate ?? "",
    startTime: initial?.startTime ?? nextQuarterHour(),
    durationMinutes: initial?.durationMinutes ?? 60,
    note: initial?.note ?? "",
  });
  const [error, setError] = useState<string | null>(null);

  const cat = categoryOf(value.category);
  const endTime = useMemo(
    () => minutesToTime(timeToMinutes(value.startTime) + value.durationMinutes),
    [value.startTime, value.durationMinutes],
  );

  const set = <K extends keyof EventFormValue>(key: K, next: EventFormValue[K]) =>
    setValue((prev) => ({ ...prev, [key]: next }));

  function submit() {
    if (!value.title.trim()) {
      setError("先给这件事起个名字吧");
      return;
    }
    if (!value.startDate) {
      setError("选一个日期");
      return;
    }
    const startTime = minutesToTime(clampStartToWindow(timeToMinutes(value.startTime), value.durationMinutes));
    const err = onSubmit({ ...value, title: value.title.trim(), startTime });
    if (err) setError(err);
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={mode === "create" ? "新增一件事" : "编辑这件事"}
      subtitle={
        mode === "create"
          ? "归类 · 定时间 · 选重复，然后它就会出现在三天时间表里"
          : "修改会应用到整个系列（已写报告的日子不受影响）"
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {TEMPLATES.map((t) => {
            const tint = categoryOf(t.value.category ?? "other").color;
            return (
              <button
                key={t.label}
                type="button"
                onClick={() => setValue((prev) => ({ ...prev, ...t.value }))}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-violet-400/50 hover:text-white"
              >
                <t.icon size={12} strokeWidth={2.4} style={{ color: tint }} aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>

        <Field label="事项名称">
          <input
            className={inputClass}
            value={value.title}
            placeholder="例如：背单词 50 个"
            maxLength={80}
            onChange={(e) => set("title", e.target.value)}
            autoFocus
          />
        </Field>

        <Field label="归类" hint="不同分类有不同颜色">
          <div className="grid grid-cols-4 gap-2">
            {CATEGORIES.map((c) => {
              const active = c.key === value.category;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => set("category", c.key)}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] transition ${
                    active ? "text-white" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                  style={
                    active
                      ? { borderColor: c.color, background: c.soft, boxShadow: `0 0 0 1px ${c.color}55` }
                      : undefined
                  }
                >
                  <CategoryIcon category={c.key} size={15} />
                  {c.label}
                </button>
              );
            })}
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="日期">
            <input
              type="date"
              className={`${inputClass} [color-scheme:dark]`}
              value={value.startDate}
              onChange={(e) => set("startDate", e.target.value)}
            />
          </Field>
          <Field label="开始时间">
            <input
              type="time"
              className={`${inputClass} [color-scheme:dark]`}
              min="08:00"
              max="23:00"
              value={value.startTime}
              onChange={(e) => set("startTime", e.target.value)}
            />
          </Field>
        </div>

        <Field label="时长" hint={`${value.startTime} → ${endTime} · 共 ${value.durationMinutes} 分钟`}>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {DURATION_PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => set("durationMinutes", m)}
                className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                  value.durationMinutes === m
                    ? "border-violet-400/70 bg-violet-500/20 text-white"
                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {m < 60 ? `${m}分` : `${m / 60}小时`}
              </button>
            ))}
          </div>
          <input
            type="range"
            min={5}
            max={480}
            step={5}
            value={value.durationMinutes}
            onChange={(e) => set("durationMinutes", Number(e.target.value))}
            className="w-full"
          />
        </Field>

        <Field label="重复">
          <div className="grid grid-cols-3 gap-2">
            {REPEAT_OPTIONS.map((r) => {
              const active = r.key === value.repeat;
              const RepeatIcon = REPEAT_ICONS[r.key] ?? Hash;
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => set("repeat", r.key as RepeatRule)}
                  className={`rounded-xl border px-2 py-2 text-left transition ${
                    active
                      ? "border-sky-400/70 bg-sky-500/20 text-white"
                      : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium">
                    <RepeatIcon size={12} strokeWidth={2.5} aria-hidden="true" />
                    {r.label}
                  </div>
                  <div className="text-[10px] text-slate-400">{r.hint}</div>
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="备注" hint="可选">
          <input
            className={inputClass}
            value={value.note}
            placeholder="给自己的一句话"
            maxLength={120}
            onChange={(e) => set("note", e.target.value)}
          />
        </Field>

        {error ? (
          <p className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="flex items-center gap-2">
            <CategoryIcon category={value.category} size={16} />
            <span className="text-xs text-slate-400">{cat.label}</span>
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300 transition hover:bg-white/10"
            >
              取消
            </button>
            <button
              type="button"
              onClick={submit}
              className="rounded-xl bg-gradient-to-r from-violet-500 to-sky-500 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-900/30 transition hover:brightness-110"
            >
              {mode === "create" ? "加入时间表" : "保存修改"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
