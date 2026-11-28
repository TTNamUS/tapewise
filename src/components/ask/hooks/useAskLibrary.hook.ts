import { seekStore } from '../../../stores/seek.store';
import { recordingPath, settingsPath } from '../../../utils/routes';
import { useAppContext } from '../../app-shell/context/AppContext';
import { useAsk } from './useAsk.hook';

const LIBRARY_SUGGESTIONS = [
  'What did we decide recently?',
  'What action items are still open?',
  'Which conversations mention pricing?'
];

/** Ask across every recording in the library. */
export const useAskLibrary = () => {
  const app = useAppContext();
  const settings = app.data.snapshot.value.settings;

  return useAsk({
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
};
