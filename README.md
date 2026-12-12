# Tapewise

<p align="center">
  <img src="screenshots/banner.png" alt="Tapewise local-first desktop meeting recorder">
</p>

<p align="center">
  <img src="https://img.shields.io/github/actions/workflow/status/TTNamUS/tapewise/ci.yml?style=for-the-badge" alt="CI">
  <img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-green?style=for-the-badge" alt="AGPL-3.0-or-later">
  <img src="https://img.shields.io/github/v/release/TTNamUS/tapewise?style=for-the-badge" alt="GitHub release">
</p>

---

**Tapewise** is a local-first desktop meeting recorder for people who want their recordings, transcripts, speaker labels, and notes saved as normal files they can inspect and keep.

It records microphone and system audio (or imports an existing file), transcribes it, adds optional speaker labels, and writes Markdown plus JSON artifacts beside each recording. On top of that you can organize recordings in folders and tags, search every transcript, generate summaries from your own templates, mark highlights, share a bundle, and ask questions across the recordings you choose.

> [!WARNING]
> Tapewise is usable and is being used, but it is still open-source pre-1.0 software without comprehensive multi-platform QA. It has seen ongoing Windows use, lighter macOS use, and Linux currently lacks active QA.

## Screenshots

The images below show the real interface with sample data.

<p align="center">
  <img src="screenshots/library-light.png" alt="Library next to a recording with its transcript, highlights and audio player, light theme" width="49%">
  <img src="screenshots/library-dark-processing.png" alt="The same view in the dark theme, with a recording being processed" width="49%">
</p>

<p align="center">
  <img src="screenshots/summary-dark.png" alt="Summary with decisions and action items" width="49%">
  <img src="screenshots/ask-light.png" alt="Ask page with a saved chat and citations that open the exact moment" width="49%">
</p>

<p align="center">
  <img src="screenshots/palette-light.png" alt="Command palette searching recordings, transcript lines and commands" width="49%">
  <img src="screenshots/record-bar.png" alt="Floating record bar" width="49%">
</p>

**Name:** a *tape* is the recording, and *wise* is what you get out of it: transcripts, summaries and answers.

---

## Table of Contents

