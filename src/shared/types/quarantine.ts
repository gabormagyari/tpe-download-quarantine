export type QuarantineStatus = 'pending' | 'evaluating' | 'released' | 'blocked';

export interface QuarantineItem {
  id: string;
  url: string;
  filename: string;
  fileExtension: string;
  mimeType: string;
  status: QuarantineStatus;
  timestamp: number;
  tabId?: number;
  requestId?: string;
  downloadId?: number;
  blockedReason?: string;
}

export interface QuarantineState {
  items: QuarantineItem[];
  blockedHistory: QuarantineItem[];
}
