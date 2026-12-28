package com.abhyasos.prep

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.text.InputType
import android.util.TypedValue
import android.view.View
import android.widget.EditText
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.launch

internal fun SettingsActivity.promptMasterOwnerPinAndOpenPanel() {
    val hasBuildPin = BuildConfig.MASTER_OWNER_PIN_HASH.isNotBlank()
    val hasLocalPin = AppPreferences.getOwnerPinHash(this).isNotBlank()
    if (!hasBuildPin && !hasLocalPin) {
        Toast.makeText(
            this,
            "Master Owner PIN is not configured in this build.",
            Toast.LENGTH_LONG
        ).show()
    }
    val hasPin = FirebaseCommunityStore.hasOwnerPinConfigured(this)
    val pad = (16 * resources.displayMetrics.density).toInt()
    val input = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD
        hint = if (hasPin) "Enter Master Owner PIN" else "Set new 4–12 digit Master Owner PIN"
        setPadding(pad, pad, pad, pad)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight(((48.0f * resources.displayMetrics.density).toInt()).coerceAtLeast(pad))
    }
    MaterialAlertDialogBuilder(this)
        .setTitle(if (hasPin) "👑 Master Owner Verification" else "👑 Owner PIN Not Configured")
        .setMessage(
            when {
                hasPin -> "Enter your Master Owner PIN to open Live Mega Test & Moderation Controls."
                else -> "Master Owner PIN is not configured in this build. You can optionally set a local 4–12 digit device PIN below to unlock Owner Controls."
            }
        )
        .setView(input)
        .setNegativeButton("Cancel", null)
        .setPositiveButton(if (hasPin) "Unlock" else "Save & Open") { _, _ ->
            val pin = input.text?.toString().orEmpty().trim()
            if (pin.length < 4) {
                Toast.makeText(this, "PIN must be at least 4 digits.", Toast.LENGTH_SHORT).show()
                return@setPositiveButton
            }
            if (!hasPin) {
                FirebaseCommunityStore.setLocalOwnerPin(this, pin)
                showMasterOwnerControlPanel()
            } else if (FirebaseCommunityStore.verifyOwnerPin(this, pin)) {
                showMasterOwnerControlPanel()
            } else {
                Toast.makeText(this, "Invalid Master Owner PIN.", Toast.LENGTH_SHORT).show()
            }
        }
        .show()
}


