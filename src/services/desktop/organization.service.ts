import { invoke } from '@tauri-apps/api/core';
import type { FolderInput, Organization } from '../../types/desktop';

export const listOrganization = () => invoke<Organization>('list_organization');

export const saveFolder = (input: FolderInput) => invoke<Organization>('save_folder', { input });

export const deleteFolder = (folderId: string) =>
  invoke<Organization>('delete_folder', { folderId });

export const setRecordingFolder = (recordingId: string, folderId: string | null) =>
  invoke<Organization>('set_recording_folder', { input: { recordingId, folderId } });

export const setRecordingTags = (recordingId: string, tags: string[]) =>
  invoke<Organization>('set_recording_tags', { input: { recordingId, tags } });
