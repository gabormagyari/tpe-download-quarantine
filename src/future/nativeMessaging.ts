/**
 * Future: Native Messaging for File Hash Checking
 *
 * This module provides interfaces for communicating with a native
 * host application to perform file hash checking against threat databases.
 *
 * Use cases:
 * - Hash files against local antivirus/EDR
 * - Check hashes against enterprise threat feeds
 * - Integration with YARA rules
 * - Custom malware signature matching
 */

export interface HashCheckRequest {
  hash: string;
  hashType: 'md5' | 'sha1' | 'sha256';
  filename?: string;
}

export interface HashCheckResult {
  safe: boolean;
  threat?: string;
  confidence: number; // 0-100
  scanners: ScannerResult[];
}

export interface ScannerResult {
  name: string;
  detected: boolean;
  threatName?: string;
}

export interface NativeMessagingHost {
  isAvailable(): Promise<boolean>;
  checkHash(request: HashCheckRequest): Promise<HashCheckResult>;
  disconnect(): void;
}

const NATIVE_HOST_NAME = 'com.enterprise.download_quarantine';

/**
 * Stub implementation - native messaging not connected
 * Replace with actual native messaging implementation when deploying
 * the native host application
 */
export class StubNativeMessagingHost implements NativeMessagingHost {
  async isAvailable(): Promise<boolean> {
    return false;
  }

  async checkHash(_request: HashCheckRequest): Promise<HashCheckResult> {
    return {
      safe: true,
      confidence: 0,
      scanners: [],
    };
  }

  disconnect(): void {
    // No-op for stub
  }
}

/**
 * Real implementation using Chrome native messaging
 * Uncomment and configure when native host is available
 */
export class ChromeNativeMessagingHost implements NativeMessagingHost {
  private port: chrome.runtime.Port | null = null;

  async isAvailable(): Promise<boolean> {
    try {
      const port = chrome.runtime.connectNative(NATIVE_HOST_NAME);
      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          port.disconnect();
          resolve(false);
        }, 1000);

        port.onMessage.addListener(() => {
          clearTimeout(timeout);
          port.disconnect();
          resolve(true);
        });

        port.onDisconnect.addListener(() => {
          clearTimeout(timeout);
          resolve(false);
        });

        port.postMessage({ type: 'ping' });
      });
    } catch {
      return false;
    }
  }

  async checkHash(request: HashCheckRequest): Promise<HashCheckResult> {
    if (!this.port) {
      this.port = chrome.runtime.connectNative(NATIVE_HOST_NAME);
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Native host timeout'));
      }, 30000);

      const messageHandler = (response: HashCheckResult) => {
        clearTimeout(timeout);
        this.port?.onMessage.removeListener(messageHandler);
        resolve(response);
      };

      this.port!.onMessage.addListener(messageHandler);
      this.port!.postMessage({ type: 'checkHash', ...request });
    });
  }

  disconnect(): void {
    if (this.port) {
      this.port.disconnect();
      this.port = null;
    }
  }
}

export const nativeMessagingHost: NativeMessagingHost = new StubNativeMessagingHost();
