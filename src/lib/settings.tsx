import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { KEYS } from "./keys";
import { usePersisted } from "./storage";

type Ctx = { motionOn: boolean; toggleMotion: () => void };

const SettingsContext = createContext<Ctx>({
  motionOn: true,
  toggleMotion: () => {},
});

export function useSettings() {
  return useContext(SettingsContext);
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  // 持久化：开关状态跨刷新保留，避免"横幅怎么突然不转了"的困惑
  const [motionOn, setMotionOn] = usePersisted<boolean>(KEYS.motion.key, true);

  useEffect(() => {
    document.documentElement.classList.toggle("motion-off", !motionOn);
  }, [motionOn]);

  // value 引用稳定：任何父级渲染不再让全部 useSettings 消费者跟着重渲染
  const value = useMemo(
    () => ({ motionOn, toggleMotion: () => setMotionOn((v) => !v) }),
    [motionOn, setMotionOn]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}
