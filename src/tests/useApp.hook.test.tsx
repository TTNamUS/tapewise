import { open } from '@tauri-apps/plugin-dialog';
import { check } from '@tauri-apps/plugin-updater';
import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useApp } from '../components/app-shell/hooks/useApp.hook';
import {
  bootstrapWorkerRuntime,
  getAppSnapshot,
  openLocalPath,
  renameRecordingTitle,
  renameSpeakerLabel,
  rerunSummaryJob,
  retryRecordingJobs,
  startRecording,
  stopRecording,
  updateAppSettings
} from '../services/desktop/app.service';
import { appErrorSignal, appSnapshotSignal } from '../stores/app.store';
import type { AppSettings, AppSnapshot, Recording } from '../types/desktop';

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(() => undefined))
}));

vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: vi.fn()
}));

vi.mock('@tauri-apps/plugin-process', () => ({
  relaunch: vi.fn()
}));

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: vi.fn()
}));

vi.mock('../services/desktop/app.service', () => ({
  bootstrapWorkerRuntime: vi.fn(),
  checkWorkerHealth: vi.fn(),
  clearHuggingFaceToken: vi.fn(),
  clearSummaryProviderApiKey: vi.fn(),
  deleteRecording: vi.fn(),
  getAppSnapshot: vi.fn(),
  getMicrophoneMuted: vi.fn(),
  installTranscriptionModel: vi.fn(),
  openLocalPath: vi.fn(),
  refreshModelInventory: vi.fn(),
  renameRecordingTitle: vi.fn(),
  renameSpeakerLabel: vi.fn(),
  rerunSummaryJob: vi.fn(),
  retryRecordingJobs: vi.fn(),
  setMicrophoneMuted: vi.fn(),
  setupDiarizationRuntime: vi.fn(),
  skipDiarizationSetup: vi.fn(),
  startRecording: vi.fn(),
  stopRecording: vi.fn(),
  toggleRecordingFromShortcut: vi.fn(),
  updateAppSettings: vi.fn(),
  writeDiagnosticLog: vi.fn()
}));

const baseSettings: AppSettings = {
  outputDirectory: '/tmp/tapewise/records',
  databasePath: '/tmp/tapewise/tapewise.sqlite',
  hotkey: 'CommandOrControl+Shift+Space',
  highlightHotkey: 'CommandOrControl+Shift+H',
  overlayPosition: 'topLeft',
  overlayDisplayMode: 'full',
  closeToTray: true,
  launchAtLogin: false,
  microphoneDevice: 'Default microphone',
  micMutedByDefault: true,
  systemAudioSource: 'Default system output',
  sampleRate: 48000,
  whisperModel: 'medium',
  modelRecommendation: {
    recommendedModel: 'medium',
    reason: 'CPU-only system has enough resources for medium',
    userOverridden: false
  },
  transcriptionLanguage: 'auto',
  transcriptionContext: '',
  computeType: 'auto',
  modelStorageDirectory: '/tmp/tapewise/models',
  diarizationBackend: 'sortformer',
  speakerCountMode: 'automatic',
  exactSpeakers: null,
  minSpeakers: null,
  maxSpeakers: null,
  huggingFaceTokenConfigured: false,
  diarizationSetupSkipped: true,
  diarizationRuntimeReady: false,
  summaryProviderConfigured: false,
  providerApiKeyConfigured: false,
  summaryEnabled: false,
  providerBaseUrl: 'https://api.openai.com/v1',
  providerModel: '',
  summaryPrompt: 'Summary',
  outputLanguage: 'vi',
  transcriptionEngine: 'local',
  transcriptionCloudBaseUrl: 'https://api.openai.com/v1',
  transcriptionCloudModel: 'whisper-1',
  transcriptionCloudApiKeyConfigured: false,
  speakersEnabled: true,
  sortformerReady: false
};

const makeRecording = (id: string): Recording => ({
  id,
  title: `Recording ${id}`,
  startedAt: '1717938012',
  endedAt: '1717938072',
  durationSeconds: 60,
  status: 'processing',
  artifactDirectory: `/tmp/tapewise/records/${id}`,
  captureErrors: [],
  stages: [
    {
      id: 'recording',
      label: 'Capture',
      status: 'complete',
      progress: 100,
      message: 'Audio capture complete'
    }
  ],
  artifacts: [],
  speakerLabels: []
});

