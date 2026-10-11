import { useCallback, useEffect, useRef, useState } from "react";

/** 无漂移倒计时：永远以绝对截止时间推导剩余，interval 只负责刷新显示。移植自 timer.js 的 RestTimer。 */

export type RestTimerState = "idle" | "running" | "paused" | "completed";

export function useRestTimer(onComplete: () => void) {
  const [state, setState] = useState<RestTimerState>("idle");
  const [initialSeconds, setInitialSeconds] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const endAtRef = useRef<number | null>(null);
  const remainingMsRef = useRef(0);
  const stateRef = useRef<RestTimerState>("idle");
  const intervalRef = useRef<number | null>(null);
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  const clearTick = () => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const applyState = (next: RestTimerState) => {
    stateRef.current = next;
    setState(next);
  };

  const emitTick = useCallback(() => {
    if (stateRef.current === "running" && endAtRef.current != null) {
      remainingMsRef.current = Math.max(0, endAtRef.current - Date.now());
    }
    setRemainingSeconds(Math.ceil(remainingMsRef.current / 1000));

    if (stateRef.current === "running" && remainingMsRef.current <= 0) {
      clearTick();
      applyState("completed");
      completeRef.current();
    }
  }, []);

  const start = useCallback(
    (seconds: number) => {
      clearTick();
      setInitialSeconds(seconds);
      remainingMsRef.current = seconds * 1000;
      endAtRef.current = Date.now() + seconds * 1000;
      applyState("running");
      emitTick();
      intervalRef.current = window.setInterval(emitTick, 250);
    },
    [emitTick],
  );

  const pause = useCallback(() => {
    if (stateRef.current !== "running") return;
    remainingMsRef.current = Math.max(0, (endAtRef.current ?? 0) - Date.now());
    endAtRef.current = null;
    clearTick();
    applyState("paused");
    setRemainingSeconds(Math.ceil(remainingMsRef.current / 1000));
  }, []);

  const resume = useCallback(() => {
    if (stateRef.current !== "paused" || remainingMsRef.current <= 0) return;
    endAtRef.current = Date.now() + remainingMsRef.current;
    applyState("running");
    emitTick();
    intervalRef.current = window.setInterval(emitTick, 250);
  }, [emitTick]);

  const reset = useCallback((seconds = 0) => {
    clearTick();
    setInitialSeconds(seconds);
    remainingMsRef.current = seconds * 1000;
    endAtRef.current = null;
    applyState("idle");
    setRemainingSeconds(seconds);
  }, []);

  useEffect(() => clearTick, []);

  return { state, remainingSeconds, initialSeconds, start, pause, resume, reset };
}

export const formatDuration = (seconds: number) => {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60).toString().padStart(2, "0");
  const remainder = (safe % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
};
