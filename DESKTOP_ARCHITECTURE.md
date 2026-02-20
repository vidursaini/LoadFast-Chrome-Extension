# LoadFast Desktop App - Complete Architecture

**Last Updated:** 2025-11-21
**Status:** Design Phase
**Goal:** Production-ready Mac & Windows text expander with cloud sync

---

## 1. OVERVIEW

LoadFast Desktop is a **system-wide text expander** built by forking Espanso and adding cloud sync with loadfast.store. It maintains ALL Espanso features while adding seamless multi-platform synchronization.

### Key Features

**From Espanso (Preserved):**
- ✅ System-wide text expansion (works in ALL applications)
- ✅ Date/time variables (`{{date}}`, `{{time}}`, custom formats)
- ✅ Forms with user input fields
- ✅ Shell command execution
- ✅ Regex-based triggers
- ✅ Clipboard integration
- ✅ Image paste support
- ✅ Case propagation (auto-capitalize)
- ✅ App-specific snippets (different triggers per app)
- ✅ Word boundary detection
- ✅ Cursor positioning
- ✅ Undo with backspace

**LoadFast Additions (New):**
- ✅ Cloud sync with loadfast.store API
- ✅ Categories & favorites
- ✅ Rich text/HTML content
- ✅ Two-way sync (create/edit/delete syncs across devices)
- ✅ Real-time background sync (5-minute interval)
- ✅ Conflict resolution (last-write-wins with timestamps)
- ✅ Offline mode with local cache
- ✅ Secure credential storage (Keychain/Credential Manager)
- ✅ CLI for power users
- ✅ System tray with sync status

---

## 2. PROJECT STRUCTURE (Monorepo)

```
LoadFast-Chrome-Extension/
├── desktop/                          # Desktop app (Espanso fork)
│   ├── loadfast/                     # Main CLI crate
│   ├── loadfast-config/              # Configuration & snippet management
│   ├── loadfast-engine/              # Core expansion engine
│   ├── loadfast-match/               # Pattern matching
│   ├── loadfast-detect/              # Keyboard detection
│   ├── loadfast-inject/              # Text injection
│   ├── loadfast-clipboard/           # Clipboard ops
│   ├── loadfast-render/              # Variable rendering
│   ├── loadfast-ui/                  # System tray UI
│   ├── loadfast-ipc/                 # Inter-process communication
│   ├── loadfast-api-sync/            # ⭐ NEW: API sync module
│   ├── loadfast-modulo/              # Forms UI
│   ├── loadfast-info/                # System info
│   ├── loadfast-mac-utils/           # macOS-specific
│   ├── loadfast-kvs/                 # Key-value store
│   └── loadfast-package/             # Package manager
├── src/                              # Chrome extension (existing)
├── public/                           # Shared assets (logos)
├── docs/                             # Documentation
└── scripts/                          # Build scripts

```

---

## 3. TWO-WAY SYNC ARCHITECTURE

### 3.1 Data Flow

```
┌─────────────────────────────────────────────────────────┐
│                  loadfast.store API                     │
│               (MongoDB backend)                         │
└─────────────────┬───────────────────────────────────────┘
                  │
                  │ JWT Auth + CRUD
                  │
    ┌─────────────┼─────────────┐
    │             │             │
    ▼             ▼             ▼
┌────────┐  ┌─────────┐  ┌────────────┐
│  Web   │  │ Chrome  │  │  Desktop   │
│  App   │  │Extension│  │    App     │
└────────┘  └─────────┘  └────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │  Local Storage   │
                    │  ~/.loadfast/    │
                    │  - sync.yml      │
                    │  - cache.db      │
                    │  - config/       │
                    └──────────────────┘
```

### 3.2 Sync Strategy

**Approach:** Last-Write-Wins with Server Authority

**Process:**
1. **On Startup:**
   - Load local snippets from cache
   - Fetch remote snippets from API
   - Merge: Remote wins if conflict
   - Update local cache

2. **On Local Change (Create/Edit/Delete):**
   - Apply change locally (immediate feedback)
   - Push change to API
   - On success: Update local cache
   - On failure: Retry 3x, then queue for next sync