const makeSnapshot = (overrides: Partial<AppSnapshot> = {}): AppSnapshot => ({
  activeRecording: null,
  recordings: [],
  jobs: [],
  models: [],
  captureDevices: {
    microphones: [
      {
        name: 'Default microphone',
        label: 'Default microphone',
        default: true
      },
      {
        name: 'Studio mic',
        label: 'Studio mic',
        default: false
      }
    ],
    systemSources: [
      {
        name: 'Default system output',
        label: 'Default system output',
        default: true
      },
      {
        name: 'MacBook Speakers',
        label: 'MacBook Speakers',
        default: false
      }
    ]
  },
  desktop: {
    overlayVisible: false,
    hotkeyRegistered: true,
    hotkeyError: null,
    workerRunning: false,
    workerHealthOk: false,
    workerError: null,
    workerSetupStatus: 'ready',
    workerSetupStep: 'Worker runtime ready',
    workerSetupError: null,
    cudaAvailable: false,
    cudaError: null
  },
  settings: baseSettings,
  ...overrides
});

const resetSignals = () => {
  appSnapshotSignal.value = makeSnapshot();
  appErrorSignal.value = null;
  window.location.hash = '#/';
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
};

describe('useApp hook', () => {
  beforeEach(() => {
    vi.mocked(getAppSnapshot).mockReset();
    vi.mocked(openLocalPath).mockReset();
    vi.mocked(startRecording).mockReset();
    vi.mocked(stopRecording).mockReset();
    vi.mocked(rerunSummaryJob).mockReset();
    vi.mocked(retryRecordingJobs).mockReset();
    vi.mocked(renameRecordingTitle).mockReset();
    vi.mocked(renameSpeakerLabel).mockReset();
    vi.mocked(bootstrapWorkerRuntime).mockReset();
    vi.mocked(bootstrapWorkerRuntime).mockResolvedValue(makeSnapshot());
    vi.mocked(updateAppSettings).mockReset();
    vi.mocked(check).mockReset();
    vi.mocked(check).mockResolvedValue(null);
    vi.mocked(open).mockReset();
    resetSignals();
  });

  it('loads the desktop snapshot and derives the latest recording', async () => {
    const loadedSnapshot = makeSnapshot({
      recordings: [makeRecording('recording-1')]
    });

    vi.mocked(getAppSnapshot).mockResolvedValue(loadedSnapshot);

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.data.snapshot.value.recordings).toHaveLength(1);
    });

    expect(result.current.data.latestRecording.value?.id).toBe('recording-1');
    expect(result.current.status.error.value).toBeNull();
  });

  it('surfaces load failures', async () => {
    vi.mocked(getAppSnapshot).mockRejectedValue(new Error('backend offline'));

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.status.error.value).toBe('backend offline');
    });
  });

  it('loads a snapshot in Tauri without installing the local runtime on startup', async () => {
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {}
    });
    vi.mocked(getAppSnapshot).mockResolvedValue(
      makeSnapshot({
        desktop: {
          ...makeSnapshot().desktop,
          workerSetupStatus: 'missing',
          workerSetupStep: '',
          workerSetupError: null
        },
        settings: { ...baseSettings, transcriptionEngine: 'none' }
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.status.loading.value).toBe(false);
    });

    expect(result.current.data.snapshot.value.desktop.workerSetupStatus).toBe('missing');
    expect(bootstrapWorkerRuntime).not.toHaveBeenCalled();
  });

  it('retries the Tauri snapshot while the backend is still starting', async () => {
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {}
    });
    vi.mocked(getAppSnapshot)
      .mockRejectedValueOnce(new Error('Tapewise is still starting'))
      .mockResolvedValue(makeSnapshot());

    renderHook(() => useApp());

    await waitFor(() => {
      expect(getAppSnapshot).toHaveBeenCalledTimes(2);
    });
    expect(bootstrapWorkerRuntime).not.toHaveBeenCalled();
  });

  it('installs the local runtime only when asked', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(bootstrapWorkerRuntime).mockResolvedValue(makeSnapshot());

    const { result } = renderHook(() => useApp());

    await act(async () => {
      await result.current.actions.installLocalRuntime();
    });

    expect(bootstrapWorkerRuntime).toHaveBeenCalledTimes(1);
    expect(result.current.data.setupProgress.value.status).toBe('ready');
  });
  it('never checks for updates on its own, only when asked', async () => {
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {}
    });
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(check).mockResolvedValue(null);

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(getAppSnapshot).toHaveBeenCalled();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(check).not.toHaveBeenCalled();
    expect(result.current.data.updateStatus.value).toBe(
      'Press Check for updates to look for a new version.'
    );
    expect(result.current.data.updateNoticeVisible.value).toBe(true);
  });

  it('hides the dashboard update notice after a successful current-version check', async () => {
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {}
    });
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(check).mockResolvedValue(null);

    const { result } = renderHook(() => useApp());

    await act(async () => {
      await result.current.actions.checkForUpdates();
    });

    expect(check).toHaveBeenCalledTimes(1);
    expect(result.current.data.updateNoticeVisible.value).toBe(false);
    expect(result.current.data.updateStatus.value).toBe('Tapewise is up to date.');
  });

  it('shows a toast after a manual successful update check', async () => {
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {}
    });
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(check).mockResolvedValue(null);

    const { result } = renderHook(() => useApp());

    expect(result.current.data.updateToast.value).toBeNull();

    await act(async () => {
      await result.current.actions.checkForUpdates();
    });

    expect(check).toHaveBeenCalledTimes(1);
    expect(result.current.data.updateToast.value).toEqual({
      message: 'Tapewise is up to date.'
    });

    act(() => {
      result.current.actions.dismissUpdateToast();
    });

    expect(result.current.data.updateToast.value).toBeNull();
  });

  it('keeps the dashboard update notice visible when an update is available', async () => {
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {}
    });
    const update = {
      version: '0.2.0',
      downloadAndInstall: vi.fn()
    };

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(check).mockResolvedValue(update as unknown as Awaited<ReturnType<typeof check>>);

    const { result } = renderHook(() => useApp());

    await act(async () => {
      await result.current.actions.checkForUpdates();
    });

    expect(result.current.data.updateAvailable.value).toBe(update);
    expect(result.current.data.updateNoticeVisible.value).toBe(true);
    expect(result.current.data.updateStatus.value).toBe('Version 0.2.0 is available.');
  });

  it('shows the failure only when a manual update check fails', async () => {
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {}
    });

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(check).mockRejectedValue(new Error('update server unavailable'));

    const { result } = renderHook(() => useApp());

    expect(result.current.status.error.value).toBeNull();

    await act(async () => {
      await result.current.actions.checkForUpdates();
    });

    expect(result.current.data.updateStatus.value).toBe('update server unavailable');
    expect(result.current.data.updateNoticeVisible.value).toBe(true);
  });
  it('starts recording and applies the returned snapshot', async () => {
    const activeRecording = { ...makeRecording('recording-active'), status: 'recording' as const };

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(startRecording).mockResolvedValue(
      makeSnapshot({
        activeRecording
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(vi.mocked(getAppSnapshot)).toHaveBeenCalled();
    });
    await act(async () => {
      await result.current.actions.startRecording();
    });

    expect(result.current.data.snapshot.value.activeRecording?.id).toBe('recording-active');
    expect(result.current.status.isRecording.value).toBe(true);
  });

  it('surfaces start failures', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(startRecording).mockRejectedValue(new Error('mic denied'));

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(vi.mocked(getAppSnapshot)).toHaveBeenCalled();
    });
    await act(async () => {
      await result.current.actions.startRecording();
    });

    expect(result.current.status.error.value).toBe('mic denied');
  });

  it('stops recording and clears the active recording', async () => {
    const activeRecording = { ...makeRecording('recording-active'), status: 'recording' as const };

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot({ activeRecording }));
    vi.mocked(stopRecording).mockResolvedValue(
      makeSnapshot({
        recordings: [makeRecording('recording-active')]
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.status.isRecording.value).toBe(true);
    });
    await act(async () => {
      await result.current.actions.stopRecording();
    });

    expect(result.current.data.snapshot.value.activeRecording).toBeNull();
    expect(result.current.data.snapshot.value.recordings).toHaveLength(1);
  });

  it('surfaces stop failures', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(stopRecording).mockRejectedValue(new Error('stop failed'));

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(vi.mocked(getAppSnapshot)).toHaveBeenCalled();
    });
    await act(async () => {
      await result.current.actions.stopRecording();
    });

    expect(result.current.status.error.value).toBe('stop failed');
  });

  it('derives active jobs from the snapshot', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(
      makeSnapshot({
        jobs: [
          {
            id: 'job-1',
            recordingId: 'recording-1',
            stage: 'transcription',
            status: 'running',
            progress: 25,
            message: 'Worker stage running'
          }
        ]
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(vi.mocked(getAppSnapshot)).toHaveBeenCalled();
    });

    expect(result.current.data.activeJobs.value).toHaveLength(1);
    expect(result.current.data.activeJobs.value[0].progress).toBe(25);
  });

  it('opens a recording folder from the row action', async () => {
    const recording = makeRecording('recording-1');

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot({ recordings: [recording] }));
    vi.mocked(openLocalPath).mockResolvedValue(undefined);

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.data.recordingRows.value).toHaveLength(1);
    });
    await act(async () => {
      result.current.data.recordingRows.value[0].onOpenFolder();
    });

    expect(openLocalPath).toHaveBeenCalledWith(recording.artifactDirectory);
  });

  it('opens a recording folder from the jobs group action', async () => {
    const recording = makeRecording('recording-1');

    vi.mocked(getAppSnapshot).mockResolvedValue(
      makeSnapshot({
        recordings: [recording],
        jobs: [
          {
            id: 'job-1',
            recordingId: recording.id,
            stage: 'transcription',
            status: 'pending',
            progress: 0,
            message: 'Queued'
          }
        ]
      })
    );
    vi.mocked(openLocalPath).mockResolvedValue(undefined);

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.data.groupedJobRows.value).toHaveLength(1);
    });
    await act(async () => {
      result.current.data.groupedJobRows.value[0].onOpenFolder();
    });

    expect(openLocalPath).toHaveBeenCalledWith(recording.artifactDirectory);
  });

  it('exposes capture device selectors from the snapshot', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.settings.captureSelectFields[0].options).toContainEqual({
        value: 'Studio mic',
        label: 'Studio mic'
      });
    });

    expect(result.current.settings.captureSelectFields[1].options).toContainEqual({
      value: 'MacBook Speakers',
      label: 'MacBook Speakers'
    });
  });

  it('preserves configured capture devices missing from current enumeration', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(
      makeSnapshot({
        settings: {
          ...baseSettings,
          microphoneDevice: 'Disconnected microphone',
          systemAudioSource: 'Missing loopback'
        }
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.settings.captureSelectFields[0].options[0]).toEqual({
        value: 'Disconnected microphone',
        label: 'Disconnected microphone'
      });
    });

    expect(result.current.settings.captureSelectFields[1].options[0]).toEqual({
      value: 'Missing loopback',
      label: 'Missing loopback'
    });
  });

  it('saves the status window mode from settings', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(updateAppSettings).mockImplementation(async (input) =>
      makeSnapshot({
        settings: {
          ...baseSettings,
          overlayDisplayMode: input.overlayDisplayMode
        }
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.settings.captureSelectFields[3].key).toBe('overlayDisplayMode');
    });
    await act(async () => {
      result.current.settings.captureSelectFields[3].onValueChange('minimal');
    });
    expect(result.current.status.hasUnsavedSettings.value).toBe(true);

    await act(async () => {
      await result.current.actions.saveSettings();
    });

    expect(updateAppSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        overlayDisplayMode: 'minimal'
      })
    );
    expect(result.current.settings.captureSelectFields[3].value).toBe('minimal');
    expect(result.current.status.hasUnsavedSettings.value).toBe(false);
  });

  it('adds and removes transcription glossary entries before saving settings', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(updateAppSettings).mockImplementation(async (input) =>
      makeSnapshot({
        settings: {
          ...baseSettings,
          transcriptionContext: input.transcriptionContext
        }
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.settings.glossaryField.entries).toEqual([]);
    });
    await act(async () => {
      result.current.settings.glossaryField.onInput({
        currentTarget: {
          value: ' Tapewise '
        }
      } as Parameters<typeof result.current.settings.glossaryField.onInput>[0]);
      result.current.settings.glossaryField.onKeyDown({
        key: 'Enter',
        preventDefault: vi.fn()
      } as unknown as KeyboardEvent & { currentTarget: HTMLInputElement });
    });
    await act(async () => {
      result.current.settings.glossaryField.onInput({
        currentTarget: {
          value: 'Kaneo'
        }
      } as Parameters<typeof result.current.settings.glossaryField.onInput>[0]);
      result.current.settings.glossaryField.onAdd();
    });
    await act(async () => {
      result.current.settings.glossaryField.entries[1].onRemove();
    });

    expect(result.current.settings.glossaryField.entries.map((entry) => entry.value)).toEqual([
      'Tapewise'
    ]);

    await act(async () => {
      await result.current.actions.saveSettings();
    });

    expect(updateAppSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        transcriptionContext: 'Tapewise'
      })
    );
  });

  it('selects folder settings through the native dialog', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    vi.mocked(open).mockResolvedValue('/tmp/tapewise/selected');

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.settings.folderFields[0].value).toBe('/tmp/tapewise/records');
    });
    await act(async () => {
      result.current.settings.folderFields[0].onSelect();
    });

    expect(open).toHaveBeenCalledWith({
      defaultPath: '/tmp/tapewise/records',
      directory: true,
      multiple: false
    });
    expect(result.current.settings.draft.value.outputDirectory).toBe('/tmp/tapewise/selected');
  });

  it('captures the next keypress as a global hotkey', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.settings.hotkeyField.value).toBe('CommandOrControl+Shift+Space');
    });
    act(() => {
      result.current.settings.hotkeyField.onCapture();
    });
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'k',
          ctrlKey: true,
          shiftKey: true
        })
      );
    });

    expect(result.current.settings.draft.value.hotkey).toBe('CommandOrControl+Shift+K');
    expect(result.current.settings.hotkeyField.recording).toBe(false);
  });

  it('captures the next keypress as the highlight hotkey', async () => {
    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.settings.highlightHotkeyField.value).toBe('CommandOrControl+Shift+H');
    });
    act(() => {
      result.current.settings.highlightHotkeyField.onCapture();
    });
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'j',
          ctrlKey: true,
          shiftKey: true
        })
      );
    });

    expect(result.current.settings.draft.value.highlightHotkey).toBe('CommandOrControl+Shift+J');
    expect(result.current.settings.highlightHotkeyField.recording).toBe(false);
  });

  it('keeps the user on settings when unsaved changes are not discarded', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    window.location.hash = '#/settings';

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.navigation.location).toBe('/settings');
    });
    act(() => {
      result.current.settings.hotkeyField.onCapture();
    });
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'k',
          ctrlKey: true,
          shiftKey: true
        })
      );
    });
    act(() => {
      result.current.navigation.navigateTo('/');
    });

    expect(confirm).toHaveBeenCalledWith('Discard unsaved settings changes?');
    expect(result.current.navigation.location).toBe('/settings');

    confirm.mockRestore();
  });

  it('discards unsaved settings when navigation away is confirmed', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot());
    window.location.hash = '#/settings';

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.navigation.location).toBe('/settings');
    });
    act(() => {
      result.current.settings.hotkeyField.onCapture();
    });
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'k',
          ctrlKey: true,
          shiftKey: true
        })
      );
    });
    act(() => {
      result.current.navigation.navigateTo('/');
    });

    await waitFor(() => {
      expect(result.current.navigation.location).toBe('/');
    });
    expect(result.current.settings.draft.value.hotkey).toBe('CommandOrControl+Shift+Space');

    confirm.mockRestore();
  });

  it('does not retry failed capture stages', async () => {
    const recording = {
      ...makeRecording('recording-1'),
      stages: [
        {
          id: 'recording' as const,
          label: 'Capture',
          status: 'failed' as const,
          progress: 0,
          message: 'Capture failed'
        }
      ]
    };

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot({ recordings: [recording] }));

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.data.recordingRows.value).toHaveLength(1);
    });

    expect(result.current.data.recordingRows.value[0].canRetry).toBe(false);
  });

  it('retries failed recording jobs', async () => {
    const recording = {
      ...makeRecording('recording-1'),
      stages: [
        {
          id: 'transcription' as const,
          label: 'Raw transcript',
          status: 'failed' as const,
          progress: 0,
          message: 'Worker missing'
        }
      ]
    };

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot({ recordings: [recording] }));
    vi.mocked(retryRecordingJobs).mockResolvedValue(
      makeSnapshot({
        recordings: [
          {
            ...recording,
            stages: [
              {
                id: 'transcription',
                label: 'Raw transcript',
                status: 'running',
                progress: 25,
                message: 'Worker stage running'
              }
            ]
          }
        ]
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.data.recordingRows.value[0].canRetry).toBe(true);
    });
    await act(async () => {
      result.current.data.recordingRows.value[0].onRetry();
    });

    expect(retryRecordingJobs).toHaveBeenCalledWith('recording-1');
    expect(result.current.data.snapshot.value.recordings[0].stages[0].status).toBe('running');
  });

  it('retries failed jobs from the latest recording action', async () => {
    const recording = {
      ...makeRecording('recording-1'),
      stages: [
        {
          id: 'transcription' as const,
          label: 'Raw transcript',
          status: 'failed' as const,
          progress: 0,
          message: 'Worker missing'
        }
      ]
    };

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot({ recordings: [recording] }));
    vi.mocked(retryRecordingJobs).mockResolvedValue(
      makeSnapshot({
        recordings: [
          {
            ...recording,
            stages: [
              {
                id: 'transcription',
                label: 'Raw transcript',
                status: 'pending',
                progress: 0,
                message: 'Retry queued'
              }
            ]
          }
        ]
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.data.latestRecordingActions.value?.canRetry).toBe(true);
    });
    await act(async () => {
      result.current.data.latestRecordingActions.value?.onRetry();
    });

    expect(retryRecordingJobs).toHaveBeenCalledWith('recording-1');
    expect(result.current.data.snapshot.value.recordings[0].stages[0].message).toBe('Retry queued');
  });

  it('renames recording titles from recording rows', async () => {
    const recording = makeRecording('recording-1');

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot({ recordings: [recording] }));
    vi.mocked(renameRecordingTitle).mockResolvedValue(
      makeSnapshot({
        recordings: [
          {
            ...recording,
            title: 'Weekly planning'
          }
        ]
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.data.recordingRows.value[0].recording.title).toBe(
        'Recording recording-1'
      );
    });
    await act(async () => {
      const title = result.current.data.recordingRows.value[0].titleRow;

      title.onStart();
      title.onInput({
        currentTarget: { value: 'Weekly planning' }
      } as Parameters<typeof title.onInput>[0]);
      title.onSubmit({
        preventDefault: vi.fn()
      } as unknown as Parameters<typeof title.onSubmit>[0]);
    });

    expect(renameRecordingTitle).toHaveBeenCalledWith('recording-1', 'Weekly planning');
    expect(result.current.data.snapshot.value.recordings[0].title).toBe('Weekly planning');
  });

  it('renames speakers from recording rows', async () => {
    const recording = {
      ...makeRecording('recording-1'),
      speakerLabels: [{ name: 'Speaker 1' }]
    };

    vi.mocked(getAppSnapshot).mockResolvedValue(makeSnapshot({ recordings: [recording] }));
    vi.mocked(renameSpeakerLabel).mockResolvedValue(
      makeSnapshot({
        recordings: [
          {
            ...recording,
            speakerLabels: [{ name: 'Alice' }]
          }
        ]
      })
    );

    const { result } = renderHook(() => useApp());

    await waitFor(() => {
      expect(result.current.data.recordingRows.value[0].recording.speakerLabels[0].name).toBe(
        'Speaker 1'
      );
    });
    await act(async () => {
      const speaker = result.current.data.recordingRows.value[0].speakerRows[0];

      speaker.onStartRename();
      speaker.onRenameInput({
        currentTarget: { value: 'Alice' }
      } as Parameters<typeof speaker.onRenameInput>[0]);
      speaker.onRenameSubmit({
        preventDefault: vi.fn()
      } as unknown as Parameters<typeof speaker.onRenameSubmit>[0]);
    });

    expect(renameSpeakerLabel).toHaveBeenCalledWith('recording-1', 'Speaker 1', 'Alice');
    expect(result.current.data.snapshot.value.recordings[0].speakerLabels[0].name).toBe('Alice');
  });
});
