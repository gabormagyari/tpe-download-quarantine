export const STORAGE_KEYS = {
  SETTINGS: 'extension_settings',
  QUARANTINE_STATE: 'quarantine_state',
  BLOCKED_HISTORY: 'blocked_history',
} as const;

export const MAX_HISTORY_ITEMS = 100;

export const DOWNLOAD_CONTENT_TYPES = [
  'application/octet-stream',
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-rar-compressed',
  'application/x-7z-compressed',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
];
