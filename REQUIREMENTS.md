# Download Quarantine Extension - Functional Requirements

## 1. Overview

| Attribute | Value |
|-----------|-------|
| **Project Name** | Download Quarantine Extension |
| **Version** | 1.0.0 |
| **Platform** | Chrome Extension (Manifest V3) |
| **Purpose** | Enterprise download security and quarantine management |

The Download Quarantine Extension intercepts file downloads, evaluates them against configurable security policies, and quarantines suspicious files for user review before allowing them to complete.

---

## 2. Core Functional Requirements

### 2.1 Download Interception

#### REQ-DL-001: Download Detection
- The extension SHALL detect all file downloads initiated in the browser.
- The extension SHALL capture download metadata including:
  - Source URL
  - Filename
  - File extension
  - MIME type
  - Tab ID (when available)
  - Download ID / Request ID

#### REQ-DL-002: Interception Methods
The extension SHALL support two interception methods based on build variant:

| Variant | Method | API Used |
|---------|--------|----------|
| Standard | Downloads API | `chrome.downloads.onCreated` |
| Enterprise | Web Request API | `chrome.webRequest.onBeforeRequest`, `chrome.webRequest.onHeadersReceived` |

#### REQ-DL-003: Download Pausing
- **Standard Variant**: The extension SHALL pause downloads using `chrome.downloads.pause()` upon detection.
- **Enterprise Variant**: The extension SHALL use blocking web request listeners to prevent downloads from starting.

#### REQ-DL-004: Content Type Detection
The extension SHALL identify downloads based on:
- Content-Disposition header containing "attachment"
- Content-Type matching known download MIME types:
  - `application/octet-stream`
  - `application/x-msdownload`
  - `application/x-msdos-program`
  - `application/zip`
  - `application/x-zip-compressed`
  - `application/x-rar-compressed`
  - `application/x-7z-compressed`
- URL ending with blocked file extensions

#### REQ-DL-005: Filename Extraction
The extension SHALL extract filenames from:
1. Content-Disposition header (primary, supports UTF-8 encoded filenames)
2. URL path (fallback)
3. Download item filename (when available)

---

### 2.2 Evaluation Engine

#### REQ-EVAL-001: Extension-Based Blocking
- The extension SHALL block downloads based on configurable file extension list.
- Default blocked extensions: `.exe`, `.msi`, `.bat`, `.cmd`, `.ps1`, `.vbs`, `.js`, `.jar`
- Extension matching SHALL be case-insensitive.

#### REQ-EVAL-002: Evaluation Result
Each download evaluation SHALL produce a result containing:
- `allowed`: Boolean indicating if download is permitted
- `reason`: Optional string explaining why download was blocked

#### REQ-EVAL-003: Disabled State Handling
When the extension is disabled (`enabled: false`):
- All downloads SHALL be allowed.
- Evaluation SHALL return `{ allowed: true, reason: 'Extension disabled' }`.

#### REQ-EVAL-004: Quarantine Decision Logic
The extension SHALL quarantine a request when ANY of the following conditions are met:
1. Content-Disposition header contains "attachment"
2. Content-Type matches known download MIME types
3. URL ends with a blocked file extension

---

### 2.3 Quarantine Management

#### REQ-QM-001: Quarantine Item Lifecycle
Each quarantine item SHALL progress through the following statuses:

| Status | Description |
|--------|-------------|
| `pending` | Item created, awaiting evaluation |
| `evaluating` | Evaluation in progress |
| `released` | User approved download |
| `blocked` | Download blocked (by policy or user) |

#### REQ-QM-002: Quarantine Item Data Structure
Each quarantine item SHALL contain:
- `id`: Unique identifier (timestamp + random string)
- `url`: Source URL of download
- `filename`: Name of the file
- `fileExtension`: File extension (including dot)
- `mimeType`: MIME type of the content
- `status`: Current quarantine status
- `timestamp`: Unix timestamp of creation
- `tabId`: Optional browser tab ID
- `requestId`: Optional web request ID
- `downloadId`: Optional download API ID
- `blockedReason`: Optional reason for blocking

#### REQ-QM-003: Manual Release
- Users SHALL be able to manually release quarantined items.
- Released items SHALL be removed from the quarantine queue.
- **Standard Variant**: Releasing SHALL resume the paused download via `chrome.downloads.resume()`.

