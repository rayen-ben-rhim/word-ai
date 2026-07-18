# Word AI — Cursor for Writing

A desktop word processor with an embedded AI assistant powered by **Groq** (free-tier Llama / open models). Think Microsoft Word meets Cursor: rich-text editing on the left, a document-aware chatbot on the right, plus select-and-rewrite inline edits with accept/reject diffs.

## Features

- **Word-like editor** — headings, bold/italic/underline, lists, quotes, links, tables, word count
- **Inline word suggestions** — ghost text from a small/fast model (`llama-3.1-8b-instant`); Tab to accept, Esc to dismiss
- **AI chat panel** — sees your full document (and current selection) as context
- **Cursor-style inline edits** — select text → Ask AI → Improve / Shorten / Expand / Grammar / Summarize / Tone → accept or reject a diff
- **Bring-your-own-key** — free Groq API key; stored with OS encryption
- **Local documents** — New / Open / Save as `.wordai`, plus **import `.docx`** Word files for editing

## Prerequisites

- Node.js 20+
- A free Groq API key from [console.groq.com/keys](https://console.groq.com/keys)

## Setup

```bash
npm install
npm run dev
```

On first launch:

1. Click **Settings** (gear icon) or press `⌘,`
2. Paste your Groq API key (`gsk_…`)
3. Choose a model — default `llama-3.1-8b-instant` has the highest free daily quota
4. Start writing and chat with the assistant

### Free-tier models included

| Model | Best for |
| --- | --- |
| `llama-3.1-8b-instant` | Speed + highest free daily requests |
| `llama-3.3-70b-versatile` | Higher writing quality |
| `openai/gpt-oss-20b` / `120b` | Strong open models |
| `qwen/qwen3-32b` | Long-form writing |

## Local documents

- **Open** (⌘O) — `.wordai`, `.json`, or **`.docx`** Word files
- **Import Word Document** (⌘⇧O) — dedicated `.docx` picker
- **Save** — stores as `.wordai` (JSON) so you can keep editing with AI

Imported `.docx` files are converted to editable rich text (headings, lists, tables, images). Legacy `.doc` is not supported — re-save as `.docx` first.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `⌘N` / `Ctrl+N` | New document |
| `⌘O` / `Ctrl+O` | Open |
| `⌘⇧O` / `Ctrl+Shift+O` | Import Word (.docx) |
| `⌘S` / `Ctrl+S` | Save |
| `⌘⇧S` / `Ctrl+Shift+S` | Save As |
| `⌘,` / `Ctrl+,` | Settings |
| `⌘L` / `Ctrl+L` | Toggle AI panel |

## Tech stack

- Electron + React + TypeScript (electron-vite)
- TipTap (ProseMirror) rich-text editor
- Vercel AI SDK + `@ai-sdk/groq` (streaming)
- Tailwind CSS + Zustand

## Build

```bash
npm run build
npm run dist          # package for your OS (see build/README.md for signing)
```

## Quality checks

```bash
npm run typecheck
npm run lint
npm run test          # unit tests (Vitest)
npm run test:e2e      # Electron smoke test (Playwright; requires build)
```

## Optional production config

Copy `.env.example` → `.env` and set `SENTRY_DSN` / signing secrets when ready. The app runs fully without them.

## Privacy

Your Groq API key never leaves your machine except for direct calls to `api.groq.com`. Documents stay on disk as local `.wordai` files. Chat history is stored locally via electron-store. There is no hosted backend.
