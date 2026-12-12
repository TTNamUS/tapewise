import { useSignal } from '@preact/signals';
import { listen } from '@tauri-apps/api/event';
import { useEffect } from 'preact/hooks';
import { getMicrophoneMuted, setMicrophoneMuted } from '../../../services/desktop/app.service';
import { markHighlight } from '../../../services/desktop/highlights.service';
import { paletteStore } from '../../../stores/palette.store';
import type { HighlightAdded } from '../../../types/desktop';
import { formatClock } from '../../../utils/format';
import { ACTIVITY_PATH, isRouteActive, navRoutes, SETTINGS_PATH } from '../../../utils/routes';
import { useElapsedSeconds } from '../../shared/hooks/useElapsedSeconds.hook';
import { useTheme } from '../../shared/hooks/useTheme.hook';
import { useAppContext } from '../context/AppContext';
import { NAV_ICON, workerPillInfo } from './shell.helpers';

export const useShell = () => {
  const app = useAppContext();
  const theme = useTheme();
  const { location, navigateTo } = app.navigation;
  const snapshot = app.data.snapshot.value;
  const isRecording = app.status.isRecording.value;
  const elapsed = useElapsedSeconds(snapshot.activeRecording?.startedAt ?? null);

  const marked = useSignal<string | null>(null);
  const micMuted = useSignal(false);

  useEffect(() => {
    if (!('__TAURI_INTERNALS__' in window)) {
      return;
    }

    const muteChanged = listen<boolean>('microphone-mute-changed', (event) => {
      micMuted.value = event.payload;
    });

    return () => {
      void muteChanged.then((unlisten) => unlisten());
    };
  }, []);

  useEffect(() => {
    if (!('__TAURI_INTERNALS__' in window)) {
      return;
    }
    if (!isRecording) {
      micMuted.value = false;
      return;
    }

    let active = true;
    void getMicrophoneMuted()
      .then((muted) => {
        if (active) {
          micMuted.value = muted;
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isRecording]);

  useEffect(() => {
    if (!('__TAURI_INTERNALS__' in window)) {
      return;
    }

    let timer = 0;
    const added = listen<HighlightAdded>('highlight-added', (event) => {
      marked.value = `Marked ${formatClock(event.payload.seconds)}`;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        marked.value = null;
      }, 2500);
    });

    return () => {
      window.clearTimeout(timer);
      void added.then((unlisten) => unlisten());
    };
  }, []);

  const activeJobCount = app.data.activeJobs.value.length;
  const navItems = navRoutes.map((route) => ({
    ...route,
    icon: NAV_ICON[route.path],
    isActive: isRouteActive(route.path, location),
    badge: route.path === ACTIVITY_PATH && activeJobCount > 0 ? activeJobCount : null,
    onSelect: () => navigateTo(route.path)
  }));
  const sortformer = app.data.sortformerProgress.value;
  const updateToast = app.data.updateToast.value;

  return {
    data: {
      nav: {
        main: navItems.filter((item) => item.path !== SETTINGS_PATH),
        footer: navItems.filter((item) => item.path === SETTINGS_PATH)
      },
      paletteHotkey: app.data.displayHotkey('CommandOrControl+K'),
      hotkey: app.data.displayHotkey(snapshot.settings.hotkey),
      highlightHotkey: app.data.displayHotkey(snapshot.settings.highlightHotkey),
      markedLabel: marked.value,
      micMuted: micMuted.value,
      worker: workerPillInfo(snapshot.desktop, snapshot.settings),
      elapsedLabel: formatClock(elapsed),
      themeIsDark: theme.resolved === 'dark'
    },
    status: {
      isRecording,
      loading: app.status.loading.value
    },
    toasts: {
      error: app.status.error.value,
      sortformer,
      unsavedSettings: app.status.hasUnsavedSettings.value,
      savingSettings: app.status.savingSettings.value,
      updateMessage: updateToast === null ? null : updateToast.message
    },
    actions: {
      openPalette: () => {
        paletteStore.open.value = true;
      },
      toggleTheme: theme.toggle,
      openSystemSettings: () => navigateTo('/settings/transcription'),
      startRecording: app.actions.startRecording,
      stopRecording: app.actions.stopRecording,
      markMoment: () => {
        void markHighlight().catch(() => {
          marked.value = 'Could not mark';
          window.setTimeout(() => {
            marked.value = null;
          }, 2500);
        });
      },
      toggleMicrophone: () => {
        const next = !micMuted.value;
        micMuted.value = next;
        void setMicrophoneMuted(next)
          .then((applied) => {
            micMuted.value = applied;
          })
          .catch(() => {
            micMuted.value = !next;
          });
      },
      saveSettings: app.actions.saveSettings,
      discardSettings: app.actions.discardSettings,
      dismissError: app.actions.dismissError,
      dismissUpdate: app.actions.dismissUpdateToast
    }
  };
};

export type ShellModel = ReturnType<typeof useShell>;
