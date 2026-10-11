import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { PenLine } from "lucide-react";

import { CategoryIcon, OutcomeIcon } from "./CategoryIcon";
import {
  DAY_END_MIN,
  DAY_START_MIN,
  OUTCOMES,
  categoryOf,
  type DayInfo,
  type Occurrence,
} from "../../lib/timetable";
import {
  absMinutes,
  formatDuration,
  minutesToTime,
  nowInfo,
  timeToMinutes,
} from "../../lib/timetable";

export const HOUR_HEIGHT = 74;
const PX_PER_MIN = HOUR_HEIGHT / 60;
const SNAP = 5;

type DragState = {
  key: string;
  mode: "move" | "resize";
  startTime: string;
  durationMinutes: number;
};

function layoutLanes(occs: Occurrence[]): Map<string, { lane: number; lanes: number }> {
  const sorted = [...occs].sort(
    (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime) || b.durationMinutes - a.durationMinutes,
  );
  const laneEnds: number[] = [];
  const laneOf = new Map<string, number>();
  for (const occ of sorted) {
    const start = timeToMinutes(occ.startTime);
    const end = start + occ.durationMinutes;
    let lane = laneEnds.findIndex((e) => e <= start + 1);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else {
      laneEnds[lane] = end;
    }
    laneOf.set(occ.key, lane);
  }
  const lanes = Math.max(1, laneEnds.length);
  const map = new Map<string, { lane: number; lanes: number }>();
  for (const occ of sorted) map.set(occ.key, { lane: laneOf.get(occ.key) ?? 0, lanes });
  return map;
}

