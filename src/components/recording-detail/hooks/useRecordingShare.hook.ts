import { useSignal } from '@preact/signals';
import { save } from '@tauri-apps/plugin-dialog';
import { useEffect } from 'preact/hooks';
import {
  type BundleFile,
  getWebhookUrl,
  sendRecordingWebhook,
  writeShareBundle
} from '../../../services/desktop/share.service';
import { exportFileName } from '../../../utils/transcript-export';
import { errorMessage } from '../../app-shell/hooks/appRuntime.helpers';

interface ShareInput {
  recordingId: string;
  title: string;
  /** The text files for the bundle, built from what is on screen. */
  buildFiles: () => BundleFile[];
  announce: (ok: boolean, text: string) => void;
}

export const useRecordingShare = ({ announce, buildFiles, recordingId, title }: ShareInput) => {
  const webhookReady = useSignal(false);
  const busy = useSignal(false);

  useEffect(() => {
    getWebhookUrl()
      .then((url) => {
        webhookReady.value = url !== '';
      })
      .catch(() => {
        webhookReady.value = false;
      });
  }, [recordingId]);

  const saveBundle = async (includeAudio: boolean) => {
    try {
      const path = await save({
        defaultPath: exportFileName(title, 'zip'),
        filters: [{ name: 'ZIP archive', extensions: ['zip'] }]
      });

      if (path === null) {
        return;
      }

      busy.value = true;

      const count = await writeShareBundle(recordingId, path, buildFiles(), includeAudio);

      announce(true, `Saved a bundle with ${count} files`);
    } catch (error) {
      announce(false, errorMessage(error, 'Unable to save the bundle'));
    } finally {
      busy.value = false;
    }
  };

  const sendWebhook = async () => {
    busy.value = true;

    try {
      await sendRecordingWebhook(recordingId);
      announce(true, 'Sent to your webhook');
    } catch (error) {
      announce(false, errorMessage(error, 'Unable to reach the webhook'));
    } finally {
      busy.value = false;
    }
  };

  return {
    items: [
      {
        label: 'Save bundle (.zip)',
        disabled: busy.value,
        onSelect: () => {
          void saveBundle(false);
        }
      },
      {
        label: 'Save bundle with audio',
        disabled: busy.value,
        onSelect: () => {
          void saveBundle(true);
        }
      },
      {
        label: webhookReady.value ? 'Send to webhook' : 'Send to webhook (set one in Settings)',
        disabled: busy.value || !webhookReady.value,
        onSelect: () => {
          void sendWebhook();
        }
      }
    ]
  };
};
