import type { QuarantineItem, QuarantineState, ExtensionSettings, Message, BlockedUploadItem } from '@/shared/types';
import { sendMessage, createPort } from '@/shared/messaging';

const enabledToggle = document.getElementById('enabledToggle') as HTMLInputElement;
const notificationsToggle = document.getElementById('notificationsToggle') as HTMLInputElement;
const autoReleaseToggle = document.getElementById('autoReleaseToggle') as HTMLInputElement;
const timeoutInput = document.getElementById('timeoutInput') as HTMLInputElement;
const extensionInput = document.getElementById('extensionInput') as HTMLInputElement;
const addExtensionBtn = document.getElementById('addExtensionBtn') as HTMLButtonElement;
const extensionList = document.getElementById('extensionList') as HTMLDivElement;
const historySection = document.getElementById('historySection') as HTMLDivElement;
const clearHistoryBtn = document.getElementById('clearHistoryBtn') as HTMLButtonElement;
const saveIndicator = document.getElementById('saveIndicator') as HTMLDivElement;

// Upload blocking elements
const uploadBlockingToggle = document.getElementById('uploadBlockingToggle') as HTMLInputElement;
const maxScanSizeInput = document.getElementById('maxScanSizeInput') as HTMLInputElement;
const patternInput = document.getElementById('patternInput') as HTMLInputElement;
const addPatternBtn = document.getElementById('addPatternBtn') as HTMLButtonElement;
const patternList = document.getElementById('patternList') as HTMLDivElement;
const uploadHistorySection = document.getElementById('uploadHistorySection') as HTMLDivElement;

let currentSettings: ExtensionSettings | null = null;
let port: chrome.runtime.Port | null = null;

async function initialize(): Promise<void> {
  await loadSettings();
  await loadQuarantineState();
  await loadBlockedUploads();
  setupEventListeners();
  connectToBackground();
}

async function loadSettings(): Promise<void> {
  const response = await sendMessage<ExtensionSettings>({ type: 'GET_SETTINGS' });
  if (response.success && response.data) {
    currentSettings = response.data;
    updateSettingsUI(currentSettings);
  }
}

async function loadQuarantineState(): Promise<void> {
  const response = await sendMessage<QuarantineState>({ type: 'GET_QUARANTINE_STATE' });
  if (response.success && response.data) {
    renderHistoryList(response.data.blockedHistory);
  }
}

async function loadBlockedUploads(): Promise<void> {
  const response = await sendMessage<BlockedUploadItem[]>({ type: 'GET_BLOCKED_UPLOADS' });
  if (response.success && response.data) {
    renderUploadHistoryList(response.data);
  }
}

function connectToBackground(): void {
  port = createPort('options');

  port.onMessage.addListener((message: Message) => {
    if (message.type === 'QUARANTINE_STATE_CHANGED') {
      renderHistoryList(message.state.blockedHistory);
    } else if (message.type === 'SETTINGS_CHANGED') {
      currentSettings = message.settings;
      updateSettingsUI(message.settings);
    } else if (message.type === 'BLOCKED_UPLOADS_CHANGED') {
      renderUploadHistoryList(message.uploads);
    }
  });
}

function setupEventListeners(): void {
  enabledToggle.addEventListener('change', () => saveSettings());
  notificationsToggle.addEventListener('change', () => saveSettings());
  autoReleaseToggle.addEventListener('change', () => saveSettings());
  timeoutInput.addEventListener('change', () => saveSettings());

  addExtensionBtn.addEventListener('click', addExtension);
  extensionInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addExtension();
  });

  clearHistoryBtn.addEventListener('click', async () => {
    await sendMessage({ type: 'CLEAR_HISTORY' });
  });

  // Upload blocking event listeners
  uploadBlockingToggle.addEventListener('change', () => saveSettings());
  maxScanSizeInput.addEventListener('change', () => saveSettings());

  addPatternBtn.addEventListener('click', addPattern);
  patternInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addPattern();
  });
}

function updateSettingsUI(settings: ExtensionSettings): void {
  enabledToggle.checked = settings.enabled;
  notificationsToggle.checked = settings.notificationsEnabled;
  autoReleaseToggle.checked = settings.autoReleaseUnblockedTypes;
  timeoutInput.value = String(settings.quarantineTimeoutMs / 1000);
  renderExtensionList(settings.blockedExtensions);

  // Upload blocking settings
  uploadBlockingToggle.checked = settings.uploadBlockingEnabled;
  maxScanSizeInput.value = String(settings.maxUploadScanSizeBytes / (1024 * 1024));
  renderPatternList(settings.uploadPatterns);
}

function renderExtensionList(extensions: string[]): void {
  extensionList.innerHTML = extensions
    .map((ext) => `
      <div class="extension-tag">
        <span>${escapeHtml(ext)}</span>
        <button data-extension="${escapeHtml(ext)}" title="Remove">×</button>
      </div>
    `)
    .join('');

  extensionList.querySelectorAll('button[data-extension]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const extension = (e.target as HTMLButtonElement).dataset.extension;
      if (extension) removeExtension(extension);
    });
  });
}