3. **Background Sync (Every 5 minutes):**
   - Fetch latest from API
   - Compare timestamps
   - Update local if remote is newer
   - Push queued changes

4. **Conflict Resolution:**
   - Use `updated_at` timestamp from API
   - If local change newer: push to API
   - If remote change newer: pull from API
   - No merge conflicts (simple override)

---

## 4. API INTEGRATION LAYER

### 4.1 New Crate: `loadfast-api-sync`

**Location:** `desktop/loadfast-api-sync/`

**Responsibilities:**
- HTTP client for loadfast.store API
- JWT token management
- Snippet CRUD operations
- Format conversion (API ↔ Espanso)
- Error handling & retries

**Key Modules:**

```rust
// loadfast-api-sync/src/lib.rs
pub struct ApiClient {
    base_url: String,
    token: String,
    http_client: reqwest::Client,
}

impl ApiClient {
    // Authentication
    pub async fn verify_token(&self) -> Result<UserInfo>;
    pub async fn refresh_token(&self) -> Result<String>;

    // CRUD Operations
    pub async fn fetch_snippets(&self) -> Result<Vec<ApiSnippet>>;
    pub async fn create_snippet(&self, snippet: &ApiSnippet) -> Result<ApiSnippet>;
    pub async fn update_snippet(&self, snippet: &ApiSnippet) -> Result<ApiSnippet>;
    pub async fn delete_snippet(&self, id: &str) -> Result<()>;

    // Sync
    pub async fn sync(&self, local_snippets: &[Match]) -> Result<SyncResult>;
}

// loadfast-api-sync/src/models.rs
#[derive(Serialize, Deserialize)]
pub struct ApiSnippet {
    #[serde(rename = "_id")]
    pub id: Option<String>,
    pub trigger: String,
    pub label: String,
    pub content: String,
    pub category: String,
    #[serde(rename = "type")]
    pub snippet_type: String,
    #[serde(rename = "isFavorite")]
    pub is_favorite: bool,
}

// loadfast-api-sync/src/converter.rs
pub fn api_to_match(snippet: ApiSnippet) -> Result<Match>;
pub fn match_to_api(match: Match) -> Result<ApiSnippet>;
```

### 4.2 Format Conversion

**Challenge:** Map simple LoadFast snippet to complex Espanso Match

**Simple Snippet (LoadFast API):**
```json
{
  "_id": "123",
  "trigger": ".hello",
  "label": "Greeting",
  "content": "Hello, {{name}}!",
  "category": "Messages",
  "type": "text",
  "isFavorite": false
}
```

**Complex Match (Espanso Internal):**
```rust
Match {
    id: StructId(123),
    cause: MatchCause::Trigger(TriggerCause {
        triggers: vec![".hello".to_string()],
        left_word: true,
        right_word: true,
        propagate_case: true,
        uppercase_style: UpperCasingStyle::Uppercase,
    }),
    effect: MatchEffect::Text(TextEffect {
        replace: "Hello, {{name}}!",
        vars: vec![
            Variable {
                name: "name".to_string(),
                var_type: "choice".to_string(),
                params: {...},
            }
        ],
        format: TextFormat::Plain,
        force_mode: None,
    }),
    label: Some("Greeting".to_string()),
    search_terms: vec!["Messages".to_string()],
}
```

**Conversion Logic:**

