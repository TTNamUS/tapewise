import { seekStore } from '../../../stores/seek.store';
import { recordingPath, settingsPath } from '../../../utils/routes';
import { useAppContext } from '../../app-shell/context/AppContext';
import { useAsk } from './useAsk.hook';
import { useAskScopePicker } from './useAskScopePicker.hook';

const LIBRARY_SUGGESTIONS = [
  'What did we decide recently?',
  'What action items are still open?',
  'Which conversations mention pricing?'
];

/** The Ask page: chats about any selection of recordings, folders and tags. */
export const useAskLibrary = () => {
  const app = useAppContext();
  const settings = app.data.snapshot.value.settings;
  const ask = useAsk({
    recordingId: null,
    aiConfigured: settings.providerBaseUrl.trim() !== '' && settings.providerModel.trim() !== '',
    suggestions: LIBRARY_SUGGESTIONS,
    onOpenAiSettings: () => app.navigation.navigateTo(settingsPath('ai')),
    onOpenSource: (recordingId, seconds) => {
      if (seconds > 0) {
        seekStore.pending.value = { recordingId, seconds };
      }

      app.navigation.navigateTo(recordingPath(recordingId));
    }
  });
  const picker = useAskScopePicker({ scope: ask.data.scope, onApply: ask.actions.onScope });

  return { ask, picker };
};

export type AskLibraryModel = ReturnType<typeof useAskLibrary>;
