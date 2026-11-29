import { useSignal } from '@preact/signals';
import { checkCloudConnection } from '../../../services/desktop/app.service';
import type {
  AppSettingsUpdate,
  ConnectionCheckResult,
  ConnectionTarget
} from '../../../types/desktop';

export interface ConnectionCheckState {
  checking: boolean;
  result: ConnectionCheckResult | null;
  onCheck: () => void;
}

const draftInput = (target: ConnectionTarget, draft: AppSettingsUpdate) =>
  target === 'transcription'
    ? {
        target,
        baseUrl: draft.transcriptionCloudBaseUrl,
        model: draft.transcriptionCloudModel,
        apiKey: draft.transcriptionCloudApiKey
      }
    : {
        target,
        baseUrl: draft.providerBaseUrl,
        model: draft.providerModel,
        apiKey: draft.providerApiKey
      };

export const useConnectionCheck = (draft: AppSettingsUpdate) => {
  const checking = useSignal<ConnectionTarget | null>(null);
  const results = useSignal<Record<ConnectionTarget, ConnectionCheckResult | null>>({
    transcription: null,
    llm: null
  });

  const stateFor = (target: ConnectionTarget): ConnectionCheckState => ({
    checking: checking.value === target,
    result: results.value[target],
    onCheck: () => {
      void (async () => {
        checking.value = target;
        results.value = { ...results.value, [target]: null };

        try {
          const result = await checkCloudConnection(draftInput(target, draft));

          results.value = { ...results.value, [target]: result };
        } catch (error) {
          results.value = {
            ...results.value,
            [target]: {
              ok: false,
              message: error instanceof Error ? error.message : String(error)
            }
          };
        } finally {
          checking.value = null;
        }
      })();
    }
  });

  return { transcription: stateFor('transcription'), llm: stateFor('llm') };
};
