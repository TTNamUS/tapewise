import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import {
  deleteSummaryTemplate,
  listSummaryTemplates,
  saveSummaryTemplate,
  setDefaultSummaryTemplate
} from '../../../services/desktop/recording-content.service';
import type { SummaryTemplateInfo } from '../../../types/desktop';
import { errorMessage } from '../../app-shell/hooks/appRuntime.helpers';

export interface TemplateDraft {
  id: string | null;
  name: string;
  description: string;
  prompt: string;
}

type DraftField = 'name' | 'description' | 'prompt';
type FieldElement = HTMLInputElement | HTMLTextAreaElement;

export const useSummaryTemplates = () => {
  const templates = useSignal<SummaryTemplateInfo[]>([]);
  const draft = useSignal<TemplateDraft | null>(null);
  const viewingId = useSignal<string | null>(null);
  const busy = useSignal(false);
  const error = useSignal<string | null>(null);

  useEffect(() => {
    listSummaryTemplates()
      .then((items) => {
        templates.value = items;
      })
      .catch(() => {
        templates.value = [];
      });
  }, []);

  const run = async (task: () => Promise<SummaryTemplateInfo[]>): Promise<boolean> => {
    busy.value = true;
    error.value = null;

    try {
      templates.value = await task();

      return true;
    } catch (failure) {
      error.value = errorMessage(failure, 'Unable to update templates');

      return false;
    } finally {
      busy.value = false;
    }
  };

  const edit =
    <Element extends FieldElement>(field: DraftField) =>
    (event: JSX.TargetedEvent<Element>) => {
      if (draft.value !== null) {
        draft.value = { ...draft.value, [field]: event.currentTarget.value };
      }
    };

  return {
    data: {
      templates: templates.value.map((template) => ({
        id: template.id,
        name: template.name,
        description: template.description,
        builtIn: template.builtIn,
        modified: template.modified,
        isDefault: template.isDefault,
        prompt: template.prompt,
        isViewing: viewingId.value === template.id,
        onToggleView: () => {
          viewingId.value = viewingId.value === template.id ? null : template.id;
        },
        onSetDefault: () => {
          void run(() => setDefaultSummaryTemplate(template.id));
        },
        onEdit:
          template.id === 'general'
            ? null
            : () => {
                draft.value = {
                  id: template.id,
                  name: template.name,
                  description: template.description,
                  prompt: template.prompt
                };
              },
        onDuplicate: () => {
          draft.value = {
            id: null,
            name: `${template.name} copy`,
            description: template.description,
            prompt: template.prompt
          };
        },
        onDelete: template.builtIn
          ? null
          : () => {
              void run(() => deleteSummaryTemplate(template.id));
            },
        onReset:
          template.builtIn && template.modified
            ? () => {
                void run(() => deleteSummaryTemplate(template.id));
              }
            : null
      })),
      draft: draft.value,
      error: error.value
    },
    status: { busy: busy.value },
    actions: {
      onNew: () => {
        draft.value = { id: null, name: '', description: '', prompt: '' };
        error.value = null;
      },
      onCancel: () => {
        draft.value = null;
        error.value = null;
      },
      onName: edit<HTMLInputElement>('name'),
      onDescription: edit<HTMLInputElement>('description'),
      onPrompt: edit<HTMLTextAreaElement>('prompt'),
      onSave: async () => {
        const current = draft.value;

        if (current !== null && (await run(() => saveSummaryTemplate(current)))) {
          draft.value = null;
        }
      }
    }
  };
};

export type SummaryTemplatesModel = ReturnType<typeof useSummaryTemplates>;
