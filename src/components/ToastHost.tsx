import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { onToast, type ToastMsg } from "../lib/toast";

export default function ToastHost() {
  const [items, setItems] = useState<ToastMsg[]>([]);

  useEffect(
    () =>
      onToast((t) => {
        setItems((prev) => [...prev.slice(-2), t]);
        setTimeout(() => {
          setItems((prev) => prev.filter((x) => x.id !== t.id));
        }, 2400);
      }),
    []
  );

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-8 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-2">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="glass flex items-center gap-2.5 rounded-full px-5 py-2.5 text-sm text-white/90 shadow-[0_8px_40px_rgba(0,0,0,0.5)]"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 text-cyan-300"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
            <span className="max-w-[24rem] truncate">{t.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
