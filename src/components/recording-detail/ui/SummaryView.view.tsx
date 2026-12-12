import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Card } from '../../shared/ui/Card.view';
import { Markdown } from '../../shared/ui/Markdown.view';
import { SectionTitle } from '../../shared/ui/SectionTitle.view';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';
import { ExtraSummaryBody } from './ExtraSummaryBody.view';
import { SummarySwitcher } from './SummarySwitcher.view';

interface SummaryViewProps {
  detail: RecordingDetailModel;
}

const FollowupEmail = ({ detail }: SummaryViewProps): JSX.Element => {
  const { aiConfigured, followup } = detail.data;

  return (
    <section class='flex flex-col gap-3'>
      <div class='flex items-center justify-between gap-3'>
        <SectionTitle>Follow-up email</SectionTitle>
        <Button
          disabled={followup.loading || !aiConfigured}
          onClick={detail.actions.onDraftFollowup}
          size='sm'
          title={aiConfigured ? undefined : 'Set an AI provider in Settings > AI first'}
          variant='outline'
        >
          {followup.loading ? 'Drafting…' : followup.text === null ? 'Draft email' : 'Redraft'}
        </Button>
      </div>
      {followup.error === null ? null : <p class='text-[13px] text-rec'>{followup.error}</p>}
      {followup.text === null ? null : (
        <Card class='flex flex-col gap-3 p-4'>
          <p class='select-text whitespace-pre-wrap text-[14px] leading-relaxed'>{followup.text}</p>
          <div class='flex items-center gap-2'>
            <Button onClick={detail.actions.onCopyFollowup} size='sm' variant='primary'>
              Copy email
            </Button>
          </div>
        </Card>
      )}
    </section>
  );
};

const Highlights = ({ detail }: SummaryViewProps): JSX.Element | null => {
  const { summaryHighlights } = detail.data;

  if (summaryHighlights.length === 0) {
    return null;
  }

  return (
    <div class='flex flex-col gap-4'>
      {summaryHighlights.map((highlight) => (
        <Card class='flex flex-col gap-3 p-5' key={highlight.key}>
          <div class='flex items-center justify-between gap-3'>
            <SectionTitle>{highlight.title}</SectionTitle>
            <Button onClick={highlight.onCopy} size='sm' variant='ghost'>
              Copy
            </Button>
          </div>
          <Markdown blocks={highlight.blocks} onSeek={detail.actions.onSeekTimestamp} />
        </Card>
      ))}
    </div>
  );
};

const MainSummary = ({ detail }: SummaryViewProps): JSX.Element => {
  if (detail.data.summaryBlocks !== null) {
    return (
      <div class='flex flex-col gap-8'>
        <Markdown blocks={detail.data.summaryBlocks} onSeek={detail.actions.onSeekTimestamp} />
        <Highlights detail={detail} />
        <FollowupEmail detail={detail} />
      </div>
    );
  }

  if (!detail.data.summaryEnabled) {
    return (
      <div class='flex flex-col items-start gap-3'>
        <p class='text-ink-2'>Summaries are turned off. Add an AI provider to generate them.</p>
        <Button onClick={detail.actions.onOpenAiSettings} size='sm' variant='outline'>
          Open AI settings
        </Button>
      </div>
    );
  }

  return <p class='text-ink-2'>No summary yet.</p>;
};

export const SummaryView = ({ detail }: SummaryViewProps): JSX.Element => (
  <div class='flex flex-col gap-6'>
    <SummarySwitcher detail={detail} />
    {detail.summaries.data.isMain ? (
      <MainSummary detail={detail} />
    ) : (
      <ExtraSummaryBody detail={detail} />
    )}
  </div>
);
