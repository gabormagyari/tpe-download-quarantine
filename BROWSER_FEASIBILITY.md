# Cross-Browser Extension Feasibility: File Handling Capabilities

## 1. Executive Summary

### Overall Feasibility Rating

| Browser | Download Control | Upload Control | Content Scanning | Overall Rating |
|---------|------------------|----------------|------------------|----------------|
| **Chromium** | ⚠️ Limited | ⚠️ Limited | ⚠️ Limited | ⭐⭐⭐ |
| **Firefox** | ✅ Full | ✅ Full | ✅ Full | ⭐⭐⭐⭐⭐ |
| **Safari** | ❌ None | ⚠️ Limited | ⚠️ Limited | ⭐⭐ |

### Quick Verdict

- **Best Platform**: Firefox offers the most complete feature set with `webRequestBlocking` available to all extensions under MV3
- **Chrome/Chromium**: Requires workarounds; DNR provides limited blocking, no content inspection
- **Safari**: Most restrictive; content scripts are the primary viable approach

---

## 2. Master Comparison Table

| Feature | Chromium | Firefox | Safari |
|---------|----------|---------|--------|
| **Downloads API** | ✅ Full | ✅ Full | ❌ None |
| **Download Event Listener** | ✅ `onCreated`, `onChanged` | ✅ `onCreated`, `onChanged` | ❌ None |
| **Download Pause/Resume** | ✅ `pause()`, `resume()` | ✅ `pause()`, `resume()` | ❌ None |
| **Download Cancel** | ✅ `cancel()` | ✅ `cancel()` | ❌ None |
| **Download Content Access** | ✅ Via file path | ✅ Via file path | ❌ None |
| **WebRequest Blocking** | ❌ MV3 removed | ✅ Full | ❌ Read-only |
| **WebRequest Modify Headers** | ❌ MV3 removed | ✅ Full | ❌ None |
| **Request Body Access** | ❌ No | ✅ `requestBody` | ❌ None |
| **Upload Interception** | ⚠️ DNR block only | ✅ Block + Inspect | ❌ None |
| **Declarative Net Request** | ✅ Available | ✅ Available | ✅ Available |
| **DNR Dynamic Rules** | ✅ 30,000 | ✅ 30,000 | ⚠️ Limited |
| **Content Scripts** | ✅ Full | ✅ Full | ✅ Full |
| **Form Interception (CS)** | ✅ Full | ✅ Full | ✅ Full |
| **Service Worker** | ✅ MV3 | ✅ MV3 (or background) | ✅ MV3 |
| **File System Access** | ⚠️ Limited | ⚠️ Limited | ❌ None |

### Legend
- ✅ Fully supported
- ⚠️ Partial/Limited support
- ❌ Not available

---

## 3. File Data Access Summary

This table summarizes what file metadata and content is accessible through each browser API and method:

| Data Type | Chromium (Downloads API) | Chromium (Content Script) | Firefox (Downloads API) | Firefox (WebRequest) | Firefox (Content Script) | Safari (Content Script) |
|-----------|-------------------------|--------------------------|------------------------|---------------------|-------------------------|------------------------|
| **Filename** | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ |
| **Extension** | ✅ (from filename) | ✅ | ✅ (from filename) | ❌ | ✅ | ✅ |
| **MIME Type** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **File Size** | ✅ totalBytes | ✅ | ✅ totalBytes | ⚠️ (from headers) | ✅ | ✅ |
| **Upload Content** | ❌ | ✅ (FileReader) | ❌ | ✅ requestBody.raw | ✅ (FileReader) | ✅ (FileReader) |
| **Download Content** | ❌ (path only) | ❌ | ❌ (path only) | ✅ filterResponseData | ❌ | ❌ |
| **Source URL** | ✅ | ⚠️ (link href) | ✅ | ✅ | ⚠️ (link href) | ⚠️ (link href) |
| **Upload Hash** | ❌ | ✅ (can compute) | ❌ | ✅ (can compute) | ✅ (can compute) | ✅ (can compute) |
| **Download Hash** | ❌ | ❌ | ❌ | ✅ (can compute) | ❌ | ❌ |
| **Referrer** | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ |

