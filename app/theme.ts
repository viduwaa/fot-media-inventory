export const CASE_THEMES = [
  { id: "forest", label: "Forest", rim: "#102b24", paper: "#f1f4ee", ink: "#142922" },
  { id: "slate", label: "Slate", rim: "#161b22", paper: "#eef1f4", ink: "#151b23" },
  { id: "cobalt", label: "Cobalt", rim: "#0f213d", paper: "#edf2f8", ink: "#112138" },
  { id: "roast", label: "Roast", rim: "#261b15", paper: "#f3efe9", ink: "#261c16" },
  { id: "dark", label: "Dark", rim: "#0b1210", paper: "#17221f", ink: "#e8f0e9" },
] as const;

export const TAPE_ACCENTS = [
  { id: "lime", label: "Lime", swatch: "#e4f66b" },
  { id: "amber", label: "Amber", swatch: "#ffca4b" },
  { id: "cyan", label: "Cyan", swatch: "#6ce5f0" },
  { id: "coral", label: "Coral", swatch: "#ff9985" },
  { id: "violet", label: "Violet", swatch: "#cbb9ff" },
] as const;

export type CaseThemeId = (typeof CASE_THEMES)[number]["id"];
export type TapeAccentId = (typeof TAPE_ACCENTS)[number]["id"];

export const DEFAULT_THEME: CaseThemeId = "forest";
export const DEFAULT_ACCENT: TapeAccentId = "lime";
export const THEME_COOKIE = "fot-theme";
export const ACCENT_COOKIE = "fot-accent";

export function resolveTheme(value?: string | null): CaseThemeId {
  return CASE_THEMES.find((item) => item.id === value)?.id ?? DEFAULT_THEME;
}

export function resolveAccent(value?: string | null): TapeAccentId {
  return TAPE_ACCENTS.find((item) => item.id === value)?.id ?? DEFAULT_ACCENT;
}
