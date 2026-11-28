import { type Signal, signal } from '@preact/signals';

export interface PendingSeek {
  recordingId: string;
  seconds: number;
}

interface SeekStore {
  pending: Signal<PendingSeek | null>;
}

export const seekStore: SeekStore = {
  pending: signal<PendingSeek | null>(null)
};
