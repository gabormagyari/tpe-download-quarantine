import type { DownloadHandler } from './types';
import {
  registerDownloadsListeners,
  releaseDownload,
  cancelDownload,
} from '../downloadsHandler';

export function createDownloadsHandler(): DownloadHandler {
  return {
    register: registerDownloadsListeners,
    releaseDownload,
    cancelDownload,
  };
}
