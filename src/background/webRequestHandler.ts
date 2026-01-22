import type { QuarantineItem, BlockedUploadItem } from '@/shared/types';
import { getSettings } from '@/shared/storage';
import {
  extractFileExtension,
  extractFilenameFromUrl,
  extractFilenameFromContentDisposition,
  shouldQuarantineRequest,
  evaluateDownload,
} from './evaluationEngine';
import {
  createQuarantineItem,
  evaluateItem,
  blockItem,
  showNotification,
} from './quarantineManager';
import { createContentAnalyzer } from './contentAnalysis';
import { generateId } from '@/shared/messaging';

const pendingRequests = new Map<string, QuarantineItem>();
const blockedUploadRequests = new Set<string>();
let uploadContentAnalyzer = createContentAnalyzer([]);
let blockedUploads: BlockedUploadItem[] = [];

async function initializeUploadAnalyzer(): Promise<void> {
  const settings = await getSettings();
  uploadContentAnalyzer = createContentAnalyzer(settings.uploadPatterns);
}

initializeUploadAnalyzer();

export function getBlockedUploads(): BlockedUploadItem[] {
  return blockedUploads;
}

export function registerWebRequestListeners(): void {
  chrome.webRequest.onBeforeRequest.addListener(
    handleBeforeRequest,
    { urls: ['<all_urls>'] },
    ['blocking', 'requestBody']
  );

  chrome.webRequest.onHeadersReceived.addListener(
    handleHeadersReceived,
    { urls: ['<all_urls>'] },
    ['blocking', 'responseHeaders']
  );

  chrome.webRequest.onCompleted.addListener(handleCompleted, {
    urls: ['<all_urls>'],
  });

  chrome.webRequest.onErrorOccurred.addListener(handleError, {
    urls: ['<all_urls>'],
  });
}

function handleBeforeRequest(
  details: chrome.webRequest.WebRequestBodyDetails
): chrome.webRequest.BlockingResponse | void {
  // Check for upload blocking (POST/PUT with form data)
  if (
    (details.method === 'POST' || details.method === 'PUT') &&
    details.requestBody?.formData
  ) {
    const uploadBlockResult = checkUploadContent(details);
    if (uploadBlockResult.blocked) {
      blockedUploadRequests.add(details.requestId);

      const blockedItem: BlockedUploadItem = {
        id: generateId(),
        url: details.url,
        filename: uploadBlockResult.filename || 'unknown',
        fileSize: uploadBlockResult.size || 0,
        timestamp: Date.now(),
        matches: uploadBlockResult.matches,
        blockedReason: uploadBlockResult.matches[0]?.description || 'Content matched blocking pattern',
        source: 'form',
      };

      blockedUploads.unshift(blockedItem);
      if (blockedUploads.length > 100) {
        blockedUploads = blockedUploads.slice(0, 100);
      }

      showNotification(
        'Upload Blocked',
        `File "${blockedItem.filename}" was blocked: ${blockedItem.blockedReason}`
      );

      return { cancel: true };
    }
  }

  // Existing download blocking logic
  if (details.type !== 'main_frame' && details.type !== 'sub_frame') {
    const urlLower = details.url.toLowerCase();

    getSettings().then((settings) => {
      if (!settings.enabled) return;

      const hasBlockedExtension = settings.blockedExtensions.some((ext) =>
        urlLower.endsWith(ext.toLowerCase())
      );

      if (hasBlockedExtension) {
        const filename = extractFilenameFromUrl(details.url);
        const extension = extractFileExtension(filename);

        createQuarantineItem({
          url: details.url,
          filename,
          fileExtension: extension,
          mimeType: 'unknown',
          tabId: details.tabId,
          requestId: details.requestId,
        }).then((item) => {
          pendingRequests.set(details.requestId, item);
          blockItem(item.id, `Blocked extension: ${extension}`);
          showNotification(
            'Download Blocked',
            `File "${filename}" was blocked due to extension "${extension}"`
          );
        });
      }
    });
  }

  return {};
}

interface UploadCheckResult {
  blocked: boolean;
  filename?: string;
  size?: number;
  matches: Array<{
    matcherId: string;
    matcherName: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    matchedContent?: string;
  }>;
}

