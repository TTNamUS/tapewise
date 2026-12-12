import {
  IconLayoutSidebarLeftCollapse,
  IconMicrophone,
  IconSearch,
  IconUpload
} from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { ConfirmDeleteDialog } from '../../shared/ui/ConfirmDeleteDialog.view';
import { Input } from '../../shared/ui/Input.view';
import { Kbd } from '../../shared/ui/Kbd.view';
import { SectionTitle } from '../../shared/ui/SectionTitle.view';
import type { LibraryModel } from '../hooks/useLibrary.hook';
import { LibraryFilters } from './LibraryFilters.view';
import { NowProcessingCard } from './NowProcessingCard.view';
import { RecordingRow } from './RecordingRow.view';
import { TranscriptMatchRow } from './TranscriptMatchRow.view';

interface LibraryViewProps {
  library: LibraryModel;
}

export const LibraryView = ({ library }: LibraryViewProps): JSX.Element => (
  <aside class='flex h-full w-[320px] shrink-0 flex-col border-line border-r bg-canvas'>
    <header class='flex flex-col gap-3 p-3 pb-2'>
      <div class='flex items-center justify-between gap-2 px-1'>
        <div class='flex items-baseline gap-2'>
          <h1 class='font-semibold text-[15px] tracking-tight'>Library</h1>
          <span class='font-mono text-[12px] text-ink-3 tabular-nums'>{library.data.count}</span>
        </div>
        <div class='flex items-center gap-1'>
          <Button
            aria-label='Import an audio or video file'
            disabled={library.status.importing}
            onClick={library.actions.onImport}
            size='sm'
            title='Import an audio or video file'
            variant='ghost'
          >
            <IconUpload aria-hidden='true' size={15} stroke={1.75} />
            {library.status.importing ? 'Importing…' : 'Import'}
          </Button>
          <Button
            aria-label='Hide the library'
            onClick={library.actions.onCollapse}
            size='iconSm'
            title={`Hide the library (${library.status.toggleHotkey})`}
            variant='ghost'
          >
            <IconLayoutSidebarLeftCollapse aria-hidden='true' size={16} stroke={1.75} />
          </Button>
        </div>
      </div>

      {library.status.isEmpty ? null : (
        <div class='relative flex items-center'>
          <IconSearch
            aria-hidden='true'
            className='pointer-events-none absolute left-3 text-ink-3'
            size={15}
            stroke={1.75}
          />
          <Input
            aria-label='Search recordings'
            class='h-8 w-full pl-9 text-[13px]'
            onInput={library.actions.onSearchInput}
            placeholder='Filter titles and transcripts'
            value={library.data.query}
          />
        </div>
      )}

      {library.status.isEmpty ? null : <LibraryFilters library={library} />}

      {library.data.importError === null ? null : (
        <p class='px-1 text-[13px] text-rec'>{library.data.importError}</p>
      )}
    </header>

    <div class='scroll-pane flex min-h-0 flex-1 flex-col gap-4 px-2 pb-4'>
      {library.data.nowProcessing === null ? null : (
        <NowProcessingCard processing={library.data.nowProcessing} />
      )}

      {library.status.isEmpty ? (
        <div class='rise flex flex-col items-center gap-3 px-4 py-12 text-center'>
          <div class='flex h-10 w-10 items-center justify-center rounded-full bg-canvas-3 text-ink-2'>
            <IconMicrophone aria-hidden='true' size={20} stroke={1.75} />
          </div>
          <div class='flex flex-col gap-1'>
            <h2 class='font-semibold text-[15px]'>Nothing recorded yet</h2>
            <p class='text-[13px] text-ink-2'>
              Recordings show up here, transcribed and summarized on this computer.
            </p>
          </div>
          <Button
            disabled={library.status.busy || library.status.isRecording}
            onClick={library.actions.onRecord}
            variant='primary'
          >
            <span class='h-2 w-2 rounded-full bg-on-accent' />
            Record now
          </Button>
          <p class='flex items-center gap-1.5 text-[12px] text-ink-3'>
            or press <Kbd>{library.status.hotkey}</Kbd>
          </p>
        </div>
      ) : null}

      {library.status.noResults ? (
        <p class='py-10 text-center text-[13px] text-ink-2'>No recordings match this filter.</p>
      ) : null}

      {library.data.transcriptMatches.length === 0 ? null : (
        <section class='flex flex-col gap-1'>
          <SectionTitle class='px-3 pb-1'>In transcripts</SectionTitle>
          {library.data.transcriptMatches.map((match) => (
            <TranscriptMatchRow key={match.recordingId} match={match} />
          ))}
        </section>
      )}

      {library.data.groups.map((group) => (
        <section class='flex flex-col gap-0.5' key={group.label}>
          <SectionTitle class='px-3 pb-1'>{group.label}</SectionTitle>
          {group.rows.map((row) => (
            <RecordingRow key={row.id} row={row} />
          ))}
        </section>
      ))}
    </div>

    <ConfirmDeleteDialog
      onCancel={library.actions.onCancelDelete}
      onConfirm={library.actions.onConfirmDelete}
      title={library.data.deleteTitle}
    />
  </aside>
);
