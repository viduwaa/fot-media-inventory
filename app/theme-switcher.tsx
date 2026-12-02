"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ACCENT_COOKIE,
  CASE_THEMES,
  DEFAULT_ACCENT,
  DEFAULT_THEME,
  TAPE_ACCENTS,
  THEME_COOKIE,
  type CaseThemeId,
  type TapeAccentId,
} from "./theme.ts";

export function ThemeSwitcher({
  initialTheme,
  initialAccent,
  placement = "topbar",
}: {
  initialTheme: CaseThemeId;
  initialAccent: TapeAccentId;
  placement?: "topbar" | "bar";
}) {
  const [theme, setTheme] = useState<CaseThemeId>(initialTheme);
  const [accent, setAccent] = useState<TapeAccentId>(initialAccent);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  function apply(nextTheme: CaseThemeId, nextAccent: TapeAccentId) {
    setTheme(nextTheme);
    setAccent(nextAccent);
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.dataset.accent = nextAccent;
    document.cookie = `${THEME_COOKIE}=${nextTheme}; path=/; max-age=31536000; SameSite=Lax`;
    document.cookie = `${ACCENT_COOKIE}=${nextAccent}; path=/; max-age=31536000; SameSite=Lax`;
  }

  const currentTheme = CASE_THEMES.find((item) => item.id === theme) ?? CASE_THEMES[0];
  const currentAccent = TAPE_ACCENTS.find((item) => item.id === accent) ?? TAPE_ACCENTS[0];
  const isCustom = theme !== DEFAULT_THEME || accent !== DEFAULT_ACCENT;

  return (
    <div className="theme-switcher no-print" data-placement={placement} ref={rootRef}>
      <button
        type="button"
        className="theme-trigger"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="theme-chip" aria-hidden="true">
          <span className="theme-chip-case" style={{ background: currentTheme.rim }} />
          <span className="theme-chip-tape" style={{ background: currentAccent.swatch }} />
        </span>
        <span>Theme</span>
      </button>

      <div id={panelId} className="theme-popover" role="dialog" aria-label="Color theme" hidden={!open}>
        <header className="theme-popover-head">
          <strong>Color theme</strong>
          {isCustom && (
            <button
              type="button"
              className="theme-reset"
              onClick={() => apply(DEFAULT_THEME, DEFAULT_ACCENT)}
            >
              Reset
            </button>
          )}
        </header>

        <div className="theme-group" role="radiogroup" aria-label="Case color">
          <span className="theme-group-label">Case color</span>
          <div className="theme-options">
            {CASE_THEMES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                className="theme-option"
                aria-checked={theme === item.id}
                onClick={() => apply(item.id, accent)}
              >
                <span className="theme-option-swatch theme-option-case" aria-hidden="true">
                  <span style={{ background: item.rim }} />
                  <span style={{ background: item.paper }} />
                </span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="theme-group" role="radiogroup" aria-label="Tape accent">
          <span className="theme-group-label">Tape accent</span>
          <div className="theme-options">
            {TAPE_ACCENTS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                className="theme-option"
                aria-checked={accent === item.id}
                onClick={() => apply(theme, item.id)}
              >
                <span
                  className="theme-option-swatch theme-option-tape"
                  style={{ background: item.swatch }}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
