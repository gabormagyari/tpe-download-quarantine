import { getSettings, updateQuarantineItem } from '@/shared/storage';
import {
  extractFileExtension,
  evaluateDownload,
} from './evaluationEngine';
import {
  createQuarantineItem,
  releaseItem,
  blockItem,
  showNotification,
} from './quarantineManager';

const downloadIdToQuarantineId = new Map<number, string>();

export function registerDownloadsListeners(): void {
  chrome.downloads.onCreated.addListener(handleDownloadCreated);
  chrome.downloads.onChanged.addListener(handleDownloadChanged);
}

async function handleDownloadCreated(
  downloadItem: chrome.downloads.DownloadItem
): Promise<void> {
  const settings = await getSettings();

  if (!settings.enabled) {
    return;
  }

  const filename = downloadItem.filename || extractFilenameFromUrl(downloadItem.url);
  const extension = extractFileExtension(filename);

  const quarantineItem = await createQuarantineItem({
    url: downloadItem.url,
    filename: filename || 'unknown',
    fileExtension: extension,
    mimeType: downloadItem.mime || 'unknown',
    downloadId: downloadItem.id,
  });

  downloadIdToQuarantineId.set(downloadItem.id, quarantineItem.id);

  chrome.downloads.pause(downloadItem.id);

  const evaluation = evaluateDownload(quarantineItem, settings);

  if (!evaluation.allowed) {
    chrome.downloads.cancel(downloadItem.id);
    await blockItem(quarantineItem.id, evaluation.reason);
    showNotification(
      'Download Blocked',
      `"${filename || 'File'}" was blocked: ${evaluation.reason}`
    );
  } else if (settings.autoReleaseUnblockedTypes) {
    chrome.downloads.resume(downloadItem.id);
    await releaseItem(quarantineItem.id);
    downloadIdToQuarantineId.delete(downloadItem.id);
  }
}

function handleDownloadChanged(
  delta: chrome.downloads.DownloadDelta
): void {
  if (delta.state?.current === 'complete' || delta.state?.current === 'interrupted') {
    downloadIdToQuarantineId.delete(delta.id);
  }

  if (delta.filename?.current) {
    const quarantineId = downloadIdToQuarantineId.get(delta.id);
    if (quarantineId) {
      updateQuarantineFilename(quarantineId, delta.filename.current);
    }
  }
}

async function updateQuarantineFilename(
  quarantineId: string,
  fullPath: string
): Promise<void> {
  const filename = fullPath.split(/[/\\]/).pop() || fullPath;
  const extension = extractFileExtension(filename);
  await updateQuarantineItem(quarantineId, { filename, fileExtension: extension });
}

function extractFilenameFromUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname;
    const segments = pathname.split('/');
    const filename = segments[segments.length - 1];
    return filename ? decodeURIComponent(filename) : 'unknown';
  } catch {
    return 'unknown';
  }
}

export async function releaseDownload(quarantineId: string): Promise<boolean> {
  for (const [downloadId, qId] of downloadIdToQuarantineId.entries()) {
    if (qId === quarantineId) {
      try {
        await chrome.downloads.resume(downloadId);
        downloadIdToQuarantineId.delete(downloadId);
        return true;
      } catch (error) {
        console.error('Failed to resume download:', error);
        return false;
      }
    }
  }
  return false;
}

export async function cancelDownload(quarantineId: string): Promise<boolean> {
  for (const [downloadId, qId] of downloadIdToQuarantineId.entries()) {
    if (qId === quarantineId) {
      try {
        await chrome.downloads.cancel(downloadId);
        downloadIdToQuarantineId.delete(downloadId);
        return true;
      } catch (error) {
        console.error('Failed to cancel download:', error);
        return false;
      }
    }
  }
  return false;
}

export function getDownloadIdForQuarantine(quarantineId: string): number | undefined {
  for (const [downloadId, qId] of downloadIdToQuarantineId.entries()) {
    if (qId === quarantineId) {
      return downloadId;
    }
  }
  return undefined;
}
