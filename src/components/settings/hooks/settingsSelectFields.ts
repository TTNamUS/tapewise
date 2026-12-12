import type { Signal } from '@preact/signals';
import { appSnapshotSignal } from '../../../stores/app.store';
import type { AppSettingsUpdate } from '../../../types/desktop';
import type { SettingsSelectField } from './settings.helpers';

export const selectFields = (
  draft: Signal<AppSettingsUpdate>,
  onValueChange: (key: keyof AppSettingsUpdate) => (value: string) => void
): SettingsSelectField[] => [
  {
    key: 'outputLanguage',
    label: 'AI output language',
    value: draft.value.outputLanguage,
    options: [
      { value: 'vi', label: 'Tiếng Việt' },
      { value: 'en', label: 'English' }
    ],
    onValueChange: onValueChange('outputLanguage'),
    hint: {
      tone: 'muted',
      text: 'Summaries, titles, follow-up emails and Ask answers are written in this language. Tiếng Việt keeps common English keywords (deadline, API, sprint). Transcripts stay in the spoken language.'
    }
  },
  {
    key: 'transcriptionEngine',
    label: 'Transcription engine',
    value: draft.value.transcriptionEngine,
    options: [
      { value: 'none', label: 'Off (record only)' },
      { value: 'local', label: 'Local (on this computer)' },
      { value: 'cloud', label: 'Cloud (OpenAI-compatible API)' }
    ],
    onValueChange: onValueChange('transcriptionEngine'),
    hint: engineHint(draft.value.transcriptionEngine)
  },
  {
    key: 'whisperModel',
    label: 'Whisper model',
    value: draft.value.whisperModel,
    options: [
      { value: 'small', label: 'small' },
      { value: 'medium', label: 'medium' },
      { value: 'large-v3', label: 'large-v3' },
      { value: 'distil-large-v3', label: 'distil-large-v3' }
    ],
    onValueChange: onValueChange('whisperModel')
  },
  {
    key: 'transcriptionLanguage',
    label: 'Language',
    value: draft.value.transcriptionLanguage,
    options: [
      { value: 'auto', label: 'Automatic' },
      { value: 'en', label: 'English' },
      { value: 'ru', label: 'Russian' },
      { value: 'uk', label: 'Ukrainian' },
      { value: 'es', label: 'Spanish' }
    ],
    onValueChange: onValueChange('transcriptionLanguage')
  },
  computeTypeField(draft, onValueChange),
  {
    key: 'diarizationBackend',
    label: 'Diarization backend (speaker labels)',
    value: draft.value.diarizationBackend,
    options: [
      { value: 'sortformer', label: 'Sortformer' },
      { value: 'pyannote', label: 'pyannote' }
    ],
    onValueChange: onValueChange('diarizationBackend'),
    hint: diarizationHint(draft.value.diarizationBackend)
  }
];

export const speakerCountField = (
  draft: Signal<AppSettingsUpdate>,
  onValueChange: (key: keyof AppSettingsUpdate) => (value: string) => void
): SettingsSelectField => ({
  key: 'speakerCountMode',
  label: 'Speaker count',
  value: draft.value.speakerCountMode,
  options: [
    { value: 'automatic', label: 'Automatic' },
    { value: 'exact', label: 'Exact' },
    { value: 'range', label: 'Range' }
  ],
  onValueChange: onValueChange('speakerCountMode')
});

const engineHint = (
  engine: AppSettingsUpdate['transcriptionEngine']
): SettingsSelectField['hint'] => {
  if (engine === 'local') {
    return {
      tone: 'muted',
      title: 'Runs privately on this computer.',
      text: 'Needs the local runtime (Python, faster-whisper and a model). Install it below; nothing is installed until you do.'
    };
  }

  if (engine === 'cloud') {
    return {
      tone: 'warning',
      title: 'Audio is uploaded to the provider you configure.',
      text: 'Works with OpenAI, Groq and any compatible /audio/transcriptions endpoint. No local install is required.'
    };
  }

  return {
    tone: 'muted',
    title: 'Recording only.',
    text: 'Recordings are saved and stay in the Library. Pick an engine whenever you want transcripts; waiting recordings are processed afterwards.'
  };
};

const diarizationHint = (
  backend: AppSettingsUpdate['diarizationBackend']
): SettingsSelectField['hint'] => {
  if (backend === 'sortformer') {
    return {
      tone: 'muted',
      title: 'Local Sortformer voice attribution.',
      text: 'Adds speaker labels by detecting who spoke when. The ONNX model and ONNX Runtime download when you install speaker labels; no Hugging Face token or Python diarization runtime is required. Speaker count is automatic unless exact one speaker is selected.'
    };
  }

  return {
    tone: 'warning',
    title: 'Local pyannote voice attribution.',
    text: 'Adds speaker labels by detecting who spoke when. Requires pyannote.audio, accepted Hugging Face model terms, and a Hugging Face access token. pyannoteAI cloud API support is not implemented.'
  };
};

const computeTypeField = (
  draft: Signal<AppSettingsUpdate>,
  onValueChange: (key: keyof AppSettingsUpdate) => (value: string) => void
): SettingsSelectField => ({
  key: 'computeType',
  label: 'Compute type',
  value: draft.value.computeType,
  options: [
    { value: 'auto', label: 'Automatic' },
    { value: 'cpu', label: 'CPU' },
    { value: 'cuda', label: 'CUDA' },
    { value: 'metal', label: 'Metal' }
  ],
  onValueChange: onValueChange('computeType'),
  hint: {
    tone: 'warning',
    title: 'CUDA processing requires NVIDIA libraries.',
    text: `Install cuBLAS for CUDA 12 and cuDNN 9 for CUDA 12. Runtime check: ${
      appSnapshotSignal.value.desktop.cudaAvailable
        ? 'CUDA device and required libraries detected'
        : (appSnapshotSignal.value.desktop.cudaError ?? 'not ready')
    }`,
    links: [
      {
        href: 'https://developer.nvidia.com/cublas',
        label: 'cuBLAS'
      },
      {
        href: 'https://developer.nvidia.com/cudnn',
        label: 'cuDNN'
      }
    ]
  }
});
