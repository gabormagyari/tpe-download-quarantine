import type { QuarantineItem, QuarantineState } from './quarantine';
import type { ExtensionSettings } from './settings';
import type { AnalysisResult, BlockedUploadItem } from './upload';

export type MessageType =
  | 'GET_QUARANTINE_STATE'
  | 'GET_SETTINGS'
  | 'UPDATE_SETTINGS'
  | 'RELEASE_ITEM'
  | 'BLOCK_ITEM'
  | 'CLEAR_HISTORY'
  | 'QUARANTINE_STATE_CHANGED'
  | 'SETTINGS_CHANGED'
  | 'ANALYZE_FILE_UPLOAD'
  | 'FILE_UPLOAD_ANALYSIS_RESULT'
  | 'GET_BLOCKED_UPLOADS'
  | 'BLOCKED_UPLOADS_CHANGED';

export interface BaseMessage {
  type: MessageType;
}

export interface GetQuarantineStateMessage extends BaseMessage {
  type: 'GET_QUARANTINE_STATE';
}

export interface GetSettingsMessage extends BaseMessage {
  type: 'GET_SETTINGS';
}

export interface UpdateSettingsMessage extends BaseMessage {
  type: 'UPDATE_SETTINGS';
  settings: Partial<ExtensionSettings>;
}

export interface ReleaseItemMessage extends BaseMessage {
  type: 'RELEASE_ITEM';
  itemId: string;
}

export interface BlockItemMessage extends BaseMessage {
  type: 'BLOCK_ITEM';
  itemId: string;
}

export interface ClearHistoryMessage extends BaseMessage {
  type: 'CLEAR_HISTORY';
}

export interface QuarantineStateChangedMessage extends BaseMessage {
  type: 'QUARANTINE_STATE_CHANGED';
  state: QuarantineState;
}

export interface SettingsChangedMessage extends BaseMessage {
  type: 'SETTINGS_CHANGED';
  settings: ExtensionSettings;
}

export interface AnalyzeFileUploadMessage extends BaseMessage {
  type: 'ANALYZE_FILE_UPLOAD';
  content: string;
  filename: string;
  size: number;
  url: string;
  source: 'form' | 'drag-drop' | 'fetch';
}

export interface FileUploadAnalysisResultMessage extends BaseMessage {
  type: 'FILE_UPLOAD_ANALYSIS_RESULT';
  result: AnalysisResult;
  filename: string;
}

export interface GetBlockedUploadsMessage extends BaseMessage {
  type: 'GET_BLOCKED_UPLOADS';
}

export interface BlockedUploadsChangedMessage extends BaseMessage {
  type: 'BLOCKED_UPLOADS_CHANGED';
  uploads: BlockedUploadItem[];
}

export type Message =
  | GetQuarantineStateMessage
  | GetSettingsMessage
  | UpdateSettingsMessage
  | ReleaseItemMessage
  | BlockItemMessage
  | ClearHistoryMessage
  | QuarantineStateChangedMessage
  | SettingsChangedMessage
  | AnalyzeFileUploadMessage
  | FileUploadAnalysisResultMessage
  | GetBlockedUploadsMessage
  | BlockedUploadsChangedMessage;

export interface MessageResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
