import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import type { AskScope } from '../../../types/desktop';
import { formatDay, timestampMs } from '../../../utils/format';
import { useAppContext } from '../../app-shell/context/AppContext';
import { tagCounts } from '../../organization/hooks/organization.helpers';
import { useOrganization } from '../../organization/hooks/useOrganization.hook';
import { EVERYTHING, isEverything, scopeLabel, toggled, toggledTag } from './ask.helpers';

const MAX_LISTED = 100;

interface PickerInput {
  scope: AskScope;
  onApply: (scope: AskScope) => void | Promise<void>;
}

/** The dialog that chooses which recordings, folders and tags a chat draws on. */
export const useAskScopePicker = ({ onApply, scope }: PickerInput) => {
  const app = useAppContext();
  const organization = useOrganization();
  const open = useSignal(false);
  const draft = useSignal<AskScope>(scope);
  const query = useSignal('');
  const recordings = app.data.snapshot.value.recordings;
  const needle = query.value.trim().toLowerCase();
  const matching = recordings
    .filter((recording) => recording.status !== 'recording')
    .filter((recording) => needle === '' || recording.title.toLowerCase().includes(needle))
    .sort((left, right) => timestampMs(right.startedAt) - timestampMs(left.startedAt));

  const change = (next: Partial<AskScope>) => {
    draft.value = { ...draft.value, ...next };
  };

  return {
    data: {
      open: open.value,
      query: query.value,
      summary: scopeLabel(draft.value, { recordings, folders: organization.data.folders }),
      isEverything: isEverything(draft.value),
      folders: organization.data.folders.map((folder) => ({
        id: folder.id,
        name: folder.name,
        count: folder.recordingCount,
        checked: draft.value.folderIds.includes(folder.id),
        onToggle: () => change({ folderIds: toggled(draft.value.folderIds, folder.id) })
      })),
      tags: tagCounts(organization.data).map((item) => ({
        tag: item.tag,
        count: item.count,
        checked: draft.value.tags.some((tag) => tag.toLowerCase() === item.tag.toLowerCase()),
        onToggle: () => change({ tags: toggledTag(draft.value.tags, item.tag) })
      })),
      recordings: matching.slice(0, MAX_LISTED).map((recording) => ({
        id: recording.id,
        title: recording.title,
        dateLabel: formatDay(recording.startedAt),
        checked: draft.value.recordingIds.includes(recording.id),
        onToggle: () => change({ recordingIds: toggled(draft.value.recordingIds, recording.id) })
      })),
      hiddenCount: Math.max(0, matching.length - MAX_LISTED)
    },
    actions: {
      onOpen: () => {
        draft.value = scope;
        query.value = '';
        open.value = true;
      },
      onCancel: () => {
        open.value = false;
      },
      onQuery: (event: JSX.TargetedEvent<HTMLInputElement>) => {
        query.value = event.currentTarget.value;
      },
      onClear: () => {
        draft.value = EVERYTHING;
      },
      onApply: async () => {
        await onApply(draft.value);
        open.value = false;
      }
    }
  };
};

export type AskScopePickerModel = ReturnType<typeof useAskScopePicker>;