export default function DayColumn({
  day,
  occurrences,
  today,
  nowMinutes,
  onEventClick,
  onCommit,
  onQuickAdd,
}: {
  day: DayInfo;
  occurrences: Occurrence[];
  today: string;
  nowMinutes: number | null;
  onEventClick: (occ: Occurrence) => void;
  onCommit: (eventId: string, date: string, startTime: string, durationMinutes: number) => void;
  onQuickAdd?: (date: string, time: string) => void;
}) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const draggedRef = useRef(false);

  const lanes = useMemo(() => layoutLanes(occurrences), [occurrences]);
  const now = nowMinutes ?? nowInfo().minutes;

  const isToday = day.date === today;
  const totalMinutes = occurrences.reduce((sum, o) => sum + o.durationMinutes, 0);

  function startDrag(e: ReactPointerEvent, occ: Occurrence, mode: "move" | "resize") {
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const baseStart = timeToMinutes(occ.startTime);
    const baseDuration = occ.durationMinutes;
    let nextStart = baseStart;
    let nextDuration = baseDuration;

    setDrag({ key: occ.key, mode, startTime: occ.startTime, durationMinutes: baseDuration });

    const onMove = (ev: PointerEvent) => {
      const raw = Math.round(((ev.clientY - startY) / PX_PER_MIN) / SNAP) * SNAP;
      if (mode === "resize") {
        nextDuration = Math.max(10, Math.min(DAY_END_MIN - baseStart, baseDuration + raw));
      } else {
        nextStart = Math.max(DAY_START_MIN, Math.min(DAY_END_MIN - baseDuration, baseStart + raw));
      }
      setDrag({
        key: occ.key,
        mode,
        startTime: minutesToTime(mode === "move" ? nextStart : baseStart),
        durationMinutes: mode === "resize" ? nextDuration : baseDuration,
      });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const changed =
        mode === "resize" ? nextDuration !== baseDuration : nextStart !== baseStart;
      setDrag(null);
      if (!changed) return;
      draggedRef.current = true;
      window.setTimeout(() => {
        draggedRef.current = false;
      }, 250);
      onCommit(
        occ.eventId,
        occ.date,
        minutesToTime(mode === "move" ? nextStart : baseStart),
        mode === "resize" ? nextDuration : baseDuration,
      );
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  return (
    <section className={`day-column ${isToday ? "is-today" : ""}`}>
      <header className="day-head">
        <div className="day-head-main">
          <div className={`day-date-tile ${isToday ? "is-today" : ""}`}>
            <span className="m">{day.monthLabel.replace(/ · \d{4}/, "")}</span>
            <span className="d">{day.dayNumber}</span>
          </div>
          <div className="day-text">
            <strong>{day.weekday}</strong>
            <span>
              {isToday
                ? "TODAY · 今天"
                : day.relative === "明天"
                  ? "TOMORROW · 明天"
                  : day.relative === "后天"
                    ? "DAY AFTER · 后天"
                    : day.relative}
            </span>
          </div>
          {isToday ? <span className="today-badge">● 进行中</span> : null}
        </div>
        <div className="day-head-bottom">
          <span>{occurrences.length} 个计划</span>
          <span className="day-total">共 {formatDuration(totalMinutes)}</span>
        </div>
      </header>

      <div
        className="day-timeline"
        style={{ height: ((DAY_END_MIN - DAY_START_MIN) / 60) * HOUR_HEIGHT }}
        title="双击空白处快速新增"
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).closest("article")) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const minutes = DAY_START_MIN + Math.round(((e.clientY - rect.top) / PX_PER_MIN) / 15) * 15;
          onQuickAdd?.(day.date, minutesToTime(Math.max(DAY_START_MIN, Math.min(DAY_END_MIN - 15, minutes))));
        }}
      >
        {Array.from({ length: 16 }, (_, h) => (
          <div key={h} className="hour-rule" style={{ top: h * HOUR_HEIGHT }} />
        ))}
        {isToday && nowMinutes !== null && now >= DAY_START_MIN && now <= DAY_END_MIN ? (
          <div className="now-line" style={{ top: (now - DAY_START_MIN) * PX_PER_MIN }}>
            <span className="now-dot" />
            <span className="now-caption">现在 {minutesToTime(now)}</span>
          </div>
        ) : null}

        {occurrences.map((occ) => {
          const cat = categoryOf(occ.category);
          const draft = drag?.key === occ.key ? drag : null;
          const startTime = draft?.startTime ?? occ.startTime;
          const duration = draft?.durationMinutes ?? occ.durationMinutes;
          const startMin = timeToMinutes(startTime);
          const endAbs = absMinutes(occ.date, startMin + duration);
          const nowAbs = absMinutes(today, now);
          const isPast = endAbs <= nowAbs;
          const isRunning = !isPast && absMinutes(occ.date, startMin) <= nowAbs;
          const lane = lanes.get(occ.key) ?? { lane: 0, lanes: 1 };
          // 跨出 8–23 展示窗口的部分裁掉，只渲染可见区间；真实起止时间不受影响
          const visStart = Math.max(startMin, DAY_START_MIN);
          const visEnd = Math.min(startMin + duration, DAY_END_MIN);
          if (visEnd - visStart < 10) return null;
          const height = Math.max(24, (visEnd - visStart) * PX_PER_MIN);
          const outcome = occ.report ? OUTCOMES[occ.report.outcome] : null;
          const compact = height < 44;
          const veryCompact = height < 66;
          const cardColor = occ.report && outcome ? outcome.color : cat.color;

          return (
            <article
              key={occ.key}
              data-occ-key={occ.key}
              onClick={() => {
                if (!draggedRef.current) onEventClick(occ);
              }}
              onPointerDown={(e) => startDrag(e, occ, "move")}
              className={`schedule-event ${draft ? "event-dragging" : ""} ${compact ? "event-compact" : ""}`}
              style={{
                top: (visStart - DAY_START_MIN) * PX_PER_MIN,
                height,
                left: `calc(${(lane.lane / lane.lanes) * 100}% + 5px)`,
                width: `calc(${100 / lane.lanes}% - 10px)`,
                background: `color-mix(in srgb, ${cardColor} 20%, #151922)`,
                borderColor: `color-mix(in srgb, ${cardColor} 40%, #151922)`,
                borderLeftColor: cardColor,
                ...(draft ? { boxShadow: `0 14px 28px ${cardColor}55` } : {}),
              }}
            >
              <div className="event-content">
                <div className="event-title-row">
                  <CategoryIcon category={occ.category} size={13} tile={false} />
                  <strong style={{ opacity: occ.report?.outcome === "failed" ? 0.6 : 1 }}>{occ.title}</strong>
                </div>
                {!compact && (
                  <div className="event-time">
                    {startTime} — {minutesToTime(startMin + duration)} <span>·</span>{" "}
                    {formatDuration(duration)}
                  </div>
                )}
                {!veryCompact &&
                  (occ.report && outcome ? (
                    <div className="event-status" style={{ color: outcome.color }}>
                      <span>
                        <OutcomeIcon outcome={occ.report.outcome} size={12} /> {outcome.label}
                      </span>
                      {occ.report.rating && <span>★ {Number(occ.report.rating).toFixed(1)}</span>}
                    </div>
                  ) : isPast ? (
                    <div className="event-status needs-report">
                      <span>
                        <PenLine size={11} strokeWidth={2.6} /> 等你写报告
                      </span>
                    </div>
                  ) : isRunning ? (
                    <div className="event-status running-status">
                      <span>● 正在进行</span>
                    </div>
                  ) : (
                    <div className="event-category-label">
                      {cat.label}
                      {occ.repeat !== "none" ? " · 循环" : ""}
                    </div>
                  ))}
                {veryCompact && isPast && !occ.report ? (
                  <span className="micro-status">
                    <PenLine size={11} strokeWidth={2.6} />
                  </span>
                ) : null}
              </div>
              {!compact && <span className="event-corner-icon">↕</span>}
              <div
                onPointerDown={(e) => startDrag(e, occ, "resize")}
                className="resize-handle"
                title="拖动改变时长"
              >
                <span />
              </div>
            </article>
          );
        })}
        {occurrences.length === 0 && (
          <div className="empty-day">
            <span>✳</span> 空白的一天，等你来填满
          </div>
        )}
      </div>
    </section>
  );
}
