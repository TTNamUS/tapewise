import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import {
  saveFolder,
  setRecordingFolder,
  setRecordingTags
} from '../../../services/desktop/organization.service';
import { organizationStore } from '../../../stores/organization.store';
import { filingOf } from '../../organization/hooks/organization.helpers';
import { useOrganization } from '../../organization/hooks/useOrganization.hook';

type SubmitEvent = JSX.TargetedEvent<HTMLFormElement>;
type InputEvent = JSX.TargetedEvent<HTMLInputElement>;

export const useRecordingOrganize = (recordingId: string) => {
  const organization = useOrganization();
  const tagDraft = useSignal('');
  const folderDraft = useSignal<string | null>(null);
  const filing = filingOf(organization.data, recordingId);

  const moveTo = (folderId: string | null) => {
    void organization.run(() => setRecordingFolder(recordingId, folderId));
  };

  return {
    data: {
      folderLabel: filing.folderName ?? 'No folder',
      folderItems: [
        ...(filing.folderId === null ? [] : [{ label: 'No folder', onSelect: () => moveTo(null) }]),
        ...organization.data.folders
          .filter((folder) => folder.id !== filing.folderId)
          .map((folder) => ({ label: folder.name, onSelect: () => moveTo(folder.id) })),
        {
          label: 'New folder…',
          onSelect: () => {
            folderDraft.value = '';
          }
        }
      ],
      folderDraft: folderDraft.value,
      tags: filing.tags.map((tag) => ({
        tag,
        onRemove: () => {
          void organization.run(() =>
            setRecordingTags(
              recordingId,
              filing.tags.filter((item) => item !== tag)
            )
          );
        }
      })),
      tagDraft: tagDraft.value,
      error: organization.error
    },
    status: { busy: organization.busy },
    actions: {
      onTagInput: (event: InputEvent) => {
        tagDraft.value = event.currentTarget.value;
      },
      onTagSubmit: async (event: SubmitEvent) => {
        event.preventDefault();

        if (tagDraft.value.trim() === '') {
          return;
        }

        const next = [...filing.tags, tagDraft.value];

        if (await organization.run(() => setRecordingTags(recordingId, next))) {
          tagDraft.value = '';
        }
      },
      onFolderInput: (event: InputEvent) => {
        folderDraft.value = event.currentTarget.value;
      },
      onFolderKeyDown: (event: JSX.TargetedKeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape') {
          folderDraft.value = null;
        }
      },
      onFolderSubmit: async (event: SubmitEvent) => {
        event.preventDefault();

        const name = (folderDraft.value ?? '').trim();

        if (name === '') {
          return;
        }

        const created = await organization.run(() =>
          saveFolder({ id: null, name, defaultTemplateId: '' })
        );
        const folder = organizationStore.data.value.folders.find(
          (item) => item.name.toLowerCase() === name.toLowerCase()
        );

        if (created && folder !== undefined) {
          await organization.run(() => setRecordingFolder(recordingId, folder.id));
          folderDraft.value = null;
        }
      },
      onCancelFolder: () => {
        folderDraft.value = null;
      }
    }
  };
};

export type RecordingOrganizeModel = ReturnType<typeof useRecordingOrganize>;
