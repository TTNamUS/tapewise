import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type {
  AskAnswer,
  AskDelta,
  AskScope,
  ConversationDetail,
  ConversationInfo
} from '../../types/desktop';

export interface AskRequest {
  /** Used to match streamed `ask-delta` events to the answer being written. */
  requestId: string;
  conversationId: string;
  question: string;
}

export const listAskConversations = () => invoke<ConversationInfo[]>('list_ask_conversations');

export const getAskConversation = (id: string) =>
  invoke<ConversationDetail>('get_ask_conversation', { id });

export const createAskConversation = (scope: AskScope) =>
  invoke<ConversationInfo>('create_ask_conversation', { scope });

export const setAskScope = (id: string, scope: AskScope) =>
  invoke<ConversationInfo>('set_ask_scope', { id, scope });

export const deleteAskConversation = (id: string) =>
  invoke<void>('delete_ask_conversation', { id });

/** Asks inside a conversation; the question and the answer are saved by the backend. */
export const askQuestion = (input: AskRequest) => invoke<AskAnswer>('ask_question', { input });

/** Streams the answer text as it arrives; resolves with the function that stops listening. */
export const listenAskDeltas = (handler: (delta: AskDelta) => void) =>
  listen<AskDelta>('ask-delta', (event) => handler(event.payload));
