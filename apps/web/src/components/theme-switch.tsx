"use client";
import { useEffect, useSyncExternalStore } from "react";
import { IconAuto, IconLune, IconSoleil } from "./icons";

type Theme = "auto" | "clair" | "sombre";
const OPTIONS: { v: Theme; label: string; Icon: typeof IconAuto }[] = [
  { v: "auto", label: "Auto", Icon: IconAuto },
  { v: "clair", label: "Clair", Icon: IconSoleil },
  { v: "sombre", label: "Sombre", Icon: IconLune },
];

export function applyTheme(t: Theme) {
  const dark = t === "sombre" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "sombre" : "clair";
}

const readTheme = () => (localStorage.getItem("flair-theme") as Theme | null) ?? "sombre";
function subscribe(cb: () => void) {
  window.addEventListener("flair-theme", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("flair-theme", cb);
    window.removeEventListener("storage", cb);
  };
}

export function ThemeSwitch() {
  // Le choix est gardé dans le navigateur ; on s'y abonne (pas de setState dans un effet).
  const theme = useSyncExternalStore(subscribe, readTheme, () => "sombre" as Theme);
  const setTheme = (t: Theme) => {
    localStorage.setItem("flair-theme", t);
    window.dispatchEvent(new Event("flair-theme"));
  };
  useEffect(() => {
    if (theme !== "auto") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme("auto");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme]);

  return (
    <div role="radiogroup" aria-label="Thème" className="inline-grid grid-cols-3 rounded-md bg-toile-2 p-1 ring-1 ring-trait">
      {OPTIONS.map(({ v, label, Icon }) => (
        <button
          key={v}
          role="radio"
          aria-checked={theme === v}
          onClick={() => {
            setTheme(v);
            applyTheme(v);
          }}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-sm px-3 text-sm font-semibold ${theme === v ? "bg-toile text-encre shadow-1 ring-1 ring-trait" : "text-fil"}`}
        >
          <Icon width={16} height={16} />
          {label}
        </button>
      ))}
    </div>
  );
}
