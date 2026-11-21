import { clsx } from 'clsx';
import type { JSX } from 'preact';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';

interface TalkTimeBarProps {
  detail: RecordingDetailModel;
}

export const TalkTimeBar = ({ detail }: TalkTimeBarProps): JSX.Element | null => {
  const shares = detail.data.talkTime;

  if (shares.length < 2) {
    return null;
  }

  return (
    <section aria-label='Talk time' class='flex flex-col gap-2'>
      <div class='flex h-2 w-full gap-0.5 overflow-hidden rounded-full'>
        {shares.map((share) => (
          <span
            class={clsx('h-full', share.colorClass)}
            key={share.speaker}
            style={{ width: `${share.percent}%` }}
            title={`${share.speaker}: ${share.percentLabel}`}
          />
        ))}
      </div>
      <ul class='flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2'>
        {shares.map((share) => (
          <li class='flex items-center gap-1.5' key={share.speaker}>
            <span class={clsx('h-2 w-2 rounded-full', share.colorClass)} />
            {share.speaker}
            <span class='font-mono text-ink-3 tabular-nums'>
              {share.percentLabel} · {share.durationLabel}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
