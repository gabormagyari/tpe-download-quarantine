import type { Message, MessageResponse } from '../types/messages';

export async function sendMessage<T>(message: Message): Promise<MessageResponse<T>> {
  try {
    const response = await chrome.runtime.sendMessage(message);
    return response as MessageResponse<T>;
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export function createPort(name: string): chrome.runtime.Port {
  return chrome.runtime.connect({ name });
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}