### Notes

- **Downloads API (path only)**: Returns the local file path after download completes; extension cannot directly read file contents from this path due to sandboxing
- **Content Script (FileReader)**: Can read file contents when user selects files via `<input type="file">` or drag-and-drop; cannot access downloaded files
- **WebRequest requestBody.raw**: Firefox's `requestBody.raw` provides access to upload data bytes before the request is sent
- **WebRequest filterResponseData**: Firefox's `filterResponseData()` API allows intercepting and reading response body bytes during download
- **Link href**: Source URL can be obtained from the anchor element's `href` attribute, but may not reflect final URL after redirects
- **Hash computation**: Requires access to file content; only possible where content access is available

---

## 4. Chromium (Chrome/Edge)

### 4.1 Downloads API

The Downloads API (`chrome.downloads`) provides comprehensive download management:

```javascript
// Listen for new downloads
chrome.downloads.onCreated.addListener((downloadItem) => {
  console.log('Download started:', downloadItem.url);
  console.log('Filename:', downloadItem.filename);
  console.log('File size:', downloadItem.totalBytes);
});

// Pause a download for scanning
chrome.downloads.pause(downloadId, () => {
  // Download paused, can now scan
});

// Resume after scan completes
chrome.downloads.resume(downloadId);

// Cancel if threat detected
chrome.downloads.cancel(downloadId);

// Access downloaded file
chrome.downloads.search({id: downloadId}, (results) => {
  const filePath = results[0].filename;
  // File is accessible at this path
});
```

**Key Capabilities:**
- Event-driven download monitoring
- Pause/resume/cancel control
- Access to file path after download
- Metadata access (URL, MIME type, file size)

### 4.2 WebRequest API Limitations (MV3)

With MV3, standard store-installed extensions cannot use `webRequestBlocking`. Must use Declarative Net Request:

```javascript
// Static rules in manifest.json or dynamic rules
chrome.declarativeNetRequest.updateDynamicRules({
  addRules: [{
    id: 1,
    priority: 1,
    action: { type: "block" },
    condition: {
      urlFilter: "malware-domain.com",
      resourceTypes: ["main_frame", "sub_frame", "xmlhttprequest"]
    }
  }]
});
```

**Limitations:**
- No request body access
- No synchronous decision-making
- Pattern-based blocking only
- Cannot inspect file content before upload

### 4.3 Content Scripts

Content scripts provide DOM-level interception capabilities:

```javascript
// Intercept form submissions
document.addEventListener('submit', (e) => {
  const form = e.target;
  const formData = new FormData(form);

  // Check for file inputs
  for (let [key, value] of formData.entries()) {
    if (value instanceof File) {
      e.preventDefault();
      // Send to background for scanning
      chrome.runtime.sendMessage({
        type: 'SCAN_FILE',
        fileName: value.name,
        fileSize: value.size,
        fileType: value.type
      });
    }
  }
}, true);

// Read file content for scanning
async function readFileContent(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}
```

### 4.4 MV3 Impact Summary

| Capability | MV2 | MV3 |
|------------|-----|-----|
| webRequestBlocking | ✅ | ❌ |
| Background pages | ✅ | ❌ (Service Worker) |
| Persistent background | ✅ | ❌ |
| Host permissions | Install-time | Runtime |
| Remote code | ✅ | ❌ |

---

## 5. Firefox

### 5.1 Key Advantage: webRequestBlocking in MV3

Firefox's MV3 implementation **retains `webRequestBlocking`** for all extensions, not just enterprise:

```javascript
// Works for ALL Firefox extensions under MV3
browser.webRequest.onBeforeRequest.addListener(
  async (details) => {
    // Full synchronous blocking capability
    if (await scanForThreats(details)) {
      return { cancel: true };
    }
    return {};
  },
  { urls: ["<all_urls>"] },
  ["blocking", "requestBody"]
);
```

### 5.2 Downloads API

