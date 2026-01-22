import type { UploadPattern } from './upload';

export interface ExtensionSettings {
  enabled: boolean;
  blockedExtensions: string[];
  quarantineTimeoutMs: number;
  notificationsEnabled: boolean;
  autoReleaseUnblockedTypes: boolean;
  uploadBlockingEnabled: boolean;
  uploadPatterns: UploadPattern[];
  maxUploadScanSizeBytes: number;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  blockedExtensions: ['.exe', '.msi', '.bat', '.cmd', '.ps1', '.vbs', '.js', '.jar'],
  quarantineTimeoutMs: 30000,
  notificationsEnabled: true,
  autoReleaseUnblockedTypes: false,
  uploadBlockingEnabled: true,
  uploadPatterns: [
    {
      id: 'demo-almafa',
      pattern: 'almafa',
      enabled: true,
      severity: 'high',
      description: 'Demo pattern - blocks files containing "almafa"',
    },
  ],
  maxUploadScanSizeBytes: 10 * 1024 * 1024, // 10MB
};
