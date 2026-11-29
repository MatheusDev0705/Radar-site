"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { THEME_KEY, type Theme } from "@/lib/theme";

const root = () => document.documentElement;
const current = (): Theme => (root().getAttribute("data-theme") === "dark" ? "dark" : "light");

function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(root(), { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function apply(theme: Theme) {
  root().setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Sem armazenamento, vale só nesta visita.
  }
}

export function ThemeToggle() {
  const theme = useSyncExternalStore<Theme>(subscribe, current, () => "light");
  const dark = theme === "dark";

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next: Theme = dark ? "light" : "dark";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || reduced) return apply(next);

    const box = event.currentTarget.getBoundingClientRect();
    root().style.setProperty("--reveal-x", `${box.left + box.width / 2}px`);
    root().style.setProperty("--reveal-y", `${box.top + box.height / 2}px`);
    // A marca limita a animação de abertura a esta troca.
    root().setAttribute("data-theme-switching", "");
    const transition = document.startViewTransition(() => flushSync(() => apply(next)));
    void transition.finished.finally(() => root().removeAttribute("data-theme-switching"));
  }

  return (
    <button
      type="button"
      className="btn-secondary relative !w-11 !px-0"
      aria-label={dark ? "Usar modo claro" : "Usar modo noturno"}
      aria-pressed={dark}
      onClick={toggle}
    >
      <Sun aria-hidden className={`size-5 transition-all duration-300 ${dark ? "rotate-0 scale-100" : "-rotate-90 scale-0"}`} />
      <Moon aria-hidden className={`absolute size-5 transition-all duration-300 ${dark ? "rotate-90 scale-0" : "rotate-0 scale-100"}`} />
    </button>
  );
}
