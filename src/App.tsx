import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import BackToTop from "./components/BackToTop";
import BackupReminder from "./components/BackupReminder";
import CommandPalette from "./components/CommandPalette";
import Footer from "./components/Footer";
import Nav from "./components/Nav";
import ErrorBoundary from "./components/ErrorBoundary";
import RestorePrompt from "./components/RestorePrompt";
import ToastHost from "./components/ToastHost";
import { HabitProvider } from "./lib/habits";
import ConfirmHost from "./lib/confirm";
import { LabProvider } from "./lib/lab";
import { MemberProvider } from "./lib/membership";
import { useHashRoute } from "./lib/router";
import { SettingsProvider, useSettings } from "./lib/settings";
import { YearProvider } from "./lib/year";
import Home from "./pages/Home";
import Lab from "./pages/Lab";
import Year from "./pages/Year";
import Playground from "./pages/Playground";
import TimetablePage from "./components/timetable/TimetablePage";

function Site() {
  const { motionOn } = useSettings();
  const route = useHashRoute();

  // 记录在首页时的滚动位置，供从时间表返回时还原到离开的地方
  const prevRouteRef = useRef(route);
  const homeScrollRef = useRef(0);
  useEffect(() => {
    if (route !== "home") return;
    const onScroll = () => {
      homeScrollRef.current = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [route]);

  useEffect(() => {
    const from = prevRouteRef.current;
    prevRouteRef.current = route;
    if (route === "home" && from === "timetable") {
      // 等路由切换动画（0.45s）结束、新页面挂载后再还原，避免被旧页面高度钳住；
      // 进入动画期间布局微变会触发滚动锚定挪动位置，1s 后再校正一次
      const saved = homeScrollRef.current;
      const id1 = window.setTimeout(() => {
        window.scrollTo({ top: saved, behavior: "instant" });
      }, 500);
      const id2 = window.setTimeout(() => {
        window.scrollTo({ top: saved, behavior: "instant" });
      }, 1000);
      return () => {
        window.clearTimeout(id1);
        window.clearTimeout(id2);
      };
    }
    // 其余跳转瞬时置顶（不播 smooth 动画，避免看到页面滑上去）
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [route]);

  const Page =
    route === "lab"
      ? Lab
      : route === "year"
        ? Year
        : route === "new"
          ? Playground
          : route === "timetable"
            ? TimetablePage
            : Home;

  return (
    <MotionConfig reducedMotion={motionOn ? "user" : "always"}>
      <div id="top" className="relative min-h-screen bg-[#05050b]">
        <Nav />
        <AnimatePresence mode="wait">
          <motion.main
            key={route}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <ErrorBoundary>
              <Page />
            </ErrorBoundary>
          </motion.main>
        </AnimatePresence>
        <Footer />
        <ToastHost />
        <ConfirmHost />
        <BackupReminder />
        <RestorePrompt />
        <BackToTop />
        <CommandPalette />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <MemberProvider>
        <HabitProvider>
          <LabProvider>
            <YearProvider>
              <Site />
            </YearProvider>
          </LabProvider>
        </HabitProvider>
      </MemberProvider>
    </SettingsProvider>
  );
}