#### REQ-QM-004: Manual Block
- Users SHALL be able to manually block quarantined items.
- Blocked items SHALL be:
  1. Added to blocked history
  2. Removed from the quarantine queue
  3. Cancelled (Standard Variant: via `chrome.downloads.cancel()`)

#### REQ-QM-005: Auto-Release
- When `autoReleaseUnblockedTypes` is enabled, downloads that pass evaluation SHALL be automatically released without user intervention.

#### REQ-QM-006: Blocked History
- The extension SHALL maintain a history of blocked downloads.
- History SHALL be limited to a maximum of 100 items (FIFO).
- Blocked history SHALL persist in local storage across sessions.
- Users SHALL be able to clear blocked history.

#### REQ-QM-007: Session vs Persistent Storage
- Active quarantine items SHALL be stored in session storage (cleared on browser restart).
- Blocked history SHALL be stored in local storage (persists across sessions).

---

### 2.4 File Extension Blocking

#### REQ-EXT-001: Default Blocked Extensions
The extension SHALL ship with the following default blocked extensions:
- `.exe` - Windows executable
- `.msi` - Windows installer
- `.bat` - Batch script
- `.cmd` - Command script
- `.ps1` - PowerShell script
- `.vbs` - VBScript
- `.js` - JavaScript file
- `.jar` - Java archive

#### REQ-EXT-002: Extension Management
- Users SHALL be able to add new file extensions to the blocklist.
- Users SHALL be able to remove file extensions from the blocklist.
- Extensions without leading dot SHALL have it automatically prepended.
- Extensions SHALL be normalized to lowercase.

---

## 3. User Interface Requirements

### 3.1 Popup UI

#### REQ-UI-POPUP-001: Status Display
The popup SHALL display:
- Extension enabled/disabled status indicator (visual dot)
- Status text ("Active" or "Disabled")

#### REQ-UI-POPUP-002: Quick Toggle
The popup SHALL provide a toggle switch to enable/disable the extension.

#### REQ-UI-POPUP-003: Quarantine List
- The popup SHALL display all currently quarantined items.
- Each item SHALL show:
  - Filename (with tooltip for full name)
  - File extension
  - Timestamp (formatted as HH:MM)
- Empty state: "No quarantined downloads"

#### REQ-UI-POPUP-004: Item Actions
Each quarantine item SHALL have action buttons:
- **Release**: Approve and allow download
- **Block**: Block and add to history

#### REQ-UI-POPUP-005: Recent History
- The popup SHALL display the 5 most recent blocked downloads.
- Each history item SHALL show:
  - Filename
  - Blocked reason
- Empty state: "No blocked downloads"

#### REQ-UI-POPUP-006: Settings Access
The popup SHALL provide a button to open the full settings/options page.

---

### 3.2 Options/Settings Page

#### REQ-UI-OPT-001: Extension Toggle
The options page SHALL provide a toggle to enable/disable the extension.

#### REQ-UI-OPT-002: Notifications Toggle
The options page SHALL provide a toggle to enable/disable desktop notifications.

#### REQ-UI-OPT-003: Auto-Release Toggle
The options page SHALL provide a toggle for auto-releasing unblocked file types.

#### REQ-UI-OPT-004: Quarantine Timeout
- The options page SHALL provide an input for configuring quarantine timeout.
- Input SHALL be in seconds (stored internally as milliseconds).
- Default: 30 seconds (30000ms)

#### REQ-UI-OPT-005: Extension Management UI
The options page SHALL provide:
- Input field for adding new file extensions
- List of currently blocked extensions with remove buttons
- Visual tag-style display of extensions

#### REQ-UI-OPT-006: Blocked History View
- The options page SHALL display the complete blocked history.
- Each item SHALL show:
  - Filename
  - Date and time
  - File extension
  - Blocked reason
- Empty state: "No blocked downloads"

#### REQ-UI-OPT-007: Clear History
The options page SHALL provide a button to clear all blocked history.

#### REQ-UI-OPT-008: Save Feedback
The options page SHALL display a visual indicator when settings are saved.

---

## 4. Configuration Requirements

### 4.1 User Settings

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `enabled` | boolean | `true` | Master enable/disable switch |
| `blockedExtensions` | string[] | See REQ-EXT-001 | List of blocked file extensions |
| `quarantineTimeoutMs` | number | `30000` | Timeout for quarantine decisions (ms) |
| `notificationsEnabled` | boolean | `true` | Enable desktop notifications |
| `autoReleaseUnblockedTypes` | boolean | `false` | Auto-release non-blocked file types |

### 4.2 System Constants

