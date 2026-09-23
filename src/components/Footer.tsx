import { navigate, ROUTE_LINKS } from "../lib/router";

export default function Footer() {
  return (
    <footer className="border-t border-white/10 px-6 py-8">
      <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-3 text-xs text-white/35 sm:flex-row">
        <span>© {new Date().getFullYear()} 拾光</span>
        <div className="flex items-center gap-4">
          {ROUTE_LINKS.map((l) => (
            <button
              key={l.route}
              onClick={() => navigate(l.route)}
              className="transition-colors hover:text-white/70"
            >
              {l.label}
            </button>
          ))}
        </div>
        <span className="hidden sm:inline">认真过好每一天</span>
      </div>
    </footer>
  );
}
