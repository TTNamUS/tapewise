import { IconPlus } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Menu } from '../../shared/ui/Menu.view';
import { Spinner } from '../../shared/ui/Spinner.view';
import { Tabs } from '../../shared/ui/Tabs.view';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';

interface SummarySwitcherProps {
  detail: RecordingDetailModel;
}

export const SummarySwitcher = ({ detail }: SummarySwitcherProps): JSX.Element | null => {
  const { actions, data } = detail.summaries;

  if (!data.available) {
    return null;
  }

  return (
    <div class='flex flex-col gap-3'>
      <div class='flex flex-wrap items-center gap-2'>
        {data.tabs.length > 1 ? (
          <Tabs
            items={data.tabs}
            onValueChange={actions.onSelect}
            value={data.activeKey}
            variant='segment'
          />
        ) : null}
        <Menu
          ariaLabel='Add another summary'
          icon={<IconPlus aria-hidden='true' size={15} stroke={1.75} />}
          items={data.addItems}
          label='Add summary'
        />
        {data.generatingName === null ? null : (
          <span class='flex min-w-0 items-center gap-2 text-[13px] text-ink-2'>
            <Spinner size={14} />
            Writing “{data.generatingName}”… this can take a minute
          </span>
        )}
      </div>
      {data.error === null ? null : <p class='text-[13px] text-rec'>{data.error}</p>}
    </div>
  );
};
