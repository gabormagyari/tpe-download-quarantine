import type { QuarantineItem, QuarantineState } from '../types/quarantine';
import { STORAGE_KEYS, MAX_HISTORY_ITEMS } from '../constants';

const EMPTY_STATE: QuarantineState = {
  items: [],
  blockedHistory: [],
};

export async function getQuarantineState(): Promise<QuarantineState> {
  const [sessionResult, localResult] = await Promise.all([
    chrome.storage.session.get(STORAGE_KEYS.QUARANTINE_STATE),
    chrome.storage.local.get(STORAGE_KEYS.BLOCKED_HISTORY),
  ]);

  return {
    items: sessionResult[STORAGE_KEYS.QUARANTINE_STATE]?.items ?? [],
    blockedHistory: localResult[STORAGE_KEYS.BLOCKED_HISTORY] ?? [],
  };
}

export async function setQuarantineItems(items: QuarantineItem[]): Promise<void> {
  await chrome.storage.session.set({
    [STORAGE_KEYS.QUARANTINE_STATE]: { items },
  });
}

export async function addQuarantineItem(item: QuarantineItem): Promise<void> {
  const state = await getQuarantineState();
  state.items.push(item);
  await setQuarantineItems(state.items);
}

export async function updateQuarantineItem(
  id: string,
  updates: Partial<QuarantineItem>
): Promise<QuarantineItem | null> {
  const state = await getQuarantineState();
  const index = state.items.findIndex((item) => item.id === id);
  if (index === -1) return null;

  state.items[index] = { ...state.items[index], ...updates };
  await setQuarantineItems(state.items);
  return state.items[index];
}

export async function removeQuarantineItem(id: string): Promise<QuarantineItem | null> {
  const state = await getQuarantineState();
  const index = state.items.findIndex((item) => item.id === id);
  if (index === -1) return null;

  const [removed] = state.items.splice(index, 1);
  await setQuarantineItems(state.items);
  return removed;
}

export async function addToBlockedHistory(item: QuarantineItem): Promise<void> {
  const state = await getQuarantineState();
  const historyItem = { ...item, status: 'blocked' as const };
  state.blockedHistory.unshift(historyItem);

  if (state.blockedHistory.length > MAX_HISTORY_ITEMS) {
    state.blockedHistory = state.blockedHistory.slice(0, MAX_HISTORY_ITEMS);
  }

  await chrome.storage.local.set({
    [STORAGE_KEYS.BLOCKED_HISTORY]: state.blockedHistory,
  });
}

export async function clearBlockedHistory(): Promise<void> {
  await chrome.storage.local.set({
    [STORAGE_KEYS.BLOCKED_HISTORY]: [],
  });
}

export async function initializeQuarantineState(): Promise<QuarantineState> {
  await chrome.storage.session.set({
    [STORAGE_KEYS.QUARANTINE_STATE]: { items: [] },
  });
  return getQuarantineState();
}
