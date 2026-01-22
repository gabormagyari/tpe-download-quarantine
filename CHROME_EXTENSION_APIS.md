# Chrome Extension APIs: File Handling Capabilities Comparison

## Executive Summary

| Capability | Downloads API | WebRequest API | Content Script |
|------------|---------------|----------------|----------------|
| **Download content access** | None | None | None |
| **Upload content access** | None | Partial (form data) | Full (FileReader) |
| **Block downloads** | Yes (pause/cancel) | Yes (cancel request) | No |
| **Resume downloads** | Yes | No (once cancelled) | No |
| **Block uploads** | No | Yes (form data only) | Yes (forms/drag-drop) |
| **Resume uploads** | N/A | No | No |

---

## 1. Downloads API (`chrome.downloads`)

### Capabilities

| Feature | Supported | Details |
|---------|-----------|---------|
| Detect download start | Yes | `onCreated` event |
| Detect state changes | Yes | `onChanged` event |
| Access file content | **No** | Only metadata available |
| Access filename | Yes | After headers received |
| Access MIME type | Yes | From response headers |
| Access file size | Yes | From response headers |
| Access URL | Yes | Always available |
| Pause download | Yes | `pause(downloadId)` |
| Resume download | Yes | `resume(downloadId)` |
| Cancel download | Yes | `cancel(downloadId)` |
| Modify file content | **No** | Not possible |

### Available Metadata
```typescript
{
  id: number,
  url: string,
  filename: string,        // Full path (after headers)
  mime: string,            // MIME type
  fileSize: number,        // Total bytes
  bytesReceived: number,   // Progress
  state: 'in_progress' | 'interrupted' | 'complete',
  paused: boolean,
  error?: string,
  startTime: string,
  endTime?: string
}
```

### Blocking Flow
```
User clicks download
        ↓
   onCreated fires
        ↓
  Extension pauses immediately
        ↓
  Evaluate (extension, MIME)
        ↓
    ┌───┴───┐
    ↓       ↓
 resume() cancel()
```

### Limitations
- **Cannot read file bytes** - File saved to disk before any access
- **Cannot scan content** - No malware/content analysis possible
- **Filename timing** - May not be available until `onChanged` fires
- **No response body access** - Only headers/metadata

---

## 2. WebRequest API (`chrome.webRequest`)

### Capabilities for Downloads

| Feature | Supported | Details |
|---------|-----------|---------|
| Intercept before request | Yes | `onBeforeRequest` |
| Access response headers | Yes | `onHeadersReceived` |
| Access response body | **No** | Not available |
| Block download | Yes | `return { cancel: true }` |
| Resume after block | **No** | Request is cancelled |
| Modify headers | Yes | Response headers only |
| Access Content-Disposition | Yes | For filename extraction |
| Access Content-Type | Yes | For MIME detection |

### Capabilities for Uploads

| Feature | Supported | Details |
|---------|-----------|---------|
| Intercept POST/PUT | Yes | `onBeforeRequest` |
| Access form data | Yes | `requestBody.formData` |
| Access raw bytes | Partial | ArrayBuffer in formData |
| Access JSON body | **No** | Not exposed |
| Block upload | Yes | `return { cancel: true }` |
| Resume after block | **No** | Request is cancelled |

### Request Body Structure
```typescript
details.requestBody: {
  // Form submissions (multipart/form-data)
  formData?: {
    [fieldName: string]: (string | ArrayBuffer)[]
  },

  // Raw request body (limited access)
  raw?: Array<{
    file?: string,      // Filename hint
    bytes?: ArrayBuffer // Raw bytes (rarely populated)
  }>,

  // Error if body couldn't be parsed
  error?: string
}
```

### Listener Options

| Option | Purpose | Required For |
|--------|---------|--------------|
| `'blocking'` | Synchronous, can return cancel | Blocking any request |
| `'requestBody'` | Exposes `details.requestBody` | Reading upload content |
| `'responseHeaders'` | Exposes response headers | Reading Content-Type |
| `'extraHeaders'` | Access to more headers | Some restricted headers |

### Upload Blocking Flow (Enterprise)
```
Form submission / fetch POST
            ↓
    onBeforeRequest fires
    (with 'blocking' + 'requestBody')
            ↓
    Read formData content
            ↓
    Analyze with ContentAnalyzer
            ↓
      ┌─────┴─────┐
      ↓           ↓
 return {}    return { cancel: true }
 (allow)         (block)
```

### Limitations
- **No response body** - Cannot read downloaded file content
- **Form data only** - JSON request bodies not accessible
- **Synchronous requirement** - Must return quickly or Chrome kills listener
- **No resumption** - Cancelled requests cannot be resumed
- **Performance impact** - Blocking listeners slow down all requests

---

## 3. Content Scripts

### Capabilities for Downloads

| Feature | Supported | Details |
|---------|-----------|---------|
| Intercept download links | Partial | Can intercept clicks |
| Access file content | **No** | Not involved in download |
| Block downloads | **No** | Cannot intercept network |
| Monitor progress | **No** | No access to downloads |

### Capabilities for Uploads

| Feature | Supported | Details |
|---------|-----------|---------|
| Intercept form submit | Yes | `submit` event (capture) |
| Intercept file input | Yes | `change` event |
| Intercept drag-drop | Yes | `drop` event |
| Read file content | Yes | FileReader API |
| Block form upload | Yes | `preventDefault()` |
| Block drag-drop | Yes | `preventDefault()` |
| Intercept fetch/XHR | **No** | Cannot hook into these |
| Block JSON uploads | **No** | Only form-based uploads |

