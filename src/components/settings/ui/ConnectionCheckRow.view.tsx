import { clsx } from 'clsx';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Spinner } from '../../shared/ui/Spinner.view';
import type { ConnectionCheckState } from '../hooks/useConnectionCheck.hook';

interface ConnectionCheckRowProps {
  disabled?: boolean;
  state: ConnectionCheckState;
}

export const ConnectionCheckRow = ({
  disabled = false,
  state
}: ConnectionCheckRowProps): JSX.Element => (
  <div class='flex items-center gap-3 py-4'>
    <Button disabled={disabled || state.checking} onClick={state.onCheck} variant='outline'>
      Check connection
    </Button>
    {state.checking ? <Spinner /> : null}
    {state.result === null ? null : (
      <span class={clsx('text-[13px]', state.result.ok ? 'text-moss' : 'text-ember')} role='status'>
        {state.result.message}
      </span>
    )}
  </div>
);
