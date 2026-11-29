export const repositoryUrl = 'https://github.com/TTNamUS/tapewise';
export const releasesUrl = 'https://github.com/TTNamUS/tapewise/releases';
export const issuesUrl = 'https://github.com/TTNamUS/tapewise/issues';
export const feedbackUrl = 'https://github.com/TTNamUS/tapewise/issues';
export const creatorUrl = 'https://x.com/galtozzy';

export const featureCards = [
  {
    label: 'Capture',
    title: 'Desktop meeting recording',
    text: 'Record microphone and available system audio from the app, tray, hotkey, or overlay. Import an existing audio or video file to process it the same way.'
  },
  {
    label: 'Transcribe',
    title: 'Local or cloud transcription',
    text: 'Install a local faster-whisper runtime on demand, or point Tapewise at any OpenAI-compatible transcription API. Recording alone needs no setup.'
  },
  {
    label: 'Speakers',
    title: 'Speaker labels when useful',
    text: 'Sortformer runs locally by default. Use one-speaker mode for solo recordings or pyannote for a token-based local setup. Rename speakers and see talk time.'
  },
  {
    label: 'Organize',
    title: 'Folders, tags and search',
    text: 'File recordings in folders, tag them, and search every transcript. Results open the recording at the matching moment, and Ctrl/Cmd+K jumps anywhere.'
  },
  {
    label: 'Summary',
    title: 'Summaries from your templates',
    text: 'Use built-in or custom templates, with a default per folder. Decisions and action items get their own cards; draft a follow-up email or clean up the transcript.'
  },
  {
    label: 'Ask',
    title: 'Ask your recordings',
    text: 'Chat with one recording, or with the recordings, folders and tags you pick. Answers stream in with citations that open the exact moment. Chats are saved locally.'
  },
  {
    label: 'Moments',
    title: 'Highlights and clips',
    text: 'Mark a moment while recording with a hotkey, or add one later with a note. Export any highlight as an audio clip.'
  },
  {
    label: 'Share',
    title: 'Bundles and webhooks',
    text: 'Export a zip with summary, transcript, a web page and optional audio, or send each finished recording to a webhook you configure.'
  },
  {
    label: 'Files',
    title: 'Readable files you can retry',
    text: 'Each recording folder holds WAV audio, Markdown transcripts, JSON segments, speaker data, metadata and logs. SQLite tracks the pipeline, and failed stages can be retried.'
  }
];
export const workflowSteps = [
  'Start capture from the app, tray, global hotkey, or overlay.',
  'Stop capture. The processing pipeline starts automatically.',
  'Open the recording folder. Keep the Markdown, JSON, and WAV files.'
];

export const artifactItems = [
  'raw-transcript.md',
  'diarized-transcript.md',
  'meta/recording.wav',
  'meta/microphone.wav',
  'meta/raw-segments.json',
  'meta/raw-words.json',
  'meta/diarization.json',
  'summary.md',
  'meta/metadata.json',
  'meta/job-log.jsonl'
];

export const downloadRows = [
  {
    platform: 'Windows x64',
    links: [
      {
        label: 'Setup EXE',
        href: 'https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-windows-x64-setup.exe'
      },
      {
        label: 'MSI',
        href: 'https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-windows-x64.msi'
      }
    ]
  },
  {
    platform: 'macOS Apple Silicon',
    links: [
      {
        label: 'DMG',
        href: 'https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-macos-aarch64.dmg'
      }
    ]
  },
  {
    platform: 'macOS Intel',
    links: [
      {
        label: 'DMG',
        href: 'https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-macos-x64.dmg'
      }
    ]
  },
  {
    platform: 'Linux x64',
    links: [
      {
        label: 'AppImage',
        href: 'https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-linux-x64.AppImage'
      },
      {
        label: 'DEB',
        href: 'https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-linux-x64.deb'
      },
      {
        label: 'RPM',
        href: 'https://github.com/TTNamUS/tapewise/releases/latest/download/Tapewise-linux-x64.rpm'
      }
    ]
  }
];

export const faqItems = [
  {
    question: 'Is Tapewise fully local?',
    answer:
      'Recording, storage, transcription, and Sortformer speaker labels are local by default. Model downloads and optional summaries can use network. Summaries can also use local Ollama endpoints or any OpenAI-compatible API.'
  },
  {
    question: 'Where are recordings stored?',
    answer:
      'Recordings live under your configured records folder. The app writes Markdown and JSON artifacts beside the captured audio.'
  },
  {
    question: 'Does it support speaker labels?',
    answer:
      'Yes. Sortformer is the default local backend. pyannote.audio is optional and requires accepted Hugging Face model terms plus a token.'
  },
  {
    question: 'Does it summarize meetings?',
    answer:
      'Summaries run only when enabled. They use the OpenAI-compatible provider configured in settings, including local providers such as Ollama.'
  },
  {
    question: 'Is it production-ready?',
    answer:
      'It is usable and is being used. It is still open-source pre-1.0 software without comprehensive multi-platform QA. Windows has the most runtime, macOS has lighter runtime, and Linux lacks active QA.'
  },
  {
    question: 'Are builds code-signed?',
    answer:
      'Builds are unsigned today. Code signing is expensive for an independent open-source app. macOS builds may later move through App Store distribution and signing. Windows builds will likely stay unsigned for a while.'
  }
];
