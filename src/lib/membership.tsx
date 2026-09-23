import { createContext, useContext, type ReactNode } from "react";
import { KEYS } from "./keys";
import { usePersisted } from "./storage";

type Ctx = {
  isPlus: boolean;
  activate: () => void;
  deactivate: () => void;
};

const MemberContext = createContext<Ctx>({
  isPlus: false,
  activate: () => {},
  deactivate: () => {},
});

export function useMember() {
  return useContext(MemberContext);
}

/**
 * 拾光Plus 会员状态。现阶段为本地模拟开通（持久化 aurora-plus-v1，
 * 进备份导出）；未来接入支付时只需替换 activate/deactivate 的实现。
 */
export function MemberProvider({ children }: { children: ReactNode }) {
  const [isPlus, setIsPlus] = usePersisted<boolean>(KEYS.plus.key, false);

  return (
    <MemberContext.Provider
      value={{
        isPlus,
        activate: () => setIsPlus(true),
        deactivate: () => setIsPlus(false),
      }}
    >
      {children}
    </MemberContext.Provider>
  );
}
