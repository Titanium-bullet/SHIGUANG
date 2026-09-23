import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { yearKey } from "./keys";
import { uid, usePersisted } from "./storage";

export type Entry = { id: string; text: string; createdAt: number };

/** month 1-12 -> 条目列表 */
type YearLog = Record<number, Entry[]>;

type Ctx = {
  year: number;
  log: YearLog;
  entriesOf: (month: number) => Entry[];
  addEntry: (month: number, text: string) => void;
  removeEntry: (month: number, id: string) => void;
  total: number;
  monthsLogged: number;
};

const YearContext = createContext<Ctx | null>(null);

export function useYear() {
  const c = useContext(YearContext);
  if (!c) throw new Error("useYear must be used inside YearProvider");
  return c;
}

export const MONTH_NAMES = [
  "一月",
  "二月",
  "三月",
  "四月",
  "五月",
  "六月",
  "七月",
  "八月",
  "九月",
  "十月",
  "十一月",
  "十二月",
];

export function YearProvider({ children }: { children: ReactNode }) {
  const year = new Date().getFullYear();
  const [log, setLog] = usePersisted<YearLog>(yearKey(year), {});

  const value = useMemo<Ctx>(
    () => ({
      year,
      log,
      entriesOf: (month) => log[month] ?? [],
      addEntry: (month, text) =>
        setLog((prev) => ({
          ...prev,
          [month]: [
            ...(prev[month] ?? []),
            { id: uid(), text: text.trim(), createdAt: Date.now() },
          ],
        })),
      removeEntry: (month, id) =>
        setLog((prev) => ({
          ...prev,
          [month]: (prev[month] ?? []).filter((e) => e.id !== id),
        })),
      total: Object.values(log).reduce((a, v) => a + v.length, 0),
      monthsLogged: Object.values(log).filter((v) => v.length > 0).length,
    }),
    [log, year, setLog]
  );

  return <YearContext.Provider value={value}>{children}</YearContext.Provider>;
}
