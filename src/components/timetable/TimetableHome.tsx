import { motion } from "framer-motion";
import { ArrowUpRight, CalendarDays, Clock3, Flame, Plus, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

import { navigate } from "../../lib/router";
import { addDays } from "../../lib/time";
import {
  DAY_END_MIN,
  DAY_START_MIN,
  absMinutes,
  categoryOf,
  createEvent,
  deleteOccurrence,
  formatDuration,
  minutesToTime,
  timeToMinutes,
  type EventInput,
  type Occurrence,
} from "../../lib/timetable";
import { CategoryIcon } from "./CategoryIcon";
import EventModal, { type EventFormValue } from "./EventModal";
import OccurrenceDetail from "./OccurrenceDetail";
import ReportModal, { type ReportFormPayload } from "./ReportModal";
import { Confetti } from "./ui";
import { useTimetable } from "./useTimetable";

/** 首页板块：拾光风格板块头 + DAYSPARK 太阳横幅 + 三张总览卡（均带进场动画），点卡片直达详情/报告 */
export default function TimetableHome() {
  const { data, setData, flash, now, today, nowAbs, pending, currentOcc, nextOcc, report } = useTimetable();
  const [detail, setDetail] = useState<Occurrence | null>(null);
  const [reporting, setReporting] = useState<Occurrence | null>(null);
  const [confetti, setConfetti] = useState<string[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addDefaults, setAddDefaults] = useState<Partial<EventFormValue>>({});

  const startOf = (occ: Occurrence) => absMinutes(occ.date, timeToMinutes(occ.startTime));
  const endOf = (occ: Occurrence) => startOf(occ) + occ.durationMinutes;
  const evening = (now?.minutes ?? 0) >= 18 * 60;

  const nextIn = useMemo(() => {
    if (!nextOcc) return "";
    const wait = absMinutes(nextOcc.date, timeToMinutes(nextOcc.startTime)) - nowAbs;
    if (wait < 60) return `${Math.max(1, wait)} 分钟后开始`;
    if (wait < 24 * 60) return `${formatDuration(wait)}后开始`;
    return nextOcc.date === addDays(today, 1)
      ? "明天开始"
      : nextOcc.date === addDays(today, 2)
        ? "后天开始"
        : `${nextOcc.date.slice(5)} 开始`;
  }, [nextOcc, nowAbs, today]);

  const currentProgress = currentOcc
    ? Math.min(100, Math.max(0, Math.round(((nowAbs - startOf(currentOcc)) / currentOcc.durationMinutes) * 100)))
    : 0;
  const currentRemain = currentOcc ? endOf(currentOcc) - nowAbs : 0;

  function handleReport(payload: ReportFormPayload) {
    if (!reporting) return null;
    const { result, confetti: emojis } = report(reporting, payload);
    if (emojis) {
      setConfetti(emojis);
      window.setTimeout(() => setConfetti(null), 1700);
    }
    return result;
  }

  function handleDelete(occ: Occurrence) {
    setData(deleteOccurrence(data, occ));
    setDetail(null);
    flash(occ.repeat !== "none" ? "已跳过这一次" : "已删除 🗑️", "info");
  }

  function createNew(value: EventFormValue): string | null {
    const res = createEvent(data, value as EventInput);
    if (!res.ok) return res.error;
    setData(res.data);
    flash(`「${value.title}」已加入时间表 🎉`);
    setAddOpen(false);
    return null;
  }

  const cards = [
    {
      key: "now",
      className: `glance-card glance-now ${currentOcc ? "clickable" : ""}`,
      onClick: () => currentOcc && setDetail(currentOcc),
      art: (
        <>
          <span className="ga-orbit" />
          <span className="ga-spark ga-spark-a">✦</span>
          <span className="ga-spark ga-spark-b">✳</span>
          <div className="ga-planet ga-now">
            <span className="ga-ring" />
          </div>
        </>
      ),
      label: (
        <>
          <span className="pulse-dot" /> 现在
        </>
      ),
      chip: "NOW",
      body: currentOcc ? (
        <>
          <div className="glance-title">
            <CategoryIcon category={currentOcc.category} size={17} />
            {currentOcc.title}
          </div>
          <div className="glance-meta">
            {currentOcc.startTime} — {currentOcc.endTime} · {categoryOf(currentOcc.category).label}
          </div>
          <div className="glance-progress">
            <span
              style={{ width: `${currentProgress}%`, background: categoryOf(currentOcc.category).color }}
            />
          </div>
          <div className="glance-foot">
            <span>已进行 {currentProgress}%</span>
            <span>还剩 {formatDuration(currentRemain)}</span>
          </div>
        </>
      ) : (
        <>
          <div className="glance-title muted">此刻没有安排</div>
          <div className="glance-meta">
            {nextOcc
              ? "趁现在喘口气，下一件事不远了。"
              : evening
                ? "今天的安排都结束了，放松下来吧。"
                : "时间属于你，想做点什么？"}
          </div>
          <div className="glance-foot">
            <span>自由时间</span>
          </div>
        </>
      ),
    },
    {
      key: "report",
      className: `glance-card glance-report ${pending.length ? "clickable has-pending" : ""}`,
      onClick: () => pending[0] && setReporting(pending[0]),
      art: (
        <>
          <span className="ga-orbit" />
          <span className="ga-spark ga-spark-a">✦</span>
          <span className="ga-spark ga-spark-b">✳</span>
          <div className="ga-planet ga-flame">
            <span className="ga-pen">✎</span>
          </div>
        </>
      ),
      label: (
        <>
          <Flame size={14} /> 待写报告
        </>
      ),
      chip: "REVIEW",
      body: (
        <>
          <div className="glance-number">
            {pending.length}
            <small>个任务</small>
          </div>
          <div className="glance-meta">
            {pending.length ? (
              <>
                最早一个：<CategoryIcon category={pending[0].category} size={12} tile={false} />{" "}
                {pending[0].title}
              </>
            ) : (
              "全部复盘完毕，状态满分！"
            )}
          </div>
          <div className="glance-foot">
            <span>{pending.length ? "点击开始写报告" : "没有积压"}</span>
            {pending.length ? <ArrowUpRight size={15} /> : <span>✓</span>}
          </div>
        </>
      ),
    },
    {
      key: "next",
      className: `glance-card glance-next ${nextOcc ? "clickable" : ""}`,
      onClick: () => nextOcc && setDetail(nextOcc),
      art: (
        <>
          <span className="ga-orbit" />
          <span className="ga-spark ga-spark-a">✦</span>
          <span className="ga-spark ga-spark-b">✳</span>
          <div className="ga-planet ga-next">
            <span className="ga-arrow">➤</span>
          </div>
          <span className="ga-star">★</span>
        </>
      ),
      label: (
        <>
          <Clock3 size={14} /> 下一个
        </>
      ),
      chip: "NEXT",
      body: nextOcc ? (
        <>
          <div className="glance-title">
            <CategoryIcon category={nextOcc.category} size={17} />
            {nextOcc.title}
          </div>
          <div className="glance-meta">
            {nextOcc.startTime} — {nextOcc.endTime} · {formatDuration(nextOcc.durationMinutes)}
          </div>
          <div className="glance-foot">
            <span className="until-badge">{nextIn}</span>
            <ArrowUpRight size={15} />
          </div>
        </>
      ) : (
        <>
          <div className="glance-title muted">今天的任务都完成了</div>
          <div className="glance-meta">
            {evening
              ? "忙碌了一天，好好休息 —— 晚安 🌙"
              : "接下来的时间，完全属于你 ✨"}
          </div>
          <div className="glance-foot">
            <span>今日收工</span>
            <span>✓</span>
          </div>
        </>
      ),
    },
  ];

  return (
    <section className="timetable-root noise relative mx-auto max-w-6xl px-6 py-28">
      <div className="grid-lines pointer-events-none absolute inset-0 -z-10 opacity-30" />

      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.7 }}
        className="mb-10 flex flex-wrap items-end justify-between gap-8"
      >
        <div>
          <p className="mb-4 text-xs tracking-[0.4em] text-cyan-300/70 uppercase">Interactive Timetable</p>
          <h2 className="font-display text-3xl font-black tracking-tight text-white sm:text-4xl">
            拾光 <span className="text-gradient animate-gradient">DAYSPARK</span>
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-white/45">
          排好 8 到 23 点的每一天，拖一拖就能调整时间。
          结束后写份报告，让每份努力都留下回响。
        </p>
      </motion.div>

      <motion.section
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
        className="hero-panel"
      >
        <div className="hero-copy">
          <div className="hero-eyebrow">
            <Sparkles size={14} strokeWidth={2.5} /> YOUR DAILY SPACE <span>·</span> 你的时间，你做主
          </div>
          <h1>
            把每一天
            <br />
            安排得
            <span className="hero-highlight">
              刚刚好
              <span className="highlight-spark">✳</span>
            </span>
          </h1>
          <p>
            在这里，计划有形状，努力有回响。
            <br className="hidden sm:block" />
            从今天开始，收集每个认真生活的瞬间。
          </p>
          <div className="hero-actions">
            <button className="primary-action" onClick={() => navigate("timetable")}>
              <CalendarDays size={17} strokeWidth={2.4} /> 打开时间表 <ArrowUpRight size={15} />
            </button>
            <button
              className="ghost-action"
              onClick={() => {
                setAddDefaults({
                  startDate: today,
                  startTime: minutesToTime(
                    Math.min(
                      DAY_END_MIN - 15,
                      Math.max(DAY_START_MIN, Math.ceil(((now?.minutes ?? DAY_START_MIN) + 15) / 15) * 15),
                    ),
                  ),
                });
                setAddOpen(true);
              }}
            >
              <Plus size={16} strokeWidth={2.6} /> 创建新计划
            </button>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <span className="hero-orbit hero-orbit-one" />
          <span className="hero-orbit hero-orbit-two" />
          <span className="hero-art-spark spark-a">✳</span>
          <span className="hero-art-spark spark-b">✦</span>
          <span className="hero-art-spark spark-c">✳</span>
          <div className="hero-sun">
            <span className="sun-face">
              ●&emsp;●<br />
              <i>⌣</i>
            </span>
          </div>
          <div className="hero-sticker sticker-top">
            GOOD VIBES
            <br />
            ONLY <span>↗</span>
          </div>
          <div className="hero-sticker sticker-bottom">
            <span>✦</span> 做自己时间的主角
          </div>
        </div>
      </motion.section>

      {confetti ? <Confetti emojis={confetti} /> : null}

      <div className="glance-grid">
        {cards.map((card, i) => (
          <motion.article
            key={card.key}
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, delay: 0.12 * i, ease: [0.16, 1, 0.3, 1] }}
            className={card.className}
            onClick={card.onClick}
          >
            <div className="glance-art" aria-hidden="true">
              {card.art}
            </div>
            <div className="glance-top">
              <span className="glance-label">{card.label}</span>
              <span className="glance-chip">{card.chip}</span>
            </div>
            {card.body}
          </motion.article>
        ))}
      </div>

      {detail ? (
        <OccurrenceDetail
          occ={detail}
          nowAbs={nowAbs}
          onClose={() => setDetail(null)}
          onReport={(occ) => {
            setDetail(null);
            setReporting(occ);
          }}
          onDelete={handleDelete}
        />
      ) : null}

      {reporting ? (
        <ReportModal occurrence={reporting} onClose={() => setReporting(null)} onSubmit={handleReport} />
      ) : null}

      {addOpen ? (
        <EventModal
          mode="create"
          initial={addDefaults}
          onClose={() => setAddOpen(false)}
          onSubmit={createNew}
        />
      ) : null}
    </section>
  );
}