Nearly identical to Chrome, using promise-based `browser.*` namespace:

```javascript
// Promise-based API
browser.downloads.onCreated.addListener(async (downloadItem) => {
  // Pause immediately
  await browser.downloads.pause(downloadItem.id);

  // Scan file
  const isSafe = await scanDownload(downloadItem);

  if (isSafe) {
    await browser.downloads.resume(downloadItem.id);
  } else {
    await browser.downloads.cancel(downloadItem.id);
    // Show warning to user
  }
});
```

### 5.3 WebRequest API

Full capabilities available:

```javascript
// Upload interception with body access
browser.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.method === 'POST' && details.requestBody) {
      // Access raw upload data
      if (details.requestBody.raw) {
        const bytes = details.requestBody.raw[0].bytes;
        // Scan bytes for malware signatures
      }

      // Access form data
      if (details.requestBody.formData) {
        for (const [key, values] of Object.entries(details.requestBody.formData)) {
          // Inspect form field values
        }
      }
    }
    return {};
  },
  { urls: ["<all_urls>"] },
  ["blocking", "requestBody"]
);
```

### 5.4 API Namespace Difference

```javascript
// Chrome/Chromium (callback-based, also supports promises in MV3)
chrome.downloads.pause(id, callback);

// Firefox (promise-based)
await browser.downloads.pause(id);

// Cross-browser compatibility
const api = typeof browser !== 'undefined' ? browser : chrome;
```

### 5.5 Firefox-Specific Considerations

| Aspect | Details |
|--------|---------|
| Background scripts | Both Event Pages and Service Workers supported |
| Manifest version | MV2 still supported, MV3 available |
| Extension signing | Required for distribution (AMO) |
| Temporary install | Available for development |
| `requestBody` access | Full access with permission |

---

## 6. Safari

### 6.1 Overview of Limitations

Safari Web Extensions have the most restrictive API surface:

| Feature | Availability |
|---------|--------------|
| Downloads API | ❌ Not available |
| WebRequest blocking | ❌ Read-only |
| WebRequest modify | ❌ Not available |
| Request body access | ❌ Not available |
| DNR | ⚠️ Basic support |
| Content Scripts | ✅ Available |

### 6.2 No Downloads API

Safari provides no `browser.downloads` or equivalent API:
- Cannot monitor download events
- Cannot pause/resume/cancel downloads
- Cannot access downloaded file paths
- No programmatic download control

**Impact**: Download protection must rely on:
1. Content scripts intercepting download links before navigation
2. DNR rules blocking known-bad URLs

### 6.3 WebRequest Read-Only

```javascript
// Safari only allows observing, not blocking
browser.webRequest.onBeforeRequest.addListener(
  (details) => {
    // Can log/observe but cannot return {cancel: true}
    console.log('Request observed:', details.url);
  },
  { urls: ["<all_urls>"] }
  // Note: "blocking" not supported
);
```

### 6.4 Declarative Net Request Limitations

Safari supports DNR but with restrictions:

```javascript
// Limited dynamic rules
browser.declarativeNetRequest.updateDynamicRules({
  addRules: [{
    id: 1,
    action: { type: "block" },
    condition: { urlFilter: "malware.com" }
  }]
});
```

**Limitations:**
- Fewer supported rule types
- Lower dynamic rule limits
- No regex rules in some versions
- No content inspection

### 6.5 Content Scripts: Primary Tool

Content scripts are the only viable approach for Safari file protection:

```javascript
// Intercept file input selections
document.querySelectorAll('input[type="file"]').forEach(input => {
  input.addEventListener('change', async (e) => {
    const files = e.target.files;
    for (const file of files) {
      const shouldBlock = await scanFile(file);
      if (shouldBlock) {
        e.preventDefault();
        e.target.value = ''; // Clear selection
        showWarning('Potentially malicious file blocked');
      }
    }
  });
});

// Intercept download links
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href]');
  if (link && isDownloadLink(link)) {
    e.preventDefault();
    // Check URL before allowing navigation
    checkUrlAndProceed(link.href);
  }
}, true);

// Read file content for scanning
async function scanFile(file) {
  const buffer = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buffer);
  // Check hash against known threats or scan content
  return checkThreatDatabase(hash);
}
```

