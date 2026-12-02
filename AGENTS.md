# FOT Media inventory

When building a screen, a role check, a report, or a unit state, read `docs/DASHBOARD_FLOW.md` and implement the screen id named there. Words live in `CONTEXT.md`. The stack lives in `docs/adr/0001-rebuild-model-and-stack.md`. Who may issue, who may receive, and how history is imported live in `docs/adr/0002-roles-and-separation-of-duties.md`.

Domain rules that tests already cover live in `modules/inventory/rules.ts`, `modules/lending/rules.ts`, and `modules/identity/permissions.ts`. Call those functions. Do not re-decide issuer versus receiver in the page.
