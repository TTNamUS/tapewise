import type { JSX } from 'preact';
import { useAskLibrary } from '../hooks/useAskLibrary.hook';
import { AskView } from '../ui/Ask.view';

export const AskContainer = (): JSX.Element => <AskView model={useAskLibrary()} />;