| Constant | Value | Description |
|----------|-------|-------------|
| `MAX_HISTORY_ITEMS` | 100 | Maximum blocked history entries |

---

## 5. System Integration Requirements

### 5.1 Chrome APIs

#### REQ-API-001: Required Permissions
**Standard Variant:**
- `downloads` - Monitor and control downloads
- `storage` - Persist settings and history
- `notifications` - Display desktop notifications

**Enterprise Variant:**
- `webRequest` - Intercept web requests
- `webRequestBlocking` - Block web requests synchronously
- `storage` - Persist settings and history
- `notifications` - Display desktop notifications

#### REQ-API-002: Host Permissions (Enterprise Only)
- Enterprise variant requires `<all_urls>` host permission for web request interception.

### 5.2 Messaging System

#### REQ-MSG-001: Message Types
The extension SHALL support the following message types:

| Message Type | Direction | Description |
|--------------|-----------|-------------|
| `GET_QUARANTINE_STATE` | UI → Background | Request current quarantine state |
| `GET_SETTINGS` | UI → Background | Request current settings |
| `UPDATE_SETTINGS` | UI → Background | Update settings (partial) |
| `RELEASE_ITEM` | UI → Background | Release a quarantine item |
| `BLOCK_ITEM` | UI → Background | Block a quarantine item |
| `CLEAR_HISTORY` | UI → Background | Clear blocked history |
| `QUARANTINE_STATE_CHANGED` | Background → UI | Broadcast state changes |
| `SETTINGS_CHANGED` | Background → UI | Broadcast settings changes |

#### REQ-MSG-002: Response Format
All message responses SHALL follow the structure:
```typescript
{
  success: boolean;
  data?: T;        // Response payload
  error?: string;  // Error message if success is false
}
```

#### REQ-MSG-003: Port Connections
- UI components SHALL establish persistent port connections to the background script.
- The background script SHALL broadcast state changes to all connected ports.
- Ports SHALL be named (`popup` or `options`).

### 5.3 Storage/Persistence

#### REQ-STORE-001: Storage Keys
| Key | Storage Type | Content |
|-----|--------------|---------|
| `extension_settings` | local | Extension settings object |
| `quarantine_state` | session | Active quarantine items |
| `blocked_history` | local | Blocked items history array |

#### REQ-STORE-002: Settings Initialization
On extension install, settings SHALL be initialized with default values if not present.

#### REQ-STORE-003: Session State
Active quarantine items SHALL be cleared on browser restart (session storage).

### 5.4 Notifications

#### REQ-NOTIF-001: Block Notification
When a download is blocked, the extension SHALL display a notification containing:
- Title: "Download Blocked"
- Message: Filename and reason for blocking
- Icon: Extension icon (48px)

#### REQ-NOTIF-002: Notification Setting
Notifications SHALL only be shown when `notificationsEnabled` is `true`.

---

## 6. Build Variants

### 6.1 Standard Variant

| Feature | Implementation |
|---------|----------------|
| Name | "Download Quarantine" |
| Interception | Chrome Downloads API |
| Permissions | `downloads`, `storage`, `notifications` |
| Build output | `dist-standard/` |

#### Standard Variant Behavior
- Uses `chrome.downloads.onCreated` to detect downloads
- Pauses downloads with `chrome.downloads.pause()`
- Resumes approved downloads with `chrome.downloads.resume()`
- Cancels blocked downloads with `chrome.downloads.cancel()`

### 6.2 Enterprise Variant

| Feature | Implementation |
|---------|----------------|
| Name | "Download Quarantine (Enterprise)" |
| Interception | Chrome Web Request API (blocking) |
| Permissions | `webRequest`, `webRequestBlocking`, `storage`, `notifications` |
| Host Permissions | `<all_urls>` |
| Build output | `dist-enterprise/` |

#### Enterprise Variant Behavior
- Uses `chrome.webRequest.onBeforeRequest` with blocking listener
- Uses `chrome.webRequest.onHeadersReceived` for content-type analysis
- Blocks requests synchronously before download starts
- More aggressive interception, suitable for enterprise deployment

### 6.3 Build Configuration
- Build variant is determined by `EXTENSION_VARIANT` environment variable.
- Default variant: `standard`
- Handler selection is compile-time based on `__EXTENSION_VARIANT__` define.

---

## 7. Data Structures

