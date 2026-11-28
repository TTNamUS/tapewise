import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Card } from '../../shared/ui/Card.view';
import { Input } from '../../shared/ui/Input.view';
import { SectionTitle } from '../../shared/ui/SectionTitle.view';
import { Select } from '../../shared/ui/Select.view';
import type { FoldersModel } from '../hooks/useFolders.hook';

interface SettingsFoldersProps {
  folders: FoldersModel;
}

export const SettingsFolders = ({ folders }: SettingsFoldersProps): JSX.Element => {
  const { actions, data, status } = folders;

  return (
    <section class='flex flex-col gap-3'>
      <div class='flex items-center justify-between gap-3'>
        <SectionTitle>Folders</SectionTitle>
        <Button disabled={data.draft !== null} onClick={actions.onNew} size='sm' variant='outline'>
          New folder
        </Button>
      </div>
      <Card class='px-5'>
        {data.folders.length === 0 ? (
          <p class='py-4 text-[13px] text-ink-2'>
            Group recordings into folders, and give a folder its own summary template. You can also
            create a folder from a recording page.
          </p>
        ) : (
          data.folders.map((folder) => (
            <div
              class='flex items-center justify-between gap-4 border-line border-b py-3 last:border-b-0'
              key={folder.id}
            >
              <div class='flex min-w-0 flex-col gap-0.5'>
                <span class='truncate font-medium text-sm'>{folder.name}</span>
                <span class='truncate text-[13px] text-ink-2'>
                  {folder.countLabel}
                  {folder.templateLabel === null ? '' : ` · summary: ${folder.templateLabel}`}
                </span>
              </div>
              <div class='flex shrink-0 items-center gap-1'>
                <Button onClick={folder.onEdit} size='sm' variant='ghost'>
                  Edit
                </Button>
                <Button disabled={status.busy} onClick={folder.onDelete} size='sm' variant='ghost'>
                  Delete
                </Button>
              </div>
            </div>
          ))
        )}
      </Card>
      {data.draft === null ? null : (
        <Card class='flex flex-col gap-3 p-5'>
          <form class='flex flex-col gap-3' onSubmit={actions.onSubmit}>
            <span class='font-medium text-sm'>Name</span>
            <Input
              aria-label='Folder name'
              autofocus
              onInput={actions.onName}
              placeholder='Clients'
              value={data.draft.name}
            />
            <span class='font-medium text-sm'>Summary template</span>
            <Select
              onValueChange={actions.onTemplate}
              options={data.templateOptions}
              value={data.draft.defaultTemplateId}
            />
            <div class='flex items-center gap-2'>
              <Button disabled={status.busy} type='submit' variant='primary'>
                {data.draft.id === null ? 'Create folder' : 'Save folder'}
              </Button>
              <Button onClick={actions.onCancel} variant='ghost'>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}
      {data.error === null ? null : <p class='text-[13px] text-ember'>{data.error}</p>}
    </section>
  );
};
