import type { QuarantineItem } from '@/shared/types';
import type { ExtensionSettings } from '@/shared/types/settings';

export interface EvaluationResult {
  allowed: boolean;
  reason?: string;
}

export function evaluateDownload(
  item: QuarantineItem,
  settings: ExtensionSettings
): EvaluationResult {
  if (!settings.enabled) {
    return { allowed: true, reason: 'Extension disabled' };
  }

  const extension = item.fileExtension.toLowerCase();

  if (settings.blockedExtensions.some((blocked) => blocked.toLowerCase() === extension)) {
    return {
      allowed: false,
      reason: `File extension "${extension}" is blocked`,
    };
  }

  return { allowed: true };
}

export function extractFileExtension(filename: string): string {
  const match = filename.match(/\.([^.]+)$/);
  return match ? `.${match[1]}` : '';
}

export function extractFilenameFromUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname;
    const segments = pathname.split('/');
    return segments[segments.length - 1] || 'unknown';
  } catch {
    return 'unknown';
  }
}

export function extractFilenameFromContentDisposition(header: string): string | null {
  const filenameMatch = header.match(/filename\*?=['"]?(?:UTF-8'')?([^;\r\n"']*)['"]?/i);
  if (filenameMatch && filenameMatch[1]) {
    try {
      return decodeURIComponent(filenameMatch[1]);
    } catch {
      return filenameMatch[1];
    }
  }
  return null;
}

export function shouldQuarantineRequest(
  url: string,
  contentType: string | null,
  contentDisposition: string | null,
  settings: ExtensionSettings
): boolean {
  if (!settings.enabled) {
    return false;
  }

  if (contentDisposition && contentDisposition.toLowerCase().includes('attachment')) {
    return true;
  }

  const downloadContentTypes = [
    'application/octet-stream',
    'application/x-msdownload',
    'application/x-msdos-program',
    'application/zip',
    'application/x-zip-compressed',
    'application/x-rar-compressed',
    'application/x-7z-compressed',
  ];

  if (contentType && downloadContentTypes.some((type) => contentType.includes(type))) {
    return true;
  }

  const urlLower = url.toLowerCase();
  return settings.blockedExtensions.some((ext) => urlLower.endsWith(ext.toLowerCase()));
}
