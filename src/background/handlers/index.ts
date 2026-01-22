import type { DownloadHandler } from './types';
import { createDownloadsHandler } from './downloadsHandlerAdapter';
import { createWebRequestHandler } from './webRequestHandlerAdapter';

let handler: DownloadHandler | null = null;

export function getHandler(): DownloadHandler {
  if (handler) {
    return handler;
  }

  if (__EXTENSION_VARIANT__ === 'enterprise') {
    handler = createWebRequestHandler();
  } else {
    handler = createDownloadsHandler();
  }

  return handler;
}

export type { DownloadHandler } from './types';
