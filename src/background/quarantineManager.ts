import type { QuarantineItem, QuarantineState } from '@/shared/types';
import {
  getQuarantineState,
  addQuarantineItem,
  updateQuarantineItem,
  removeQuarantineItem,
  addToBlockedHistory,
  clearBlockedHistory,
  initializeQuarantineState,
} from '@/shared/storage';
import { generateId } from '@/shared/messaging';
import { evaluateDownload, type EvaluationResult } from './evaluationEngine';
import { getSettings } from '@/shared/storage';

type StateChangeCallback = (state: QuarantineState) => void;

let stateChangeCallbacks: StateChangeCallback[] = [];

export function onStateChange(callback: StateChangeCallback): () => void {
  stateChangeCallbacks.push(callback);
  return () => {
    stateChangeCallbacks = stateChangeCallbacks.filter((cb) => cb !== callback);
  };
}

async function notifyStateChange(): Promise<void> {
  const state = await getQuarantineState();
  stateChangeCallbacks.forEach((callback) => callback(state));
}

export async function initialize(): Promise<void> {
  await initializeQuarantineState();
}

export async function createQuarantineItem(params: {
  url: string;
  filename: string;
  fileExtension: string;
  mimeType: string;
  tabId?: number;
  requestId?: string;
  downloadId?: number;
}): Promise<QuarantineItem> {
  const item: QuarantineItem = {
    id: generateId(),
    url: params.url,
    filename: params.filename,
    fileExtension: params.fileExtension,
    mimeType: params.mimeType,
    status: 'pending',
    timestamp: Date.now(),
    tabId: params.tabId,
    requestId: params.requestId,
    downloadId: params.downloadId,
  };

  await addQuarantineItem(item);
  await notifyStateChange();
  return item;
}

export async function evaluateItem(itemId: string): Promise<EvaluationResult> {
  await updateQuarantineItem(itemId, { status: 'evaluating' });
  await notifyStateChange();

  const state = await getQuarantineState();
  const item = state.items.find((i) => i.id === itemId);
  if (!item) {
    return { allowed: false, reason: 'Item not found' };
  }

  const settings = await getSettings();
  const result = evaluateDownload(item, settings);

  if (result.allowed && settings.autoReleaseUnblockedTypes) {
    await releaseItem(itemId);
  }

  return result;
}

export async function releaseItem(itemId: string): Promise<boolean> {
  const item = await updateQuarantineItem(itemId, { status: 'released' });
  if (!item) return false;

  await removeQuarantineItem(itemId);
  await notifyStateChange();
  return true;
}

export async function blockItem(itemId: string, reason?: string): Promise<boolean> {
  const item = await updateQuarantineItem(itemId, {
    status: 'blocked',
    blockedReason: reason,
  });
  if (!item) return false;

  await addToBlockedHistory(item);
  await removeQuarantineItem(itemId);
  await notifyStateChange();
  return true;
}

export async function getState(): Promise<QuarantineState> {
  return getQuarantineState();
}

export async function clearHistory(): Promise<void> {
  await clearBlockedHistory();
  await notifyStateChange();
}

export async function showNotification(
  title: string,
  message: string,
  type: 'basic' | 'image' | 'list' | 'progress' = 'basic'
): Promise<void> {
  const settings = await getSettings();
  if (!settings.notificationsEnabled) return;

  try {
    await chrome.notifications.create({
      type,
      iconUrl: chrome.runtime.getURL('public/icons/icon48.png'),
      title,
      message,
    });
  } catch (error) {
    console.error('Failed to show notification:', error);
  }
}
