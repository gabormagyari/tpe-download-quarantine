import type { AnalysisResult } from '@/shared/types/upload';

interface UploadAnalysisResponse {
  success: boolean;
  data?: AnalysisResult;
  error?: string;
}

async function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

async function analyzeFile(
  file: File,
  url: string,
  source: 'form' | 'drag-drop' | 'fetch'
): Promise<AnalysisResult> {
  try {
    const content = await readFileAsText(file);

    const response = await chrome.runtime.sendMessage({
      type: 'ANALYZE_FILE_UPLOAD',
      content,
      filename: file.name,
      size: file.size,
      url,
      source,
    }) as UploadAnalysisResponse;

    if (response.success && response.data) {
      return response.data;
    }

    return { blocked: false, matches: [] };
  } catch (error) {
    console.error('Upload Blocker: Error analyzing file:', error);
    return { blocked: false, matches: [] };
  }
}

async function handleFormSubmit(event: Event): Promise<void> {
  const form = event.target as HTMLFormElement;
  const fileInputs = form.querySelectorAll<HTMLInputElement>('input[type="file"]');
  const url = form.action || window.location.href;

  for (const input of fileInputs) {
    if (!input.files?.length) continue;

    for (const file of input.files) {
      const result = await analyzeFile(file, url, 'form');

      if (result.blocked) {
        event.preventDefault();
        event.stopPropagation();

        const reason = result.matches[0]?.description || 'Content matched blocking pattern';
        alert(`Upload blocked: ${reason}\n\nFile: ${file.name}`);
        return;
      }
    }
  }
}

async function handleFileInputChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  if (!input.files?.length) return;

  const url = window.location.href;

  for (const file of input.files) {
    const result = await analyzeFile(file, url, 'form');

    if (result.blocked) {
      const reason = result.matches[0]?.description || 'Content matched blocking pattern';

      // Clear the file input
      input.value = '';

      alert(`File blocked: ${reason}\n\nFile: ${file.name}\n\nThe file has been removed from selection.`);
      return;
    }
  }
}

async function handleDrop(event: DragEvent): Promise<void> {
  if (!event.dataTransfer?.files?.length) return;

  const url = window.location.href;

  for (const file of event.dataTransfer.files) {
    const result = await analyzeFile(file, url, 'drag-drop');

    if (result.blocked) {
      event.preventDefault();
      event.stopPropagation();

      const reason = result.matches[0]?.description || 'Content matched blocking pattern';
      alert(`Upload blocked: ${reason}\n\nFile: ${file.name}`);
      return;
    }
  }
}

export function initializeUploadBlocker(): void {
  // Monitor form submissions (capture phase to intercept before submission)
  document.addEventListener('submit', handleFormSubmit, true);

  // Monitor file input changes
  document.addEventListener('change', (event) => {
    const target = event.target as HTMLElement;
    if (target instanceof HTMLInputElement && target.type === 'file') {
      handleFileInputChange(event);
    }
  }, true);

  // Monitor drag and drop events
  document.addEventListener('drop', handleDrop, true);

  console.log('Upload Blocker: Initialized');
}

export function cleanupUploadBlocker(): void {
  document.removeEventListener('submit', handleFormSubmit, true);
  document.removeEventListener('drop', handleDrop, true);
}
