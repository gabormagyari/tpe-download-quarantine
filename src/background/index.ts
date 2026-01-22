import { initializeSettings } from '@/shared/storage';
import { initialize as initializeQuarantine } from './quarantineManager';
import { getHandler } from './handlers';
import { registerMessageListeners } from './messageHandler';

const handler = getHandler();
handler.register();

registerMessageListeners();

chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('Extension installed/updated:', details.reason);

  await initializeSettings();
  await initializeQuarantine();

  if (details.reason === 'install') {
    console.log('Download Quarantine extension installed successfully');
  }
});

chrome.runtime.onStartup.addListener(async () => {
  console.log('Browser started, initializing extension');
  await initializeQuarantine();
});

console.log('Download Quarantine service worker initialized');
