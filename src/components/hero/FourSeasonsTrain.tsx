import { useEffect, useRef, type RefObject } from "react";

export type Season = "spring" | "summer" | "autumn" | "winter";

/** 与列车内部 route 的顺序一致：自动循环和「下一季」都沿这个方向走；glow 取自上游各季的天空色 */
export const SEASONS: ReadonlyArray<{
  key: Season;
  cn: string;
  en: string;
  glow: string;
  /** 首屏标题，随季节更换 */
  title: string;
}> = [
  { key: "spring", cn: "春", en: "Spring", glow: "#ff9dbd", title: "慢慢来，会开花" },
  { key: "summer", cn: "夏", en: "Summer", glow: "#bcff72", title: "热烈地过今天" },
  { key: "autumn", cn: "秋", en: "Autumn", glow: "#ffb45e", title: "每一步都算数" },
  { key: "winter", cn: "冬", en: "Winter", glow: "#87deff", title: "静静攒着光" },
];

/** 每季停留秒数，到点后列车破壁驶入下一季 */
export const STAY_SECONDS = 20;

const SRC = `${import.meta.env.BASE_URL}four-seasons-train.html`;

/** 发往列车的消息出口；iframe 就绪前（或卸载后）发出去的消息直接丢弃 */
const postRef: { current: (type: string, payload: object) => void } = { current: () => {} };

type Props = {
  season: Season;
  /** true 时停在当前画面（全局动效关闭） */
  paused: boolean;
  /** 列车换季后回调（手动与自动循环都会触发），让外部状态跟画面保持一致 */
  onSeason: (season: Season) => void;
  /** 用来判断是否离屏：滚出视口时暂停渲染 */
  hostRef: RefObject<HTMLElement | null>;
};

/**
 * 首页背景「四季列车」：上游（MIT，fourzkw/four-seasons-train）的宿主嵌入版，
 * 原样放在 public/four-seasons-train.html，用 iframe 隔离运行。
 * 与它唯一的通道是 postMessage：four-seasons/apply 下换季指令，收 four-seasons/season 得知换季，
 * four-seasons/audio 控制音效（车轮、风声、穿越音效、鸣笛）。
 */
export default function FourSeasonsTrain({ season, paused, onSeason, hostRef }: Props) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const latest = useRef({ season, paused });
  latest.current = { season, paused };
  const onSeasonRef = useRef(onSeason);
  onSeasonRef.current = onSeason;

  useEffect(() => {
    const frame = iframeRef.current;
    const win = frame?.contentWindow;
    if (!frame || !win) return;

    let ready = false;
    let visible = true;
    // 静态页在 file:// / tauri 协议下源为 null，只能用 "*"；内容是随包分发的本地文件
    const send = (type: string, payload: object) => {
      if (ready) win.postMessage({ type, ...payload }, "*");
    };
    postRef.current = send;

    // iframe 加载完成后才发首条指令：开启四季循环，并直接切到当前季节
    const onLoad = () => {
      ready = true;
      send("four-seasons/apply", {
        options: {
          manual: "gate",
          loop: "gate",
          stay: STAY_SECONDS,
          instant: true,
          ...latest.current,
        },
      });
      send("four-seasons/audio", { on: true });
    };
    const onMessage = (e: MessageEvent) => {
      if (e.source !== win) return;
      if (e.data?.type !== "four-seasons/season") return;
      const next = SEASONS.find((s) => s.key === e.data.season)?.key;
      if (next) onSeasonRef.current(next);
    };
    const sync = () =>
      send("four-seasons/apply", { options: { paused: !visible || latest.current.paused } });

    // 浏览器要等用户手势才允许出声：页面里任意一次按下或按键，都再去唤醒一次音效
    const unlock = () => send("four-seasons/audio", { on: true });

    frame.addEventListener("load", onLoad);
    window.addEventListener("message", onMessage);
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);

    // 首屏被划过就停：把视口上沿往下收 15%，首屏底边一退到这条线以下（列车已完全驶出屏幕，
    // 只剩底部一小条云）就暂停绘制；列车那边的同一个暂停开关也会关掉车轮、风声和穿越音效。滚回来即恢复。
    const io =
      hostRef.current && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              visible = entry.isIntersecting;
              sync();
            },
            { rootMargin: "-15% 0px 0px 0px" }
          )
        : null;
    if (io) io.observe(hostRef.current!);

    return () => {
      postRef.current = () => {};
      frame.removeEventListener("load", onLoad);
      window.removeEventListener("message", onMessage);
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      io?.disconnect();
    };
  }, [hostRef]);

  useEffect(() => {
    postRef.current("four-seasons/apply", { options: { season } });
  }, [season]);

  useEffect(() => {
    postRef.current("four-seasons/apply", { options: { paused } });
  }, [paused]);

  return (
    <iframe
      ref={iframeRef}
      src={SRC}
      title="四季列车"
      aria-hidden="true"
      tabIndex={-1}
      allow="autoplay"
      className="absolute inset-0 h-full w-full border-0"
    />
  );
}

/**
 * 鸣笛热区：一个透明按钮盖在车头上，按住鸣笛（松开停笛）。列车画在 iframe 里，
 * 位置按上游 scene.js 的默认取景算出来——镜头高 900、车头停在轨面上方。
 */
export function TrainWhistle({ hostRef }: { hostRef: RefObject<HTMLElement | null> }) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = hostRef.current,
      button = buttonRef.current;
    if (!el || !button) return;
    const ZOOM = 0.75;
    const measure = () => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      const aspect = w / h;
      const height = 900 / ZOOM,
        width = height * aspect;
      // 竖屏时车头往中间挪
      const portrait = Math.max(0, Math.min(1, (1.25 - aspect) / 0.74));
      const noseX = width * (aspect < 1 ? 0.48 : 0.354 + (0.61 - 0.354) * portrait);
      const railY = height * 0.716;
      const pct = (v: number, base: number) => `${(v / base) * 100}%`;
      button.style.left = pct(noseX - 80, width);
      button.style.top = pct(railY - 12, height);
      button.style.width = `max(62px, ${pct(76, width)})`;
      button.style.height = `max(46px, ${pct(40, height)})`;
    };
    measure();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(el);
    return () => ro?.disconnect();
    // ref 由调用方持有且不变；仅挂载时绑定一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const whistle = (on: boolean) => postRef.current("four-seasons/audio", { whistle: on });

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label="鸣笛（按住）"
      title="鸣笛"
      onPointerDown={(e) => {
        // 不然长按会选中文字、手机上会弹出菜单
        e.preventDefault();
        whistle(true);
      }}
      onPointerUp={() => whistle(false)}
      onPointerLeave={() => whistle(false)}
      onPointerCancel={() => whistle(false)}
      className="absolute z-20 cursor-pointer touch-none select-none"
    />
  );
}
