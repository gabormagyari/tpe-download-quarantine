# Extension Requirements

## Overview

This browser extension provides data loss prevention (DLP) capabilities through download quarantine and upload blocking features. It is available in two variants:

- **Standard Variant**: Uses the Downloads API (requires `downloads` permission)
- **Enterprise Variant**: Uses the webRequest API with blocking capabilities (requires `webRequestBlocking` permission)

---

## 1. Download Quarantine (Existing)

### 1.1 Core Functionality
- Intercept file downloads before they complete
- Evaluate downloads against configurable rules
- Quarantine suspicious downloads for user review
- Support release or permanent block actions

### 1.2 Blocking Rules
- Block downloads by file extension (e.g., `.exe`, `.msi`, `.bat`, `.cmd`, `.ps1`, `.vbs`, `.js`, `.jar`)
- Configurable list of blocked extensions via settings

### 1.3 Variant-Specific Implementation

#### Standard Variant
- Uses `chrome.downloads.onCreated` and `chrome.downloads.onChanged` events
- Pauses downloads for quarantine evaluation
- Resumes or cancels downloads based on user action

#### Enterprise Variant
- Uses `chrome.webRequest.onBeforeRequest` with `blocking` option
- Intercepts requests before download begins
- Returns `{ cancel: true }` to block downloads immediately

### 1.4 Quarantine State
- Pending: Download intercepted, awaiting evaluation
- Evaluating: Currently being analyzed
- Released: User approved, download proceeds
- Blocked: User rejected or auto-blocked, download cancelled

### 1.5 History Tracking
- Maintain history of blocked downloads
- Display reason for blocking
- Allow clearing history

### 1.6 Notifications
- Show browser notifications when downloads are blocked
- Configurable enable/disable via settings

---

## 2. Upload Blocking (New)

### 2.1 Core Functionality
- Analyze file content before upload
- Block uploads containing sensitive or prohibited content
- Support configurable patterns for content matching
- Demo implementation blocks files containing "almafa" (case-insensitive)

### 2.2 Content Analysis
- Text pattern matching (substring search, case-insensitive)
- Extensible matcher architecture for future patterns:
  - PII detection (SSN, credit cards, emails)
  - Sensitive data patterns (API keys, tokens)
  - Custom regex patterns

### 2.3 Variant-Specific Implementation

#### Enterprise Variant
- Uses `chrome.webRequest.onBeforeRequest` with `requestBody` access
- Intercepts POST/PUT requests containing form data
- Decodes file content from `ArrayBuffer` in `formData`
- Synchronously analyzes content and returns `{ cancel: true }` to block
- Shows notification when upload is blocked

#### Standard Variant
- Uses content script injected into all pages
- Monitors `<form>` submit events (capture phase)
- Monitors `<input type="file">` change events
- Monitors drag-and-drop file events
- Reads file content using `FileReader` API
- Sends content to background script for analysis via messaging
- Blocks submission with `event.preventDefault()` if content matches
- Shows user feedback (alert) when upload is blocked
- **Limitation**: Cannot block fetch/XHR uploads already in-flight (can only warn)

### 2.4 Settings
- `uploadBlockingEnabled`: Enable/disable upload blocking (default: true)
- `uploadPatterns`: List of patterns to match against file content
- `maxUploadScanSizeBytes`: Maximum file size to scan (default: 10MB)

### 2.5 Pattern Configuration
Each upload pattern has:
- `id`: Unique identifier
- `pattern`: Text pattern to search for
- `enabled`: Whether the pattern is active
- `severity`: low | medium | high | critical
- `description`: Human-readable description

### 2.6 Blocked Upload Tracking
- Track blocked uploads with:
  - URL where upload was attempted
  - Filename and file size
  - Timestamp
  - Matched patterns
  - Blocked reason
  - Source (form, drag-drop, fetch)

---

## 3. User Interface

### 3.1 Popup
- Status indicator (active/disabled)
- Quick enable/disable toggle
- List of quarantined downloads with release/block actions
- Recently blocked downloads
- Recently blocked uploads (new)
- Link to settings page

### 3.2 Options Page
- General Settings:
  - Enable/disable protection
  - Enable/disable notifications
  - Auto-release safe downloads
  - Quarantine timeout
- Download Blocking:
  - Manage blocked file extensions
- Upload Blocking (new):
  - Enable/disable upload blocking
  - Manage upload patterns
  - Max file size for scanning
- History:
  - Blocked downloads history
  - Blocked uploads history (new)
  - Clear history

---

## 4. Technical Architecture

### 4.1 Module Structure
```
src/
  background/
    index.ts                 # Service worker entry
    messageHandler.ts        # Message routing
    webRequestHandler.ts     # Enterprise: webRequest handling
    downloadsHandler.ts      # Standard: Downloads API handling
    quarantineManager.ts     # Quarantine state management
    evaluationEngine.ts      # Download evaluation logic
    contentAnalysis/         # Upload content analysis (new)
      index.ts               # Barrel exports
      types.ts               # Analysis types
      contentAnalyzer.ts     # Main analyzer
      matchers/
        textPatternMatcher.ts
  content/                   # Standard variant only (new)
    index.ts                 # Content script entry
    uploadBlocker.ts         # Upload blocking logic
  shared/
    types/
      index.ts
      settings.ts
      messages.ts
      quarantine.ts
      upload.ts              # New upload types
    storage/
    messaging/
  popup/
  options/
```

### 4.2 Message Types
- `ANALYZE_FILE_UPLOAD`: Content script sends file for analysis
- `FILE_UPLOAD_ANALYSIS_RESULT`: Background returns analysis result
- `GET_BLOCKED_UPLOADS`: Request blocked uploads list
- `UPLOAD_BLOCKED`: Notification of blocked upload

### 4.3 Permissions

#### Standard Variant
- `downloads`: Access Downloads API
- `storage`: Store settings and state
- `notifications`: Show browser notifications

#### Enterprise Variant
- `webRequest`: Intercept web requests
- `webRequestBlocking`: Block requests synchronously
- `storage`: Store settings and state
- `notifications`: Show browser notifications
- `<all_urls>` (host permission): Access all URLs

---

## 5. Future Roadmap

### 5.1 Enhanced Content Detection
- PII Matcher: SSN (xxx-xx-xxxx), credit cards (Luhn validation), email addresses
- Sensitive Data Matcher: AWS keys, API tokens, private keys
- Regex Matcher: Custom user-defined patterns

### 5.2 Advanced Features
- File hash reputation checking (integration with threat intelligence)
- Native messaging for deeper OS integration
- Admin policy management for enterprise deployment
- Audit logging and reporting

### 5.3 UI Improvements
- Real-time upload monitoring dashboard
- Pattern testing interface
- Import/export configuration

---

## 6. Testing

### 6.1 Download Quarantine
1. Download file with blocked extension (.exe)
2. Verify download is blocked and notification shown
3. Verify blocked download appears in history

### 6.2 Upload Blocking

#### Enterprise Variant
1. Build with `npm run build:enterprise`
2. Load in Chrome developer mode
3. Create text file containing "almafa"
4. Upload to file.io or similar service
5. Verify: blocked notification, upload fails

#### Standard Variant
1. Build with `npm run build:standard`
2. Load in Chrome developer mode
3. Create text file containing "almafa"
4. Upload via HTML form
5. Verify: alert shown, form submission prevented

### 6.3 Settings
1. Disable upload blocking
2. Verify upload succeeds
3. Re-enable and add custom pattern
4. Verify new pattern blocks matching content
