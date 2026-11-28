import type { JSX } from 'preact';
import { Card } from '../../shared/ui/Card.view';
import { ProgressBar } from '../../shared/ui/ProgressBar.view';
import { Spinner } from '../../shared/ui/Spinner.view';
import { ToneDot } from '../../shared/ui/ToneDot.view';
import type { LibraryModel } from '../hooks/useLibrary.hook';

type Processing = NonNullable<LibraryModel['data']['nowProcessing']>;

interface NowProcessingCardProps {
  processing: Processing;
}

export const NowProcessingCard = ({ processing }: NowProcessingCardProps): JSX.Element => (
  <Card class='rise p-3'>
    <button
      class='focus-ring flex w-full flex-col gap-2 rounded-md text-left'
      onClick={processing.onOpen}
      type='button'
    >
      <span class='flex items-center gap-2'>
        <Spinner size={13} />
        <span class='min-w-0 flex-1 truncate font-medium text-[13px]'>{processing.title}</span>
        <span class='font-mono text-[12px] text-ink-2 tabular-nums'>{processing.progress}%</span>
      </span>
      <ProgressBar label='Processing progress' value={processing.progress} />
      <span class='truncate text-[12px] text-ink-3'>{processing.message}</span>
      <ul class='flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-3'>
        {processing.stages.map((stage) => (
          <li class='flex items-center gap-1.5' key={stage.id}>
            <ToneDot tone={stage.tone} />
            {stage.label}
          </li>
        ))}
      </ul>
    </button>
  </Card>
);
