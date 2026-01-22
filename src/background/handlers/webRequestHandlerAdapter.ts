import type { DownloadHandler } from './types';
import {
  registerWebRequestListeners,
  releaseByQuarantineId,
  cancelByQuarantineId,
} from '../webRequestHandler';

export function createWebRequestHandler(): DownloadHandler {
  return {
    register: registerWebRequestListeners,
    releaseDownload: releaseByQuarantineId,
    cancelDownload: cancelByQuarantineId,
  };
}
