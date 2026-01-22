export interface DownloadHandler {
  register(): void;
  releaseDownload(quarantineId: string): Promise<boolean>;
  cancelDownload(quarantineId: string): Promise<boolean>;
}
