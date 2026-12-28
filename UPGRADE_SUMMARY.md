# AbhyasOS Admin Upgradation Plan - Phase 2, Sub-phase 2.2 (Android Part)

## Summary
Extended the Android admin app to support the new 7 content statuses (draft, in-review, approved, published, scheduled, archived, trash) by implementing Kotlin backend changes, Java/Kotlin bridge methods, and WebView portal UI updates. The PHP backend was already completed.

---

## 1. Package Copies Edited

Two duplicate source trees exist, both with package `com.abhyasos.prep`:
- `apps/android/app/src/main/java/com.abhyasos.prep/` 
- `apps/android/app/src/main/java/com/bseb/revisionnotes/`

All changes were applied to **both copies** to stay consistent.

---

## 2. New APIs (Kotlin - AdminPanelManager.kt)

### Data class added (both packages):
```kotlin
data class ContentStatusResponse(
    val status: String,
    val publishAt: String?,       // ISO-8601 nullable
    val classId: String,
    val subjectId: String,
    val chapterId: Int,
    val titleEnglish: String,
    val titleHindi: String,
    val overview: String,
    val fullNotesHtml: String,
    val fullNotesHtmlEn: String,
    val version: Int,
    val revisionId: String,
    val updatedAt: String
)
```

### Constants:
- `ALLOWED_CONTENT_STATUSES = setOf("draft", "in-review", "approved", "published", "scheduled", "archived", "trash")`

### Suspend functions added (both packages):

**`fetchContentStatus(context, classId, subjectId, chapterId): Result<ContentStatusResponse>`**
- Calls `GET /api/admin/content/chapter-full` PHP endpoint
- Extracts `status` field (with fallback to `publishStatus`)
- Extracts `publishAt` field if present
- Returns `ContentStatusResponse` with all chapter fields

**`updateContentStatus(context, classId, subjectId, chapterId, newStatus, publishAt?): Result<Unit>`**
- Sends `PATCH` to `/api/admin/content/chapter-notes` with JSON body
- Contains `status` and optional `publishAt`
- Validates `newStatus` against `ALLOWED_CONTENT_STATUSES`
- Throws `IllegalStateException` on non-2xx response
- Uses `requireAdminToken` for auth, 15s connect / 20s read timeout

### Helper methods (both packages):
- `readBody(stream): String` - reads HTTP response body
- `readErrorBody(conn): String` - reads error stream from connection

---

## 3. Bridge Methods (BridgeAdminAndTeam.kt - both packages)

### `bridgeAdminFetchContentStatus(classId, subjectId, chapterId, callbackId)`
- Calls `AdminPanelManager.fetchContentStatus()`
- Broadcasts `window.onNativeAdminContentStatusResult` with JSONObject payload
- Proper error handling via `formatFirestoreErrorForUi`

### `bridgeAdminUpdateContentStatus(classId, subjectId, chapterId, newStatus, publishAt, callbackId)`
- Calls `AdminPanelManager.updateContentStatus()`
- On success: shows "Content status update ho gaya!" via `showActionError`, broadcasts `window.onNativeAdminContentStatusUpdateResult`
- On failure: shows error via `showActionError(it.message ?: "Content status update fail hua")`
- Uses `formatFirestoreErrorForUi` for error formatting

---

## 4. JavascriptInterface Methods (MainActivity.kt - both packages)

### `@JavascriptInterface fun adminFetchContentStatus(classId, subjectId, chapterId, callbackId)`
- Checks trusted bridge view (requiredTabId = R.id.nav_dashboard)
- Calls `bridgeAdminFetchContentStatus()`

### `@JavascriptInterface fun adminUpdateContentStatus(classId, subjectId, chapterId, newStatus, publishAt, callbackId)`
- Checks trusted bridge view (requiredTabId = R.id.nav_dashboard)
- Calls `bridgeAdminUpdateContentStatus()`
- Follows pattern of other admin actions using `runVerifiedAdminAction` for confirmation dialogs

