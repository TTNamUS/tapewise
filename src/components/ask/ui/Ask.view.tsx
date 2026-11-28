import type { JSX } from 'preact';
import type { AskLibraryModel } from '../hooks/useAskLibrary.hook';
import { AskComposer } from './AskComposer.view';
import { AskMessages } from './AskMessages.view';
import { AskScopeDialog } from './AskScopeDialog.view';
import { AskToolbar } from './AskToolbar.view';
import { ConversationList } from './ConversationList.view';

interface AskViewProps {
  model: AskLibraryModel;
}

export const AskView = ({ model }: AskViewProps): JSX.Element => (
  <div class='flex h-full min-h-0'>
    <aside class='scroll-pane flex w-[260px] shrink-0 flex-col gap-3 border-line border-r p-3'>
      <ConversationList ask={model.ask} />
    </aside>
    <section class='flex min-w-0 flex-1 flex-col'>
      <header class='flex shrink-0 flex-col gap-1 border-line border-b px-6 py-3'>
        <h1 class='font-semibold text-[15px] tracking-tight'>Ask your library</h1>
        <p class='text-[12px] text-ink-3'>
          Answers come from your transcripts and summaries, with moments you can open. Chats are
          saved on this computer.
        </p>
      </header>
      <div class='scroll-pane min-h-0 flex-1'>
        <div class='mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-5'>
          <AskToolbar ask={model.ask} picker={model.picker} />
          <AskMessages ask={model.ask} />
        </div>
      </div>
      <div class='shrink-0 border-line border-t bg-canvas px-6 py-3'>
        <div class='mx-auto w-full max-w-3xl'>
          <AskComposer ask={model.ask} placeholder='Ask about the recordings you selected…' />
        </div>
      </div>
    </section>
    <AskScopeDialog picker={model.picker} />
  </div>
);