### 7.1 QuarantineItem
```typescript
interface QuarantineItem {
  id: string;
  url: string;
  filename: string;
  fileExtension: string;
  mimeType: string;
  status: 'pending' | 'evaluating' | 'released' | 'blocked';
  timestamp: number;
  tabId?: number;
  requestId?: string;
  downloadId?: number;
  blockedReason?: string;
}
```

### 7.2 QuarantineState
```typescript
interface QuarantineState {
  items: QuarantineItem[];
  blockedHistory: QuarantineItem[];
}
```

### 7.3 ExtensionSettings
```typescript
interface ExtensionSettings {
  enabled: boolean;
  blockedExtensions: string[];
  quarantineTimeoutMs: number;
  notificationsEnabled: boolean;
  autoReleaseUnblockedTypes: boolean;
}
```

### 7.4 EvaluationResult
```typescript
interface EvaluationResult {
  allowed: boolean;
  reason?: string;
}
```

---

## 8. Planned/Future Requirements

### 8.1 Native Messaging for Hash Verification

#### REQ-FUTURE-HASH-001: Native Host Integration
- The extension SHALL support communication with a native host application.
- Native host name: `com.enterprise.download_quarantine`

#### REQ-FUTURE-HASH-002: Hash Check Request
Hash verification requests SHALL include:
- `hash`: The file hash value
- `hashType`: Hash algorithm (`md5`, `sha1`, or `sha256`)
- `filename`: Optional filename

#### REQ-FUTURE-HASH-003: Hash Check Response
Hash verification responses SHALL include:
- `safe`: Boolean indicating if file is safe
- `threat`: Optional threat name if detected
- `confidence`: Confidence score (0-100)
- `scanners`: Array of scanner results

#### REQ-FUTURE-HASH-004: Scanner Integration Points
Potential integrations:
- Local antivirus/EDR
- Enterprise threat feeds
- YARA rules
- Custom malware signatures

### 8.2 URL/Domain Reputation Checking

#### REQ-FUTURE-REP-001: Reputation Services
The extension SHALL support URL/domain reputation checking via:
- Google Safe Browsing API
- VirusTotal URL scanning
- Enterprise threat intelligence feeds
- Custom domain blocklists

#### REQ-FUTURE-REP-002: Reputation Result
Reputation check results SHALL include:
- `safe`: Boolean indicating if URL is safe
- `score`: Safety score (0-100, higher is safer)
- `categories`: Array of URL categories
- `warnings`: Array of warning messages
- `source`: Source of the reputation data

---

## Appendix A: MIME Types for Download Detection

| MIME Type | Description |
|-----------|-------------|
| `application/octet-stream` | Generic binary data |
| `application/x-msdownload` | Windows executable |
| `application/x-msdos-program` | DOS/Windows program |
| `application/zip` | ZIP archive |
| `application/x-zip-compressed` | ZIP archive (alternate) |
| `application/x-rar-compressed` | RAR archive |
| `application/x-7z-compressed` | 7-Zip archive |
| `application/pdf` | PDF document |
| `application/msword` | Microsoft Word document |
| `application/vnd.openxmlformats-officedocument` | Office Open XML |
| `application/vnd.ms-excel` | Microsoft Excel |
| `application/vnd.ms-powerpoint` | Microsoft PowerPoint |

---

## Appendix B: File Structure

```
src/
├── background/
│   ├── index.ts                    # Service worker entry point
│   ├── evaluationEngine.ts         # Download evaluation logic
│   ├── quarantineManager.ts        # Quarantine state management
│   ├── downloadsHandler.ts         # Chrome Downloads API handler
│   ├── webRequestHandler.ts        # Chrome Web Request API handler
│   ├── messageHandler.ts           # Message routing
│   └── handlers/
│       ├── index.ts                # Handler factory
│       ├── types.ts                # Handler interface
│       ├── downloadsHandlerAdapter.ts
│       └── webRequestHandlerAdapter.ts
├── popup/
│   └── main.ts                     # Popup UI logic
├── options/
│   └── main.ts                     # Options page logic
├── shared/
│   ├── constants.ts                # Global constants
│   ├── types/
│   │   ├── index.ts
│   │   ├── quarantine.ts
│   │   ├── settings.ts
│   │   └── messages.ts
│   ├── storage/
│   │   ├── index.ts
│   │   ├── settingsStorage.ts
│   │   └── quarantineStorage.ts
│   └── messaging/
│       └── index.ts
└── future/
    ├── nativeMessaging.ts          # Future: Hash verification
    └── reputationChecker.ts        # Future: URL reputation
```
