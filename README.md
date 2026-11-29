# Pony Prompt Builder

Windows-first desktop app for building Stable Diffusion / Pony-style prompts from a categorised tag library.
Built with Tauri v2, React 19, Tailwind CSS v4 and Zustand.

## Features
- Tag library with folders, categories, colours, per-tag preview images
- Positive / negative prompt editor with autocomplete from a local booru tag database
- Alias normaliser and suggested tags
- Import prompts from image metadata (PNG info), with OCR fallback
- AI assistant (OpenAI, Gemini, Anthropic, custom endpoints)
- Multiple libraries, backup / restore, trash with auto-purge

## Development
Requires Node 18+, stable Rust, and on Windows the MSVC build tools and WebView2.

```
npm install
npm run tauri dev
npm run tauri build
```

See `GEMINI.md` for architecture notes and the roadmap.