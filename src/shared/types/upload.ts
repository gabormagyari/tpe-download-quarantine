export interface ContentMatch {
  matcherId: string;
  matcherName: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  matchedContent?: string;
}

export interface AnalysisResult {
  blocked: boolean;
  matches: ContentMatch[];
}

export interface UploadPattern {
  id: string;
  pattern: string;
  enabled: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
}

export interface BlockedUploadItem {
  id: string;
  url: string;
  filename: string;
  fileSize: number;
  timestamp: number;
  matches: ContentMatch[];
  blockedReason: string;
  source: 'form' | 'drag-drop' | 'fetch';
}
