"use client";

import { useState } from "react";
import { RoomIcon } from "../room-icon.tsx";
import {
  ACCENT_COOKIE, CASE_THEMES, DEFAULT_ACCENT, DEFAULT_THEME, TAPE_ACCENTS, THEME_COOKIE,
  type CaseThemeId, type TapeAccentId,
} from "../theme.ts";

export function AppearanceSettings({
  initialTheme,
  initialAccent,
}: {
  initialTheme: CaseThemeId;
  initialAccent: TapeAccentId;
}) {
  const [theme, setTheme] = useState(initialTheme);
  const [accent, setAccent] = useState(initialAccent);

  function apply(nextTheme: CaseThemeId, nextAccent: TapeAccentId) {
    setTheme(nextTheme);
    setAccent(nextAccent);
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.dataset.accent = nextAccent;
    const options = `path=/; max-age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    document.cookie = `${THEME_COOKIE}=${nextTheme}; ${options}`;
    document.cookie = `${ACCENT_COOKIE}=${nextAccent}; ${options}`;
  }

  return (
    <div className="appearance-options">
      <fieldset>
        <legend>Theme</legend>
        <div className="theme-choices">
          {CASE_THEMES.map((item) => (
            <label className="theme-choice" key={item.id}>
              <input className="vh" type="radio" name="theme" checked={theme === item.id}
                onChange={() => apply(item.id, accent)} />
              <span className="theme-preview" style={{ backgroundColor: item.paper }} aria-hidden="true">
                <span style={{ backgroundColor: item.rim }} />
                <span style={{ backgroundColor: item.ink }} />
              </span>
              <span>{item.label}</span>
              <RoomIcon name="check" />
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Accent color</legend>
        <div className="accent-choices">
          {TAPE_ACCENTS.map((item) => (
            <label className="accent-choice" key={item.id}>
              <input className="vh" type="radio" name="accent" checked={accent === item.id}
                onChange={() => apply(theme, item.id)} />
              <span style={{ backgroundColor: item.swatch }} aria-hidden="true" />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>
      <button className="cage-button" type="button" disabled={theme === DEFAULT_THEME && accent === DEFAULT_ACCENT}
        onClick={() => apply(DEFAULT_THEME, DEFAULT_ACCENT)}>Reset appearance</button>
    </div>
  );
}