@SuppressLint("SetTextI18n")
internal fun SettingsActivity.showMasterOwnerControlPanel() {
    val hostActivity = this
    val dp = resources.displayMetrics.density
    val pad = (14 * dp).toInt()
    val scroll = android.widget.ScrollView(this)
    val root = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.VERTICAL
        setPadding(pad, pad, pad, pad)
    }
    scroll.addView(root)

    // Restore retained scroll position when the admin panel is shown again.
    scroll.post { scroll.scrollTo(0, hostActivity.adminPanelScrollY) }

    // Retain scroll position so rotating or returning to the panel keeps it.
    scroll.setOnTouchListener { _, _ ->
        hostActivity.adminPanelScrollY = scroll.scrollY
        false
    }

    fun addSectionTitle(title: String) {
        root.addView(android.widget.TextView(this).apply {
            text = title
            textSize = 14.5f
            setTypeface(null, android.graphics.Typeface.BOLD)
            setPadding(0, (12 * dp).toInt(), 0, (4 * dp).toInt())
        })
    }

    val statusLabel = android.widget.TextView(this).apply {
        text = "🔥 Pure Firebase Distributed Mode (Manage pan-India users & vaults via Admin Dashboard in Web View)"
        textSize = 11.5f
    }
    root.addView(statusLabel)

    // 0. 🔍 Search admin sections — quick jump to chapters, users, settings, notices, and admin tasks.
    val btnAdminSearch = MaterialButton(this).apply {
        text = "🔍  Search Admin Sections"
        isAllCaps = false
        setOnClickListener { showAdminSectionSearchDialog() }
    }
    root.addView(btnAdminSearch)

    // 1. Live Mega Test Launcher
    addSectionTitle("1. 🔴 Launch Simultaneous Live Mega Test")
    val subjects = subjectCatalog.map { it.first }
    val spMegaSubject = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, subjects)
        contentDescription = "Select subject"
    }
    root.addView(spMegaSubject)

    val patterns = listOf("70M BSEB Pattern (70 MCQs / 35 Cap)", "100M BSEB Pattern (100 MCQs / 50 Cap)", "Chapter Sprint (25 MCQs)")
    val spMegaPattern = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, patterns)
        contentDescription = "Select test pattern"
    }
    root.addView(spMegaPattern)

    val etMegaTitle = EditText(this).apply { hint = "Event Title (e.g., Sunday All-Bihar Mega Test)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight((48 * dp).toInt()) }
    val etMegaChapters = EditText(this).apply { hint = "Chapters CSV (blank = Full Paper, e.g. 1,2,3)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight((48 * dp).toInt()) }
    val etMegaDuration = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_NUMBER
        hint = "Duration in minutes (default 60)"
        setText("60")
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight((48 * dp).toInt())
    }
    val etMegaWindowMins = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_NUMBER
        hint = "Active window minutes from now (default 120)"
        setText("120")
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight((48 * dp).toInt())
    }
    root.addView(etMegaTitle)
    root.addView(etMegaChapters)
    root.addView(etMegaDuration)
    root.addView(etMegaWindowMins)

    val btnLaunchMega = MaterialButton(this).apply {
        text = "🚀 Launch Live Mega Test Now"
        isAllCaps = false
        setOnClickListener { view ->
            val btn = view as MaterialButton
            btn.isEnabled = false
            Toast.makeText(hostActivity, "Launching…", Toast.LENGTH_SHORT).show()
            val sid = subjects.getOrElse(spMegaSubject.selectedItemPosition) { "biology" }
            val patIdx = spMegaPattern.selectedItemPosition
            val pattern = when (patIdx) {
                1 -> "100m"
                2 -> "chapter_sprint"
                else -> "70m"
            }
            val dur = etMegaDuration.text?.toString()?.toIntOrNull()?.coerceIn(10, 195) ?: 60
            val winMins = etMegaWindowMins.text?.toString()?.toIntOrNull()?.coerceIn(15, 1440) ?: 120
            val nowMs = System.currentTimeMillis()
            val fmt = java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", java.util.Locale.US).apply {
                timeZone = java.util.TimeZone.getTimeZone("UTC")
            }
            val payload = org.json.JSONObject().apply {
                put("title", etMegaTitle.text?.toString()?.trim().orEmpty().ifBlank { "BSEB All-Bihar Live Mega Test (${sid.uppercase()})" })
                put("subject_id", sid)
                put("pattern", pattern)
                put("chapters_csv", etMegaChapters.text?.toString()?.trim().orEmpty())
                put("duration_minutes", dur)
                put("starts_at", fmt.format(java.util.Date(nowMs)))
                put("ends_at", fmt.format(java.util.Date(nowMs + winMins * 60_000L)))
            }
            lifecycleScope.launch {
                try {
                    val res = FirebaseCommunityStore.publishLiveMegaTest(hostActivity, payload)
                    Toast.makeText(
                        hostActivity,
                        if (res.isSuccess) "🔴 Live Mega Test launched!" else "Failed: ${res.exceptionOrNull()?.message}",
                        Toast.LENGTH_LONG
                    ).show()
                } finally {
                    btn.isEnabled = true
                }
            }
        }
    }
    val btnCloseMega = MaterialButton(this).apply {
        text = "⏹ End Active Live Mega Test"
        isAllCaps = false
        setOnClickListener { view ->
            val btn = view as MaterialButton
            MaterialAlertDialogBuilder(hostActivity)
                .setTitle("⏹ End Live Mega Test?")
                .setMessage("This will stop the currently active live mega test for all students.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("End Test") { _, _ ->
                    btn.isEnabled = false
                    Toast.makeText(hostActivity, "Ending…", Toast.LENGTH_SHORT).show()
                    lifecycleScope.launch {
                        try {
                            val res = FirebaseCommunityStore.closeActiveLiveMegaTest(hostActivity)
                            Toast.makeText(
                                hostActivity,
                                if (res.isSuccess) "Live Mega Test closed." else "Failed: ${res.exceptionOrNull()?.message}",
                                Toast.LENGTH_SHORT
                            ).show()
                        } finally {
                            btn.isEnabled = true
                        }
                    }
                }
                .show()
        }
    }
    root.addView(btnLaunchMega)
    root.addView(btnCloseMega)

    // 2. Schedule Modular / Subject Tests
    addSectionTitle("2. 📅 Schedule Modular / Subject Test")
    val etModTitle = EditText(this).apply { hint = "Modular Test Title (e.g., Electrostatics Unit Test)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight((48 * dp).toInt()) }
    val spModSubject = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, subjects)
        contentDescription = "Select subject"
    }
    val etModChapters = EditText(this).apply { hint = "Chapters CSV (e.g., 1,2)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight((48 * dp).toInt()) }
    val etModQCount = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_NUMBER
        hint = "Question count (e.g., 35)"
        setText("35")
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight((48 * dp).toInt())
    }
    val etModDur = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_NUMBER
        hint = "Duration minutes (e.g., 45)"
        setText("45")
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight((48 * dp).toInt())
    }
    root.addView(etModTitle)
    root.addView(spModSubject)
    root.addView(etModChapters)
    root.addView(etModQCount)
    root.addView(etModDur)

    val btnPublishMod = MaterialButton(this).apply {
        text = "📢 Publish Modular Test"
        isAllCaps = false
        setOnClickListener { view ->
            val btn = view as MaterialButton
            btn.isEnabled = false
            Toast.makeText(hostActivity, "Publishing…", Toast.LENGTH_SHORT).show()
            val sid = subjects.getOrElse(spModSubject.selectedItemPosition) { "physics" }
            val payload = org.json.JSONObject().apply {
                put("title", etModTitle.text?.toString()?.trim().orEmpty().ifBlank { "${sid.uppercase()} Modular Test" })
                put("subject_id", sid)
                put("chapters_csv", etModChapters.text?.toString()?.trim().orEmpty())
                put("question_count", etModQCount.text?.toString()?.toIntOrNull()?.coerceIn(10, 100) ?: 35)
                put("duration_minutes", etModDur.text?.toString()?.toIntOrNull()?.coerceIn(10, 195) ?: 45)
            }
            lifecycleScope.launch {
                try {
                    val res = FirebaseCommunityStore.publishModularTest(hostActivity, payload)
                    Toast.makeText(
                        hostActivity,
                        if (res.isSuccess) "✓ Modular test published!" else "Failed: ${res.exceptionOrNull()?.message}",
                        Toast.LENGTH_LONG
                    ).show()
                } finally {
                    btn.isEnabled = true
                }
            }
        }
    }
    root.addView(btnPublishMod)

    // 3. Broadcast Notice & Leaderboard Moderation
    addSectionTitle("3. 📢 Broadcast Notice & 🛡️ Moderation")
    val etBcTitle = EditText(this).apply { hint = "Announcement Title (e.g., Mega Test Tonight 8 PM!)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight((48 * dp).toInt()) }
    val etBcMsg = EditText(this).apply { hint = "Announcement Message"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight((48 * dp).toInt()) }
    val btnPushBc = MaterialButton(this).apply {
        text = "📢 Push Dashboard Announcement"
        isAllCaps = false
        setOnClickListener { view ->
            val btn = view as MaterialButton
            val t = etBcTitle.text?.toString()?.trim().orEmpty()
            val m = etBcMsg.text?.toString()?.trim().orEmpty()
            if (t.isBlank() && m.isBlank()) return@setOnClickListener
            btn.isEnabled = false
            Toast.makeText(hostActivity, "Sending…", Toast.LENGTH_SHORT).show()
            lifecycleScope.launch {
                try {
                    val res = FirebaseCommunityStore.publishBroadcastNotice(hostActivity, t.ifBlank { "AbhyasOS Notice" }, m, true)
                    Toast.makeText(
                        hostActivity,
                        if (res.isSuccess) "📢 Broadcast sent to all dashboards!" else "Failed: ${res.exceptionOrNull()?.message}",
                        Toast.LENGTH_SHORT
                    ).show()
                } finally {
                    btn.isEnabled = true
                }
            }
        }
    }
    val btnClearBc = MaterialButton(this).apply {
        text = "✕ Clear Broadcast Banner"
        isAllCaps = false
        setOnClickListener { view ->
            val btn = view as MaterialButton
            MaterialAlertDialogBuilder(hostActivity)
                .setTitle("✕ Clear Broadcast Banner?")
                .setMessage("This removes the active announcement from all dashboards.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Clear") { _, _ ->
                    btn.isEnabled = false
                    Toast.makeText(hostActivity, "Clearing…", Toast.LENGTH_SHORT).show()
                    lifecycleScope.launch {
                        try {
                            FirebaseCommunityStore.publishBroadcastNotice(hostActivity, "", "", false)
                            Toast.makeText(hostActivity, "Broadcast banner cleared.", Toast.LENGTH_SHORT).show()
                        } finally {
                            btn.isEnabled = true
                        }
                    }
                }
                .show()
        }
    }
    val btnModerateLb = MaterialButton(this).apply {
        text = "🛡️ Moderate Leaderboard Entries"
        isAllCaps = false
        setOnClickListener { showLeaderboardModerationDialog() }
    }
    val btnFeatureControls = MaterialButton(this).apply {
        text = "🎛️ Feature Controls (Class / Competition Restrictions)"
        isAllCaps = false
        setOnClickListener { showNativeFeatureControlsDialog() }
    }
    root.addView(etBcTitle)
    root.addView(etBcMsg)
    root.addView(btnPushBc)
    root.addView(btnClearBc)
    root.addView(btnModerateLb)
    root.addView(btnFeatureControls)

    // 4. 📊 At a Glance — Dashboard Counts (mirrors web admin dashboard KPI strip)
    addSectionTitle("4. 📊 At a Glance — Dashboard Counts")
    val countRow = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.HORIZONTAL
        weightSum = 4f
        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
    }
    fun countCard(label: String): android.widget.TextView {
        return android.widget.TextView(this@showMasterOwnerControlPanel).apply {
            text = "$label\n—"
            textSize = 13f
            setTypeface(null, android.graphics.Typeface.BOLD)
            gravity = android.view.Gravity.CENTER
            setPadding((6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt())
            setBackgroundColor(0xFFEEF2F5.toInt())
            layoutParams = android.widget.LinearLayout.LayoutParams(0, android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
    }
    val tvUsers = countCard("Users")
    val tvPending = countCard("Pending Requests")
    val tvAudit = countCard("Audit Logs")
    val tvCrash = countCard("Crash Reports")
    countRow.addView(tvUsers)
    countRow.addView(tvPending)
    countRow.addView(tvAudit)
    countRow.addView(tvCrash)
    root.addView(countRow)

    // Populate counts from the same dashboard payload the web panel consumes.
    lifecycleScope.launch {
        val res = AdminPanelManager.fetchDashboardData(this@showMasterOwnerControlPanel)
        if (res.isSuccess) {
            val data = runCatching { org.json.JSONObject(res.getOrElse { "{}" }) }.getOrElse { org.json.JSONObject() }
            tvUsers.text = "Users\n${data.optInt("usersCount", 0)}"
            tvPending.text = "Pending Requests\n${data.optInt("pendingRequestsCount", 0)}"
            tvAudit.text = "Audit Logs\n${data.optInt("auditLogsCount", 0)}"
            tvCrash.text = "Crash Reports\n${data.optInt("crashReportsCount", 0)}"
        } else {
            tvUsers.text = "Users\n—"
            tvPending.text = "Pending Requests\n—"
            tvAudit.text = "Audit Logs\n—"
            tvCrash.text = "Crash Reports\n—"
        }
    }

    // 5. 💾 Server Backup & Restore (web admin tools / /api/admin/tools/export|import)
    addSectionTitle("5. 💾 Server Backup & Restore")
    val btnExportServerBackup = MaterialButton(this).apply {
        text = "📤 Export Server Backup"
        isAllCaps = false
        setOnClickListener { view ->
            val btn = view as MaterialButton
            btn.isEnabled = false
            Toast.makeText(hostActivity, "Exporting backup…", Toast.LENGTH_SHORT).show()
            lifecycleScope.launch {
                try {
                    val res = AdminPanelManager.exportBackup(hostActivity)
                    Toast.makeText(
                        hostActivity,
                        if (res.isSuccess) "✓ Server backup exported (${res.getOrNull()?.length ?: 0} bytes)" else "Export failed: ${res.exceptionOrNull()?.message}",
                        Toast.LENGTH_LONG
                    ).show()
                } finally {
                    btn.isEnabled = true
                }
            }
        }
    }
    val btnImportServerBackup = MaterialButton(this).apply {
        text = "📥 Import Server Backup"
        isAllCaps = false
        setOnClickListener {
            MaterialAlertDialogBuilder(hostActivity)
                .setTitle("📥 Import Server Backup?")
                .setMessage("Choose a backup JSON file. Settings, roles, teams, reports, layout, theme, and notes/content will be restored on the server.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Choose File") { _, _ ->
                    hostActivity.backupServerRestoreLauncher.launch(arrayOf("application/json", "text/json", "text/plain"))
                }
                .show()
        }
    }
    root.addView(btnExportServerBackup)
    root.addView(btnImportServerBackup)

    // 6. 🔍 Content Quality / Checks (sub-phase 7.1) — automated validation of
    // chapter JSONs via GET /api/admin/content/checks on the PHP backend.
    addSectionTitle("6. 🔍 Content Quality / Checks")
    val tvChecksHint = android.widget.TextView(this).apply {
        text = "Runs automated JSON/HTML schema, required-field, media-URL, duplicate-ID, " +
               "translation and unsupported-markup checks over all chapter JSONs."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvChecksHint)
    val btnRunChecks = MaterialButton(this).apply {
        text = "🔍 Run Content Quality Checks"
        isAllCaps = false
    }
    val tvChecksResult = android.widget.TextView(this).apply {
        text = "Tap “Run Content Quality Checks” to validate chapter JSONs on the server."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    btnRunChecks.setOnClickListener { view ->
        val btn = view as MaterialButton
        btn.isEnabled = false
        btn.text = "Running…"
        tvChecksResult.text = "Running checks…"
        lifecycleScope.launch {
            try {
                val res = AdminPanelManager.fetchContentChecks(hostActivity)
                if (res.isSuccess) {
                    val data = runCatching { org.json.JSONObject(res.getOrElse { "{}" }) }.getOrElse { org.json.JSONObject() }
                    val summary = data.optJSONObject("summary")
                    val items = data.optJSONArray("items")
                    val sb = StringBuilder()
                    if (summary != null) {
                        sb.append("Total: ").append(summary.optInt("totalChapters", 0)).append(" · ")
                        sb.append("Checked: ").append(summary.optInt("checked", 0)).append(" · ")
                        sb.append("Passed: ").append(summary.optInt("passed", 0)).append(" · ")
                        sb.append("Failed: ").append(summary.optInt("failed", 0)).append(" · ")
                        sb.append("Errors: ").append(summary.optInt("errors", 0)).append(" · ")
                        sb.append("Warnings: ").append(summary.optInt("warnings", 0)).append("\n\n")
                    }
                    if (items != null) {
                        val limit = minOf(items.length(), 25)
                        for (i in 0 until limit) {
                            val it = items.optJSONObject(i) ?: continue
                            sb.append("• ").append(it.optString("file", "?")).append(" (").append(it.optString("class", "")).append("/").append(it.optString("subject", "")).append(")")
                            val issues = it.optJSONArray("issues")
                            if (issues != null && issues.length() > 0) {
                                sb.append(" — ").append(issues.length()).append(" issue(s)")
                                for (j in 0 until minOf(issues.length(), 5)) {
                                    val iss = issues.optJSONObject(j) ?: continue
                                    sb.append(" [").append(iss.optString("code", "")).append("]")
                                }
                            } else {
                                sb.append(" — clean")
                            }
                            sb.append("\n")
                        }
                        if (items.length() > 25) sb.append("\n…and ").append(items.length() - 25).append(" more files.")
                    }
                    hostActivity.runOnUiThread { tvChecksResult.text = sb.toString().ifBlank { "No issues found — all checks passed." } }
                } else {
                    hostActivity.runOnUiThread {
                        tvChecksResult.text = "Checks failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
                    }
                }
            } finally {
                hostActivity.runOnUiThread {
                    btn.isEnabled = true
                    btn.text = "🔍 Run Content Quality Checks"
                }
            }
        }
    }
    root.addView(btnRunChecks)
    root.addView(tvChecksResult)

    // 7. 🌐 Bilingual Completeness / Missing-Field Report (sub-phase 7.3) —
    // EN/HI/UR completion status per chapter via GET /api/admin/content/bilingual-report.
    addSectionTitle("7. 🌐 Bilingual Completeness / Missing-Field Report")
    val tvBilingualHint = android.widget.TextView(this).apply {
        text = "Per-chapter EN/HI/UR completion status (titleEnglish, titleHindi, fullNotesHtml, " +
               "fullNotesHtmlEn, overview) with EN and HI completion %, plus a missing-field report."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvBilingualHint)
    val btnRunBilingual = MaterialButton(this).apply {
        text = "🌐 Run Bilingual Report"
        isAllCaps = false
    }
    val tvBilingualResult = android.widget.TextView(this).apply {
        text = "Tap “Run Bilingual Report” to check bilingual completeness on the server."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    btnRunBilingual.setOnClickListener { view ->
        val btn = view as MaterialButton
        btn.isEnabled = false
        btn.text = "Running…"
        tvBilingualResult.text = "Running bilingual report…"
        lifecycleScope.launch {
            try {
                val res = AdminPanelManager.fetchContentBilingualReport(hostActivity)
                if (res.isSuccess) {
                    val data = runCatching { org.json.JSONObject(res.getOrElse { "{}" }) }.getOrElse { org.json.JSONObject() }
                    val summary = data.optJSONObject("summary")
                    val items = data.optJSONArray("items")
                    val missingReport = data.optJSONArray("missingReport")
                    val sb = StringBuilder()
                    if (summary != null) {
                        sb.append("Total: ").append(summary.optInt("totalChapters", 0)).append(" · ")
                        sb.append("Fully bilingual: ").append(summary.optInt("fullyBilingual", 0)).append(" · ")
                        sb.append("Partially: ").append(summary.optInt("partiallyBilingual", 0)).append(" · ")
                        sb.append("EN only: ").append(summary.optInt("enOnly", 0)).append(" · ")
                        sb.append("HI only: ").append(summary.optInt("hiOnly", 0)).append(" · ")
                        sb.append("Missing both: ").append(summary.optInt("missingBoth", 0)).append("\n\n")
                    }
                    if (items != null) {
                        val limit = minOf(items.length(), 20)
                        for (i in 0 until limit) {
                            val it = items.optJSONObject(i) ?: continue
                            val missing = it.optJSONArray("missingFields")
                            sb.append("• ").append(it.optString("file", "?")).append(" (").append(it.optString("class", "")).append("/").append(it.optString("subject", "")).append(")")
                            sb.append(" · EN ").append(it.optInt("completionEnPct", 0)).append("% · HI ").append(it.optInt("completionHiPct", 0)).append("%")
                            if (missing != null && missing.length() > 0) {
                                sb.append(" · MISSING: ")
                                for (j in 0 until missing.length()) {
                                    sb.append(missing.optString(j, ""))
                                    if (j < missing.length() - 1) sb.append(", ")
                                }
                            } else {
                                sb.append(" · complete")
                            }
                            sb.append("\n")
                        }
                        if (items.length() > 20) sb.append("\n…and ").append(items.length() - 20).append(" more chapters.")
                    }
                    if (missingReport != null && missingReport.length() > 0) {
                        sb.append("\n--- Missing-field report (first 10) ---\n")
                        for (i in 0 until minOf(missingReport.length(), 10)) {
                            val it = missingReport.optJSONObject(i) ?: continue
                            sb.append("• ").append(it.optString("file", "?")).append(" · Ch ").append(it.optInt("chapterId", 0))
                            val mf = it.optJSONArray("missingFields")
                            if (mf != null) {
                                sb.append(" · missing: ")
                                for (j in 0 until mf.length()) {
                                    sb.append(mf.optString(j, ""))
                                    if (j < mf.length() - 1) sb.append(", ")
                                }
                            }
                            sb.append("\n")
                        }
                    }
                    hostActivity.runOnUiThread { tvBilingualResult.text = sb.toString().ifBlank { "No chapters found." } }
                } else {
                    hostActivity.runOnUiThread {
                        tvBilingualResult.text = "Bilingual report failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
                    }
                }
            } finally {
                hostActivity.runOnUiThread {
                    btn.isEnabled = true
                    btn.text = "🌐 Run Bilingual Report"
                }
            }
        }
    }
    root.addView(btnRunBilingual)
    root.addView(tvBilingualResult)

    // 8. 🔄 Review Workflow (Phase 7.2) — chapter reviewer, comments, change summary, scheduling
    addSectionTitle("8. 🔄 Review Workflow (Chapter)")
    val tvRwHint = android.widget.TextView(this).apply {
        text = "Assign reviewers, add review comments, transition chapter status (draft → in-review → approved → published), " +
               "schedule publish, or unpublish via the PHP backend."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvRwHint)

    val etRwClass = EditText(this).apply { hint = "Class (e.g. class12)"; setText("class12"); setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((40 * dp).toInt()) }
    val etRwSubject = EditText(this).apply { hint = "Subject (e.g. physics)"; setText("physics"); setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((40 * dp).toInt()) }
    val etRwChapter = EditText(this).apply { hint = "Chapter ID"; setText("1"); setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((40 * dp).toInt()); inputType = android.text.InputType.TYPE_CLASS_NUMBER }
    root.addView(etRwClass)
    root.addView(etRwSubject)
    root.addView(etRwChapter)

    // Reviewer assignment
    val etRwReviewerId = EditText(this).apply { hint = "Reviewer ID (e.g. mentor_01)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((40 * dp).toInt()) }
    val etRwReviewerName = EditText(this).apply { hint = "Reviewer Name (e.g. Mr. Sharma)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((40 * dp).toInt()) }
    val btnRwAssign = MaterialButton(this).apply { text = "👤 Assign Reviewer"; isAllCaps = false }
    btnRwAssign.setOnClickListener { view ->
        val btn = view as MaterialButton
        btn.isEnabled = false
        Toast.makeText(hostActivity, "Assigning reviewer…", Toast.LENGTH_SHORT).show()
        lifecycleScope.launch {
            try {
                val res = AdminPanelManager.assignReviewer(
                    hostActivity, etRwClass.text.toString(), etRwSubject.text.toString(),
                    etRwChapter.text.toString().toIntOrNull() ?: 1,
                    etRwReviewerId.text.toString(), etRwReviewerName.text.toString()
                )
                Toast.makeText(hostActivity, if (res.isSuccess) "Reviewer assigned." else "Failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_LONG).show()
            } finally { hostActivity.runOnUiThread { btn.isEnabled = true } }
        }
    }
    root.addView(etRwReviewerId)
    root.addView(etRwReviewerName)
    root.addView(btnRwAssign)

    // Review comment
    val etRwComment = EditText(this).apply { hint = "Review Comment"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((40 * dp).toInt()) }
    val etRwCommentReviewerId = EditText(this).apply { hint = "Reviewer ID"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((40 * dp).toInt()) }
    val btnRwComment = MaterialButton(this).apply { text = "💬 Add Review Comment"; isAllCaps = false }
    btnRwComment.setOnClickListener { view ->
        val btn = view as MaterialButton
        btn.isEnabled = false
        Toast.makeText(hostActivity, "Adding comment…", Toast.LENGTH_SHORT).show()
        lifecycleScope.launch {
            try {
                val res = AdminPanelManager.addReviewComment(
                    hostActivity, etRwClass.text.toString(), etRwSubject.text.toString(),
                    etRwChapter.text.toString().toIntOrNull() ?: 1,
                    etRwComment.text.toString(), etRwCommentReviewerId.text.toString()
                )
                Toast.makeText(hostActivity, if (res.isSuccess) "Comment added." else "Failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_LONG).show()
            } finally { hostActivity.runOnUiThread { btn.isEnabled = true } }
        }
    }
    root.addView(etRwComment)
    root.addView(etRwCommentReviewerId)
    root.addView(btnRwComment)

    // Status transition
    val spRwStatus = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item,
            listOf("draft", "in-review", "approved", "published", "scheduled", "archived", "trash"))
        contentDescription = "Select chapter status"
    }
    val etRwChangeSummary = EditText(this).apply { hint = "Change Summary (optional)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((40 * dp).toInt()) }
    val btnRwTransition = MaterialButton(this).apply { text = "🔄 Transition Status"; isAllCaps = false }
    btnRwTransition.setOnClickListener { view ->
        val btn = view as MaterialButton
        btn.isEnabled = false
        Toast.makeText(hostActivity, "Transitioning…", Toast.LENGTH_SHORT).show()
        lifecycleScope.launch {
            try {
                val res = AdminPanelManager.transitionReview(
                    hostActivity, etRwClass.text.toString(), etRwSubject.text.toString(),
                    etRwChapter.text.toString().toIntOrNull() ?: 1,
                    spRwStatus.selectedItem.toString(),
                    null, etRwChangeSummary.text.toString()
                )
                Toast.makeText(hostActivity, if (res.isSuccess) "Status transitioned." else "Failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_LONG).show()
            } finally { hostActivity.runOnUiThread { btn.isEnabled = true } }
        }
    }
    root.addView(spRwStatus)
    root.addView(etRwChangeSummary)
    root.addView(btnRwTransition)

    // Schedule publish
    val etRwPublishAt = EditText(this).apply { hint = "Publish At (ISO-8601, e.g. 2027-01-15T10:00:00Z)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((40 * dp).toInt()) }
    val btnRwSchedule = MaterialButton(this).apply { text = "📅 Schedule Publish"; isAllCaps = false }
    btnRwSchedule.setOnClickListener { view ->
        val btn = view as MaterialButton
        btn.isEnabled = false
        Toast.makeText(hostActivity, "Scheduling…", Toast.LENGTH_SHORT).show()
        lifecycleScope.launch {
            try {
                val res = AdminPanelManager.schedulePublishReview(
                    hostActivity, etRwClass.text.toString(), etRwSubject.text.toString(),
                    etRwChapter.text.toString().toIntOrNull() ?: 1,
                    etRwPublishAt.text.toString()
                )
                Toast.makeText(hostActivity, if (res.isSuccess) "Publish scheduled." else "Failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_LONG).show()
            } finally { hostActivity.runOnUiThread { btn.isEnabled = true } }
        }
    }
    root.addView(etRwPublishAt)
    root.addView(btnRwSchedule)

    // Unpublish
    val spRwUnpublish = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, listOf("draft", "archived"))
        contentDescription = "Select unpublish target"
    }
    val btnRwUnpublish = MaterialButton(this).apply { text = "⏹ Unpublish"; isAllCaps = false }
    btnRwUnpublish.setOnClickListener { view ->
        val btn = view as MaterialButton
        btn.isEnabled = false
        Toast.makeText(hostActivity, "Unpublishing…", Toast.LENGTH_SHORT).show()
        lifecycleScope.launch {
            try {
                val res = AdminPanelManager.unpublishReview(
                    hostActivity, etRwClass.text.toString(), etRwSubject.text.toString(),
                    etRwChapter.text.toString().toIntOrNull() ?: 1,
                    spRwUnpublish.selectedItem.toString()
                )
                Toast.makeText(hostActivity, if (res.isSuccess) "Unpublished." else "Failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_LONG).show()
            } finally { hostActivity.runOnUiThread { btn.isEnabled = true } }
        }
    }
    root.addView(spRwUnpublish)
    root.addView(btnRwUnpublish)

    val tvRwResult = android.widget.TextView(this).apply {
        text = "Review workflow actions will appear here."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvRwResult)

    // 9. ❓ MCQ QA Report (sub-phase 7.4) — answer key, explanation, difficulty, topic mapping, duplicates, approve/reject
    addSectionTitle("9. ❓ MCQ QA Report")
    val tvQaHint = android.widget.TextView(this).apply {
        text = "QA report on all MCQs across chapters: flags missing answer key, missing explanation, missing difficulty, " +
               "missing topic mapping, and duplicate questions. Supports approve / reject / flag per MCQ via the PHP backend."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvQaHint)
    val btnRunQa = MaterialButton(this).apply {
        text = "❓ Run MCQ QA Report"
        isAllCaps = false
    }
    val tvQaResult = android.widget.TextView(this).apply {
        text = "Tap “Run MCQ QA Report” to check MCQ quality on the server."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    btnRunQa.setOnClickListener { view ->
        val btn = view as MaterialButton
        btn.isEnabled = false
        btn.text = "Running…"
        tvQaResult.text = "Running MCQ QA report…"
        lifecycleScope.launch {
            try {
                val res = AdminPanelManager.fetchMcqQaReport(hostActivity)
                if (res.isSuccess) {
                    val data = runCatching { org.json.JSONObject(res.getOrElse { "{}" }) }.getOrElse { org.json.JSONObject() }
                    val summary = data.optJSONObject("summary")
                    val items = data.optJSONArray("items")
                    val sb = StringBuilder()
                    if (summary != null) {
                        sb.append("Total MCQs: ").append(summary.optInt("totalMcqs", 0)).append(" · ")
                        sb.append("Missing answer key: ").append(summary.optInt("missingAnswerKey", 0)).append(" · ")
                        sb.append("Missing explanation: ").append(summary.optInt("missingExplanation", 0)).append(" · ")
                        sb.append("Missing difficulty: ").append(summary.optInt("missingDifficulty", 0)).append(" · ")
                        sb.append("Missing topic: ").append(summary.optInt("missingTopic", 0)).append(" · ")
                        sb.append("Duplicates: ").append(summary.optInt("duplicates", 0)).append(" · ")
                        sb.append("Fully QA passed: ").append(summary.optInt("fullyQaPassed", 0)).append("\n\n")
                    }
                    if (items != null) {
                        val limit = minOf(items.length(), 20)
                        for (i in 0 until limit) {
                            val it = items.optJSONObject(i) ?: continue
                            val issues = it.optJSONArray("issues")
                            sb.append("• ").append(it.optString("mcqId", "?")).append(" (Ch ").append(it.optInt("chapterId", 0))
                            sb.append(" · ").append(it.optString("subjectId", "")).append("/").append(it.optString("class", ""))
                            sb.append(" · tier=").append(it.optString("tier", "—"))
                            sb.append(" · difficulty=").append(it.optString("difficulty", "—"))
                            sb.append(" · topicId=").append(it.optString("topicId", "—"))
                            sb.append(" · answerKey=").append(it.optBoolean("hasAnswerKey", false))
                            sb.append(" · explanation=").append(it.optBoolean("hasExplanation", false))
                            if (issues != null && issues.length() > 0) {
                                sb.append(" · ISSUES: ")
                                for (j in 0 until issues.length()) {
                                    sb.append(issues.optString(j, ""))
                                    if (j < issues.length() - 1) sb.append(", ")
                                }
                            } else {
                                sb.append(" · OK")
                            }
                            sb.append("\n  Q: ").append(it.optString("questionEn", "")).append("\n")
                        }
                        if (items.length() > 20) sb.append("\n…and ").append(items.length() - 20).append(" more MCQs.")
                    }
                    hostActivity.runOnUiThread { tvQaResult.text = sb.toString().ifBlank { "No MCQs found." } }
                } else {
                    hostActivity.runOnUiThread {
                        tvQaResult.text = "MCQ QA report failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
                    }
                }
            } finally {
                hostActivity.runOnUiThread {
                    btn.isEnabled = true
                    btn.text = "❓ Run MCQ QA Report"
                }
            }
        }
    }
    root.addView(btnRunQa)
    root.addView(tvQaResult)

    // 10. 🔐 Staff Account Protection (Phase 9.1) — MFA, sessions, login alerts, idle timeout
    addSectionTitle("10. 🔐 Staff Account Protection (Phase 9.1)")
    val tvSecHint = android.widget.TextView(this).apply {
        text = "Manage your own staff account security: two-factor (TOTP), active sessions/devices, " +
               "login alerts, idle timeout, and re-authentication before high-impact actions."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvSecHint)

    // MFA toggle
    val secMfaRow = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.HORIZONTAL
        setPadding(0, (8 * dp).toInt(), 0, (4 * dp).toInt())
    }
    val secMfaCb = android.widget.CheckBox(this).apply {
        text = "Enable two-factor (TOTP) for my account"
        textSize = 15f
        setPadding((6 * dp).toInt(), 0, 0, 0)
    }
    val secMfaStatus = android.widget.TextView(this).apply {
        text = "Loading MFA status…"
        textSize = 12.5f
        setPadding((6 * dp).toInt(), 0, 0, 0)
    }
    secMfaRow.addView(secMfaCb)
    secMfaRow.addView(secMfaStatus)
    root.addView(secMfaRow)

    val secMfaSave = MaterialButton(this).apply {
        text = "Save MFA Setting"
        isAllCaps = false
        setPadding((12 * dp).toInt(), (8 * dp).toInt(), (12 * dp).toInt(), (8 * dp).toInt())
    }
    root.addView(secMfaSave)

    // Idle timeout
    val secIdleRow = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.HORIZONTAL
        setPadding(0, (12 * dp).toInt(), 0, (4 * dp).toInt())
    }
    val secIdleLabel = android.widget.TextView(this).apply {
        text = "Idle session timeout (minutes):"
        textSize = 15f
        setPadding((6 * dp).toInt(), 0, (6 * dp).toInt(), 0)
    }
    val secIdleInput = android.widget.EditText(this).apply {
        inputType = android.text.InputType.TYPE_CLASS_NUMBER
        setText("30")
        setWidth((80 * dp).toInt())
        setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 15f)
        setMinHeight((40 * dp).toInt())
    }
    val secIdleSave = MaterialButton(this).apply {
        text = "Save Timeout"
        isAllCaps = false
        setPadding((12 * dp).toInt(), (8 * dp).toInt(), (12 * dp).toInt(), (8 * dp).toInt())
    }
    secIdleRow.addView(secIdleLabel)
    secIdleRow.addView(secIdleInput)
    secIdleRow.addView(secIdleSave)
    root.addView(secIdleRow)

    // Sessions list
    addSectionTitle("Active Sessions & Devices")
    val secSessionsList = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.VERTICAL
    }
    val secSessionsScroll = android.widget.ScrollView(this).apply {
        addView(secSessionsList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
            (220 * dp).toInt()
        )
    }
    root.addView(secSessionsScroll)
    val secReviveOthers = MaterialButton(this).apply {
        text = "Revoke All Other Sessions"
        isAllCaps = false
    }
    root.addView(secReviveOthers)

    // Login alerts
    addSectionTitle("Login Alerts")
    val secAlertsList = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.VERTICAL
    }
    val secAlertsScroll = android.widget.ScrollView(this).apply {
        addView(secAlertsList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
            (160 * dp).toInt()
        )
    }
    root.addView(secAlertsScroll)

    // Load data
    lifecycleScope.launch {
        AdminPanelManager.recordAdminActivity(hostActivity)
        // MFA
        val mfaRes = AdminPanelManager.fetchStaffMfa(hostActivity)
        if (mfaRes.isSuccess) {
            val enabled = mfaRes.getOrNull() == true
            secMfaCb.isChecked = enabled
            secMfaStatus.text = if (enabled) "TOTP enabled — code required on next sign-in." else "TOTP not enrolled."
        } else {
            secMfaStatus.text = "Could not load MFA status."
        }

        // Idle timeout
        val idleRes = AdminPanelManager.fetchStaffIdleTimeout(hostActivity)
        if (idleRes.isSuccess) {
            val mins = idleRes.getOrNull() ?: 30
            secIdleInput.setText(mins.toString())
            // Cache for local idle-timeout enforcement
            val prefs = AppPreferences.prefs(hostActivity)
            val existing = runCatching { org.json.JSONObject(prefs.getString("app_config_auth_settings_v1", "{}").orEmpty()) }.getOrDefault(org.json.JSONObject())
            existing.put("admin_idle_timeout_minutes", mins)
            prefs.edit().putString("app_config_auth_settings_v1", existing.toString()).apply()
        }

        // Sessions
        val sessRes = AdminPanelManager.fetchStaffSessions(hostActivity)
        if (sessRes.isSuccess) {
            secSessionsList.removeAllViews()
            val sessions = sessRes.getOrNull() ?: emptyList()
            if (sessions.isEmpty()) {
                secSessionsList.addView(android.widget.TextView(hostActivity).apply {
                    text = "No active sessions."
                    textSize = 13f
                    setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                })
            } else {
                for (s in sessions) {
                    val row = android.widget.LinearLayout(hostActivity).apply {
                        orientation = android.widget.LinearLayout.VERTICAL
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    }
                    val title = android.widget.TextView(hostActivity).apply {
                        text = "${s.deviceName} ${if (s.isCurrent) " (current)" else ""}"
                        textSize = 14f
                        setTypeface(null, android.graphics.Typeface.BOLD)
                    }
                    val detail = android.widget.TextView(hostActivity).apply {
                        text = "UA: ${s.userAgent.take(60)} · IP: ${s.ipHash.take(12)} · Last seen: ${s.lastSeenAt.orEmpty()}"
                        textSize = 12f
                        setPadding(0, (2 * dp).toInt(), 0, 0)
                    }
                    val revokeBtn = MaterialButton(hostActivity).apply {
                        text = "Revoke"
                        isAllCaps = false
                        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
                    }
                    if (s.isCurrent) revokeBtn.isEnabled = false
                    revokeBtn.setOnClickListener {
                        revokeBtn.isEnabled = false
                        promptReauthAndRun("revoke this session") {
                            lifecycleScope.launch {
                                val res = AdminPanelManager.revokeStaffSession(hostActivity, sessionId = s.id)
                                if (res.isSuccess) {
                                    Toast.makeText(hostActivity, "Session revoked.", Toast.LENGTH_SHORT).show()
                                } else {
                                    Toast.makeText(hostActivity, "Revoke failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                                }
                                revokeBtn.isEnabled = true
                            }
                        }
                    }
                    row.addView(title)
                    row.addView(detail)
                    row.addView(revokeBtn)
                    secSessionsList.addView(row)
                }
            }
        }

        // Alerts
        val alertRes = AdminPanelManager.fetchStaffLoginAlerts(hostActivity)
        if (alertRes.isSuccess) {
            secAlertsList.removeAllViews()
            val alerts = alertRes.getOrNull() ?: emptyList()
            if (alerts.isEmpty()) {
                secAlertsList.addView(android.widget.TextView(hostActivity).apply {
                    text = "No login alerts."
                    textSize = 13f
                    setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                })
            } else {
                for (a in alerts) {
                    val row = android.widget.LinearLayout(hostActivity).apply {
                        orientation = android.widget.LinearLayout.VERTICAL
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    }
                    val title = android.widget.TextView(hostActivity).apply {
                        text = "${a.event} · ${a.deviceName.orEmpty()}"
                        textSize = 14f
                    }
                    val detail = android.widget.TextView(hostActivity).apply {
                        text = "IP: ${a.ipHash.orEmpty().take(12)} · ${a.occurredAt.orEmpty()}"
                        textSize = 12f
                        setPadding(0, (2 * dp).toInt(), 0, 0)
                    }
                    val ackBtn = MaterialButton(hostActivity).apply {
                        text = "Acknowledge"
                        isAllCaps = false
                        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
                    }
                    if (a.acknowledged) ackBtn.isEnabled = false
                    ackBtn.setOnClickListener {
                        ackBtn.isEnabled = false
                        val aid = a.id.toIntOrNull()
                        if (aid != null) {
                            lifecycleScope.launch {
                                val res = AdminPanelManager.ackStaffLoginAlert(hostActivity, aid)
                                if (res.isSuccess) {
                                    Toast.makeText(hostActivity, "Alert acknowledged.", Toast.LENGTH_SHORT).show()
                                } else {
                                    Toast.makeText(hostActivity, "Ack failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                                }
                                ackBtn.isEnabled = true
                            }
                        }
                    }
                    row.addView(title)
                    row.addView(detail)
                    row.addView(ackBtn)
                    secAlertsList.addView(row)
                }
            }
        }
    }

    secMfaSave.setOnClickListener {
        secMfaSave.isEnabled = false
        promptReauthAndRun("change MFA setting") {
            lifecycleScope.launch {
                val res = AdminPanelManager.toggleStaffMfa(hostActivity, secMfaCb.isChecked)
                if (res.isSuccess) {
                    secMfaStatus.text = if (secMfaCb.isChecked) "TOTP enabled — code required on next sign-in." else "TOTP disabled."
                    Toast.makeText(hostActivity, "MFA saved.", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(hostActivity, "MFA save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                }
                secMfaSave.isEnabled = true
            }
        }
    }

    secIdleSave.setOnClickListener {
        secIdleSave.isEnabled = false
        promptReauthAndRun("save idle timeout") {
            val mins = secIdleInput.text.toString().toIntOrNull() ?: 30
            val body = org.json.JSONObject().put("admin_idle_timeout_minutes", mins)
            lifecycleScope.launch {
                val fsRes = AdminPanelManager.upsertDoc(hostActivity, "app_config/auth_settings", body.toString())
                val phpRes = AdminPanelManager.phpPostJson(hostActivity, "/api/admin/settings", body)
                if (phpRes.isSuccess || fsRes.isSuccess) {
                    Toast.makeText(hostActivity, "Idle timeout saved ($mins min).", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(hostActivity, "Timeout save failed.", Toast.LENGTH_SHORT).show()
                }
                secIdleSave.isEnabled = true
            }
        }
    }

    secReviveOthers.setOnClickListener {
        promptReauthAndRun("revoke all other sessions") {
            val confirm = androidx.appcompat.app.AlertDialog.Builder(hostActivity)
                .setTitle("Revoke All Other Sessions?")
                .setMessage("This will sign out your account from all other devices. You will remain signed in on this device.")
                .setPositiveButton("Revoke") { _, _ ->
                    secReviveOthers.isEnabled = false
                    lifecycleScope.launch {
                        val res = AdminPanelManager.revokeStaffSession(hostActivity, revokeAllOthers = true)
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "All other sessions revoked.", Toast.LENGTH_SHORT).show()
                        } else {
                            Toast.makeText(hostActivity, "Revoke failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                        secReviveOthers.isEnabled = true
                    }
                }
                .setNegativeButton("Cancel", null)
                .create()
            confirm.show()
        }
    }

    // 11. Access Reviews (Phase 9.2)
    addSectionTitle("11. 🔐 Access Reviews (Phase 9.2)")
    val acc92Hint = android.widget.TextView(this).apply {
        text = "Least-privilege presets, temporary access expiry, and periodic access review cycles (PHP admin backend)."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(acc92Hint)

    val acc92Row = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.HORIZONTAL
        setPadding(0, (8 * dp).toInt(), 0, (4 * dp).toInt())
    }
    val btnAccPresets = MaterialButton(this).apply {
        text = "List Presets"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val btnAccGrants = MaterialButton(this).apply {
        text = "Grants & Expiry"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val btnAccReview = MaterialButton(this).apply {
        text = "Start Access Review"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val acc92Result = android.widget.TextView(this).apply {
        text = "Tap an action below."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    acc92Row.addView(btnAccPresets)
    acc92Row.addView(btnAccGrants)
    acc92Row.addView(btnAccReview)
    root.addView(acc92Row)
    root.addView(acc92Result)

    btnAccPresets.setOnClickListener {
        btnAccPresets.isEnabled = false
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchAccessPresets(hostActivity)
            btnAccPresets.isEnabled = true
            if (res.isSuccess) {
                val list = res.getOrNull() ?: emptyList()
                val sb = StringBuilder("Presets:\n")
                for (p in list) {
                    sb.append("• ").append(p.displayName).append(" (").append(p.roleKey).append("): ")
                    sb.append(p.capabilities.joinToString(",")).append("\n")
                }
                acc92Result.text = sb.toString().ifBlank { "No presets." }
            } else {
                acc92Result.text = "Presets failed: ${res.exceptionOrNull()?.message}"
            }
        }
    }

    btnAccGrants.setOnClickListener {
        btnAccGrants.isEnabled = false
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchAccessGrants(hostActivity)
            btnAccGrants.isEnabled = true
            if (res.isSuccess) {
                val list = res.getOrNull() ?: emptyList()
                val sb = StringBuilder("Staff grants:\n")
                for (g in list) {
                    sb.append("• ").append(g.name.orEmpty()).append(" (").append(g.email.orEmpty()).append(") role=")
                    sb.append(g.role).append(" staff=").append(g.isStaff)
                    if (g.grantExpired) sb.append(" [EXPIRED]")
                    else if (g.grantExpiresAt != null) sb.append(" exp=").append(g.grantExpiresAt)
                    sb.append("\n")
                }
                acc92Result.text = sb.toString().ifBlank { "No grants." }
            } else {
                acc92Result.text = "Grants failed: ${res.exceptionOrNull()?.message}"
            }
        }
    }

    btnAccReview.setOnClickListener {
        btnAccReview.isEnabled = false
        val input = android.widget.EditText(hostActivity).apply {
            hint = "Review title (e.g. Quarterly access review)"
            setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        androidx.appcompat.app.AlertDialog.Builder(hostActivity)
            .setTitle("Start Access Review")
            .setView(input)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Start") { _, _ ->
                val title = input.text.toString().trim()
                if (title.isBlank()) {
                    Toast.makeText(hostActivity, "Title required.", Toast.LENGTH_SHORT).show()
                    btnAccReview.isEnabled = true
                    return@setPositiveButton
                }
                btnAccReview.isEnabled = false
                lifecycleScope.launch {
                    val res = AdminPanelManager.createAccessReview(hostActivity, title, "all_staff")
                    btnAccReview.isEnabled = true
                    if (res.isSuccess) {
                        Toast.makeText(hostActivity, "Review started (#${res.getOrNull()}).", Toast.LENGTH_SHORT).show()
                        acc92Result.text = "Review started (#${res.getOrNull()})."
                    } else {
                        Toast.makeText(hostActivity, "Review failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                    }
                }
            }
            .show()
    }

    // 12. 🔒 Privacy Operations (Phase 9.3)
    addSectionTitle("12. 🔒 Privacy Operations (Phase 9.3)")
    val tvP93Hint = android.widget.TextView(this).apply {
        text = "Data inventory, DSAR requests (export / correction / deletion / restrict), consent/preferences, " +
               "and sensitive-data access audit. Endpoints: /api/admin/privacy/* (PHP). Mutations require re-auth " +
               "and are server-side authorized — never trust client-supplied roles."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvP93Hint)

    // ---------- 12.1 Data inventory ----------
    addSectionTitle("12.1 📋 Data Inventory")
    val tvInvHint = android.widget.TextView(this).apply {
        text = "Lists what personal data is stored, where, and on what lawful basis (GET /api/admin/privacy/inventory)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvInvHint)
    val btnLoadInv = MaterialButton(this).apply {
        text = "↻ Load Data Inventory"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val invList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val invScroll = android.widget.ScrollView(hostActivity).apply {
        addView(invList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (200 * dp).toInt())
    }
    root.addView(btnLoadInv)
    root.addView(invScroll)
    val tvInvResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Data Inventory”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvInvResult)

    btnLoadInv.setOnClickListener {
        btnLoadInv.isEnabled = false
        tvInvResult.text = "Loading inventory…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchPrivacyInventory(hostActivity)
            btnLoadInv.isEnabled = true
            invList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    invList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No inventory entries."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvInvResult.text = "0 inventory entries."
                } else {
                    for (e in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${e.domain} · ${e.table}${e.column?.takeIf { it.isNotBlank() }?.let { ".${it}" } ?: ""} — ${e.dataCategory} ${if (e.pii) "⚠ PII" else ""}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "Retention: ${e.retentionDays} days · Lawful basis: ${e.lawfulBasis} · ID: ${e.id}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        row.addView(title)
                        row.addView(detail)
                        invList.addView(row)
                    }
                    tvInvResult.text = "${entries.size} inventory entry(ies) loaded."
                }
            } else {
                tvInvResult.text = "Inventory load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnAddInv = MaterialButton(this).apply {
        text = "➕ Add / Edit Inventory Entry"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnAddInv)
    btnAddInv.setOnClickListener {
        val etDomain = EditText(this).apply { hint = "Domain (e.g. students)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etTable = EditText(this).apply { hint = "Table (e.g. user_profiles)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etColumn = EditText(this).apply { hint = "Column (optional)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etCategory = EditText(this).apply { hint = "Data category (e.g. identity, contact, academic)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val cbPii = android.widget.CheckBox(this).apply { text = "PII / sensitive"; textSize = 15f }
        val etRetention = EditText(this).apply { hint = "Retention days (0 = indefinite)"; inputType = InputType.TYPE_CLASS_NUMBER; setText("0"); setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etBasis = EditText(this).apply { hint = "Lawful basis (consent, contract, legal_obligation, ...)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etId = EditText(this).apply { hint = "Entry ID (optional, leave blank to create)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val dlgRoot = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(etDomain, etTable, etColumn, etCategory, cbPii, etRetention, etBasis, etId).forEach { dlgRoot.addView(it) }
        val spInner = android.widget.ScrollView(this).apply { addView(dlgRoot) }
        MaterialAlertDialogBuilder(this)
            .setTitle("📋 Inventory Entry")
            .setView(spInner)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val domain = etDomain.text.toString().trim()
                val table = etTable.text.toString().trim()
                if (domain.isBlank() || table.isBlank()) {
                    Toast.makeText(hostActivity, "Domain and table are required.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                promptReauthAndRun("save inventory entry") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.savePrivacyInventory(
                            hostActivity,
                            domain = domain,
                            table = table,
                            column = etColumn.text.toString().trim().takeIf { it.isNotBlank() },
                            dataCategory = etCategory.text.toString().trim(),
                            pii = cbPii.isChecked,
                            retentionDays = etRetention.text.toString().toIntOrNull() ?: 0,
                            lawfulBasis = etBasis.text.toString().trim(),
                            id = etId.text.toString().trim().takeIf { it.isNotBlank() },
                        )
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "Inventory entry saved.", Toast.LENGTH_SHORT).show()
                            btnLoadInv.performClick()
                        } else {
                            Toast.makeText(hostActivity, "Save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // ---------- 12.2 DSAR requests ----------
    addSectionTitle("12.2 📨 DSAR Requests (Export / Correction / Deletion / Restrict)")
    val tvDsarHint = android.widget.TextView(this).apply {
        text = "List and resolve data-subject access requests (GET/POST /api/admin/privacy/requests, resolve via POST /api/admin/privacy/requests/{id}/resolve)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvDsarHint)
    val btnLoadDsar = MaterialButton(this).apply {
        text = "↻ Load DSAR Requests"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val dsarList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val dsarScroll = android.widget.ScrollView(hostActivity).apply {
        addView(dsarList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (220 * dp).toInt())
    }
    root.addView(btnLoadDsar)
    root.addView(dsarScroll)
    val tvDsarResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load DSAR Requests”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvDsarResult)

    btnLoadDsar.setOnClickListener {
        btnLoadDsar.isEnabled = false
        tvDsarResult.text = "Loading requests…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchPrivacyRequests(hostActivity)
            btnLoadDsar.isEnabled = true
            dsarList.removeAllViews()
            if (res.isSuccess) {
                val requests = res.getOrNull() ?: emptyList()
                if (requests.isEmpty()) {
                    dsarList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No DSAR requests."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvDsarResult.text = "0 requests."
                } else {
                    val resolvedStates = listOf("completed", "rejected", "cancelled")
                    for (r in requests) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val subject = listOfNotNull(r.subjectEmail, r.subjectUid).joinToString(" / ")
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${r.type} · ${subject.ifBlank { "—" }} · ${r.status} · ${r.createdAt.orEmpty()}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "ID: ${r.id} · ${r.note.orEmpty()}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        val btnResolve = MaterialButton(hostActivity).apply {
                            text = "Resolve → ${if (r.status in resolvedStates) "Re-open" else "Resolve"}"
                            isAllCaps = false
                            setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
                            isEnabled = r.status !in resolvedStates
                        }
                        btnResolve.setOnClickListener {
                            val spStatus = android.widget.Spinner(hostActivity).apply {
                                adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, resolvedStates)
                                contentDescription = "Resolution status"
                                setSelection(resolvedStates.indexOf(r.status).coerceAtLeast(0))
                            }
                            val etResolveNote = EditText(hostActivity).apply {
                                hint = "Resolution note (optional)"
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                                setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
                            }
                            val dlg = android.widget.LinearLayout(hostActivity).apply {
                                orientation = android.widget.LinearLayout.VERTICAL
                                setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
                            }
                            dlg.addView(spStatus)
                            dlg.addView(etResolveNote)
                            MaterialAlertDialogBuilder(hostActivity)
                                .setTitle("Resolve DSAR #${r.id}")
                                .setView(dlg)
                                .setNegativeButton("Cancel", null)
                                .setPositiveButton("Resolve") { _, _ ->
                                    val status = spStatus.selectedItem.toString()
                                    btnResolve.isEnabled = false
                                    promptReauthAndRun("resolve DSAR request") {
                                        lifecycleScope.launch {
                                            val res2 = AdminPanelManager.resolvePrivacyRequest(
                                                hostActivity,
                                                requestId = r.id,
                                                status = status,
                                                note = etResolveNote.text.toString().trim().takeIf { it.isNotBlank() },
                                            )
                                            btnResolve.isEnabled = true
                                            if (res2.isSuccess) {
                                                Toast.makeText(hostActivity, "Request resolved ($status).", Toast.LENGTH_SHORT).show()
                                                btnLoadDsar.performClick()
                                            } else {
                                                Toast.makeText(hostActivity, "Resolve failed: ${res2.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                                            }
                                        }
                                    }
                                }
                                .show()
                        }
                        row.addView(title)
                        row.addView(detail)
                        row.addView(btnResolve)
                        dsarList.addView(row)
                    }
                    tvDsarResult.text = "${requests.size} request(s) loaded."
                }
            } else {
                tvDsarResult.text = "Requests load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnCreateDsar = MaterialButton(this).apply {
        text = "➕ Create DSAR Request"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnCreateDsar)
    btnCreateDsar.setOnClickListener {
        val spType = android.widget.Spinner(this).apply {
            adapter = android.widget.ArrayAdapter<String>(hostActivity, android.R.layout.simple_spinner_dropdown_item,
                listOf("export", "correction", "deletion", "restrict"))
            contentDescription = "Request type"
        }
        val etSubjectUid = EditText(this).apply { hint = "Subject UID (optional)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etSubjectEmail = EditText(this).apply { hint = "Subject email (optional)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etNote = EditText(this).apply { hint = "Reason / note (optional)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val dlg = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(spType, etSubjectUid, etSubjectEmail, etNote).forEach { dlg.addView(it) }
        MaterialAlertDialogBuilder(this)
            .setTitle("➕ Create DSAR Request")
            .setView(dlg)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Create") { _, _ ->
                val type = spType.selectedItem.toString()
                promptReauthAndRun("create DSAR request") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.createPrivacyRequest(
                            hostActivity,
                            type = type,
                            subjectUid = etSubjectUid.text.toString().trim().takeIf { it.isNotBlank() },
                            subjectEmail = etSubjectEmail.text.toString().trim().takeIf { it.isNotBlank() },
                            note = etNote.text.toString().trim().takeIf { it.isNotBlank() },
                        )
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "DSAR request created (#${res.getOrNull()?.id}).", Toast.LENGTH_SHORT).show()
                            btnLoadDsar.performClick()
                        } else {
                            Toast.makeText(hostActivity, "Create failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // ---------- 12.3 Consent / preferences ----------
    addSectionTitle("12.3 ✅ Consent / Preferences")
    val tvConsentHint = android.widget.TextView(this).apply {
        text = "View and update the current user's marketing / analytics / profile_sharing / essential consent (GET/POST /api/admin/privacy/consent)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvConsentHint)
    val cbMkt = android.widget.CheckBox(this).apply { text = "Marketing"; textSize = 15f }
    val cbAna = android.widget.CheckBox(this).apply { text = "Analytics"; textSize = 15f }
    val cbProf = android.widget.CheckBox(this).apply { text = "Profile sharing"; textSize = 15f }
    val cbEss = android.widget.CheckBox(this).apply { text = "Essential"; textSize = 15f }
    val tvConsentTs = android.widget.TextView(this).apply { text = "Updated: —"; textSize = 12.5f; setPadding(0, (4 * dp).toInt(), 0, 0) }
    val btnLoadConsent = MaterialButton(this).apply { text = "↻ Load Consent"; isAllCaps = false; setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt()) }
    val btnSaveConsent = MaterialButton(this).apply { text = "💾 Save Consent"; isAllCaps = false; setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt()) }
    root.addView(btnLoadConsent)
    root.addView(btnSaveConsent)
    root.addView(cbMkt)
    root.addView(cbAna)
    root.addView(cbProf)
    root.addView(cbEss)
    root.addView(tvConsentTs)

    btnLoadConsent.setOnClickListener {
        btnLoadConsent.isEnabled = false
        tvConsentTs.text = "Loading consent…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchPrivacyConsent(hostActivity)
            btnLoadConsent.isEnabled = true
            if (res.isSuccess) {
                val c = res.getOrNull()
                if (c != null) {
                    cbMkt.isChecked = c.marketing
                    cbAna.isChecked = c.analytics
                    cbProf.isChecked = c.profileSharing
                    cbEss.isChecked = c.essential
                    tvConsentTs.text = "Updated: ${c.updatedAt.orEmpty().ifBlank { "—" }}"
                }
            } else {
                tvConsentTs.text = "Consent load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    btnSaveConsent.setOnClickListener {
        btnSaveConsent.isEnabled = false
        promptReauthAndRun("save consent") {
            lifecycleScope.launch {
                val res = AdminPanelManager.savePrivacyConsent(
                    hostActivity,
                    marketing = cbMkt.isChecked,
                    analytics = cbAna.isChecked,
                    profileSharing = cbProf.isChecked,
                    essential = cbEss.isChecked,
                )
                btnSaveConsent.isEnabled = true
                if (res.isSuccess) {
                    Toast.makeText(hostActivity, "Consent saved.", Toast.LENGTH_SHORT).show()
                    tvConsentTs.text = "Updated: just now"
                } else {
                    Toast.makeText(hostActivity, "Consent save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    // ---------- 12.4 Sensitive-data access audit ----------
    addSectionTitle("12.4 🔎 Sensitive-Data Access Audit")
    val tvAuditHint = android.widget.TextView(this).apply {
        text = "Audit log of accesses to sensitive data (actor, target, domain, action, record type/id, timestamp). GET /api/admin/privacy/access-audit."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvAuditHint)
    val btnLoadAudit = MaterialButton(this).apply { text = "↻ Load Access Audit"; isAllCaps = false; setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt()) }
    val auditList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val auditScroll = android.widget.ScrollView(hostActivity).apply {
        addView(auditList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (200 * dp).toInt())
    }
    root.addView(btnLoadAudit)
    root.addView(auditScroll)
    val tvAuditResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Access Audit”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvAuditResult)

    btnLoadAudit.setOnClickListener {
        btnLoadAudit.isEnabled = false
        tvAuditResult.text = "Loading audit log…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchPrivacyAccessAudit(hostActivity)
            btnLoadAudit.isEnabled = true
            auditList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    auditList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No audit entries."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvAuditResult.text = "0 audit entries."
                } else {
                    for (e in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${e.actor.orEmpty().ifBlank { "—" }} → ${e.target.orEmpty().ifBlank { "—" }} · ${e.domain.orEmpty().ifBlank { "—" }} · ${e.action.orEmpty().ifBlank { "—" }}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "Record: ${e.recordType.orEmpty().ifBlank { "—" }}/${e.recordId.orEmpty().ifBlank { "—" }} · ${e.timestamp.orEmpty().ifBlank { "—" }} · ID: ${e.id}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        row.addView(title)
                        row.addView(detail)
                        auditList.addView(row)
                    }
                    tvAuditResult.text = "${entries.size} audit entry(ies) loaded."
                }
            } else {
                tvAuditResult.text = "Audit load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    // 13. 🔐 Security & Incident Readiness (Phase 9.4)
    addSectionTitle("13. 🔐 Security & Incident Readiness (Phase 9.4)")
    val tvP94Hint = android.widget.TextView(this).apply {
        text = "Secret rotation, secure headers / cookie settings, incident checklist, credential revocation, " +
               "and evidence-preserving audit retention — PHP backend (/api/admin/security/*). Mutations require " +
               "re-auth and are server-side authorized (super_admin where marked) — never trust client-supplied roles."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvP94Hint)

    // ---------- 13.1 Secret rotation ----------
    addSectionTitle("13.1 🔑 Secret Rotation")
    val tvRotHint = android.widget.TextView(this).apply {
        text = "View the secret rotation registry and rotate / register a secret (super_admin only)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvRotHint)
    val btnLoadSecrets = MaterialButton(this).apply {
        text = "↻ Load Secret Registry"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val secretsList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val secretsScroll = android.widget.ScrollView(hostActivity).apply {
        addView(secretsList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (160 * dp).toInt())
    }
    root.addView(btnLoadSecrets)
    root.addView(secretsScroll)
    val tvRotResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Secret Registry”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvRotResult)

    btnLoadSecrets.setOnClickListener {
        btnLoadSecrets.isEnabled = false
        tvRotResult.text = "Loading secrets…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchSecuritySecrets(hostActivity)
            btnLoadSecrets.isEnabled = true
            secretsList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    secretsList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No secrets registered."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvRotResult.text = "0 secrets."
                } else {
                    for (s in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${s.name} ${s.secretType?.takeIf { it.isNotBlank() }?.let { "($it)" } ?: ""} · ${s.status.orEmpty().ifBlank { "—" }}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "ID: ${s.id} · Rotated: ${s.rotatedAt.orEmpty().ifBlank { "—" }} · Next: ${s.nextRotationAt.orEmpty().ifBlank { "—" }} · By: ${s.rotatedBy.orEmpty().ifBlank { "—" }}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        row.addView(title)
                        row.addView(detail)
                        s.note?.takeIf { it.isNotBlank() }?.let { note ->
                            row.addView(android.widget.TextView(hostActivity).apply {
                                text = "Note: $note"
                                textSize = 12f
                                setPadding(0, (2 * dp).toInt(), 0, 0)
                            })
                        }
                        secretsList.addView(row)
                    }
                    tvRotResult.text = "${entries.size} secret(s) loaded."
                }
            } else {
                tvRotResult.text = "Secret load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnRotateSecret = MaterialButton(this).apply {
        text = "🔄 Rotate / Register Secret"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnRotateSecret)
    btnRotateSecret.setOnClickListener {
        val etSecretName = EditText(this).apply {
            hint = "Secret name (e.g. signing_key_v2)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val etSecretType = EditText(this).apply {
            hint = "Secret type (api_key / signing_key / db_password / jwt_signing / other)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val etSecretNote = EditText(this).apply {
            hint = "Note (optional)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val dlgRoot = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(etSecretName, etSecretType, etSecretNote).forEach { dlgRoot.addView(it) }
        val spInner = android.widget.ScrollView(this).apply { addView(dlgRoot) }
        MaterialAlertDialogBuilder(this)
            .setTitle("🔄 Rotate / Register Secret")
            .setView(spInner)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Rotate") { _, _ ->
                val name = etSecretName.text.toString().trim()
                if (name.isBlank()) {
                    Toast.makeText(hostActivity, "Secret name is required.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                promptReauthAndRun("rotate secret $name") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.rotateSecuritySecret(
                            hostActivity,
                            name = name,
                            secretType = etSecretType.text.toString().trim().takeIf { it.isNotBlank() },
                            note = etSecretNote.text.toString().trim().takeIf { it.isNotBlank() },
                        )
                        if (res.isSuccess) {
                            Toast.makeText(
                                hostActivity,
                                "Secret rotated: ${res.getOrNull()?.name}",
                                Toast.LENGTH_SHORT
                            ).show()
                            btnLoadSecrets.performClick()
                        } else {
                            Toast.makeText(hostActivity, "Rotate failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // ---------- 13.2 Secure headers / cookies ----------
    addSectionTitle("13.2 🛡️ Secure Headers / Cookies")
    val tvHeadHint = android.widget.TextView(this).apply {
        text = "View and upsert security header / cookie settings (HSTS, CSP, SameSite, secure, etc.)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvHeadHint)
    val btnLoadHeaders = MaterialButton(this).apply {
        text = "↻ Load Headers / Cookies"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val headersList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val headersScroll = android.widget.ScrollView(hostActivity).apply {
        addView(headersList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (160 * dp).toInt())
    }
    root.addView(btnLoadHeaders)
    root.addView(headersScroll)
    val tvHeadResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Headers / Cookies”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvHeadResult)

    btnLoadHeaders.setOnClickListener {
        btnLoadHeaders.isEnabled = false
        tvHeadResult.text = "Loading headers…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchSecurityHeaders(hostActivity)
            btnLoadHeaders.isEnabled = true
            headersList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    headersList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No header / cookie settings."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvHeadResult.text = "0 settings."
                } else {
                    for (h in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${h.name} [${h.appliesTo.orEmpty().ifBlank { "header" }}]"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "Value: ${h.value.take(120)}${if (h.value.length > 120) "…" else ""} · ID: ${h.id.orEmpty().ifBlank { "—" }}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        row.addView(title)
                        row.addView(detail)
                        headersList.addView(row)
                    }
                    tvHeadResult.text = "${entries.size} setting(s) loaded."
                }
            } else {
                tvHeadResult.text = "Headers load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnSaveHeader = MaterialButton(this).apply {
        text = "💾 Save Header / Cookie Setting"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnSaveHeader)
    btnSaveHeader.setOnClickListener {
        val etHeaderName = EditText(this).apply {
            hint = "Name (e.g. Strict-Transport-Security or session cookie)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val etHeaderValue = EditText(this).apply {
            hint = "Value (e.g. max-age=31536000; includeSubDomains)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val spAppliesTo = android.widget.Spinner(this).apply {
            adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, listOf("header", "cookie"))
            contentDescription = "Applies to"
        }
        val dlgRoot = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(etHeaderName, etHeaderValue, spAppliesTo).forEach { dlgRoot.addView(it) }
        val spInner = android.widget.ScrollView(this).apply { addView(dlgRoot) }
        MaterialAlertDialogBuilder(this)
            .setTitle("💾 Header / Cookie Setting")
            .setView(spInner)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val name = etHeaderName.text.toString().trim()
                if (name.isBlank()) {
                    Toast.makeText(hostActivity, "Name is required.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                promptReauthAndRun("save header $name") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.saveSecurityHeader(
                            hostActivity,
                            name = name,
                            value = etHeaderValue.text.toString().trim(),
                            appliesTo = spAppliesTo.selectedItem.toString(),
                        )
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "Header saved.", Toast.LENGTH_SHORT).show()
                            btnLoadHeaders.performClick()
                        } else {
                            Toast.makeText(hostActivity, "Save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // ---------- 13.3 Incident records ----------
    addSectionTitle("13.3 🚨 Incident Records")
    val tvIncHint = android.widget.TextView(this).apply {
        text = "View the incident list and create / update incidents (title, severity, status, description, resolution note)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvIncHint)
    val btnLoadIncidents = MaterialButton(this).apply {
        text = "↻ Load Incidents"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val incidentsList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val incidentsScroll = android.widget.ScrollView(hostActivity).apply {
        addView(incidentsList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (180 * dp).toInt())
    }
    root.addView(btnLoadIncidents)
    root.addView(incidentsScroll)
    val tvIncResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Incidents”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvIncResult)

    btnLoadIncidents.setOnClickListener {
        btnLoadIncidents.isEnabled = false
        tvIncResult.text = "Loading incidents…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchSecurityIncidents(hostActivity)
            btnLoadIncidents.isEnabled = true
            incidentsList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    incidentsList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No incidents recorded."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvIncResult.text = "0 incidents."
                } else {
                    for (inc in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${inc.title} · ${inc.severity.orEmpty().ifBlank { "—" }} · ${inc.status.orEmpty().ifBlank { "—" }}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "ID: ${inc.id.orEmpty().ifBlank { "—" }} · Reported: ${inc.reportedAt.orEmpty().ifBlank { "—" }} · By: ${inc.reportedBy.orEmpty().ifBlank { "—" }}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        val btnEditInc = MaterialButton(hostActivity).apply {
                            text = "Edit"
                            isAllCaps = false
                            setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
                        }
                        btnEditInc.setOnClickListener {
                            openIncidentDialog(inc, hostActivity, btnLoadIncidents)
                            btnLoadIncidents.performClick()
                        }
                        row.addView(title)
                        row.addView(detail)
                        row.addView(btnEditInc)
                        incidentsList.addView(row)
                    }
                    tvIncResult.text = "${entries.size} incident(s) loaded."
                }
            } else {
                tvIncResult.text = "Incidents load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnCreateIncident = MaterialButton(this).apply {
        text = "➕ Create Incident"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnCreateIncident)
    btnCreateIncident.setOnClickListener {
        openIncidentDialog(null, hostActivity, btnLoadIncidents)
    }

    // ---------- 13.4 Credential revocation ----------
    addSectionTitle("13.4 🔐 Credential Revocation")
    val tvCredHint = android.widget.TextView(this).apply {
        text = "Revoke credentials for a user (userId, credential type, reason, scope) — super_admin only."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvCredHint)
    val btnRevokeCred = MaterialButton(this).apply {
        text = "🔐 Revoke Credentials"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnRevokeCred)
    btnRevokeCred.setOnClickListener {
        val etCredUserId = EditText(this).apply {
            hint = "User ID (uid) whose credentials to revoke"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val spCredType = android.widget.Spinner(this).apply {
            adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item,
                listOf("password", "session", "api_key", "totp", "oauth_token", "other"))
            contentDescription = "Credential type"
        }
        val etCredReason = EditText(this).apply {
            hint = "Reason (optional)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val spCredScope = android.widget.Spinner(this).apply {
            adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item,
                listOf("all", "sessions", "api_keys", "tokens", "other"))
            contentDescription = "Scope"
        }
        val dlgRoot = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(etCredUserId, spCredType, etCredReason, spCredScope).forEach { dlgRoot.addView(it) }
        val spInner = android.widget.ScrollView(this).apply { addView(dlgRoot) }
        MaterialAlertDialogBuilder(this)
            .setTitle("🔐 Revoke Credentials")
            .setView(spInner)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Revoke") { _, _ ->
                val userId = etCredUserId.text.toString().trim()
                if (userId.isBlank()) {
                    Toast.makeText(hostActivity, "User ID is required.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                promptReauthAndRun("revoke credentials for $userId") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.revokeCredential(
                            hostActivity,
                            userId = userId,
                            credentialType = spCredType.selectedItem.toString(),
                            reason = etCredReason.text.toString().trim().takeIf { it.isNotBlank() },
                            scope = spCredScope.selectedItem.toString().takeIf { it != "all" },
                        )
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "Credentials revoked.", Toast.LENGTH_SHORT).show()
                        } else {
                            Toast.makeText(hostActivity, "Revoke failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // ---------- 13.5 Audit retention ----------
    addSectionTitle("13.5 📋 Audit Retention Policies")
    val tvRetHint = android.widget.TextView(this).apply {
        text = "View and upsert audit log retention policies (log type, retention days, archive before delete)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvRetHint)
    val btnLoadRet = MaterialButton(this).apply {
        text = "↻ Load Retention Policies"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val retList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val retScroll = android.widget.ScrollView(hostActivity).apply {
        addView(retList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (160 * dp).toInt())
    }
    root.addView(btnLoadRet)
    root.addView(retScroll)
    val tvRetResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Retention Policies”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvRetResult)

    btnLoadRet.setOnClickListener {
        btnLoadRet.isEnabled = false
        tvRetResult.text = "Loading policies…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchAuditRetention(hostActivity)
            btnLoadRet.isEnabled = true
            retList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    retList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No retention policies."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvRetResult.text = "0 policies."
                } else {
                    for (p in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${p.logType} · ${p.retentionDays} days · ${if (p.archiveBeforeDelete) "archive before delete" else "delete"}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "ID: ${p.id.orEmpty().ifBlank { "—" }} · Updated: ${p.updatedAt.orEmpty().ifBlank { "—" }}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        row.addView(title)
                        row.addView(detail)
                        retList.addView(row)
                    }
                    tvRetResult.text = "${entries.size} policy(ies) loaded."
                }
            } else {
                tvRetResult.text = "Policies load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnSaveRet = MaterialButton(this).apply {
        text = "💾 Save Retention Policy"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnSaveRet)
    btnSaveRet.setOnClickListener {
        val etRetType = EditText(this).apply {
            hint = "Log type (e.g. admin_audit, security_events, privacy_access)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val etRetDays = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_NUMBER
            hint = "Retention days (0 = indefinite)"
            setText("90")
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val cbRetArchive = android.widget.CheckBox(this).apply { text = "Archive before delete"; textSize = 15f }
        val dlgRoot = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(etRetType, etRetDays, cbRetArchive).forEach { dlgRoot.addView(it) }
        val spInner = android.widget.ScrollView(this).apply { addView(dlgRoot) }
        MaterialAlertDialogBuilder(this)
            .setTitle("💾 Retention Policy")
            .setView(spInner)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val logType = etRetType.text.toString().trim()
                if (logType.isBlank()) {
                    Toast.makeText(hostActivity, "Log type is required.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                promptReauthAndRun("save retention policy $logType") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.saveAuditRetention(
                            hostActivity,
                            logType = logType,
                            retentionDays = etRetDays.text.toString().toIntOrNull() ?: 90,
                            archiveBeforeDelete = cbRetArchive.isChecked,
                        )
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "Retention policy saved.", Toast.LENGTH_SHORT).show()
                            btnLoadRet.performClick()
                        } else {
                            Toast.makeText(hostActivity, "Save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // 14. 🎨 Visual Page Builder & Theme Preview (owner-only launchers)
    addSectionTitle("14. 🎨 Visual Builder & Theme Preview")
    val btnOpenBuilder = MaterialButton(this).apply {
        text = "🧱 Visual Page Builder"
        isAllCaps = false
        setOnClickListener {
            startActivity(android.content.Intent(hostActivity, BuilderActivity::class.java))
        }
    }
    val btnOpenThemePreview = MaterialButton(this).apply {
        text = "🎨 Theme Preview"
        isAllCaps = false
        setOnClickListener {
            startActivity(android.content.Intent(hostActivity, ThemePreviewActivity::class.java))
        }
    }
    root.addView(btnOpenBuilder)
    root.addView(btnOpenThemePreview)

    MaterialAlertDialogBuilder(this)
        .setTitle("👑 Master Owner Control Panel")
        .setView(scroll)
        .setPositiveButton("Done") { _, _ ->
            hostActivity.adminPanelScrollY = scroll.scrollY
        }
        .show()
}

/**
 * Phase 9.1 — Prompt the admin for their password, call re-auth on the PHP
 * backend, and only then run `action`. Shows a short-lived password dialog.
 */
internal fun SettingsActivity.promptReauthAndRun(
    actionLabel: String,
    onSuccess: () -> Unit
) {
    val hostActivity = this
    val dp = resources.displayMetrics.density
    val pad = (16 * dp).toInt()
    val input = android.widget.EditText(this).apply {
        inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD
        hint = "Enter your password to $actionLabel"
        setPadding(pad, pad, pad, pad)
        setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(pad))
    }
    androidx.appcompat.app.AlertDialog.Builder(this)
        .setTitle("🔐 Re-authenticate")
        .setMessage("This is a high-impact action. Please confirm your password.")
        .setView(input)
        .setNegativeButton("Cancel", null)
        .setPositiveButton("Confirm") { _, _ ->
            val password = input.text?.toString().orEmpty().trim()
            if (password.isBlank()) {
                Toast.makeText(hostActivity, "Password is required.", Toast.LENGTH_SHORT).show()
                return@setPositiveButton
            }
            val btn = (androidx.appcompat.app.AlertDialog.Builder(this) as androidx.appcompat.app.AlertDialog.Builder)
            // proceed via coroutine
            lifecycleScope.launch {
                try {
                    val res = AdminPanelManager.reauthStaff(hostActivity, password, actionLabel)
                    if (res.isSuccess) {
                        AdminPanelManager.markAdminReauth(hostActivity)
                        onSuccess()
                    } else {
                        Toast.makeText(
                            hostActivity,
                            "Re-auth failed: ${res.exceptionOrNull()?.message ?: "unknown error"}",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                } catch (e: Exception) {
                    Toast.makeText(hostActivity, "Re-auth error: ${e.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }
        .create()
        .show()
}


@SuppressLint("SetTextI18n")
internal fun SettingsActivity.showNativeFeatureControlsDialog() {
    val hostActivity = this
    val dp = resources.displayMetrics.density
    val root = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.VERTICAL
        val p = (14 * dp).toInt()
        setPadding(p, p, p, p)
    }
    val scopes = listOf(
        "class_6" to "Class 6",
        "class_7" to "Class 7",
        "class_8" to "Class 8",
        "class_9" to "Class 9",
        "class_10" to "Class 10",
        "class_11" to "Class 11",
        "class_12" to "Class 12",
        "board_cbse" to "CBSE Board",
        "board_bseb" to "BSEB Board",
        "comp_under10" to "Competition: Under-10 / Entrances",
        "comp_senior" to "Competition: NEET / JEE / IAT"
    )
    val features = listOf(
        "notes_reader" to "Notes Reader & NCERT",
        "ebooks_pdf" to "Official E-Books & PDF",
        "ebook_download" to "E-Book Offline Download",
        "print_export" to "A4 Print / PDF Export",
        "quick_pdf_export" to "Quick Reader PDF Download",
        "revision_flashcards" to "Quick Revision & Flashcards",
        "diagram_lab" to "Interactive Diagram Lab",
        "formula_sheet" to "Formula Pocket Sheet",
        "practice_tests" to "Chapter MCQ & Builder Tests",
        "cbt_model_papers" to "Full CBT Mock & Model Papers",
        "live_mega_test" to "Live Mega Tests",
        "exam_packs" to "Competition / Under-10 Exam Packs",
        "ai_tutor" to "Floating & Offline AI Tutor",
        "ai_model_download" to "Offline AI Model Download",
        "ocr_tools" to "Camera / Gallery / Crop OCR",
        "official_notices" to "Official Notices Auto-Fetch",
        "leaderboard" to "District & All-India Leaderboard",
        "focus_shield" to "Focus Shield & Reels Blocker",
        "voice_tts" to "Read Aloud TTS",
        "bookmarks_notes" to "Bookmarks & Snap Cards",
        "theme_picker" to "Theme & Accent Picker"
    )
    val themeIds = listOf("system", "abhyas-dark", "abhyas-light", "editorial", "sepia", "midnight", "cyber", "eye-shield")
    val rawCfg = AppPreferences.getFeatureControlsJson(this)
    val cfgObj = runCatching { org.json.JSONObject(rawCfg) }.getOrElse { org.json.JSONObject() }
    val scopesObj = cfgObj.optJSONObject("scopes") ?: org.json.JSONObject()
    cfgObj.put("scopes", scopesObj)

    val spScope = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, scopes.map { it.second })
    }
    root.addView(spScope)

    val listScroll = android.widget.ScrollView(this).apply {
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
            (320 * dp).toInt()
        )
    }
    val cbList = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.VERTICAL
    }
    listScroll.addView(cbList)
    root.addView(listScroll)

    fun renderChecksFor(scopeId: String) {
        cbList.removeAllViews()
        val sMap = scopesObj.optJSONObject(scopeId) ?: org.json.JSONObject()
        features.forEach { (featId, featLabel) ->
            val cb = android.widget.CheckBox(hostActivity).apply {
                text = featLabel
                isChecked = !sMap.has(featId) || sMap.optBoolean(featId, true)
                setOnCheckedChangeListener { _, checked ->
                    val target = scopesObj.optJSONObject(scopeId) ?: org.json.JSONObject()
                    if (checked) target.remove(featId) else target.put(featId, false)
                    if (target.length() == 0) scopesObj.remove(scopeId) else scopesObj.put(scopeId, target)
                }
            }
            cbList.addView(cb)
        }
        val themeHeader = android.widget.TextView(hostActivity).apply {
            text = "\n🎨 Allowed Themes (Global — empty = all):"
            textSize = 13f
            setTypeface(null, android.graphics.Typeface.BOLD)
        }
        cbList.addView(themeHeader)
        val globalArr = cfgObj.optJSONArray("allowedThemes") ?: org.json.JSONArray()
        val globalSet = mutableSetOf<String>()
        for (i in 0 until globalArr.length()) globalSet.add(globalArr.optString(i))
        themeIds.forEach { tid ->
            val cb = android.widget.CheckBox(hostActivity).apply {
                text = "Theme: $tid"
                isChecked = globalSet.isEmpty() || tid in globalSet
                setOnCheckedChangeListener { _, checked ->
                    val cur = cfgObj.optJSONArray("allowedThemes") ?: org.json.JSONArray()
                    val next = mutableSetOf<String>()
                    if (cur.length() == 0) next.addAll(themeIds) else for (i in 0 until cur.length()) next.add(cur.optString(i))
                    if (checked) next.add(tid) else next.remove(tid)
                    if (next.isEmpty()) next.add("abhyas-dark")
                    val out = org.json.JSONArray()
                    if (next.size < themeIds.size) themeIds.filter { it in next }.forEach { out.put(it) }
                    cfgObj.put("allowedThemes", out)
                }
            }
            cbList.addView(cb)
        }
        val resetThemesBtn = android.widget.Button(hostActivity).apply {
            text = "↺ Themes: all allowed"
            setOnClickListener {
                cfgObj.put("allowedThemes", org.json.JSONArray())
                renderChecksFor(scopeId)
            }
        }
        cbList.addView(resetThemesBtn)
    }

    spScope.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
        override fun onItemSelected(parent: android.widget.AdapterView<*>?, view: View?, pos: Int, id: Long) {
            renderChecksFor(scopes[pos].first)
        }
        override fun onNothingSelected(parent: android.widget.AdapterView<*>?) {}
    }
    renderChecksFor(scopes.first().first)

    val featureDialog = MaterialAlertDialogBuilder(this)
        .setTitle("🎛️ Class / Competition Feature Controls")
        .setView(root)
        .setNegativeButton("Cancel", null)
        .create()
    featureDialog.setButton(AlertDialog.BUTTON_POSITIVE, "💾 Save & Sync") { _, _ ->
        val btn = featureDialog.getButton(AlertDialog.BUTTON_POSITIVE)
        btn.isEnabled = false
        Toast.makeText(hostActivity, "Saving…", Toast.LENGTH_SHORT).show()
        cfgObj.put("version", 1)
        cfgObj.put("updatedAtIso", java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", java.util.Locale.US).format(java.util.Date()))
        val json = cfgObj.toString()
        AppPreferences.setFeatureControlsJson(hostActivity, json)
        lifecycleScope.launch {
            try {
                val res = AdminPanelManager.upsertDoc(hostActivity, "app_config/feature_controls", json)
                Toast.makeText(
                    hostActivity,
                    if (res.isSuccess) "✓ Feature controls saved & synced!" else "Saved locally (Cloud: ${res.exceptionOrNull()?.message})",
                    Toast.LENGTH_LONG
                ).show()
            } finally {
                btn.isEnabled = true
            }
        }
    }
    featureDialog.show()
}


internal fun SettingsActivity.showLeaderboardModerationDialog() {
    val hostActivity = this
    lifecycleScope.launch {
        val lb = FirebaseCommunityStore.fetchLeaderboard(hostActivity, scope = "all")
        val entries = lb.optJSONArray("entries") ?: org.json.JSONArray()
        if (entries.length() == 0) {
            Toast.makeText(hostActivity, "No leaderboard entries to moderate.", Toast.LENGTH_SHORT).show()
            return@launch
        }
        val labels = Array(minOf(entries.length(), 40)) { idx ->
            val item = entries.optJSONObject(idx)
            val rank = item?.optInt("rank", idx + 1) ?: (idx + 1)
            val name = item?.optString("student_name", "Student") ?: "Student"
            val dist = item?.optString("district", "") ?: ""
            val score = item?.optDouble("score", 0.0) ?: 0.0
            val acc = item?.optInt("accuracy_pct", 0) ?: 0
            "#$rank · $name ($dist) · ${score.toInt()}M · $acc% [Tap to Remove]"
        }
        MaterialAlertDialogBuilder(hostActivity)
            .setTitle("🛡️ Tap an Entry to Remove")
            .setItems(labels) { _, which ->
                val entry = entries.optJSONObject(which) ?: return@setItems
                val id = entry.optString("id")
                val name = entry.optString("student_name", "Student")
                MaterialAlertDialogBuilder(hostActivity)
                    .setTitle("🗑 Remove Entry?")
                    .setMessage("Remove $name from the leaderboard?")
                    .setNegativeButton("Cancel", null)
                    .setPositiveButton("Remove") { _, _ ->
                        lifecycleScope.launch {
                            FirebaseCommunityStore.deleteLeaderboardEntry(hostActivity, id)
                            Toast.makeText(hostActivity, "Entry removed.", Toast.LENGTH_SHORT).show()
                        }
                    }
                    .show()
            }
            .setNegativeButton("Close", null)
            .show()
    }
}


@SuppressLint("SetTextI18n")
internal fun SettingsActivity.showAdminSectionSearchDialog() {
    val hostActivity = this
    val dp = resources.displayMetrics.density
    val pad = (14 * dp).toInt()

    // Admin sections/actions mirroring the web admin panels. Selecting one jumps
    // to the closest native equivalent (or back to the dashboard, which surfaces
    // the admin panels on web).
    data class AdminSection(val key: String, val label: String, val detail: String)

    val sections = listOf(
        AdminSection("dashboard", "🏠 Dashboard", "Admin dashboard home"),
        AdminSection("chapters", "📚 Chapters & Notes", "Chapter notes and taxonomy"),
        AdminSection("users", "👥 Users & Roles", "Manage users, roles and capabilities"),
        AdminSection("settings", "⚙️ Settings", "General site settings"),
        AdminSection("notices", "📢 Feeds & Notices", "Publish and manage official notices"),
        AdminSection("teams", "👥 Teams & Batches", "Group test cohorts"),
        AdminSection("media", "🖼️ Media & Ebooks", "Uploads, PDFs and ebooks"),
        AdminSection("reports", "📋 Reports & Moderation", "Flagged content review"),
        AdminSection("appearance", "🎨 Appearance & Flags", "Feature flags"),
        AdminSection("tools", "🛠️ Tools & Backup", "Backup, restore and audit logs"),
    )

    val root = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.VERTICAL
        setPadding(pad, pad, pad, pad)
    }

    val input = EditText(this).apply {
        hint = "Search chapters, users, settings, notices…"
        setSingleLine(true)
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_FILTER
        setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
    }

    val list = android.widget.ListView(this)
    var filtered = sections.toMutableList()
    val adapter = android.widget.ArrayAdapter<String>(this, android.R.layout.simple_list_item_1, filtered.map { it.label })
    list.adapter = adapter

    input.addTextChangedListener(object : android.text.TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
            val q = (s ?: "").toString().trim().lowercase()
            filtered = sections.filter {
                it.key.lowercase().contains(q) || it.label.lowercase().contains(q) || it.detail.lowercase().contains(q)
            }.toMutableList()
            adapter.clear()
            filtered.map { it.label }.forEach { adapter.add(it) }
            if (filtered.isNotEmpty()) list.setSelection(0)
        }
        override fun afterTextChanged(s: android.text.Editable?) {}
    })

    val dialog = MaterialAlertDialogBuilder(this)
        .setTitle("🔍 Admin Search")
        .setView(root)
        .setNegativeButton("Close", null)
        .create()

    list.setOnItemClickListener { _, _, position, _ ->
        val sel = filtered[position]
        dialog.dismiss()
        navigateToAdminSection(sel.key)
        Toast.makeText(hostActivity, "Jumped to ${sel.label}", Toast.LENGTH_SHORT).show()
    }

    dialog.setOnShowListener { input.requestFocus() }
    dialog.show()
}

internal fun SettingsActivity.navigateToAdminSection(key: String) {
    // Targets mirror the web admin panels. "settings" is already open on this
    // screen; every other admin panel is reached via the admin dashboard web tab,
    // so return to the dashboard to surface it.
    when (key) {
        "settings" -> { /* Already on the Settings screen. */ }
        else -> finish()
    }
}

internal fun SettingsActivity.openIncidentDialog(
    prefill: AdminPanelManager.SecurityIncident?,
    hostActivity: SettingsActivity,
    btnLoadIncidents: android.widget.Button
) {
    val dp = hostActivity.resources.displayMetrics.density
    val etIncTitle = EditText(hostActivity).apply {
        hint = "Incident title (required)"
        setText(prefill?.title)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
    }
    val spIncSeverity = android.widget.Spinner(hostActivity).apply {
        adapter = android.widget.ArrayAdapter<String>(hostActivity, android.R.layout.simple_spinner_dropdown_item,
            arrayOf("low", "medium", "high", "critical"))
        contentDescription = "Severity"
        prefill?.severity?.let { sev ->
            setSelection(arrayOf("low", "medium", "high", "critical").indexOf(sev).coerceAtLeast(0))
        }
    }
    val spIncStatus = android.widget.Spinner(hostActivity).apply {
        adapter = android.widget.ArrayAdapter<String>(hostActivity, android.R.layout.simple_spinner_dropdown_item,
            arrayOf("open", "investigating", "resolved", "closed"))
        contentDescription = "Status"
        prefill?.status?.let { st ->
            setSelection(arrayOf("open", "investigating", "resolved", "closed").indexOf(st).coerceAtLeast(0))
        }
    }
    val etIncDesc = EditText(hostActivity).apply {
        hint = "Description"
        setText(prefill?.description)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight(((96.0f * dp).toInt()).coerceAtLeast(48))
        setMaxLines(6)
    }
    val etIncRes = EditText(hostActivity).apply {
        hint = "Resolution note (optional)"
        setText(prefill?.resolutionNote)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
    }
    val dlgRoot = android.widget.LinearLayout(hostActivity).apply {
        orientation = android.widget.LinearLayout.VERTICAL
        setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
    }
    listOf(etIncTitle, spIncSeverity, spIncStatus, etIncDesc, etIncRes).forEach { dlgRoot.addView(it) }
    val spInner = android.widget.ScrollView(hostActivity).apply { addView(dlgRoot) }
    MaterialAlertDialogBuilder(hostActivity)
        .setTitle(if (prefill == null) "➕ Create Incident" else "✏️ Edit Incident #${prefill.id ?: "?"}")
        .setView(spInner)
        .setNegativeButton("Cancel", null)
        .setPositiveButton("Save") { _, _ ->
            val title = etIncTitle.text.toString().trim()
            if (title.isBlank()) {
                Toast.makeText(hostActivity, "Title is required.", Toast.LENGTH_SHORT).show()
                return@setPositiveButton
            }
            promptReauthAndRun("save incident $title") {
                hostActivity.lifecycleScope.launch {
                    val res = AdminPanelManager.saveSecurityIncident(
                        hostActivity,
                        title = title,
                        severity = spIncSeverity.selectedItem.toString(),
                        status = spIncStatus.selectedItem.toString(),
                        description = etIncDesc.text.toString().trim().takeIf { it.isNotBlank() },
                        resolutionNote = etIncRes.text.toString().trim().takeIf { it.isNotBlank() },
                        id = prefill?.id,
                    )
                    if (res.isSuccess) {
                        Toast.makeText(hostActivity, "Incident saved.", Toast.LENGTH_SHORT).show()
                        btnLoadIncidents.performClick()
                    } else {
                        Toast.makeText(hostActivity, "Save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
        .show()
}
