import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import {
  getWebhookUrl,
  saveWebhookUrl,
  testWebhook
} from '../../../services/desktop/share.service';
import { errorMessage } from '../../app-shell/hooks/appRuntime.helpers';

interface Notice {
  ok: boolean;
  text: string;
}

export const useWebhookSettings = () => {
  const saved = useSignal('');
  const draft = useSignal('');
  const busy = useSignal(false);
  const notice = useSignal<Notice | null>(null);

  useEffect(() => {
    getWebhookUrl()
      .then((url) => {
        saved.value = url;
        draft.value = url;
      })
      .catch(() => undefined);
  }, []);

  const run = async (task: () => Promise<void>, failure: string) => {
    busy.value = true;
    notice.value = null;

    try {
      await task();
    } catch (error) {
      notice.value = { ok: false, text: errorMessage(error, failure) };
    } finally {
      busy.value = false;
    }
  };

  return {
    data: {
      draft: draft.value,
      configured: saved.value !== '',
      dirty: draft.value.trim() !== saved.value,
      notice: notice.value
    },
    status: { busy: busy.value },
    actions: {
      onInput: (event: JSX.TargetedEvent<HTMLInputElement>) => {
        draft.value = event.currentTarget.value;
      },
      onSave: () =>
        run(async () => {
          saved.value = await saveWebhookUrl(draft.value);
          draft.value = saved.value;
          notice.value = {
            ok: true,
            text: saved.value === '' ? 'Webhook turned off' : 'Webhook saved'
          };
        }, 'Unable to save the webhook'),
      onTest: () =>
        run(async () => {
          const status = await testWebhook(draft.value);

          notice.value = { ok: true, text: `The webhook answered ${status}` };
        }, 'The webhook test failed')
    }
  };
};

export type WebhookSettingsModel = ReturnType<typeof useWebhookSettings>;
