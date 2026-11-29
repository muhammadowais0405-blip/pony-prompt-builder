# Pony Prompt Builder (PromptBuilder)

Windows-first desktop app for building Stable Diffusion / Pony-style prompts from a categorised tag library.
Tauri v2 + React 19 + Tailwind CSS v4 + Zustand.

## Layout
- **Left sidebar** – libraries, folders (drag/drop, colours, icons), "All", Recently Used, Trash, theme picker.
- **Middle column** – Tag Library: categories of tag pills (drag to prompt, multi-select, per-tag preview images).
- **Right column** – Prompt editor: Positive / Negative tag chips, autocomplete from the local booru DB, alias normaliser, suggested tags, image import (PNG metadata → OCR fallback).
- **Chat assistant** (drawer) – OpenAI / Gemini / Anthropic / custom endpoints; `&Category` references, `/fix` command, `search_tags` tool.
- Header slots (`#top-header-*`) are filled via React portals.

## Commands
```
npm install
npm run tauri dev      # development (hot reload)
npm run tauri build    # production build
```
Requires Node 18+, stable Rust, and Windows build tools (WebView2 + MSVC).

## Architecture

### State (Zustand) – `src/store/`
- `useAppStore.js` – the store (data only), the stable `actions` object, undo/redo, autosave, hydration.
- `defaults.js` – default settings, empty/seed library, `SETTINGS_KEYS`, `LIBRARY_KEYS`.
- `persistence.js` – load/save via `tauri-plugin-store`, the Rust library commands, or `localStorage`.
- `index.jsx` – `StoreProvider` (hydration + lifecycle), the backwards-compatible `useStore()` hook, re-exports.
- New code should use selectors: `useAppStore((s) => s.field)`. `useStore()` subscribes to everything.
- All state changes go through `mutate()` in `useAppStore.js`. Return `null` from a recipe for a no-op.
- Undo covers library *content* only (see `UNDO_KEYS`). Permanent deletes clear history.
- Runtime-only state (never saved): `hydrated`, `canUndo`, `canRedo`, `isIndexingBooru`, `indexedBooruTags`, `tagRelationships`.

### Persistence
- Settings (theme, AI config, libraries list) and library data are saved separately, debounced 500 ms, flushed on library switch and window hide/close.
- A library id is either a UUID (stored in `tauri-plugin-store`) or a folder path (`pony-prompt-library.json` via Rust commands).
- The booru index is rebuilt at startup from the configured folder and is not stored in the library file.

### Rust (`src-tauri/src/lib.rs`)
Tag-image file commands, folder pickers (`rfd`), library read/write, binary file read/write, HTTP proxy (`proxy_http`, `proxy_http_stream`) for CORS-restricted AI endpoints.

## Conventions
- Functional components; Tailwind + CSS variables from `src/index.css` (theme tokens like `--bg-surface`, `--accent-primary`).
- Icons from `lucide-react`.
- New native functionality = a Tauri command in `lib.rs` (and a capability entry if a plugin is involved).
- Don't mutate state outside `actions`. Side effects (file deletes, IPC) happen in actions, never inside recipes.
- Workflow: changes are applied by hand from provided snippets – prefer small, clearly located diffs.

## Data models
- **Folder** `{ id, name, icon, color, parentId, createdAt }`
- **Category** `{ id, folderId, name, color: 'cat-*', type?: 'none'|'character'|'special', tags: string[] }`
- **Prompt** `{ id, folderId, title, positive, negative, createdAt, updatedAt? }`
- **Trash** – three bins: prompts, categories, tags (`deletedAt`, auto-purged after `autoDeleteDays`).
- **Tag image** – `tagImageFiles["<categoryId>::<tag>"] = filename`.

---

# Roadmap

Legend: [x] done · [~] in progress · [ ] todo · (verify) = inferred from code, not yet confirmed at runtime

## Decisions
- [x] State management: finish the move to Zustand (replaces the Context/useReducer store).
- [ ] Prompts: bring back saved prompts / presets, or keep the app as tag library + scratchpad?
- [ ] Library layout: library = folder with `library.json`, `images/`, `backups/`?

## Phase 0 – Cleanup
- [x] Zustand migration (`src/store/*`); `src/stores/*` deleted.
- [x] Dead files removed: `CenterColumn`, `PresetsColumn`, `PresetEditor`, `test-*.js`, `fix-theme.js`. (`utils/constants.js` and `utils/tagImages.js` are kept – the store uses them.)
- [x] shadcn leftovers removed (`components/ui`, `lib/utils.js`, `components.json`, `jsconfig.json`, `clsx`, `tailwind-merge`).
- [x] `ConfirmModal` moved to its own file; circular `App` ↔ `LeftSidebar` import removed; duplicate `TrashPanel` render removed.
- [x] CSS: added `--accent-amber`, `--accent-cyan`, aliases `--accent-blue` / `--bg-panel`; installed `tw-animate-css`.
- [x] README / GEMINI.md updated.

