import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Markdown } from '../../shared/ui/Markdown.view';
import { SectionTitle } from '../../shared/ui/SectionTitle.view';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';

interface ExtraSummaryBodyProps {
  detail: RecordingDetailModel;
}

export const ExtraSummaryBody = ({ detail }: ExtraSummaryBodyProps): JSX.Element | null => {
  const { actions, data } = detail.summaries;
  const busy = data.generatingName !== null;

  if (data.activeBlocks === null) {
    return null;
  }

  return (
    <section class='flex flex-col gap-4'>
      <div class='flex items-center justify-between gap-3'>
        <div class='min-w-0 flex-1 truncate'>
          <SectionTitle>{data.activeName}</SectionTitle>
        </div>
        <div class='flex shrink-0 items-center gap-1'>
          <Button onClick={actions.onCopy} size='sm' variant='ghost'>
            Copy
          </Button>
          <Button disabled={busy} onClick={actions.onRewrite} size='sm' variant='ghost'>
            Rewrite
          </Button>
          <Button disabled={busy} onClick={actions.onDelete} size='sm' variant='ghost'>
            Delete
          </Button>
        </div>
      </div>
      <Markdown blocks={data.activeBlocks} onSeek={detail.actions.onSeekTimestamp} />
    </section>
  );
};