### File Reading with FileReader
```typescript
// Available methods
reader.readAsText(file)        // String content
reader.readAsArrayBuffer(file) // Raw bytes
reader.readAsDataURL(file)     // Base64 encoded
reader.readAsBinaryString(file) // Binary string (deprecated)

// Async pattern
async function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
}
```

### Events That Can Be Intercepted

| Event | Target | Can Block | Can Read Content |
|-------|--------|-----------|------------------|
| `submit` | `<form>` | Yes | Yes (file inputs) |
| `change` | `<input type="file">` | Yes (clear value) | Yes |
| `drop` | Document/element | Yes | Yes |
| `dragover` | Document/element | Yes | No (no files yet) |

### Upload Blocking Flow (Standard)
```
User selects file / submits form
            ↓
    Event fires (submit/change/drop)
            ↓
    Read file with FileReader
            ↓
    Send to background for analysis
    (chrome.runtime.sendMessage)
            ↓
    Receive analysis result
            ↓
      ┌─────┴─────┐
      ↓           ↓
   Allow      preventDefault()
              + alert user
```

### Limitations
- **No fetch/XHR interception** - Programmatic uploads bypass DOM events
- **No download involvement** - Cannot intercept or read downloads
- **Async analysis** - Must await FileReader, can't block synchronously
- **DOM-dependent** - Only works for HTML form-based uploads

---

## 4. Comparison Matrix: Upload Scenarios

| Upload Method | WebRequest | Content Script | Can Block? | Can Read Content? |
|---------------|------------|----------------|------------|-------------------|
| HTML form submit | Yes | Yes | Yes | Yes |
| File input + submit | Yes | Yes | Yes | Yes |
| Drag-drop to form | Yes | Yes | Yes | Yes |
| `fetch()` with FormData | Yes | No | Yes | Partial |
| `fetch()` with JSON | No | No | **No** | **No** |
| `XMLHttpRequest` | Yes | No | Yes | Partial |
| Blob upload | Partial | No | Partial | No |

---

## 5. Comparison Matrix: Download Scenarios

| Download Method | Downloads API | WebRequest | Content Script | Can Block? | Can Read Content? |
|-----------------|---------------|------------|----------------|------------|-------------------|
| Direct link click | Yes | Yes | No | Yes | **No** |
| `<a download>` | Yes | Yes | No | Yes | **No** |
| `window.open()` | Yes | Yes | No | Yes | **No** |
| `fetch()` + save | No | Yes | No | Partial | **No** |
| Programmatic blob | No | No | No | **No** | **No** |

---

## 6. Permission Requirements

### Standard Variant
```json
{
  "permissions": ["downloads", "storage", "notifications"],
  "content_scripts": [{
    "matches": ["<all_urls>"],
    "js": ["src/content/index.ts"],
    "run_at": "document_start"
  }]
}
```
- Uses Downloads API for download control
- Uses Content Scripts for upload blocking
- No network-level interception

### Enterprise Variant
```json
{
  "permissions": ["webRequest", "webRequestBlocking", "storage", "notifications"],
  "host_permissions": ["<all_urls>"]
}
```
- Uses WebRequest for both downloads and uploads
- Network-level interception
- Requires `webRequestBlocking` (restricted in MV3 for non-enterprise)

---

## 7. Key Architectural Decisions

### Why Two Variants?

| Aspect | Standard | Enterprise |
|--------|----------|------------|
| **Permission level** | Normal | Elevated (policy-installed) |
| **MV3 compatibility** | Full | Requires enterprise policy |
| **Download blocking** | Pause/resume flow | Cancel immediately |
| **Upload blocking** | Content script (DOM) | WebRequest (network) |
| **Coverage gaps** | fetch/XHR uploads | None for forms |
| **User experience** | Can resume downloads | Immediate block |

### Content Analysis Location

| Variant | Where Analysis Happens | Sync/Async |
|---------|------------------------|------------|
| Enterprise (download) | Background, on headers | Sync |
| Enterprise (upload) | Background, on request | Sync |
| Standard (download) | Background, on created | Async |
| Standard (upload) | Background, via message | Async |

---

## 8. What CANNOT Be Done

### With Any API:
1. **Read downloaded file content** - No API exposes response body
2. **Block JSON POST bodies** - Not accessible in webRequest
3. **Resume a cancelled webRequest** - Once cancelled, gone
4. **Intercept Service Worker fetches** - Different execution context

### Workarounds:
1. **File content scanning** → Native messaging to external scanner
2. **JSON body blocking** → Proxy server or enterprise network policies
3. **Full coverage** → Combine webRequest + content scripts + native messaging

---

## 9. Recommendation Summary

| Use Case | Recommended Approach |
|----------|---------------------|
| Block downloads by extension/MIME | Downloads API (pause/cancel) |
| Block downloads by URL pattern | WebRequest (onBeforeRequest) |
| Scan download content | Native messaging (external tool) |
| Block form uploads by content | Content Script + FileReader |
| Block all uploads by content | WebRequest (enterprise) + Content Script (standard) |
| Block fetch/XHR uploads | WebRequest only (limited) |
| Maximum upload coverage | Both variants combined |
