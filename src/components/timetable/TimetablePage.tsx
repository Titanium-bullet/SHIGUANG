import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Flame,
  Plus,
  Star,
  Target,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { navigate } from "../../lib/router";
import { addDays } from "../../lib/time";
import {
  CATEGORIES,
  DAY_END_MIN,
  DAY_START_MIN,
  buildSchedule,
  createEvent,
  deleteOccurrence,
  moveOccurrence,
  updateEventSeries,
  type EventInput,
  type Occurrence,
} from "../../lib/timetable";
import { formatDuration, nowInfo, timeToMinutes } from "../../lib/timetable";
import { CategoryIcon } from "./CategoryIcon";
import DayColumn, { HOUR_HEIGHT } from "./DayColumn";
import EventModal, { type EventFormValue } from "./EventModal";
import OccurrenceDetail from "./OccurrenceDetail";
import ReportModal, { type ReportFormPayload } from "./ReportModal";
import { Confetti } from "./ui";
import { useTimetable } from "./useTimetable";

/** 独立时间表页（#/timetable）：排程看板 + 返回首页 */
export default function TimetablePage() {
  const { data, setData, flash, now, today, nowAbs, pending, stats, report } = useTimetable();

  const [offset, setOffset] = useState(0);
  const [filter, setFilter] = useState<string>("all");
  const [confetti, setConfetti] = useState<string[] | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addDefaults, setAddDefaults] = useState<Partial<EventFormValue>>({});
  const [editing, setEditing] = useState<Occurrence | null>(null);
  const [editInitial, setEditInitial] = useState<Partial<EventFormValue> | null>(null);
  const [reporting, setReporting] = useState<Occurrence | null>(null);
  const [detail, setDetail] = useState<Occurrence | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  const windowStart = useMemo(() => addDays(today, offset), [today, offset]);
  const schedule = useMemo(() => buildSchedule(data, windowStart, today), [data, windowStart, today]);

  // 进入页面时滚到「现在」附近（睡眠时段则落在窗口顶部）
  useEffect(() => {
    const info = nowInfo();
    const focus = Math.min(Math.max(info.minutes, DAY_START_MIN + 90), DAY_END_MIN - 60);
    const id = window.setTimeout(() => {
      scrollRef.current?.scrollTo({
        top: Math.max(0, (focus - 90 - DAY_START_MIN) * (HOUR_HEIGHT / 60)),
        behavior: "smooth",
      });
    }, 80);
    return () => window.clearTimeout(id);
  }, []);

  const byDay = useMemo(() => {
    const map = new Map<string, Occurrence[]>();
    for (const day of schedule.days) map.set(day.date, []);
    for (const occ of schedule.occurrences) {
      if (filter !== "all" && occ.category !== filter) continue;
      const list = map.get(occ.date);
      if (list) list.push(occ);
      else map.set(occ.date, [occ]);
    }
    for (const list of map.values())
      list.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    return map;
  }, [schedule, filter]);

  function createOrUpdate(value: EventFormValue): string | null {
    if (editing) {
      setData(updateEventSeries(data, editing.eventId, value as EventInput));
      flash("已更新 ✅");
      setAddOpen(false);
      setEditing(null);
      return null;
    }
    const res = createEvent(data, value as EventInput);
    if (!res.ok) return res.error;
    setData(res.data);
    flash(`「${value.title}」已加入时间表 🎉`);
    setAddOpen(false);
    return null;
  }

  function commitDrag(eventId: string, date: string, startTime: string, durationMinutes: number) {
    setData(moveOccurrence(data, eventId, date, startTime, durationMinutes));
    flash(`已调整为 ${startTime} · ${formatDuration(durationMinutes)}`, "info");
  }

  function handleDelete(occ: Occurrence) {
    setData(deleteOccurrence(data, occ));
    setDetail(null);
    flash(occ.repeat !== "none" ? "已跳过这一次" : "已删除 🗑️", "info");
  }

  function handleReport(payload: ReportFormPayload) {
    if (!reporting) return null;
    const { result, confetti: emojis } = report(reporting, payload);
    if (emojis) {
      setConfetti(emojis);
      window.setTimeout(() => setConfetti(null), 1700);
    }
    return result;
  }

  const openAdd = (defaults: Partial<EventFormValue>) => {
    setEditing(null);
    setAddDefaults(defaults);
    setAddOpen(true);
  };

  const openCreate = () => {
    openAdd({
      startDate: addDays(today, Math.max(0, offset)),
      startTime: minutesToTimeClamped(
        Math.ceil((((now?.minutes ?? DAY_START_MIN) + 15) / 15) * 15),
      ),
    });
  };

  return (
    <div className="timetable-root app-shell mx-auto w-full max-w-6xl px-4 pb-28 pt-32 sm:px-6">
      {confetti ? <Confetti emojis={confetti} /> : null}

      <div className="table-topline">
        <button className="back-link" onClick={() => navigate("home")}>
          <ArrowLeft size={16} /> 返回首页
        </button>
        <div className="mini-stats">
          <span>
            <Zap size={13} fill="currentColor" /> Lv.{stats.level} {stats.title}
          </span>
          <span>
            <Target size={13} /> 完成率 {stats.rate}%
          </span>
          <span>
            <Star size={13} fill="currentColor" /> 自评 {stats.avg ? stats.avg.toFixed(1) : "–"}
          </span>
          <button
            className={pending.length ? "mini-pending" : ""}
            onClick={() => (pending[0] ? setReporting(pending[0]) : flash("没有待写报告的事项 🙌", "info"))}
          >
            <Flame size={13} /> 待报告 {pending.length}
          </button>
        </div>
      </div>

      <section className="planner-section">
        <div className="category-toolbar">
          <div className="toolbar-label">
            <span className="toolbar-dot" /> 分类筛选
          </div>
          <div className="category-scroll">
            <button
              onClick={() => setFilter("all")}
              className={`category-chip ${filter === "all" ? "active" : ""}`}
            >
              全部 <span>{schedule.occurrences.length}</span>
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                onClick={() => setFilter(c.key)}
                className={`category-chip ${filter === c.key ? "active" : ""}`}
                style={
                  filter === c.key
                    ? { background: c.color, borderColor: c.color, color: "#10131a" }
                    : undefined
                }
              >
                <CategoryIcon category={c.key} size={13} />
                {c.label}
              </button>
            ))}
          </div>
          <div className="date-controls">
            <button onClick={() => setOffset((o) => Math.max(-14, o - 1))} aria-label="前一天">
              <ChevronLeft size={18} />
            </button>
            <button className="date-control-label" onClick={() => setOffset(0)}>
              {offset === 0 ? "最近三天" : "回到今天"}
            </button>
            <button onClick={() => setOffset((o) => Math.min(30, o + 1))} aria-label="后一天">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div className="calendar-frame">
          <div ref={scrollRef} className="slim-scroll calendar-scroll">
            <div className="calendar-inner">
              <div className="time-rail">
                <div className="time-rail-head">
                  <Clock3 size={14} /> 8-23
                </div>
                {Array.from({ length: 16 }, (_, i) => (
                  <div
                    key={i}
                    style={{ height: i === 15 ? 0 : HOUR_HEIGHT }}
                    className={`time-tick ${i === 15 ? "time-tick-last" : ""}`}
                  >
                    <span>{String(8 + i).padStart(2, "0")}:00</span>
                  </div>
                ))}
              </div>
              {schedule.days.map((day) => (
                <DayColumn
                  key={day.date}
                  day={day}
                  occurrences={byDay.get(day.date) ?? []}
                  today={today}
                  nowMinutes={now && day.date === today ? now.minutes : null}
                  onEventClick={(occ) => setDetail(occ)}
                  onCommit={commitDrag}
                  onQuickAdd={(date, time) => openAdd({ startDate: date, startTime: time })}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="planner-footer">
          <span>
            <CircleHelp size={15} /> 小提示：上下拖动事项改变时间，拖底部把手调整时长；双击空白处快速新增
          </span>
        </div>
      </section>

      <button className="floating-add" onClick={openCreate} aria-label="新增事项">
        <Plus size={24} strokeWidth={2.5} />
        <span>新计划</span>
      </button>

      {addOpen ? (
        <EventModal
          mode={editing ? "edit" : "create"}
          initial={editing ? editInitial : addDefaults}
          onClose={() => {
            setAddOpen(false);
            setEditing(null);
          }}
          onSubmit={createOrUpdate}
        />
      ) : null}

      {reporting ? (
        <ReportModal occurrence={reporting} onClose={() => setReporting(null)} onSubmit={handleReport} />
      ) : null}

      {detail ? (
        <OccurrenceDetail
          occ={detail}
          nowAbs={nowAbs}
          onClose={() => setDetail(null)}
          onReport={(occ) => {
            setDetail(null);
            setReporting(occ);
          }}
          onEdit={(occ) => {
            setEditInitial({
              title: occ.title,
              category: occ.category,
              repeat: occ.repeat,
              startDate: occ.date,
              startTime: occ.startTime,
              durationMinutes: occ.durationMinutes,
              note: occ.note,
            });
            setEditing(occ);
            setDetail(null);
            setAddOpen(true);
          }}
          onDelete={handleDelete}
        />
      ) : null}
    </div>
  );
}

function minutesToTimeClamped(min: number): string {
  const clamped = Math.min(DAY_END_MIN - 15, Math.max(DAY_START_MIN, min));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
