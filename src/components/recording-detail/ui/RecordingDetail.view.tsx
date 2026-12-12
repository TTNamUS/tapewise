import { IconAlertTriangle, IconSparkles } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Card } from '../../shared/ui/Card.view';
import { ConfirmDeleteDialog } from '../../shared/ui/ConfirmDeleteDialog.view';
import { Menu } from '../../shared/ui/Menu.view';
import { Tabs } from '../../shared/ui/Tabs.view';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';
import { AskSidebar } from './AskSidebar.view';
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
  { value: 'moments', label: 'Moments' },
  { value: 'details', label: 'Details' }
];

const modeItems = (hasCleaned: boolean) => [
  { value: 'speaker', label: 'Speakers' },
  ...(hasCleaned ? [{ value: 'cleaned', label: 'Cleaned' }] : []),
  { value: 'raw', label: 'Raw' }
];

export const RecordingDetailView = ({ detail }: RecordingDetailViewProps): JSX.Element => (
  <div class='flex h-full min-h-0 flex-col'>
    {detail.data.recording === null ? (
      <p class='py-16 text-center text-ink-2'>This recording no longer exists.</p>
    ) : (
      <>
        <div class='flex min-h-0 flex-1'>
          <div class='scroll-pane min-h-0 min-w-0 flex-1'>
            <div class='mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-5'>
              <RecordingHeader detail={detail} title={detail.data.recording.title} />
              <RecordingOrganize detail={detail} />

              {detail.data.recording.captureErrors.map((error) => (
                <p
                  class='flex items-center gap-2 rounded-lg bg-amber-soft px-3 py-2 text-[13px]'
                  key={`${error.source}-${error.message}`}
                >
                  <IconAlertTriangle
                    aria-hidden='true'
                    className='shrink-0'
                    size={16}
                    stroke={1.75}
                  />
                  {error.source === 'system' ? 'System audio' : 'Microphone'} not captured:{' '}
                  {error.message}
                </p>
              ))}

              <div class='flex flex-wrap items-center justify-between gap-3 border-line border-b'>
                <div class='flex items-center gap-3'>
                  <Button
                    aria-pressed={detail.data.askOpen}
                    onClick={detail.actions.onToggleAsk}
                    size='sm'
                    title='Ask questions about this recording next to the transcript or summary'
                    variant={detail.data.askOpen ? 'primary' : 'outline'}
                  >
                    <IconSparkles aria-hidden='true' size={14} stroke={1.75} />
                    Ask
                  </Button>
                  <Tabs
                    items={TAB_ITEMS}
                    onValueChange={detail.actions.onTab}
                    value={detail.data.tab}
                  />
                </div>
                {detail.data.tab === 'transcript' ? (
                  <div class='flex items-center gap-2 pb-1.5'>
                    {detail.data.exportNotice === null ? null : (
                      <span
                        class={
                          detail.data.exportNotice.ok
                            ? 'text-[13px] text-moss'
                            : 'text-[13px] text-rec'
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
                      variant='segment'
                    />
                  </div>
                ) : null}
              </div>

              {detail.status.contentError === null ? null : (
                <p class='text-rec text-sm'>{detail.status.contentError}</p>
              )}
              {detail.data.tab === 'transcript' ? <TranscriptView detail={detail} /> : null}
              {detail.data.tab === 'summary' ? <SummaryView detail={detail} /> : null}
              {detail.data.tab === 'moments' ? (
                <Card class='p-4'>
                  <HighlightsPanel detail={detail} />
                </Card>
              ) : null}
              {detail.data.tab === 'details' ? (
                <div class='flex flex-col gap-4'>
                  <SpeakerChips detail={detail} />
                  <TalkTimeBar detail={detail} />
                  <Card class='flex flex-col gap-6 p-4'>
                    <PipelinePanel detail={detail} />
                    <SpeakersPanel detail={detail} />
                    <FilesPanel detail={detail} />
                  </Card>
                </div>
              ) : null}
            </div>
          </div>
          {detail.data.askOpen ? <AskSidebar detail={detail} /> : null}
        </div>

        <div class='shrink-0 border-line border-t bg-canvas px-6 py-3'>
          <div class='mx-auto w-full max-w-3xl'>
            <AudioPlayer detail={detail} />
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
