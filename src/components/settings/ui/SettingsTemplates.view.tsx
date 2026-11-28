import type { JSX } from 'preact';
import { placeholderToken, SUMMARY_PLACEHOLDERS } from '../../../utils/summary-placeholders';
import { Badge } from '../../shared/ui/Badge.view';
import { Button } from '../../shared/ui/Button.view';
import { Card } from '../../shared/ui/Card.view';
import { Input } from '../../shared/ui/Input.view';
import { SectionTitle } from '../../shared/ui/SectionTitle.view';
import { Textarea } from '../../shared/ui/Textarea.view';
import type { SummaryTemplatesModel } from '../hooks/useSummaryTemplates.hook';

interface SettingsTemplatesProps {
  templates: SummaryTemplatesModel;
}

export const SettingsTemplates = ({ templates }: SettingsTemplatesProps): JSX.Element => {
  const { actions, data, status } = templates;

  return (
    <section class='flex flex-col gap-3'>
      <div class='flex items-center justify-between gap-3'>
        <SectionTitle>Summary templates</SectionTitle>
        <Button disabled={data.draft !== null} onClick={actions.onNew} size='sm' variant='outline'>
          New template
        </Button>
      </div>
      <Card class='px-5'>
        {data.templates.map((template) => (
          <div
            class='flex flex-col gap-3 border-line border-b py-3 last:border-b-0'
            key={template.id}
          >
            <div class='flex items-center justify-between gap-4'>
              <div class='flex min-w-0 flex-col gap-0.5'>
                <span class='flex items-center gap-2 font-medium text-sm'>
                  {template.name}
                  {template.isDefault ? <Badge tone='moss'>Default</Badge> : null}
                  {template.builtIn ? <Badge tone='neutral'>Built-in</Badge> : null}
                  {template.modified ? <Badge tone='amber'>Edited</Badge> : null}
                </span>
                <span class='truncate text-[13px] text-ink-2'>{template.description}</span>
              </div>
              <div class='flex shrink-0 flex-wrap items-center justify-end gap-1'>
                <Button onClick={template.onToggleView} size='sm' variant='ghost'>
                  {template.isViewing ? 'Hide' : 'View'}
                </Button>
                {template.onEdit === null ? null : (
                  <Button onClick={template.onEdit} size='sm' variant='ghost'>
                    Edit
                  </Button>
                )}
                <Button onClick={template.onDuplicate} size='sm' variant='ghost'>
                  Duplicate
                </Button>
                {template.isDefault ? null : (
                  <Button
                    disabled={status.busy}
                    onClick={template.onSetDefault}
                    size='sm'
                    variant='ghost'
                  >
                    Set default
                  </Button>
                )}
                {template.onReset === null ? null : (
                  <Button
                    disabled={status.busy}
                    onClick={() => {
                      if (window.confirm(`Reset "${template.name}" to its original text?`)) {
                        template.onReset?.();
                      }
                    }}
                    size='sm'
                    variant='ghost'
                  >
                    Reset
                  </Button>
                )}
                {template.onDelete === null ? null : (
                  <Button
                    disabled={status.busy}
                    onClick={() => {
                      if (window.confirm(`Delete the template "${template.name}"?`)) {
                        template.onDelete?.();
                      }
                    }}
                    size='sm'
                    variant='ghost'
                  >
                    Delete
                  </Button>
                )}
              </div>
            </div>
            {template.isViewing ? (
              <div class='flex flex-col gap-1'>
                <p class='select-text whitespace-pre-wrap rounded-md bg-canvas-2 p-3 text-[13px] leading-relaxed'>
                  {template.prompt}
                </p>
                {template.onEdit === null ? (
                  <span class='text-[12px] text-ink-3'>
                    Edit this one in the General prompt box below.
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        ))}
      </Card>

      {data.draft === null ? null : (
        <Card class='flex flex-col gap-3 p-5'>
          <span class='font-medium text-sm'>Name</span>
          <Input
            aria-label='Template name'
            onInput={actions.onName}
            placeholder='Weekly retro'
            value={data.draft.name}
          />
          <span class='font-medium text-sm'>Description</span>
          <Input
            aria-label='Template description'
            onInput={actions.onDescription}
            placeholder='What this template is for'
            value={data.draft.description}
          />
          <label class='font-medium text-sm' for='template-prompt'>
            Prompt
          </label>
          <Textarea
            class='min-h-36 resize-y'
            id='template-prompt'
            maxLength={4000}
            onInput={actions.onPrompt}
            placeholder='Summarize this meeting. Use the sections: ## Decisions, ## Action items.'
            value={data.draft.prompt}
          />
          <p class='flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-3'>
            Placeholders filled in when summarizing:
            {SUMMARY_PLACEHOLDERS.map((name) => (
              <code class='rounded-sm bg-canvas-3 px-1 font-mono text-ink-2' key={name}>
                {placeholderToken(name)}
              </code>
            ))}
          </p>
          <div class='flex items-center gap-2'>
            <Button disabled={status.busy} onClick={actions.onSave} variant='primary'>
              {data.draft.id === null ? 'Create template' : 'Save template'}
            </Button>
            <Button onClick={actions.onCancel} variant='ghost'>
              Cancel
            </Button>
          </div>
        </Card>
      )}
      {data.error === null ? null : <p class='text-[13px] text-ember'>{data.error}</p>}
    </section>
  );
};
