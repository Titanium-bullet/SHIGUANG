import { Component, type ErrorInfo, type ReactNode } from "react";
import { exportAll, pickBackupFile } from "../lib/backup";

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * 崩溃兜底：某个页面渲染报错时，不让整页白屏。
 * 界面保留「重新加载 / 导出备份 / 从备份恢复」三条出路——
 * 这个应用存着用户的记录，出问题时第一件事是保证数据还导得出来。
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("页面渲染出错", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div
          role="alert"
          className="glass max-w-md rounded-3xl bg-[#0c0c16]/95 p-8 text-center"
        >
          <h2 className="font-display text-2xl font-black text-white">
            这个页面出了点问题
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/65">
            你的记录还在本机，没有丢失。可以先导出一份备份，再重新加载。
          </p>
          <p className="mt-3 break-all rounded-xl bg-white/5 p-3 text-left text-[11px] text-white/45">
            {this.state.error.message || String(this.state.error)}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => this.setState({ error: null })}
              className="rounded-full bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-2.5 text-xs font-semibold text-black transition-opacity hover:opacity-90"
            >
              重试
            </button>
            <button
              onClick={() => window.location.reload()}
              className="rounded-full bg-white/10 px-5 py-2.5 text-xs text-white/80 transition-colors hover:bg-white/15"
            >
              重新加载
            </button>
            <button
              onClick={() => void exportAll()}
              className="rounded-full bg-white/10 px-5 py-2.5 text-xs text-white/80 transition-colors hover:bg-white/15"
            >
              导出备份
            </button>
            <button
              onClick={() => void pickBackupFile()}
              className="rounded-full bg-white/10 px-5 py-2.5 text-xs text-white/80 transition-colors hover:bg-white/15"
            >
              从备份恢复
            </button>
          </div>
        </div>
      </div>
    );
  }
}
