import { useEffect, useState } from "react";

export type Route = "home" | "lab" | "year" | "new" | "timetable";

const ROUTES: Record<string, Route> = {
  "": "home",
  "/": "home",
  "/lab": "lab",
  "/year": "year",
  "/new": "new",
  "/timetable": "timetable",
};

function parseHash(): Route {
  const h = window.location.hash.replace(/^#/, "");
  return ROUTES[h] ?? "home";
}

export function navigate(route: Route) {
  const path = route === "home" ? "/" : `/${route}`;
  window.location.hash = `#${path}`;
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash());

  useEffect(() => {
    const onChange = () => setRoute(parseHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}

export const ROUTE_LINKS: { label: string; route: Route }[] = [
  { label: "首页", route: "home" },
  { label: "实验室", route: "lab" },
  { label: "年度进度", route: "year" },
  { label: "拾光Plus", route: "new" },
];