## Phase 1 – Bugs
Breaks features
- [ ] Windows: set `dragDropEnabled: false` in `tauri.conf.json` (it disables HTML5 drag-and-drop in the webview).
- [ ] `LeftSidebar.handleDrop` references undefined `allFolders` → folder above/below reorder throws.
- [ ] `proxyStreamChat` awaits the whole stream before returning → not real streaming.
- [ ] `proxy_http_stream` uses `from_utf8_lossy` per chunk → broken multibyte characters.
- [ ] `handleSwipeNext` never finds the user message → re-roll never fires; `seedAlternatives` not passed.
- [ ] `/fix` `_systemModifier` is stored but never sent.
- [ ] Auto-backup only runs while the Backup panel is open and uses `<a download>` → move to a background service writing to a backups folder with rotation.
- [ ] `set_images_dir` is not persisted across restarts.
- [x] Undo no longer rewinds settings / libraries / booru index (Zustand migration).
- [~] Ctrl+X bound to redo (fixed in global handler; fix the one in `RightColumn` input).
- [x] Library switch drops pending edits (flush before switch).
- [x] `deleteLibrary` switched libraries when removing a non-active one.

Visual / UI
- [ ] Category colours stored as `cat-*` but used as hex in `ChatAssistant` → chips lose colour.
- [ ] Hardcoded dark colours break the White theme; set `color-scheme` per theme.
- [ ] Chat open at 1000 px min width overflows → make it an overlay drawer.
- [ ] Chat category picker: arrow keys don't navigate, Enter always picks first.
- [ ] Sampling overrides say "only this message" but never reset after send.

Data parsing
- [ ] Booru CSV: expected format `name,type,count,"aliases"`; use a real CSV parser with quote handling and use tag `type` for colours.
- [ ] XLSX column order mismatch between comment and code (verify against real sheets).
- [ ] ComfyUI `prompt` chunk is a node graph → walk KSampler → CLIPTextEncode; add NovelAI / Invoke / Swarm formats.
- [ ] Weighted tags `(a, b:1.2)` and `<lora:x:0.8>` break comma splitting and the alias normaliser.
- [ ] Gemini: sampling/tools probably belong under `config: {...}` in the current SDK (verify).
- [ ] Anthropic: no streaming/tools, outdated default model, "check connection" sends a real message → use `GET /v1/models`.

## Phase 2 – Windows optimisation & performance
- [ ] Binary IPC: `read_file_binary` returns a JSON number array (~10× bloat) → `tauri::ipc::Response` / `tauri-plugin-fs`, or parse booru files in Rust.
- [x] Booru index no longer re-serialised on every autosave.
- [ ] Booru DB global + cached in its own file; parse off the main thread.
- [ ] Autocomplete: pre-lowercased prefix index, debounce, scroll highlighted item into view, render dropdown in a portal.
- [ ] Tag images: asset protocol / `convertFileSrc` instead of base64 per pill; store inside the library folder.
- [ ] Atomic writes (temp file + rename + `.bak`).
- [ ] Replace sync `rfd` dialogs with `tauri-plugin-dialog`.
- [ ] `reqwest`: add native TLS roots (corporate proxies / custom CAs).
- [ ] Bundle fonts (`@fontsource`) and Tesseract assets for offline use.
- [ ] Installer: NSIS target, `webviewInstallMode`, code signing, `window-state`, `single-instance`, updater.
- [ ] Hardening: real CSP, API keys in Windows Credential Manager, all AI providers through the Rust proxy, sanitise image filenames, bind dev server to localhost.
- [ ] Theme transitions only during a switch; "reduce effects" toggle for `backdrop-filter`; virtualise big categories.
- [ ] Replace the 500 ms `setInterval` portal lookup in `MiddleColumn` with a layout-slot context.
- [ ] Per-column error boundaries, global `onerror`/`unhandledrejection`, log-to-file + "open logs", backup before crash-screen restart.
- [ ] Convert hot components to selectors (`TagPill` first).

## Phase 3 – Features
- [ ] Prompts panel: save / duplicate / history / prompt trash UI (store already supports it).
- [ ] Prompt editing: reorder pills, inline edit, weight controls (Ctrl+↑/↓), underscore↔space and `\(` escaping, token counter with 75-token markers, Pony helpers (`score_9…`, `source_*`, `rating_*`), LoRA/embedding pills.
- [ ] Suggestions from real implication / co-occurrence data.
- [ ] Tag library: rename tags, bulk import/export, merge duplicates, per-category search.
- [ ] Chat: persisted conversations, multiple chats, markdown, partial `<TAGS>` while streaming, parallel tool calls.
- [ ] Batch image import and "import from PNG info".
- [ ] Command palette (Ctrl+K), A1111 / ComfyUI export, Escape + focus trap on all modals.

## Phase 4 – Quality
- [ ] vitest for booru parsers, image-metadata parsing and store actions; ESLint; Windows CI producing the installer.