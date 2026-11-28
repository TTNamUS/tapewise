import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { AskAnswer, AskDelta, AskTurn } from '../../types/desktop';

export interface AskRequest {
  requestId: string;
  /** `null` asks across the whole library. */
  recordingId: string | null;
  question: string;
  history: AskTurn[];
}

export const askQuestion = (input: AskRequest) => invoke<AskAnswer>('ask_question', { input });

/** Streams the answer text as it arrives; resolves with the function that stops listening. */
export const listenAskDeltas = (handler: (delta: AskDelta) => void) =>
  listen<AskDelta>('ask-delta', (event) => handler(event.payload));