```rust
pub fn api_to_match(snippet: ApiSnippet) -> Result<Match> {
    // 1. Parse variables from content ({{varname}})
    let vars = extract_variables(&snippet.content)?;

    // 2. Determine format (HTML, Markdown, or Plain)
    let format = if snippet.content.contains("<") && snippet.content.contains(">") {
        TextFormat::Html
    } else {
        TextFormat::Plain
    };

    // 3. Build trigger cause
    let cause = MatchCause::Trigger(TriggerCause {
        triggers: vec![snippet.trigger],
        left_word: true,
        right_word: true,
        propagate_case: true,
        uppercase_style: UpperCasingStyle::Uppercase,
    });

    // 4. Build text effect
    let effect = MatchEffect::Text(TextEffect {
        replace: snippet.content,
        vars,
        format,
        force_mode: None,
    });

    // 5. Return match
    Ok(Match {
        id: generate_id(&snippet.id.unwrap_or_default()),
        cause,
        effect,
        label: Some(snippet.label),
        search_terms: vec![snippet.category],
    })
}

fn extract_variables(content: &str) -> Result<Vec<Variable>> {
    let re = Regex::new(r"\{\{(\w+)\}\}")?;
    let mut vars = Vec::new();

    for cap in re.captures_iter(content) {
        let var_name = &cap[1];

        // Check if it's a built-in Espanso variable
        let var_type = match var_name {
            "date" => "date",
            "time" => "date",
            "clipboard" => "clipboard",
            _ => "echo", // User-defined variable
        };

        vars.push(Variable {
            id: generate_var_id(),
            name: var_name.to_string(),
            var_type: var_type.to_string(),
            params: build_params(var_name, var_type),
            inject_vars: true,
            depends_on: vec![],
        });
    }

    Ok(vars)
}
```

---

## 5. CONFIGURATION SYSTEM

### 5.1 Sync Configuration File

**Location:** `~/.config/loadfast/sync.yml` (macOS/Linux)
**Location:** `%APPDATA%\loadfast\sync.yml` (Windows)

```yaml
# LoadFast Cloud Sync Configuration
api:
  base_url: "https://loadfast.store"
  environment: "production"  # or "development" for localhost:3000

auth:
  token: ""  # JWT token (stored securely in keychain)
  user_email: ""
  user_id: ""

sync:
  enabled: true
  interval: 300  # seconds (5 minutes)
  on_startup: true
  on_snippet_change: true  # Push immediately on local changes

conflict_resolution:
  strategy: "server_wins"  # or "local_wins" or "manual"

cache:
  enabled: true
  path: "~/.config/loadfast/cache/remote_snippets.db"
  offline_mode: true  # Use cache when offline

categories:
  - "AI Prompts"
  - "Templates"
  - "Messages"
  - "Code"
```

### 5.2 Secure Token Storage

**macOS:** Use Keychain Services
```rust
// Store token securely
use keyring::Entry;

let entry = Entry::new("loadfast", "api_token")?;
entry.set_password(&token)?;

// Retrieve token
let token = entry.get_password()?;
```

**Windows:** Use Windows Credential Manager
```rust
use windows::Win32::Security::Credentials::*;

// Store in Windows Credential Manager
CredWrite(&credential, 0)?;
```

---

## 6. BACKGROUND SYNC MANAGER

### 6.1 Architecture

```rust
// loadfast/src/sync/manager.rs
pub struct SyncManager {
    api_client: Arc<ApiClient>,
    match_store: Arc<Mutex<dyn MatchStore>>,
    config: SyncConfig,
    pending_changes: Arc<Mutex<Vec<PendingChange>>>,
}

impl SyncManager {
    pub fn spawn(config: SyncConfig, match_store: Arc<Mutex<dyn MatchStore>>) -> JoinHandle<()> {
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_secs(config.interval));

            loop {
                interval.tick().await;

                if let Err(e) = self.perform_sync().await {
                    eprintln!("Sync error: {}", e);
                    // Continue trying
                }
            }
        })
    }

    async fn perform_sync(&self) -> Result<()> {
        // 1. Push pending local changes
        self.push_pending_changes().await?;

        // 2. Fetch remote snippets
        let remote_snippets = self.api_client.fetch_snippets().await?;

        // 3. Convert to Match format
        let remote_matches: Vec<Match> = remote_snippets
            .into_iter()
            .filter_map(|s| api_to_match(s).ok())
            .collect();

        // 4. Merge with local
        let mut store = self.match_store.lock().await;
        store.merge_remote_matches(remote_matches)?;

        // 5. Update cache
        self.update_cache(&store).await?;

        // 6. Notify UI
        self.send_sync_notification()?;

        Ok(())
    }

    async fn push_pending_changes(&self) -> Result<()> {
        let mut pending = self.pending_changes.lock().await;

        for change in pending.drain(..) {
            match change {
                PendingChange::Create(snippet) => {
                    self.api_client.create_snippet(&snippet).await?;
                }
                PendingChange::Update(snippet) => {
                    self.api_client.update_snippet(&snippet).await?;
                }
                PendingChange::Delete(id) => {
                    self.api_client.delete_snippet(&id).await?;
                }
            }
        }

        Ok(())
    }
}

#[derive(Debug)]
enum PendingChange {
    Create(ApiSnippet),
    Update(ApiSnippet),
    Delete(String),
}
```

