export type RecordingStatus = 'idle' | 'recording' | 'processing' | 'complete';

export type PipelineStageId = 'recording' | 'transcription' | 'diarization' | 'summary';

export type PipelineStageStatus =
  | 'pending'
  | 'running'
  | 'complete'
  | 'failed'
  | 'needsSetup'
  | 'skipped';

export type ArtifactKind =
  | 'audio'
  | 'microphoneAudio'
  | 'systemAudio'
  | 'rawTranscript'
  | 'segments'
  | 'rawWords'
  | 'diarization'
  | 'diarizedTranscript'
  | 'summary'
  | 'metadata'
  | 'jobLog';

export interface PipelineStage {
  id: PipelineStageId;
  label: string;
  status: PipelineStageStatus;
  progress: number;
  message: string;
}

export interface Artifact {
  kind: ArtifactKind;
  label: string;
  path: string;
  ready: boolean;
}

export interface CaptureError {
  source: 'microphone' | 'system';
  message: string;
}

export interface PipelineJob {
  id: string;
  recordingId: string;
  stage: PipelineStageId;
  status: PipelineStageStatus;
  progress: number;
  message: string;
}

export interface ModelInventoryItem {
  name: string;
  installed: boolean;
  setupRequired: boolean;
  dependency: string;
}

export interface CaptureDeviceInfo {
  name: string;
  label: string;
  default: boolean;
}

export interface CaptureDevices {
  microphones: CaptureDeviceInfo[];
  systemSources: CaptureDeviceInfo[];
}

export interface Recording {
  id: string;
  title: string;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number | null;
  status: RecordingStatus;
  artifactDirectory: string;
  captureErrors: CaptureError[];
  stages: PipelineStage[];
  artifacts: Artifact[];
  speakerLabels: SpeakerLabel[];
}

export interface SpeakerLabel {
  name: string;
}

export interface AppSettings {
  outputDirectory: string;
  databasePath: string;
  hotkey: string;
  highlightHotkey: string;
  overlayPosition: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';
  overlayDisplayMode: 'full' | 'minimal' | 'none';
  closeToTray: boolean;
  launchAtLogin: boolean;
  microphoneDevice: string;
  micMutedByDefault: boolean;
  systemAudioSource: string;
  sampleRate: number;
  whisperModel: string;
  modelRecommendation: ModelRecommendation;
  transcriptionLanguage: string;
  transcriptionContext: string;
  computeType: string;
  modelStorageDirectory: string;
  diarizationBackend: 'pyannote' | 'sortformer';
  speakerCountMode: 'automatic' | 'exact' | 'range';
  exactSpeakers: number | null;
  minSpeakers: number | null;
  maxSpeakers: number | null;
  huggingFaceTokenConfigured: boolean;
  diarizationSetupSkipped: boolean;
  diarizationRuntimeReady: boolean;
  summaryProviderConfigured: boolean;
  providerApiKeyConfigured: boolean;
  summaryEnabled: boolean;
  providerBaseUrl: string;
  providerModel: string;
  summaryPrompt: string;
  outputLanguage: OutputLanguage;
  transcriptionEngine: TranscriptionEngine;
  transcriptionCloudBaseUrl: string;
  transcriptionCloudModel: string;
  transcriptionCloudApiKeyConfigured: boolean;
  speakersEnabled: boolean;
  sortformerReady: boolean;
}

export type TranscriptionEngine = 'none' | 'local' | 'cloud';

/** The language the AI writes in: summaries, titles, follow-up emails and Ask answers. */
export type OutputLanguage = 'vi' | 'en';

export interface ModelRecommendation {
  recommendedModel: string;
  reason: string;
  userOverridden: boolean;
}

export type AppSettingsUpdate = Omit<
  AppSettings,
  | 'databasePath'
  | 'summaryProviderConfigured'
  | 'providerApiKeyConfigured'
  | 'huggingFaceTokenConfigured'
  | 'diarizationRuntimeReady'
  | 'modelRecommendation'
  | 'transcriptionCloudApiKeyConfigured'
  | 'sortformerReady'
