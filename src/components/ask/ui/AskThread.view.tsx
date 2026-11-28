import type { JSX } from 'preact';
import type { AskModel } from '../hooks/useAsk.hook';
import { AskComposer } from './AskComposer.view';
import { AskMessages } from './AskMessages.view';

interface AskThreadProps {
  ask: AskModel;
  placeholder: string;
}

export const AskThread = ({ ask, placeholder }: AskThreadProps): JSX.Element => (
  <div class='flex flex-col gap-5'>
    <AskMessages ask={ask} />
    <AskComposer ask={ask} placeholder={placeholder} />
  </div>
);
