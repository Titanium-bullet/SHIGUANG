import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useEffect } from "react";
import BackToTop from "./components/BackToTop";
import BackupReminder from "./components/BackupReminder";
import CommandPalette from "./components/CommandPalette";
import Footer from "./components/Footer";
import Nav from "./components/Nav";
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

function Site() {
  const { motionOn } = useSettings();
  const route = useHashRoute();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route]);

  const Page =
    route === "lab"
      ? Lab
      : route === "year"
        ? Year
        : route === "new"
          ? Playground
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
            <Page />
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