### 6.2 Integration with Worker

**File:** `desktop/loadfast/src/cli/worker/mod.rs`

```rust
fn worker_main(args: CliModuleArgs) -> i32 {
    // ... existing engine initialization ...

    // NEW: Initialize sync manager
    if let Some(sync_config) = config_store.default().sync_config() {
        if sync_config.enabled {
            let api_client = Arc::new(ApiClient::new(sync_config.clone())?);
            let sync_manager = SyncManager::new(
                api_client,
                match_store.clone(),
                sync_config.clone(),
            );

            // Perform initial sync
            runtime.block_on(sync_manager.perform_sync())?;

            // Start background sync
            let _sync_handle = sync_manager.spawn();
        }
    }

    // ... continue with event loop ...
}
```

---

## 7. CLI COMMANDS

### 7.1 Authentication

```bash
# Login to LoadFast account
$ loadfast auth login
Email: user@example.com
Password: ****
✓ Logged in successfully

# Logout
$ loadfast auth logout
✓ Logged out successfully

# Check auth status
$ loadfast auth status
✓ Authenticated as user@example.com
Token expires: 2025-12-21 (30 days)
```

### 7.2 Sync Commands

```bash
# Force sync now
$ loadfast sync now
Syncing with loadfast.store...
↓ Downloaded 47 snippets
↑ Uploaded 2 changes
✓ Sync complete

# Sync status
$ loadfast sync status
Status: ✓ Synced
Last sync: 2 minutes ago
Snippets: 47 total (45 synced, 2 local-only)
Pending changes: 0

# Enable/disable sync
$ loadfast sync enable
✓ Sync enabled

$ loadfast sync disable
✓ Sync disabled (working offline)
```

### 7.3 Snippet Management

```bash
# List all snippets
$ loadfast snippet list
ID          Trigger    Label              Category
123abc      .hello     Greeting           Messages
456def      .sig       Email Signature    Templates
789ghi      {{date}}   Current Date       AI Prompts

# Create snippet
$ loadfast snippet create --trigger=".test" --label="Test" --content="This is a test"
✓ Snippet created (ID: abc123)

# Edit snippet
$ loadfast snippet edit abc123 --content="Updated content"
✓ Snippet updated

# Delete snippet
$ loadfast snippet delete abc123
✓ Snippet deleted

# Search snippets
$ loadfast snippet search "email"
Found 3 snippets:
- .sig: Email Signature
- .addr: Email Address
- .thanks: Email Thank You
```

---

## 8. SYSTEM TRAY UI

### 8.1 Menu Structure

```
┌─────────────────────────────┐
│   ⚡ LoadFast               │
├─────────────────────────────┤
│ ✓ Synced 2 minutes ago      │  ← Sync status
│ 47 snippets                 │
├─────────────────────────────┤
│ Search Snippets...          │
│ Create Snippet...           │
│ Open Config Folder          │
├─────────────────────────────┤
│ ⚙️  Preferences...          │
│ 📖 Documentation            │
│ 🔄 Sync Now                 │
├─────────────────────────────┤
│ ⏸️  Disable LoadFast        │
│ 🚪 Quit LoadFast            │
└─────────────────────────────┘
```

### 8.2 Sync Status Indicators

**System Tray Icon States:**
- ⚡ Green: Synced
- 🔄 Blue (spinning): Syncing...
- ⚠️ Yellow: Offline (using cache)
- ❌ Red: Sync error

### 8.3 Notifications