### 6.6 Safari-Specific Considerations

| Aspect | Details |
|--------|---------|
| Extension packaging | Requires Xcode project with containing app |
| Content Scripts | Primary method for file handling |
| DNR | Basic URL blocking only |
| File content access | Only via user-initiated file selection |
| Protection level | Limited compared to other browsers |

### 6.7 iOS Additional Restrictions

| Restriction | Impact |
|-------------|--------|
| Limited background execution | Scanning must be fast |
| No file system access | Cannot access downloads folder |
| Sandboxed environment | Very limited capabilities |
| App Store requirements | Must pass Apple review |

---

## 7. Recommended Architecture Per Browser

### 7.1 Chromium Strategy

```
┌─────────────────────────────────────────────────────────────┐
│                    CHROMIUM STRATEGY                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Store-Installed Extension              │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  • Chrome Web Store distribution                    │   │
│  │  • Downloads API for download monitoring            │   │
│  │  • DNR for URL-based blocking                      │   │
│  │  • Content Scripts for form/file interception      │   │
│  │  • FileReader API for content scanning             │   │
│  │                                                     │   │
│  │  Capabilities:                                      │   │
│  │  ✅ Monitor and control downloads                   │   │
│  │  ✅ Block known-bad URLs (pattern-based)           │   │
│  │  ✅ Scan files selected by user                    │   │
│  │  ⚠️ Cannot inspect uploads at network level        │   │
│  │  ⚠️ No request body access                         │   │
│  │                                                     │   │
│  │  Protection Level: ⭐⭐⭐ Medium                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 7.2 Firefox: Single Full-Featured Variant

```
┌─────────────────────────────────────────────────────────────┐
│                    FIREFOX STRATEGY                         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Universal Edition                       │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  • Firefox Add-ons (AMO) distribution              │   │
│  │  • webRequestBlocking (ALL users)                   │   │
│  │  • Full request body access                         │   │
│  │  • Downloads API with pause/resume                  │   │
│  │  • Content Scripts                                  │   │
│  │                                                     │   │
│  │  Capabilities:                                      │   │
│  │  ✅ Full download monitoring and control            │   │
│  │  ✅ Block and inspect uploads                       │   │
│  │  ✅ Access request body for scanning               │   │
│  │  ✅ Synchronous blocking decisions                  │   │
│  │                                                     │   │
│  │  Protection Level: ⭐⭐⭐⭐⭐ Full                    │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 7.3 Safari: Content Script Focus

