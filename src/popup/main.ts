import type { QuarantineItem, QuarantineState, ExtensionSettings, Message, BlockedUploadItem } from '@/shared/types';
import { sendMessage, createPort } from '@/shared/messaging';

const statusDot = document.getElementById('statusDot') as HTMLDivElement;
const statusText = document.getElementById('statusText') as HTMLSpanElement;
const enableToggle = document.getElementById('enableToggle') as HTMLInputElement;
const quarantineList = document.getElementById('quarantineList') as HTMLDivElement;
const historyList = document.getElementById('historyList') as HTMLDivElement;
const uploadHistoryList = document.getElementById('uploadHistoryList') as HTMLDivElement;
const settingsBtn = document.getElementById('settingsBtn') as HTMLButtonElement;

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
    updateStatusUI(currentSettings.enabled);
    enableToggle.checked = currentSettings.enabled;
  }
}

async function loadQuarantineState(): Promise<void> {
  const response = await sendMessage<QuarantineState>({ type: 'GET_QUARANTINE_STATE' });
  if (response.success && response.data) {
    renderQuarantineList(response.data.items);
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
  port = createPort('popup');

  port.onMessage.addListener((message: Message) => {
    if (message.type === 'QUARANTINE_STATE_CHANGED') {
      renderQuarantineList(message.state.items);
      renderHistoryList(message.state.blockedHistory);
    } else if (message.type === 'SETTINGS_CHANGED') {
      currentSettings = message.settings;
      updateStatusUI(message.settings.enabled);
      enableToggle.checked = message.settings.enabled;
    } else if (message.type === 'BLOCKED_UPLOADS_CHANGED') {
      renderUploadHistoryList(message.uploads);
    }
  });
}

function setupEventListeners(): void {
  enableToggle.addEventListener('change', async () => {
    await sendMessage({
      type: 'UPDATE_SETTINGS',
      settings: { enabled: enableToggle.checked },
    });
  });

  settingsBtn.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
}

function updateStatusUI(enabled: boolean): void {
  if (enabled) {
    statusDot.classList.remove('disabled');
    statusText.textContent = 'Active';
  } else {
    statusDot.classList.add('disabled');
    statusText.textContent = 'Disabled';
  }
}

function renderQuarantineList(items: QuarantineItem[]): void {
  if (items.length === 0) {
    quarantineList.innerHTML = '<div class="empty-state">No quarantined downloads</div>';
    return;
  }

  quarantineList.innerHTML = items
    .map((item) => `
      <div class="quarantine-item" data-id="${item.id}">
        <div class="item-info">
          <div class="item-filename" title="${escapeHtml(item.filename)}">${escapeHtml(item.filename)}</div>
          <div class="item-meta">${item.fileExtension} • ${formatTime(item.timestamp)}</div>
        </div>
        <div class="item-actions">
          <button class="btn btn-release" data-action="release" data-id="${item.id}">Release</button>
          <button class="btn btn-block" data-action="block" data-id="${item.id}">Block</button>
        </div>
      </div>
    `)
    .join('');

  quarantineList.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', handleItemAction);
  });
}

function renderHistoryList(items: QuarantineItem[]): void {
  if (items.length === 0) {
    historyList.innerHTML = '<div class="empty-state">No blocked downloads</div>';
    return;
  }

  const recentItems = items.slice(0, 5);
  historyList.innerHTML = recentItems
    .map((item) => `
      <div class="history-item">
        <div class="history-filename" title="${escapeHtml(item.filename)}">${escapeHtml(item.filename)}</div>
        <div class="history-reason">${escapeHtml(item.blockedReason || 'Blocked')}</div>
      </div>
    `)
    .join('');
}

function renderUploadHistoryList(items: BlockedUploadItem[]): void {
  if (items.length === 0) {
    uploadHistoryList.innerHTML = '<div class="empty-state">No blocked uploads</div>';
    return;
  }

  const recentItems = items.slice(0, 5);
  uploadHistoryList.innerHTML = recentItems
    .map((item) => `
      <div class="history-item">
        <div class="history-filename" title="${escapeHtml(item.filename)}">${escapeHtml(item.filename)}</div>
        <div class="history-reason">${escapeHtml(item.blockedReason)}</div>
      </div>
    `)
    .join('');
}

async function handleItemAction(event: Event): Promise<void> {
  const btn = event.target as HTMLButtonElement;
  const action = btn.dataset.action;
  const itemId = btn.dataset.id;

  if (!action || !itemId) return;

  if (action === 'release') {
    await sendMessage({ type: 'RELEASE_ITEM', itemId });
  } else if (action === 'block') {
    await sendMessage({ type: 'BLOCK_ITEM', itemId });
  }
}

function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

initialize();
