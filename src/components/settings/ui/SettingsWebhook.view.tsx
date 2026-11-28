import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Card } from '../../shared/ui/Card.view';
import { Input } from '../../shared/ui/Input.view';
import { SectionTitle } from '../../shared/ui/SectionTitle.view';
import type { WebhookSettingsModel } from '../hooks/useWebhookSettings.hook';

interface SettingsWebhookProps {
  webhook: WebhookSettingsModel;
}

export const SettingsWebhook = ({ webhook }: SettingsWebhookProps): JSX.Element => {
  const { actions, data, status } = webhook;

  return (
    <section class='flex flex-col gap-3'>
      <SectionTitle>Webhook</SectionTitle>
      <Card class='flex flex-col gap-3 p-5'>
        <p class='text-[13px] text-ink-2'>
          When a recording finishes processing, ActaVoces sends its title, summary, transcript, tags
          and highlights as JSON to this URL (for Zapier, n8n, Make or your own server). Leave it
          empty to turn this off. This is the only place data leaves your computer without you
          asking.
        </p>
        <div class='flex flex-wrap items-center gap-2'>
          <Input
            aria-label='Webhook URL'
            class='min-w-72 flex-1'
            onInput={actions.onInput}
            placeholder='https://example.com/hooks/actavoces'
            value={data.draft}
          />
          <Button disabled={status.busy || !data.dirty} onClick={actions.onSave} variant='primary'>
            Save
          </Button>
          <Button
            disabled={status.busy || data.draft.trim() === ''}
            onClick={actions.onTest}
            variant='outline'
          >
            Send test
          </Button>
        </div>
        {data.notice === null ? null : (
          <p
            class={data.notice.ok ? 'text-[13px] text-moss' : 'text-[13px] text-ember'}
            role='status'
          >
            {data.notice.text}
          </p>
        )}
      </Card>
    </section>
  );
};
