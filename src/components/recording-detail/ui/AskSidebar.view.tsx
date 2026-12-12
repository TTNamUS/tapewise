import { IconSparkles, IconX } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { AskComposer } from '../../ask/ui/AskComposer.view';
import { AskMessages } from '../../ask/ui/AskMessages.view';
import { AskToolbar } from '../../ask/ui/AskToolbar.view';
import { Button } from '../../shared/ui/Button.view';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';

interface AskSidebarProps {
  detail: RecordingDetailModel;
}

export const AskSidebar = ({ detail }: AskSidebarProps): JSX.Element => (
  <aside
    aria-label='Ask about this recording'
    class='flex h-full w-[clamp(300px,36%,420px)] shrink-0 flex-col border-line border-l bg-canvas'
  >
    <header class='flex shrink-0 items-center justify-between gap-2 border-line border-b px-4 py-2'>
      <h2 class='flex items-center gap-2 font-semibold text-sm'>
        <IconSparkles aria-hidden='true' className='text-accent' size={15} stroke={1.75} />
        Ask
      </h2>
      <Button
        aria-label='Close Ask'
        onClick={detail.actions.onToggleAsk}
        size='iconSm'
        title='Close Ask'
        variant='ghost'
      >
        <IconX aria-hidden='true' size={15} stroke={1.75} />
      </Button>
    </header>
    <div class='scroll-pane flex min-h-0 flex-1 flex-col gap-4 px-4 py-3'>
      <AskToolbar ask={detail.ask} />
      <AskMessages ask={detail.ask} />
    </div>
    <div class='shrink-0 border-line border-t px-4 py-3'>
      <AskComposer ask={detail.ask} placeholder='Ask about this recording…' />
    </div>
  </aside>
);