function checkUploadContent(
  details: chrome.webRequest.WebRequestBodyDetails
): UploadCheckResult {
  const result: UploadCheckResult = { blocked: false, matches: [] };

  if (!details.requestBody?.formData) {
    return result;
  }

  // Get current settings synchronously from cache or use defaults
  // Note: For synchronous blocking, we need to have settings cached
  const formData = details.requestBody.formData;

  for (const [fieldName, values] of Object.entries(formData)) {
    if (!Array.isArray(values)) continue;

    for (const value of values) {
      let textContent: string | null = null;

      if (typeof value === 'string') {
        textContent = value;
      } else if (value && typeof value === 'object' && 'byteLength' in value) {
        // ArrayBuffer check
        try {
          textContent = new TextDecoder('utf-8').decode(value as ArrayBuffer);
        } catch {
          // Not valid UTF-8, skip
          continue;
        }
      }

      if (textContent) {
        const analysisResult = uploadContentAnalyzer.analyzeSync(textContent, fieldName);

        if (analysisResult.blocked) {
          result.blocked = true;
          result.filename = fieldName;
          result.size = textContent.length;
          result.matches = analysisResult.matches;
          return result;
        }
      }
    }
  }

  return result;
}

function handleHeadersReceived(
  details: chrome.webRequest.WebResponseHeadersDetails
): chrome.webRequest.BlockingResponse | void {
  const headers = details.responseHeaders || [];

  const contentTypeHeader = headers.find(
    (h) => h.name.toLowerCase() === 'content-type'
  );
  const contentDispositionHeader = headers.find(
    (h) => h.name.toLowerCase() === 'content-disposition'
  );

  const contentType = contentTypeHeader?.value || null;
  const contentDisposition = contentDispositionHeader?.value || null;

  if (pendingRequests.has(details.requestId)) {
    return { cancel: true };
  }

  getSettings().then(async (settings) => {
    if (!settings.enabled) return;

    const shouldQuarantine = shouldQuarantineRequest(
      details.url,
      contentType,
      contentDisposition,
      settings
    );

    if (shouldQuarantine) {
      let filename = extractFilenameFromUrl(details.url);
      if (contentDisposition) {
        const parsedFilename = extractFilenameFromContentDisposition(contentDisposition);
        if (parsedFilename) {
          filename = parsedFilename;
        }
      }

      const extension = extractFileExtension(filename);

      const item = await createQuarantineItem({
        url: details.url,
        filename,
        fileExtension: extension,
        mimeType: contentType || 'unknown',
        tabId: details.tabId,
        requestId: details.requestId,
      });

      const evaluation = evaluateDownload(item, settings);

      if (!evaluation.allowed) {
        pendingRequests.set(details.requestId, item);
        await blockItem(item.id, evaluation.reason);
        showNotification(
          'Download Blocked',
          `File "${filename}" was blocked: ${evaluation.reason}`
        );
      } else if (!settings.autoReleaseUnblockedTypes) {
        pendingRequests.set(details.requestId, item);
      }
    }
  });

  if (pendingRequests.has(details.requestId)) {
    return { cancel: true };
  }

  return {};
}

function handleCompleted(details: chrome.webRequest.WebResponseCacheDetails): void {
  pendingRequests.delete(details.requestId);
}

function handleError(details: chrome.webRequest.WebResponseErrorDetails): void {
  pendingRequests.delete(details.requestId);
}

export function isRequestPending(requestId: string): boolean {
  return pendingRequests.has(requestId);
}

export function getPendingRequest(requestId: string): QuarantineItem | undefined {
  return pendingRequests.get(requestId);
}

export function removePendingRequest(requestId: string): void {
  pendingRequests.delete(requestId);
}

export async function releaseByQuarantineId(quarantineId: string): Promise<boolean> {
  for (const [requestId, item] of pendingRequests.entries()) {
    if (item.id === quarantineId) {
      pendingRequests.delete(requestId);
      return true;
    }
  }
  return false;
}

export async function cancelByQuarantineId(quarantineId: string): Promise<boolean> {
  for (const [requestId, item] of pendingRequests.entries()) {
    if (item.id === quarantineId) {
      pendingRequests.delete(requestId);
      return true;
    }
  }
  return false;
}
