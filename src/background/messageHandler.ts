import type {
  Message,
  MessageResponse,
  QuarantineState,
  BlockedUploadItem,
} from '@/shared/types';
import type { ExtensionSettings } from '@/shared/types/settings';
import { getSettings, updateSettings } from '@/shared/storage';
import {
  getState,
  releaseItem,
  blockItem,
  clearHistory,
  onStateChange,
  showNotification,
} from './quarantineManager';
import { getHandler } from './handlers';
import { createContentAnalyzer } from './contentAnalysis';
import { generateId } from '@/shared/messaging';

const connectedPorts: chrome.runtime.Port[] = [];
const handler = getHandler();

let blockedUploads: BlockedUploadItem[] = [];
let contentAnalyzer = createContentAnalyzer([]);

async function initializeContentAnalyzer(): Promise<void> {
  const settings = await getSettings();
  contentAnalyzer = createContentAnalyzer(settings.uploadPatterns);
}

initializeContentAnalyzer();

export function registerMessageListeners(): void {
  chrome.runtime.onMessage.addListener(handleMessage);
  chrome.runtime.onConnect.addListener(handleConnect);
}

function handleMessage(
  message: Message,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response: MessageResponse) => void
): boolean {
  handleMessageAsync(message)
    .then(sendResponse)
    .catch((error) => {
      sendResponse({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    });

  return true;
}

async function handleMessageAsync(message: Message): Promise<MessageResponse> {
  switch (message.type) {
    case 'GET_QUARANTINE_STATE': {
      const state = await getState();
      return { success: true, data: state };
    }

    case 'GET_SETTINGS': {
      const settings = await getSettings();
      return { success: true, data: settings };
    }

    case 'UPDATE_SETTINGS': {
      const updated = await updateSettings(message.settings);
      broadcastToConnectedPorts({
        type: 'SETTINGS_CHANGED',
        settings: updated,
      });
      return { success: true, data: updated };
    }

    case 'RELEASE_ITEM': {
      await handler.releaseDownload(message.itemId);
      const released = await releaseItem(message.itemId);
      return { success: released };
    }

    case 'BLOCK_ITEM': {
      await handler.cancelDownload(message.itemId);
      const blocked = await blockItem(message.itemId);
      return { success: blocked };
    }

    case 'CLEAR_HISTORY': {
      await clearHistory();
      return { success: true };
    }

    case 'ANALYZE_FILE_UPLOAD': {
      const settings = await getSettings();

      if (!settings.uploadBlockingEnabled) {
        return { success: true, data: { blocked: false, matches: [] } };
      }

      if (message.size > settings.maxUploadScanSizeBytes) {
        return { success: true, data: { blocked: false, matches: [] } };
      }

      contentAnalyzer.updatePatterns(settings.uploadPatterns);
      const result = contentAnalyzer.analyzeSync(message.content, message.filename);

      if (result.blocked) {
        const blockedItem: BlockedUploadItem = {
          id: generateId(),
          url: message.url,
          filename: message.filename,
          fileSize: message.size,
          timestamp: Date.now(),
          matches: result.matches,
          blockedReason: result.matches[0]?.description || 'Content matched blocking pattern',
          source: message.source,
        };

        blockedUploads.unshift(blockedItem);
        if (blockedUploads.length > 100) {
          blockedUploads = blockedUploads.slice(0, 100);
        }

        broadcastToConnectedPorts({
          type: 'BLOCKED_UPLOADS_CHANGED',
          uploads: blockedUploads,
        });

        showNotification(
          'Upload Blocked',
          `File "${message.filename}" was blocked: ${blockedItem.blockedReason}`
        );
      }

      return { success: true, data: result };
    }

    case 'GET_BLOCKED_UPLOADS': {
      return { success: true, data: blockedUploads };
    }

    default:
      return { success: false, error: 'Unknown message type' };
  }
}

function handleConnect(port: chrome.runtime.Port): void {
  connectedPorts.push(port);

  port.onDisconnect.addListener(() => {
    const index = connectedPorts.indexOf(port);
    if (index !== -1) {
      connectedPorts.splice(index, 1);
    }
  });

  getState().then((state) => {
    port.postMessage({ type: 'QUARANTINE_STATE_CHANGED', state });
  });
}

function broadcastToConnectedPorts(message: Message): void {
  connectedPorts.forEach((port) => {
    try {
      port.postMessage(message);
    } catch {
      // Port may be disconnected
    }
  });
}

onStateChange((state: QuarantineState) => {
  broadcastToConnectedPorts({
    type: 'QUARANTINE_STATE_CHANGED',
    state,
  });
});