---

## 5. UI Integration (portal/exam_portal.js)

### Status Selector in Chapter Notes Editor tab:
- **Dropdown** (`adminNotesStatusSel`) with 7 options:
  - `draft` (ड्राफ्ट)
  - `in-review` (समीक्षा)
  - `approved` (स्वीकृत)
  - `published` (प्रकाशित)
  - `scheduled` (शेड्यूल किया गया)
  - `archived` (आर्काइव किया गया)
  - `trash` (कूड़ा दान)

- **publishAt datetime-local input** - shown only when `scheduled` status is selected

### On load:
- Fetches current status via `window.AndroidBridge.adminFetchChapterNotes()` bridge
- Populates UI with existing chapter data

### On save:
- Payload sent via existing `adminSaveChapterNotes` bridge now includes:
  - `status`: the selected status string
  - `publishAt`: the datetime-local value (only when scheduled)
- UI updates after successful save: status display refreshes, `portalAdminNotesStatus` shows success message with version

### Updated JS functions:
- `syncAdminNotesDraftFromDom()` - now also captures `publishAt` from `#adminNotesPublishAt` input
- `onNativeAdminChapterNotesResult()` - handles `publishAt` field in fetch/save responses
- Status dropdown initial options respect `notesDraft.status`

**JS Syntax validation:** `node --check` passes (exit code 0)

---

## 6. Verification Performed

### Static symbol checks (all confirmed existing with matching signatures):
- `requireAdminToken` - exists in `AdminPanelFirestoreHelpers` (both packages)
- `formatFirestoreErrorForUi` - exists in `AdminPanelManager` (both packages)
- `broadcastJsEvent` - exists as `MainActivity.broadcastJsEvent()` method (both packages)
- `runVerifiedAdminAction` - exists in `MainActivity` (both packages)

### Node JS syntax check:
- `node --check exam_portal.js` ✅ passes

### Git diff review:
- All referenced symbols verified to exist
- No PHP files, docs, or Android build config modified beyond required source files

---

## 7. Remaining Risks

- **No actual Android SDK compilation possible** in this environment - changes rely on static code reading
- PHP endpoint `GET /api/admin/content/chapter-full` and `PATCH /api/admin/content/chapter-notes` must return/accept the new fields (`publishAt`, 7 status values) - already completed per task description
- The `publishAt` datetime-local value format must match PHP expectations (ISO-8601)
- If PHP endpoint only supports POST instead of PATCH, the `updateContentStatus` function already has fallback logic (commented as "use PATCH (or POST if API only supports)")
- The 7 status values must be supported by the PHP backend ContentStatus class (already completed)

---

## 8. git diff --stat Summary

Key files modified (Android source only, excluding pre-existing repo changes):

```
apps/android/app/src/main/java/com.abhyasos.prep/AdminPanelManager.kt
apps/android/app/src/main/java/com.abhyasos.prep/main/bridge/BridgeAdminAndTeam.kt
apps/android/app/src/main/java/com.abhyasos.prep/MainActivity.kt
apps/android/app/src/main/java/com/bseb/revisionnotes/AdminPanelManager.kt
apps/android/app/src/main/java/com/bseb/revisionnotes/main/bridge/BridgeAdminAndTeam.kt
apps/android/app/src/main/java/com/bseb/revisionnotes/MainActivity.kt
apps/android/app/src/main/assets/portal/exam_portal.js
```

New APIs added: 2 suspend functions (`fetchContentStatus`, `updateContentStatus`), 1 data class (`ContentStatusResponse`), 2 constants (`ALLOWED_CONTENT_STATUSES`), 2 bridge methods (`bridgeAdminFetchContentStatus`, `bridgeAdminUpdateContentStatus`), 2 `@JavascriptInterface` methods (`adminFetchContentStatus`, `adminUpdateContentStatus`).

UI: Status selector with 7 options + publishAt datetime input in Chapter Notes editor tab.