function renderHistoryList(items: QuarantineItem[]): void {
  if (items.length === 0) {
    historySection.innerHTML = '<div class="empty-state">No blocked downloads</div>';
    return;
  }

  historySection.innerHTML = items
    .map((item) => `
      <div class="history-item">
        <div>
          <div class="history-filename">${escapeHtml(item.filename)}</div>
          <div class="history-meta">${formatDate(item.timestamp)} • ${escapeHtml(item.fileExtension)}</div>
          <div class="history-reason">${escapeHtml(item.blockedReason || 'Blocked')}</div>
        </div>
      </div>
    `)
    .join('');
}

async function saveSettings(): Promise<void> {
  const settings: Partial<ExtensionSettings> = {
    enabled: enabledToggle.checked,
    notificationsEnabled: notificationsToggle.checked,
    autoReleaseUnblockedTypes: autoReleaseToggle.checked,
    quarantineTimeoutMs: parseInt(timeoutInput.value, 10) * 1000,
    uploadBlockingEnabled: uploadBlockingToggle.checked,
    maxUploadScanSizeBytes: parseInt(maxScanSizeInput.value, 10) * 1024 * 1024,
  };

  await sendMessage({ type: 'UPDATE_SETTINGS', settings });
  showSaveIndicator();
}

async function addExtension(): Promise<void> {
  let extension = extensionInput.value.trim().toLowerCase();
  if (!extension) return;

  if (!extension.startsWith('.')) {
    extension = '.' + extension;
  }

  if (currentSettings && !currentSettings.blockedExtensions.includes(extension)) {
    const updatedExtensions = [...currentSettings.blockedExtensions, extension];
    await sendMessage({
      type: 'UPDATE_SETTINGS',
      settings: { blockedExtensions: updatedExtensions },
    });
    showSaveIndicator();
  }

  extensionInput.value = '';
}

async function removeExtension(extension: string): Promise<void> {
  if (!currentSettings) return;

  const updatedExtensions = currentSettings.blockedExtensions.filter((ext) => ext !== extension);
  await sendMessage({
    type: 'UPDATE_SETTINGS',
    settings: { blockedExtensions: updatedExtensions },
  });
  showSaveIndicator();
}

function renderPatternList(patterns: ExtensionSettings['uploadPatterns']): void {
  patternList.innerHTML = patterns
    .map((pattern) => `
      <div class="extension-tag" style="background: ${pattern.enabled ? '#e8f0fe' : '#eee'}">
        <span>${escapeHtml(pattern.pattern)}</span>
        <button data-pattern-id="${escapeHtml(pattern.id)}" title="Remove">×</button>
      </div>
    `)
    .join('');

  patternList.querySelectorAll('button[data-pattern-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const patternId = (e.target as HTMLButtonElement).dataset.patternId;
      if (patternId) removePattern(patternId);
    });
  });
}

async function addPattern(): Promise<void> {
  const pattern = patternInput.value.trim();
  if (!pattern) return;

  if (currentSettings) {
    const newPattern = {
      id: `custom-${Date.now()}`,
      pattern,
      enabled: true,
      severity: 'high' as const,
      description: `Custom pattern: ${pattern}`,
    };
    const updatedPatterns = [...currentSettings.uploadPatterns, newPattern];
    await sendMessage({
      type: 'UPDATE_SETTINGS',
      settings: { uploadPatterns: updatedPatterns },
    });
    showSaveIndicator();
  }

  patternInput.value = '';
}

async function removePattern(patternId: string): Promise<void> {
  if (!currentSettings) return;

  const updatedPatterns = currentSettings.uploadPatterns.filter((p) => p.id !== patternId);
  await sendMessage({
    type: 'UPDATE_SETTINGS',
    settings: { uploadPatterns: updatedPatterns },
  });
  showSaveIndicator();
}

function renderUploadHistoryList(items: BlockedUploadItem[]): void {
  if (items.length === 0) {
    uploadHistorySection.innerHTML = '<div class="empty-state">No blocked uploads</div>';
    return;
  }

  uploadHistorySection.innerHTML = items
    .map((item) => `
      <div class="history-item">
        <div>
          <div class="history-filename">${escapeHtml(item.filename)}</div>
          <div class="history-meta">${formatDate(item.timestamp)} • ${formatFileSize(item.fileSize)}</div>
          <div class="history-reason">${escapeHtml(item.blockedReason)}</div>
        </div>
      </div>
    `)
    .join('');
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function showSaveIndicator(): void {
  saveIndicator.classList.add('visible');
  setTimeout(() => {
    saveIndicator.classList.remove('visible');
  }, 2000);
}

function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

initialize();
