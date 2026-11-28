import type { JSX } from 'preact';
import { PageHeader } from '../../shared/ui/PageHeader.view';
import type { AskLibraryModel } from '../hooks/useAskLibrary.hook';
import { AskScopeDialog } from './AskScopeDialog.view';
import { AskThread } from './AskThread.view';
import { AskToolbar } from './AskToolbar.view';
import { ConversationList } from './ConversationList.view';

interface AskViewProps {
  model: AskLibraryModel;
}

export const AskView = ({ model }: AskViewProps): JSX.Element => (
  <div class='mx-auto flex w-full max-w-5xl flex-col gap-8 px-8 py-8'>
    <PageHeader
      subtitle='Questions are answered from your transcripts and summaries, with moments you can open. Chats are saved on this computer.'
      title='Ask your library'
    />
    <div class='grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)] items-start gap-8'>
      <ConversationList ask={model.ask} />
      <div class='flex min-w-0 flex-col gap-5'>
        <AskToolbar ask={model.ask} picker={model.picker} />
        <AskThread ask={model.ask} placeholder='Ask about the recordings you selected…' />
      </div>
    </div>
    <AskScopeDialog picker={model.picker} />
  </div>
);
