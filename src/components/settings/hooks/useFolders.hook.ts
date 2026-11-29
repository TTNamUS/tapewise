import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { deleteFolder, saveFolder } from '../../../services/desktop/organization.service';
import { listSummaryTemplates } from '../../../services/desktop/recording-content.service';
import type { SummaryTemplateInfo } from '../../../types/desktop';
import { useOrganization } from '../../organization/hooks/useOrganization.hook';

export interface FolderDraft {
  id: string | null;
  name: string;
  defaultTemplateId: string;
}

const NO_TEMPLATE_LABEL = 'Use the default template';

export const useFolders = () => {
  const organization = useOrganization();
  const templates = useSignal<SummaryTemplateInfo[]>([]);
  const draft = useSignal<FolderDraft | null>(null);

  useEffect(() => {
    listSummaryTemplates()
      .then((items) => {
        templates.value = items;
      })
      .catch(() => {
        templates.value = [];
      });
  }, []);

  const templateName = (id: string): string =>
    templates.value.find((template) => template.id === id)?.name ?? NO_TEMPLATE_LABEL;

  return {
    data: {
      folders: organization.data.folders.map((folder) => ({
        id: folder.id,
        name: folder.name,
        countLabel: `${folder.recordingCount} ${folder.recordingCount === 1 ? 'recording' : 'recordings'}`,
        templateLabel:
          folder.defaultTemplateId === '' ? null : templateName(folder.defaultTemplateId),
        onEdit: () => {
          draft.value = {
            id: folder.id,
            name: folder.name,
            defaultTemplateId: folder.defaultTemplateId
          };
        },
        onDelete: () => {
          const message = `Delete the folder "${folder.name}"? Its recordings stay in the library.`;

          if (window.confirm(message)) {
            void organization.run(() => deleteFolder(folder.id));
          }
        }
      })),
      draft: draft.value,
      templateOptions: [
        { value: '', label: NO_TEMPLATE_LABEL },
        ...templates.value.map((template) => ({ value: template.id, label: template.name }))
      ],
      error: organization.error
    },
    status: { busy: organization.busy },
    actions: {
      onNew: () => {
        draft.value = { id: null, name: '', defaultTemplateId: '' };
      },
      onCancel: () => {
        draft.value = null;
      },
      onName: (event: JSX.TargetedEvent<HTMLInputElement>) => {
        if (draft.value !== null) {
          draft.value = { ...draft.value, name: event.currentTarget.value };
        }
      },
      onTemplate: (value: string) => {
        if (draft.value !== null) {
          draft.value = { ...draft.value, defaultTemplateId: value };
        }
      },
      onSubmit: async (event: JSX.TargetedEvent<HTMLFormElement>) => {
        event.preventDefault();

        const current = draft.value;

        if (current !== null && (await organization.run(() => saveFolder(current)))) {
          draft.value = null;
        }
      }
    }
  };
};

export type FoldersModel = ReturnType<typeof useFolders>;