```
Sync Complete
Downloaded 5 new snippets
────────────────
LoadFast Offline
Using cached snippets
────────────────
Sync Error
Could not connect to server
Retrying in 5 minutes...
```

---

## 9. JWT TOKEN MANAGEMENT & EXPIRATION

### 9.1 Current State (Lifetime Access)

Your extension currently uses non-expiring JWT tokens. For the desktop app with monthly subscriptions, we need to add:

### 9.2 Token Expiration & Refresh

**New API Endpoint Needed:**
```
POST /api/auth/refresh
Authorization: Bearer {expired_token}

Response:
{
  "token": "new_jwt_token",
  "expires_at": "2025-12-21T10:00:00Z"
}
```

**Desktop Implementation:**

```rust
// loadfast-api-sync/src/auth.rs
pub struct TokenManager {
    token: Arc<RwLock<String>>,
    expires_at: Arc<RwLock<DateTime<Utc>>>,
    api_client: ApiClient,
}

impl TokenManager {
    pub async fn get_valid_token(&self) -> Result<String> {
        let expires_at = *self.expires_at.read().await;

        // Refresh if expiring in < 1 day
        if expires_at - Utc::now() < Duration::days(1) {
            self.refresh_token().await?;
        }

        Ok(self.token.read().await.clone())
    }

    async fn refresh_token(&self) -> Result<()> {
        let current_token = self.token.read().await.clone();
        let response = self.api_client.refresh_token(&current_token).await?;

        // Update token and expiration
        *self.token.write().await = response.token;
        *self.expires_at.write().await = response.expires_at;

        // Save to secure storage
        self.save_token_to_keychain(&response.token)?;

        Ok(())
    }
}
```

### 9.3 Subscription Validation

**Check on Startup:**
```rust
async fn validate_subscription(api_client: &ApiClient) -> Result<bool> {
    let user_info = api_client.verify_token().await?;

    if !user_info.has_access {
        // Show subscription expired dialog
        show_subscription_dialog()?;
        return Ok(false);
    }

    Ok(true)
}
```

---

## 10. OFFLINE MODE & CACHING

### 10.1 Local Cache Database

**Technology:** SQLite (via `rusqlite`)

**Schema:**
```sql
CREATE TABLE snippets (
    id TEXT PRIMARY KEY,
    trigger TEXT NOT NULL,
    label TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT NOT NULL,
    type TEXT NOT NULL,
    is_favorite INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,  -- Unix timestamp
    synced INTEGER NOT NULL DEFAULT 0  -- 1 if synced to server
);

CREATE INDEX idx_trigger ON snippets(trigger);
CREATE INDEX idx_category ON snippets(category);
CREATE INDEX idx_synced ON snippets(synced);
```

### 10.2 Offline Behavior

**When Offline:**
1. Use cached snippets from SQLite
2. Queue local changes (create/update/delete)
3. Show "Offline" indicator in system tray
4. Retry connection every 5 minutes

**When Back Online:**
1. Push queued changes to API
2. Fetch latest from API
3. Resolve conflicts (server wins)
4. Update cache
5. Show "Synced" indicator

---

## 11. CONFLICT RESOLUTION

### 11.1 Strategy: Last-Write-Wins

**Approach:**
- Each snippet has `updated_at` timestamp
- Compare local vs remote timestamps
- Newer timestamp wins

**Implementation:**

```rust
fn resolve_conflict(local: &Match, remote: &ApiSnippet) -> ConflictResolution {
    let local_time = local.metadata.updated_at;
    let remote_time = remote.updated_at;

    if remote_time > local_time {
        ConflictResolution::UseRemote(remote.clone())
    } else if local_time > remote_time {
        ConflictResolution::UseLocal(local.clone())
    } else {
        // Same timestamp, prefer remote
        ConflictResolution::UseRemote(remote.clone())
    }
}

enum ConflictResolution {
    UseLocal(Match),
    UseRemote(ApiSnippet),
}
```

### 11.2 Future Enhancement: Manual Resolution

For Phase 2, we can add a conflict resolution UI:

```
Conflict Detected
────────────────────────────────────
Snippet: .hello

Local version (edited 2 min ago):
"Hello, world!"

Remote version (edited 5 min ago):
"Hi there, world!"

[ Keep Local ] [ Keep Remote ] [ Keep Both ]
```

---

## 12. TESTING STRATEGY

### 12.1 Unit Tests

```rust
#[cfg(test)]
mod tests {
    #[test]
    fn test_api_to_match_conversion() {
        let api_snippet = ApiSnippet {
            id: Some("123".to_string()),
            trigger: ".test".to_string(),
            label: "Test".to_string(),
            content: "Hello {{name}}".to_string(),
            category: "Messages".to_string(),
            snippet_type: "text".to_string(),
            is_favorite: false,
        };

        let match_result = api_to_match(api_snippet).unwrap();
        assert_eq!(match_result.label, Some("Test".to_string()));
        assert_eq!(match_result.vars.len(), 1);
        assert_eq!(match_result.vars[0].name, "name");
    }

    #[tokio::test]
    async fn test_sync_push_pull() {
        // Test sync manager
    }
}
```

### 12.2 Integration Tests

- Test on macOS (Intel + Apple Silicon)
- Test on Windows (10 + 11)
- Test offline mode
- Test conflict resolution
- Test 1000+ snippets (performance)
- Test token expiration

---

## 13. DEPLOYMENT & DISTRIBUTION

### 13.1 Build Pipeline

```bash
# macOS Universal Binary (Intel + Apple Silicon)
cargo build --release --target x86_64-apple-darwin
cargo build --release --target aarch64-apple-darwin
lipo -create target/{x86_64,aarch64}-apple-darwin/release/loadfast -output loadfast-universal

# Windows
cargo build --release --target x86_64-pc-windows-msvc
```

### 13.2 Code Signing

**macOS:**
```bash
# Sign binary
codesign --force --sign "Developer ID Application: Your Name" loadfast

# Notarize
xcrun notarytool submit loadfast.dmg --apple-id your@email.com --wait

# Staple
xcrun stapler staple loadfast.dmg
```

**Windows:**
```bash
# Sign with certificate
signtool sign /f cert.pfx /p password /tr http://timestamp.digicert.com loadfast.exe
```

### 13.3 Installers

**macOS:** DMG + PKG
```bash
# Create DMG
create-dmg LoadFast.app

# Create PKG
pkgbuild --install-location /Applications LoadFast.pkg
```

**Windows:** MSI
```bash
# Use WiX Toolset
candle LoadFast.wxs
light LoadFast.wixobj
```

---

## 14. TIMELINE

| Week | Phase | Tasks |
|------|-------|-------|
| **1-2** | Setup | Fork Espanso, rename to LoadFast, setup monorepo |
| **3-4** | API Sync | Build `loadfast-api-sync` crate, implement CRUD |
| **5-6** | Integration | Modify config system, match store, background sync |
| **7-8** | CLI & UI | Add CLI commands, update system tray, branding |
| **9** | Testing | Test on Mac & Windows, fix bugs |
| **10** | Polish | Performance optimization, error handling |
| **11** | Packaging | Code signing, installers |
| **12** | Launch | Final testing, documentation, release |

---

## 15. SUCCESS CRITERIA

✅ **Functionality:**
- All Espanso features work
- Two-way sync with loadfast.store
- Works on Mac (Intel + Apple Silicon) and Windows (10 + 11)
- Offline mode with cache
- CLI commands work
- System tray shows status

✅ **Performance:**
- < 100ms expansion latency
- < 100MB memory usage
- Sync 1000+ snippets in < 5 seconds

✅ **Security:**
- Tokens stored in Keychain/Credential Manager
- HTTPS only
- Input sanitization

✅ **UX:**
- Professional installers
- Code signed & notarized
- Clear error messages
- Auto-update ready

---

## 16. FUTURE ENHANCEMENTS (Post-Launch)

**Phase 2:**
- Auto-update mechanism
- Snippet versioning (history)
- Snippet sharing/marketplace
- Teams/collaboration features
- Analytics dashboard
- Advanced conflict resolution UI
- Snippet templates
- Import/export

---

**Ready to build!** 🚀
