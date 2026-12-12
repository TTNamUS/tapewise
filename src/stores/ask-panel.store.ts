import { type Signal, signal } from '@preact/signals';

interface AskPanelStore {
  /** The Ask sidebar of the recording page; it stays open while you move between recordings. */
  open: Signal<boolean>;
}

export const askPanelStore: AskPanelStore = {
  open: signal(false)
};