> & {
  providerApiKey: string;
  huggingFaceToken: string;
  transcriptionCloudApiKey: string;
};

export interface DesktopRuntimeStatus {
  overlayVisible: boolean;
  hotkeyRegistered: boolean;
  hotkeyError: string | null;
  workerRunning: boolean;
  workerHealthOk: boolean;
  workerError: string | null;
  workerSetupStatus: WorkerSetupStatus;
  workerSetupStep: string;
  workerSetupError: string | null;
  cudaAvailable: boolean;
  cudaError: string | null;
}

export type WorkerSetupStatus = 'missing' | 'installing' | 'ready' | 'failed';

export interface WorkerSetupProgress {
  status: WorkerSetupStatus;
  step: string;
  error: string | null;
}

export type SortformerSetupStatus = 'downloading' | 'ready' | 'failed';

export interface SortformerSetupProgress {
  status: SortformerSetupStatus;
  step: string;
  progress: number | null;
  error: string | null;
}

export interface WorkerStatus {
  running: boolean;
  healthOk: boolean;
  lastError: string | null;
  mode: 'cliJsonl';
}

export interface DiagnosticLogInput {
  event: string;
  message: string;
}

export interface AppSnapshot {
  activeRecording: Recording | null;
  recordings: Recording[];
  jobs: PipelineJob[];
  models: ModelInventoryItem[];
  captureDevices: CaptureDevices;
  desktop: DesktopRuntimeStatus;
  settings: AppSettings;
}

export interface Utterance {
  speaker: string;
  start: number;
  end: number;
  text: string;
}

export interface CleanedLine {
  start: number;
  end: number;
  speaker: string | null;
  text: string;
}

export interface RecordingContent {
  transcriptMarkdown: string | null;
  rawTranscriptMarkdown: string | null;
  summaryMarkdown: string | null;
  utterances: Utterance[];
  cleanedLines: CleanedLine[];
  audioPath: string | null;
}

export type ConnectionTarget = 'transcription' | 'llm';

export interface ConnectionCheckInput {
  target: ConnectionTarget;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface ConnectionCheckResult {
  ok: boolean;
  message: string;
}

export interface TranscriptSearchHit {
  recordingId: string;
  title: string;
  startSeconds: number;
  speaker: string;
  snippet: string;
}

/** An extra summary of one recording, written with a template other than the pipeline one. */
export interface ExtraSummary {
  templateId: string;
  templateName: string;
  markdown: string;
  createdAt: string;
}

export interface SummaryTemplateInfo {
  id: string;
  name: string;
  description: string;
  prompt: string;
  builtIn: boolean;
  modified: boolean;
  isDefault: boolean;
}

export interface SummaryTemplateInput {
  id: string | null;
  name: string;
  description: string;
  prompt: string;
}

export interface FolderInfo {
  id: string;
  name: string;
  defaultTemplateId: string;
  recordingCount: number;
}

export interface RecordingOrganization {
  recordingId: string;
  folderId: string | null;
  tags: string[];
}

export interface Organization {
  folders: FolderInfo[];
  recordings: RecordingOrganization[];
}

export interface FolderInput {
  id: string | null;
  name: string;
  defaultTemplateId: string;
}

export interface Highlight {
  id: number;
  recordingId: string;
  seconds: number;
  note: string;
}

export interface HighlightAdded {
  recordingId: string;
  seconds: number;
}

export interface AskSource {
  tag: string;
  recordingId: string;
  title: string;
}

export interface AskAnswer {
  text: string;
  sources: AskSource[];
}

export interface AskDelta {
  requestId: string;
  delta: string;
}

export interface AskScope {
  recordingIds: string[];
  folderIds: string[];
  tags: string[];
}

export interface ConversationInfo {
  id: string;
  title: string;
  scope: AskScope;
  /** Milliseconds since the Unix epoch. */
  updatedAt: number;
  messageCount: number;
}

export interface ConversationMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  sources: AskSource[];
  error: string | null;
}

export interface ConversationDetail {
  info: ConversationInfo;
  messages: ConversationMessage[];
}