- [Screenshots](#screenshots)
- [Why Tapewise?](#why-tapewise)
- [Features](#features)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Download](#download)
- [First Run](#first-run)
- [What You Get](#what-you-get)
- [Privacy and Remote Features](#privacy-and-remote-features)
- [Backends](#backends)
- [Platform Support](#platform-support)
- [Development](#development)
- [Architecture](#architecture)
- [Releases](#releases)
- [Contributing](#contributing)
- [License](#license)

---

## Why Tapewise?

**🗂️ Your meeting archive stays yours**  
Recordings are stored under your configured records folder. The files are readable outside the app, easy to back up, and not locked inside a hosted workspace.

**🎙️ You choose how it is transcribed**  
Recording alone installs nothing. Turn on transcription only when you want it: a local `faster-whisper` runtime installed on demand, or any OpenAI-compatible transcription API.

**📁 Useful files, not mystery blobs**  
Each recording becomes a folder with WAV audio, Markdown transcripts, JSON segment data, speaker-label data, metadata, and a job log.

**🗣️ Speaker labels when you need them**  
Use the default local Sortformer backend, a one-speaker mode, or the optional `pyannote.audio` backend if you want that workflow.

**🔁 Recovery is part of the app**  
SQLite tracks recordings, settings, artifacts, models, and pipeline jobs. Failed or setup-blocked stages can be retried from the desktop UI.

| Feature | What it helps with |
| --- | --- |
| Recording archive | Keep stable, inspectable meeting folders on disk |
| Desktop capture and import | Record microphone and system audio, or import an audio or video file |
| Transcription | Local or cloud, only when you turn it on |
| Speaker labels | Split transcript text by detected speaker turns and rename speakers |
| Folders, tags and search | Find a recording, or the exact moment inside one |
| Summaries | Templates, decisions and action items, follow-up email |
| Ask | Chat with the recordings, folders and tags you pick, with citations |
| Highlights and clips | Mark moments and export them as audio clips |
| Share | Zip bundle and webhook |
| Pipeline recovery | Retry failed stages from the app |

---

## Features

### Record and import

- Capture the microphone and available system audio. Start from the app, the tray, a global hotkey, or the floating record bar. While recording you can mute the microphone from the bar, and hide the bar again — the tray menu brings it back. Recordings can also start with the microphone already muted via **Settings → Recording → Mute microphone by default**.
- Import `wav`, `mp3`, `m4a`, `aac`, `mp4`, `mov`, `flac`, `ogg` or `oga` files. They are decoded to 16 kHz mono and go through the same pipeline as a live recording.
- Recordings made before an engine is configured wait as "Needs setup" and are processed once you pick one.

### Read and edit transcripts

- Speaker-grouped transcript with an audio player docked at the bottom; click a timestamp to play from there. Very long transcripts render in windows, with a "Show more lines" button for the rest.
- Rename speakers and see talk time per speaker.
- Optional **Clean up** fixes punctuation and recognition mistakes with your AI provider. The raw transcript is always kept, and you can switch between Speakers, Cleaned and Raw.
- Export `.txt`, `.md`, `.srt` or a self-contained `.html` page, or copy the transcript.

### Organize and find

- **Folders and tags** with filters in the Library. A folder can have its own default summary template.
- **Full-text search** across every transcript (SQLite FTS5, accent-insensitive, so Vietnamese works). Picking a result opens the recording at the matching moment.
- **Command palette** (`Ctrl/Cmd+K`): jump to a recording or a transcript line, or run a command such as Start recording or Go to Ask.

### Summaries

- Built-in templates (for example Sales call, Client discovery, 1:1, Standup, Interview) and your own. View, edit, reset, choose a default, and pick another when you re-run.
- Templates can use `{{title}}`, `{{date}}`, `{{time}}`, `{{duration}}` and `{{speakers}}`.
- Decisions and Action items appear as their own cards that you can copy. A follow-up email can be drafted from the summary.

### Ask your recordings

- Ask about one recording from its **Ask** tab, or open the **Ask** page and choose the recordings, folders and tags to chat with.
- Answers stream in, and citations like `[S2 14:05]` open the right recording at that moment.
- Chats are saved on your computer (SQLite) and the scope of a chat can be changed at any time.
- Models with a small context window are handled by retrying with less material. Asking needs an AI provider in **Settings → AI**.

### Highlights and clips

- Mark a moment while recording with a hotkey or the Mark button, or add one later while listening, with an optional note.
- Export any highlight as a `.wav` clip. The default range is 10 seconds before to 30 seconds after the moment, and you can adjust the start and end times before saving.

### Share

- **Bundle:** a `.zip` with the summary, the transcript, a web page and, optionally, the audio.
- **Webhook:** set a URL in **Settings → System** and Tapewise posts the title, summary, transcript, tags and highlights once when a recording finishes processing.

### Reliability

- SQLite tracks recordings, artifacts, models and pipeline jobs. Failed or setup-blocked stages can be retried from the desktop UI.

---

## Keyboard Shortcuts

| Action | Shortcut |
| --- | --- |
| Start or stop recording | `Ctrl/Cmd+Shift+Space` (default, configurable in Settings) |
| Mark a moment while recording | `Ctrl/Cmd+Shift+H` (default, configurable in Settings, only active while recording) |
| Command palette | `Ctrl/Cmd+K` |

---

## Download

Published builds are available from the [GitHub Releases page](https://github.com/TTNamUS/tapewise/releases).

| Platform | Downloads |
| --- | --- |
| Windows x64 | [Setup EXE](https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-windows-x64-setup.exe) / [MSI](https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-windows-x64.msi) |
| macOS Apple Silicon | [DMG](https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-macos-aarch64.dmg) |
| macOS Intel | [DMG](https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-macos-x64.dmg) |
| Linux x64 | [AppImage](https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-linux-x64.AppImage) / [DEB](https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-linux-x64.deb) / [RPM](https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-linux-x64.rpm) |

If there is no build for your platform yet, use the [development setup](#development) below to run from source.

> [!NOTE]
> Builds are not code-signed yet. Code signing is expensive for a simple open-source app. macOS builds may later move through App Store distribution and signing, Linux packaging can improve over time, and Windows builds will likely remain unsigned for a while. Operating systems may warn that the app is from an unknown publisher.

---

## First Run

1. Open Tapewise. Nothing heavy is installed: the app only records the microphone and system audio.
2. Allow the OS microphone and audio-capture permissions when prompted.
3. Start a recording from the app, tray, global hotkey, or floating overlay. Recordings stay in the Library.
4. When you want transcripts, open **Settings → Transcription** and choose an engine:
   - **Cloud**: any OpenAI-compatible `/audio/transcriptions` API (OpenAI, Groq, ...). No local install.
   - **Local**: press *Install local runtime* to set up Python, faster-whisper and a model on demand.
5. Optional: **Settings → Speakers** installs speaker labels on demand, and **Settings → AI** configures an OpenAI-compatible chat API (cloud or Ollama) for summaries, titles, Ask, transcript clean-up and follow-up emails.
6. Press `Ctrl/Cmd+K` any time to search recordings and transcripts or to run a command. You can also import an existing audio or video file from the Library.

Recordings made before an engine is configured wait as "Needs setup" and are processed as soon as you pick one. Cloud engines upload audio to the provider you configure; local processing works offline once installed.

Users are responsible for consent and recording-law compliance in their jurisdiction.

---

## What You Get

Each recording gets a folder under the configured records directory:

```text
~/tapewise/records/YYYY-MM-DD-HHMM-title/
```

Human-readable files live at the recording folder root:

```text
raw-transcript.md
diarized-transcript.md
```

Machine-readable artifacts and audio files live under `meta/`:

```text
meta/
  recording.wav
  microphone.wav
  raw-segments.json
  raw-words.json
  diarization.json
  summary.md
  metadata.json
  job-log.jsonl
```

The raw transcript can appear before speaker labels and summaries finish. Later stages update their own files instead of rewriting one combined note.

New installs use `~/tapewise`. An install made before the rename keeps the folders saved in its settings (for example `~/actavoces`) until you change them in Settings.

Not everything is a file. Folders, tags, highlights, saved Ask chats, settings and pipeline state live in the app's SQLite database. Clips and share bundles are written only when you export them.

---

## Privacy and Remote Features

Tapewise keeps recording and primary processing local by default.

| Stage | Implementation | Local by default? |
| --- | --- | --- |
| Capture | Rust + `cpal` | Yes |
| Transcription | Python worker + `faster-whisper` | Yes |
| Speaker labels | Rust Sortformer/ONNX or Python `pyannote.audio` | Yes for Sortformer |
| Cloud transcription | Any OpenAI-compatible `/audio/transcriptions` API | Off unless you choose Cloud; uploads the audio to your provider |
| Summary, clean-up, follow-up email | OpenAI-compatible chat API | Disabled by default; depends on provider settings |
| Ask | OpenAI-compatible chat API | Needs a provider; sends the transcript text it selected for your question |
| Import, search, folders, highlights | Rust + SQLite | Yes |
| Webhook | HTTP POST to the URL you set | Off until you add a URL |
| Storage | SQLite + files on disk | Yes |

Remote or networked behavior is explicit:

- Model downloads need network access.
- Optional `pyannote.audio` setup needs Hugging Face access and accepted model terms.
- Summaries, clean-up, follow-up emails and Ask call the provider you configure. They can stay local with a local OpenAI-compatible endpoint such as Ollama, or use any other OpenAI-compatible API if you choose one.
- Ask sends your question, recent turns and the transcript excerpts or summaries it picked from the chat's scope. Recordings outside that scope are not included.
- A webhook, when set, receives the title, summary, transcript, tags and highlights of each finished recording. Settings shows the URL and has a test button.
- Everything AI-related can stay disabled without blocking recording, transcription, or speaker labels.

---

## Backends

### Transcription

Pick an engine in **Settings → Transcription**:

- **Off:** record only. This is the default and installs nothing.
- **Local:** `faster-whisper` through the Python worker, installed on demand and removable from the app. The app exposes model inventory and installation controls for `small`, `medium`, `large-v3` and `distil-large-v3`. Compute mode can be automatic, CPU, CUDA, or Metal; CUDA mode requires the NVIDIA runtime libraries shown in Settings.
- **Cloud:** any OpenAI-compatible `/audio/transcriptions` API, with a **Check connection** button. No local install.

### Speaker Labels

Tapewise currently supports two speaker-label backends:

- **Sortformer:** the default local backend. It uses a bundled Rust path with ONNX Runtime and downloads the Sortformer ONNX model on first use. It does not require a Hugging Face token.
- **pyannote:** optional Python-worker backend using `pyannote.audio` and `pyannote/speaker-diarization-community-1`. It requires accepted Hugging Face model terms, a Hugging Face token, and FFmpeg.

pyannoteAI cloud API support is not implemented.

### AI features (summaries, Ask, clean-up)

Summaries and the other AI features are disabled until you configure a provider. They use an OpenAI-compatible chat API. You can point the base URL at a local provider such as Ollama or vLLM, or at a remote provider if that is what you want.

You can configure:

- Base URL
- Model
- API key
- Summary prompt, plus summary templates (built in or your own)

The same provider serves automatic titles, summaries, transcript clean-up, follow-up emails and Ask. Ask sends a single system message and alternating user and assistant turns, which strict chat templates (vLLM, Mistral) require, and it retries with less material when the server reports that the context is too small.

---

## Platform Support

Tapewise is a desktop app built with Tauri v2.

| Platform | Status | Notes |
| --- | --- | --- |
| Windows | Build target | CI and release workflow build Windows x64. |
| macOS | Build target | CI plus Apple Silicon and Intel release builds. |
| Linux | Build target | CI and release workflow build Linux x64. System audio requires a PipeWire/PulseAudio monitor or loopback input device. |

---

## Development

### Prerequisites

- Node.js 22 with `pnpm`
- Rust stable with Cargo
- Tauri v2 system dependencies for your OS
- Python 3.14
- `uv`
- OS microphone and audio-capture permissions

### Setup

Install dependencies:

```bash
pnpm install
pnpm sync:py
```

Run the desktop app:

```bash
pnpm tauri dev
```

Run only the Vite renderer:

```bash
pnpm dev
```

The renderer dev server uses port `1420`.

### Common Commands

```bash
pnpm dev          # Vite renderer dev server
pnpm tauri dev    # Tauri desktop app
pnpm validate     # Biome + TypeScript checks
pnpm lint:ts      # Biome + TypeScript
pnpm lint:rust    # cargo fmt, clippy, and cargo check
pnpm lint:py      # Ruff and basedpyright
pnpm lint:all     # TypeScript, Rust, and Python lint/type checks
pnpm test         # Vitest
pnpm test:rust    # Rust tests
pnpm test:py      # Python worker tests
pnpm test:all     # Frontend, Rust, and Python tests
pnpm build:web    # Vite production build
pnpm build:landing # Static landing page build -> dist-landing/
pnpm build        # Tauri production build
```

Worker commands run from `worker/`:

```bash
uv run task ruff-lint
uv run task pyright-lint
uv run task tests
```

Formatting commands:

```bash
pnpm format       # Format TypeScript
pnpm format:rust  # Format Rust and apply safe clippy fixes
pnpm format:py    # Format Python worker
pnpm format:all   # Format all code
```

---

## Architecture

```text
src/                 Preact renderer
src-tauri/           Tauri shell, Rust commands, capture, storage, updater
worker/              Python worker for transcription, pyannote, and summaries
public/              Static renderer assets
```

Main stack:

- **Frontend:** Preact 10, TypeScript, `@preact/signals`, Tailwind CSS v4, Base UI
- **Desktop backend:** Tauri v2, Rust, SQLite through `rusqlite`, native capture through `cpal`
- **Speaker labels:** Rust Sortformer/ONNX path plus optional Python `pyannote.audio`
- **Worker:** Python 3.14, `uv`, Pydantic, `faster-whisper`, `pydantic-ai`

The Rust app owns windows, tray behavior, hotkeys, capture, filesystem paths, SQLite state, updater integration, and worker orchestration. The Python worker owns ML-heavy transcription, optional pyannote diarization, and summary calls.

### Frontend Shape

The renderer is organized by feature under `src/components/`. Feature code follows a hook/view/container split:

- Hooks own state, effects, services, and callback binding.
- Views are presentational JSX and styling.
- Containers connect hook output to views.

Shared renderer state lives in signal stores under `src/stores/`. Tauri calls are wrapped in service modules under `src/services/`.

The shell is a top bar plus an icon rail. The Library is a list pane and the selected recording opens beside it (`src/components/workspace/`); Ask, Activity and Settings are the other pages, and the command palette lives in `src/components/command-palette/`. The visual rules (OKLCH tokens, type, layout) are in `CLAUDE.md`.

### Desktop Shape

Rust command handlers live under `src-tauri/src/app/commands/`. Non-command logic is kept in domain folders:

- `capture/`: native audio device discovery, capture, WAV writing, and mixing
- `storage/`: SQLite repository, settings, recordings, artifacts, and jobs
- `worker/`: Python worker bootstrap and JSONL command execution
- `diarization/`: Sortformer setup and local diarization output
- `artifacts/`: recording folder paths and generated file paths
- `cloud/`: OpenAI-compatible transcription, summary and chat clients (including streaming)
- `ai/`: shared provider configuration and the retry for models with a small context window
- `ask/`: Ask scope (recordings, folders, tags), context building and saved conversations
- `search/`: full-text transcript indexing and queries
- `organization/`, `summary_templates/`: folders and tags, summary templates and placeholders
- `import/`: audio and video decoding for imported files
- `highlights/`: highlights and audio clips
- `share/`, `webhook/`: share bundles and the completion webhook

SQLite setup is additive and defensive. Generated artifact paths should be treated as part of the user-facing contract.

### Worker Shape

The worker receives newline-delimited JSON commands from the Rust app and emits JSON events. It owns:

- `faster-whisper` transcription
- model status and model installation checks
- optional `pyannote.audio` diarization
- OpenAI-compatible summary generation

Worker code lives under `worker/app/`; worker tests live under `worker/tests/`.

---

## Releases

Releases are created with the GitHub Actions release workflow.

- Manual dispatch publishes either a full release or alpha release.
- The root `package.json` version is the release source of truth.
- Build artifacts are uploaded to GitHub Releases.
- Tauri updater metadata is generated as part of the release.
- Updater signing needs repository settings: secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, and `TAURI_UPDATER_PUBKEY` (a secret or a variable). Create the key pair with `pnpm tauri signer generate -w ~/.tauri/tapewise.key`. Builds signed with a different key do not auto-update installs of another key.

---

## Contributing

Contributions are welcome. Keep changes focused, tested where practical, and aligned with the local-first file archive model.

### Good First Contributions

Good places to start:

- Documentation fixes
- Platform setup notes
- Focused UI polish
- Worker error-message improvements
- Tests for existing behavior

### Before Larger Changes

Before starting a larger change, open an issue or draft pull request that explains:

- **Problem:** what user pain or project risk the change addresses
- **Approach:** how the change fits the current architecture
- **Tradeoffs:** any dependency, runtime cost, model behavior, storage change, or compatibility risk
- **Validation:** how the change will be tested

This matters most for capture behavior, artifact formats, database schema, pipeline job semantics, worker setup, release packaging, and any networked provider behavior.

### Pull Request Checklist

Before opening a pull request, run the checks that match your changes:

```bash
pnpm validate
pnpm test
pnpm lint:rust
pnpm test:rust
pnpm lint:py
pnpm test:py
```

Use narrower checks while iterating and broader checks before review:

```bash
pnpm lint:ts
pnpm test
pnpm lint:rust
pnpm test:rust
pnpm lint:py
pnpm test:py
```

### Engineering Guidelines

- Keep pull requests small.
- Preserve artifact compatibility. Do not rename, move, or change generated files without a migration path and README update.
- Keep remote processing explicit in Settings and user-facing text.
- Do not log secrets, transcript content, provider API keys, or Hugging Face tokens.
- Keep frontend work aligned with the hook/view/container pattern.
- Keep Rust command handlers thin and put domain behavior in the owning module.
- Keep Python imports rooted at `app.` and keep worker commands typed.
- Add tests for behavior changes where practical.
- Document tested operating systems for capture, hotkey, overlay, autostart, and updater changes.
- Treat SQLite migrations as additive by default. Do not drop user data without explicit approval and a migration plan.
- Keep generated artifacts useful outside the app. Markdown should be readable; JSON should stay machine-friendly.

---

## License

Tapewise is licensed under `AGPL-3.0-or-later`. See [LICENSE](LICENSE).
