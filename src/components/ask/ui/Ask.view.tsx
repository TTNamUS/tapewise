import type { JSX } from 'preact';
import { PageHeader } from '../../shared/ui/PageHeader.view';
import type { AskModel } from '../hooks/useAsk.hook';
import { AskThread } from './AskThread.view';

interface AskViewProps {
  ask: AskModel;
}

export const AskView = ({ ask }: AskViewProps): JSX.Element => (
  <div class='mx-auto flex w-full max-w-3xl flex-col gap-8 px-8 py-8'>
    <PageHeader
      subtitle='Questions are answered from your transcripts and summaries, with moments you can open.'
      title='Ask your library'
    />
    <AskThread ask={ask} placeholder='Ask about anything you have recorded…' />
  </div>
);
