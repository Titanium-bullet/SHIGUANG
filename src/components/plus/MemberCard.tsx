import { motion } from "framer-motion";
import { useState } from "react";
import { useMember } from "../../lib/membership";
import { toast } from "../../lib/toast";

const BENEFITS = [
  "专注星核 · 自定义时长 + 秒表 + 完成庆典",
  "目标星系 · 绕日行星目标管理",
  "习惯进化树 · 你的坚持开出一棵树",
  "静·方块 · 治愈系俄罗斯方块",
  "客制化六件事 · 专属你的每日清单",
  "后续新功能免费解锁",
];

/** 会员卡：Plus 页顶部，本地模拟开通（未来接支付只替换这里） */
export default function MemberCard() {
  const { isPlus, activate, deactivate } = useMember();
  const [plan, setPlan] = useState<"month" | "life">("life");

  return (
    <motion.section
      id="member-card"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.2 }}
      className="relative mx-auto max-w-6xl px-6 pt-16"
    >
      <div className="relative overflow-hidden rounded-[2rem] border border-amber-300/20 bg-gradient-to-br from-amber-400/[0.07] via-white/[0.03] to-fuchsia-500/[0.05] p-6 sm:p-10">
        {/* 氛围光斑：径向渐变实现（WebKit 下 blur 滤镜会裁出矩形瑕疵，弃用） */}
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64"
          style={{
            background:
              "radial-gradient(circle, rgba(251,191,36,0.16), transparent 70%)",
          }}
        />
        <div
          className="pointer-events-none absolute -left-20 -bottom-24 h-56 w-56"
          style={{
            background:
              "radial-gradient(circle, rgba(217,70,239,0.10), transparent 70%)",
          }}
        />

        {/* 拾光星月水印：大卡左侧 */}
        <svg
          viewBox="0 0 64 64"
          aria-hidden
          className="pointer-events-none absolute -left-1 top-[59%] hidden h-64 w-64 -translate-y-1/2 opacity-[0.13] lg:block"
        >
          <defs>
            <linearGradient id="plus-moon-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fbbf24" />
              <stop offset="1" stopColor="#f472b6" />
            </linearGradient>
          </defs>
          <path
            d="M40 12 a22 22 0 1 0 0 40 a17 17 0 1 1 0 -40 Z"
            fill="url(#plus-moon-bg)"
          />
          <path
            d="M42 26 C43.5 31 45 32.5 50 34 C45 35.5 43.5 37 42 42 C40.5 37 39 35.5 34 34 C39 32.5 40.5 31 42 26 Z"
            fill="#fff"
          />
        </svg>

        <div className="relative grid gap-10 lg:grid-cols-[1fr_auto]">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <span className="rounded-full bg-gradient-to-r from-amber-300 to-orange-400 px-3 py-1 text-[10px] font-bold tracking-[0.25em] text-black">
                PLUS
              </span>
              <span className="text-xs tracking-[0.3em] text-amber-200/60 uppercase">
                Membership
              </span>
            </div>

            <h2 className="font-display text-3xl font-black tracking-tight text-white sm:text-4xl">
              拾光<span className="text-gradient animate-gradient">Plus</span>
              <span className="ml-3 align-middle text-sm font-normal text-white/40">
                把坚持这件事，做得更动人
              </span>
            </h2>

            <ul className="mt-7 grid gap-2.5 sm:grid-cols-2">
              {BENEFITS.map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-sm text-white/65">
                  <span className="mt-0.5 text-amber-300">✦</span>
                  {b}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative flex flex-col items-center justify-center gap-5 overflow-hidden rounded-3xl border border-white/8 bg-black/25 px-8 py-7">
            {isPlus ? (
              <>
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-orange-400 text-2xl shadow-[0_0_30px_rgba(251,191,36,0.5)]">
                  ✦
                </span>
                <p className="text-sm font-semibold text-amber-200">会员生效中</p>
                <p className="max-w-[12rem] text-center text-[11px] leading-relaxed text-white/35">
                  全部 Plus 功能已解锁，感谢支持
                </p>
                <button
                  onClick={() => {
                    deactivate();
                    toast("已退回免费版");
                  }}
                  className="text-[11px] text-white/25 transition-colors hover:text-rose-300"
                >
                  退回免费版
                </button>
              </>
            ) : (
              <>
                {/* 连续包月（可点选） */}
                <button
                  onClick={() => setPlan("month")}
                  className={`flex w-full items-center justify-between gap-6 rounded-2xl border px-5 py-4 text-left transition-all duration-300 ${
                    plan === "month"
                      ? "border-amber-300/50 bg-amber-400/[0.08]"
                      : "border-white/8 bg-white/[0.02] hover:border-white/20"
                  }`}
                >
                  <div>
                    <p className="text-sm text-white/75">连续包月</p>
                    <p className="mt-1 text-[11px] text-white/35">随时取消</p>
                  </div>
                  <div className="flex items-baseline gap-0.5">
                    <span className="text-sm font-bold text-white">¥</span>
                    <span className="text-2xl font-bold text-white tabular-nums">0.99</span>
                    <span className="ml-1 text-xs text-white/40">/月</span>
                  </div>
                </button>

                {/* 终身 · 限时 4 折 + 免费试用（可点选） */}
                <button
                  onClick={() => setPlan("life")}
                  className={`relative mt-1 flex w-full items-center justify-between gap-6 rounded-2xl border px-5 py-4 text-left transition-all duration-300 ${
                    plan === "life"
                      ? "border-amber-300/60 bg-amber-400/[0.1] shadow-[0_0_24px_rgba(251,191,36,0.15)]"
                      : "border-white/8 bg-white/[0.02] hover:border-amber-300/30"
                  }`}
                >
                  <span className="absolute -top-2.5 left-4 rounded-full bg-gradient-to-r from-amber-300 to-rose-400 px-2.5 py-0.5 text-[10px] font-bold text-black shadow-[0_0_14px_rgba(251,191,36,0.55)]">
                    限时 4 折 · 免费试用一个月
                  </span>
                  <div>
                    <p className="text-sm text-white/85">终身会员</p>
                    <p className="mt-1 text-[11px] text-white/35">一次买断，永久解锁</p>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-xs text-white/35 line-through tabular-nums">
                      ¥12.49
                    </span>
                    <span className="flex items-baseline gap-0.5">
                      <span className="text-sm font-bold text-amber-200">¥</span>
                      <span className="text-2xl font-bold text-amber-200 tabular-nums">4.99</span>
                    </span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    activate();
                    toast(
                      plan === "life"
                        ? "已开通终身会员 ✦ 首月免费试用中"
                        : "已开通连续包月 ✦ 首月免费试用中"
                    );
                  }}
                  className="group relative mt-1 w-full rounded-full py-3.5 text-sm font-semibold text-[#08080f]"
                >
                  {/* 层1 渐变底：永续流动，hover 时收紧 */}
                  <span className="absolute inset-0 rounded-full bg-gradient-to-r from-[#fde047] via-[#fbbf24] to-[#f97316] bg-[length:200%_100%] transition-all duration-500 group-hover:bg-[length:100%_100%] [animation:border-run_4s_linear_infinite]" />
                  {/* 层2 光晕：径向渐变实现（避开 WebKit 的 blur 裁切矩形），hover 时亮起 */}
                  <span
                    className="absolute -inset-2 rounded-full opacity-0 transition-opacity duration-500 group-hover:opacity-80"
                    style={{
                      background:
                        "radial-gradient(closest-side, rgba(253,224,71,0.6), rgba(249,115,22,0.3) 58%, transparent 78%)",
                    }}
                  />
                  {/* 层3 文字 */}
                  <span className="relative z-10 tracking-widest">
                    ¥{plan === "life" ? "4.99" : "0.99"}，开通拾光Plus
                  </span>
                </button>
                <p className="relative max-w-[13rem] text-center text-[11px] leading-relaxed text-white/30">
                  当前为本地体验模式，无需真实付款
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </motion.section>
  );
}
