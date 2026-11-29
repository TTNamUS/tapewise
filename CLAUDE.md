# CLAUDE.md — Tapewise

Local-first meeting recorder (Tauri v2 + Preact frontend + Rust backend + Python AI worker).
This is the repo we develop. The sibling folder `../debrief` is a **read-only reference** for ideas (features, UX patterns) — never edit it,
and do not copy its look: Tapewise has its own visual identity (see "Design system").

@AGENTS.md

`AGENTS.md` (imported above) is the source of truth for commands, directory layout, the strict triplet pattern,
TypeScript/Rust/Python rules and SQLite migration rules. Everything below adds to it; where they conflict, this file wins
**only** for the frontend visual design (see "Design system").

## Naming and data compatibility

The app was renamed from ActaVoces to Tapewise (repo `TTNamUS/tapewise`). The Tauri `identifier` is now
`io.github.ttnamus.tapewise` and the files are `tapewise.sqlite` and `tapewise-diagnostics.jsonl` (worker manifest:
`tapewise-worker-runtime.json`). On start, `legacy_data::migrate_app_data` moves the roaming app data folder of the old
identifier (`com.ezygang.actavoces`) to the new one and renames the old database and log files; it never overwrites a file that
already exists. The local data folder (installed worker runtime, WebView profile) is **not** moved: the runtime is installed on
demand again and the WebView profile starts empty. Keep the old names in that module; do not remove it while installs from before
the rename may exist.
The default records and models folders are `~/tapewise/records` and `~/tapewise/models`. Installs made before the rename keep the
paths already saved in their settings (often `~/actavoces`), which is why changing the default never moves existing data.

## Frontend rules

- **Keep logic, replace views freely.** `services/`, `stores/`, `types/`, `utils/` and `*/hooks/*.hook.ts` / `*.helpers.ts` are the
  stable layer; views follow the triplet pattern. `src/tests/useApp.hook.test.tsx` must keep passing.
- **Stack:** Preact + `@preact/signals` + `@base-ui/react` + `@tabler/icons-react` + `clsx` + Tailwind v4. No React, `react-router`,
  `lucide`, `class-variance-authority`. Fonts: `@fontsource-variable/inter` and `@fontsource-variable/jetbrains-mono` only.
- **Views read shared state from context** (`useAppContext()`), containers stay thin.
- **Routing:** `wouter-preact`, hash location. `/` and `/recordings/:id` are one element (`WorkspacePage`) so the list keeps its
  state while recordings change; other routes: `/activity`, `/ask`, `/settings/:section?`.
- **Backend changes are additive only** (new commands/DTOs, no breaking changes to existing commands or SQLite schema).
  Register new commands in `src-tauri/src/lib.rs` `generate_handler!` pointing at the defining module.

## Design system (supersedes the "Frontend Design System" section of AGENTS.md)

Cool, dense, calm workspace; light and dark are equals. One teal accent. Tokens live in `src/App.css`.

- **Tokens (OKLCH only):** `canvas`, `canvas-2`, `canvas-3`, `ink`, `ink-2`, `ink-3`, `line`, `line-2`;
  `accent` / `accent-2` / `accent-soft` / `on-accent` (brand, primary actions, active nav, focus, selection);
  `rec` / `rec-2` / `rec-soft` / `on-rec` (**only** recording and danger/errors); `moss(-soft)` (ready), `amber(-soft)` (processing, warning).
  Never hard-code colors; never use HEX/RGBA in tokens. Speaker colours (`speaker-1..6`) avoid red on purpose.
- **Type:** `Inter` for everything (`font-sans`, body 14px, titles `font-semibold tracking-tight`, no serif), `JetBrains Mono`
  for times, durations, percentages and hotkeys (`font-mono tabular-nums`).
- **Shape:** radius 8/12/16px (`rounded-md/lg/xl`), pills `rounded-full`; shadows only `shadow-card` and `shadow-float`.
- **Section labels:** `text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3`. No uppercase buttons.
- **Status:** tone mapping lives in `utils/status.ts`; render status through `StatusBadge`. In dense lists show it only when it is not "Ready".
- **Shell:** 48px top bar (logo, Ctrl/Cmd+K trigger, worker status, record control, theme) + 56px icon rail (Library, Activity, Ask;
  Settings at the bottom) + content. Window minimum 960×640, so every screen must work at that size.
- **Workspace:** Library is a 320px list pane; the recording opens in the pane on its right (no back button). The recording page is one
  column (`max-w-3xl`) with tabs Transcript / Summary / Ask / Moments / Details and the audio player docked at the bottom.
  Ask and Settings use the same "side list + content" structure.
- **Command palette (Ctrl/Cmd+K):** recordings, transcript lines (seek to the moment) and commands. New global actions go in
  `useCommandPalette.hook.ts`; matching ignores accents (Vietnamese).
- **Theme:** `system | light | dark`, `data-theme` on `<html>`, stored in `localStorage` (`tapewise.theme`, the old `actavoces.theme` is still read).
- Layout spacing follows AGENTS.md: flex/grid + `gap`, no `space-y-*` / child margins.
- Check every UI change in **both** light and dark, and at 960×640.

## Validation

```bash
pnpm format && pnpm validate      # Biome + type-check
pnpm test                         # Vitest (frontend)
pnpm lint:rust && pnpm test:rust  # when src-tauri changed
pnpm tauri dev                    # visual check, light + dark
```