```
┌─────────────────────────────────────────────────────────────┐
│                    SAFARI STRATEGY                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Safari Web Extension                    │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  • App Store distribution                           │   │
│  │  • Content Scripts (primary protection method)     │   │
│  │  • DNR for basic URL blocking                      │   │
│  │                                                     │   │
│  │  Capabilities:                                      │   │
│  │  ⚠️ Intercept download links (before click)        │   │
│  │  ⚠️ Scan user-selected files                       │   │
│  │  ⚠️ Block known-bad URLs (pattern-based)           │   │
│  │  ❌ No download API                                 │   │
│  │  ❌ No upload interception                          │   │
│  │                                                     │   │
│  │  Protection Level: ⭐⭐ Limited                      │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 8. Implementation Complexity Rating

### 8.1 Development Effort

| Browser | Initial Development | API Complexity | Testing Effort |
|---------|---------------------|----------------|----------------|
| **Chromium** | Medium | Low | Medium |
| **Firefox** | Low-Medium | Low | Medium |
| **Safari** | High | High | Very High |

### 8.2 Detailed Complexity Breakdown

#### Chromium

| Aspect | Complexity | Notes |
|--------|------------|-------|
| Downloads API | Low | Well-documented, stable |
| Content Scripts | Low | Standard DOM manipulation |
| DNR rules | Medium | Static rule configuration |
| MV3 Service Worker | Medium | Lifecycle constraints |
| File scanning via CS | Medium | FileReader API usage |

#### Firefox

| Aspect | Complexity | Notes |
|--------|------------|-------|
| Downloads API | Low | Similar to Chrome |
| Content Scripts | Low | Standard implementation |
| webRequestBlocking | Low | Available without restrictions |
| Promise-based API | Low | Modern async patterns |
| Cross-browser compat | Medium | Need polyfill layer |

#### Safari

| Aspect | Complexity | Notes |
|--------|------------|-------|
| Xcode project setup | High | Requires containing app |
| Content Scripts | Medium | Limited API surface |
| App Store submission | High | Review process |
| iOS considerations | Very High | Additional restrictions |

### 8.3 Maintenance Considerations

| Browser | Update Frequency | Breaking Changes Risk | Support Effort |
|---------|------------------|----------------------|----------------|
| Chromium | High (6 weeks) | Medium (MV3 ongoing) | Medium |
| Firefox | Medium (4 weeks) | Low | Low |
| Safari | Low (yearly major) | Medium | High |

### 8.4 Feature Parity Achievability

| Feature | Chromium | Firefox | Safari |
|---------|----------|---------|--------|
| Download blocking | ✅ | ✅ | ⚠️ (links only) |
| Download scanning | ✅ | ✅ | ❌ |
| Upload blocking | ⚠️ (CS only) | ✅ | ⚠️ (CS only) |
| Upload scanning | ⚠️ (CS only) | ✅ | ⚠️ (CS only) |
| Real-time protection | ⚠️ | ✅ | ⚠️ |

### 8.5 Recommended Development Priority

1. **Firefox** - Best ROI, full features, single variant
2. **Chromium** - Large market share, acceptable protection level with content scripts
3. **Safari** - Only if Apple ecosystem is critical; limited capabilities

---

## Appendix A: Manifest Examples

### Chromium MV3

```json
{
  "manifest_version": 3,
  "name": "File Protection Extension",
  "version": "1.0.0",
  "permissions": [
    "downloads",
    "declarativeNetRequest",
    "storage"
  ],
  "host_permissions": ["<all_urls>"],
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [{
    "matches": ["<all_urls>"],
    "js": ["content.js"]
  }],
  "declarative_net_request": {
    "rule_resources": [{
      "id": "ruleset_1",
      "enabled": true,
      "path": "rules.json"
    }]
  }
}
```

### Firefox MV3

```json
{
  "manifest_version": 3,
  "name": "File Protection Extension",
  "version": "1.0.0",
  "permissions": [
    "downloads",
    "webRequest",
    "webRequestBlocking",
    "storage"
  ],
  "host_permissions": ["<all_urls>"],
  "background": {
    "scripts": ["background.js"]
  },
  "content_scripts": [{
    "matches": ["<all_urls>"],
    "js": ["content.js"]
  }]
}
```

### Safari (Info.plist excerpt)

```xml
<key>SFSafariWebExtensionBackgroundScript</key>
<string>background.js</string>
<key>SFSafariContentScriptFiles</key>
<array>
  <string>content.js</string>
</array>
<key>SFSafariAllowedDomains</key>
<array>
  <string>*</string>
</array>
```

---

## Appendix B: Quick Reference Decision Matrix

| Question | Chromium | Firefox | Safari |
|----------|----------|---------|--------|
| Can block downloads? | ✅ | ✅ | ⚠️ (links only) |
| Can scan downloads? | ✅ | ✅ | ❌ |
| Can block uploads? | ⚠️ CS | ✅ | ⚠️ CS |
| Can scan uploads? | ⚠️ CS | ✅ | ⚠️ CS |
| App store distribution? | Yes | Yes | Yes |
| Full request body access? | ❌ | ✅ | ❌ |
| webRequestBlocking? | ❌ | ✅ | ❌ |

**Legend:**
- CS = Content Scripts only (user-initiated file selection)
- ⚠️ = Partial capability with limitations
