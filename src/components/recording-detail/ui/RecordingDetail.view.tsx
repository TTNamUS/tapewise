import { IconAlertTriangle, IconArrowLeft } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { AskThread } from '../../ask/ui/AskThread.view';
import { AskToolbar } from '../../ask/ui/AskToolbar.view';
import { Button } from '../../shared/ui/Button.view';
import { Card } from '../../shared/ui/Card.view';
import { ConfirmDeleteDialog } from '../../shared/ui/ConfirmDeleteDialog.view';
import { Menu } from '../../shared/ui/Menu.view';
import { Tabs } from '../../shared/ui/Tabs.view';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';
import { AudioPlayer } from './AudioPlayer.view';
import { FilesPanel } from './FilesPanel.view';
import { HighlightsPanel } from './HighlightsPanel.view';
import { PipelinePanel } from './PipelinePanel.view';
import { RecordingHeader } from './RecordingHeader.view';
import { RecordingOrganize } from './RecordingOrganize.view';
import { SpeakerChips } from './SpeakerChips.view';
import { SpeakersPanel } from './SpeakersPanel.view';
import { SummaryView } from './SummaryView.view';
import { TalkTimeBar } from './TalkTimeBar.view';
import { TranscriptView } from './TranscriptView.view';

interface RecordingDetailViewProps {
  detail: RecordingDetailModel;
}

const TAB_ITEMS = [
  { value: 'transcript', label: 'Transcript' },
  { value: 'summary', label: 'Summary' },
  { value: 'chat', label: 'Chat' }
];

const modeItems = (hasCleaned: boolean) => [
  { value: 'speaker', label: 'Speakers' },
  ...(hasCleaned ? [{ value: 'cleaned', label: 'Cleaned' }] : []),
  { value: 'raw', label: 'Raw' }
];

export const RecordingDetailView = ({ detail }: RecordingDetailViewProps): JSX.Element => (
  <div class='mx-auto flex w-full max-w-5xl flex-col gap-6 px-8 py-8'>
    <button
      class='focus-ring inline-flex w-fit items-center gap-1.5 rounded-md text-ink-2 text-sm hover:text-ink'
      onClick={detail.actions.onBack}
      type='button'
    >
      <IconArrowLeft aria-hidden='true' size={14} stroke={1.75} />
      Library
    </button>

    {detail.data.recording === null ? (
      <p class='py-16 text-center text-ink-2'>This recording no longer exists.</p>
    ) : (
      <>
        <RecordingHeader detail={detail} title={detail.data.recording.title} />
        <RecordingOrganize detail={detail} />
        <SpeakerChips detail={detail} />
        <TalkTimeBar detail={detail} />

        {detail.data.recording.captureErrors.map((error) => (
          <p
            class='flex items-center gap-2 rounded-lg bg-amber-soft px-3 py-2 text-[13px]'
            key={`${error.source}-${error.message}`}
          >
            <IconAlertTriangle aria-hidden='true' className='shrink-0' size={16} stroke={1.75} />
            {error.source === 'system' ? 'System audio' : 'Microphone'} not captured:{' '}
            {error.message}
          </p>
        ))}

        <div class='grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] items-start gap-8'>
          <Card class='sticky top-6 flex flex-col gap-6 p-5'>
            <AudioPlayer detail={detail} />
            <PipelinePanel detail={detail} />
            <SpeakersPanel detail={detail} />
            <HighlightsPanel detail={detail} />
            <FilesPanel detail={detail} />
          </Card>

          <div class='flex min-w-0 flex-col gap-5'>
            <div class='flex flex-wrap items-center justify-between gap-3'>
              <Tabs
                items={TAB_ITEMS}
                onValueChange={detail.actions.onTab}
                value={detail.data.tab}
              />
              {detail.data.tab === 'transcript' ? (
                <div class='flex items-center gap-3'>
                  {detail.data.exportNotice === null ? null : (
                    <span
                      class={
                        detail.data.exportNotice.ok
                          ? 'text-[13px] text-moss'
                          : 'text-[13px] text-ember'
                      }
                      role='status'
                    >
                      {detail.data.exportNotice.text}
                    </span>
                  )}
                  <Button
                    disabled={detail.data.cleaning || !detail.data.aiConfigured}
                    onClick={detail.actions.onCleanup}
                    size='sm'
                    title={
                      detail.data.aiConfigured
                        ? 'Fix punctuation and recognition mistakes with your AI provider'
                        : 'Set an AI provider in Settings > AI first'
                    }
                    variant='outline'
                  >
                    {detail.data.cleaning
                      ? 'Cleaning…'
                      : detail.data.hasCleaned
                        ? 'Re-clean'
                        : 'Clean up'}
                  </Button>
                  <Menu
                    ariaLabel='Export transcript'
                    items={detail.data.exportItems}
                    label='Export'
                  />
                  <Tabs
                    items={modeItems(detail.data.hasCleaned)}
                    onValueChange={detail.actions.onMode}
                    value={detail.data.mode}
                  />
                </div>
              ) : null}
            </div>
            {detail.status.contentError === null ? null : (
              <p class='text-ember text-sm'>{detail.status.contentError}</p>
            )}
            {detail.data.tab === 'transcript' ? <TranscriptView detail={detail} /> : null}
            {detail.data.tab === 'summary' ? <SummaryView detail={detail} /> : null}
            {detail.data.tab === 'chat' ? (
              <div class='flex flex-col gap-5'>
                <AskToolbar ask={detail.ask} />
                <AskThread ask={detail.ask} placeholder='Ask about this recording…' />
              </div>
            ) : null}
          </div>
        </div>
      </>
    )}

    <ConfirmDeleteDialog
      onCancel={detail.actions.onCancelDelete}
      onConfirm={detail.actions.onConfirmDelete}
      title={detail.data.deleteTitle}
    />
  </div>
);
