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

    MaterialAlertDialogBuilder(this)
        .setTitle("👑 Master Owner Control Panel")
        .setView(scroll)
        .setPositiveButton("Done") { _, _ ->
            hostActivity.adminPanelScrollY = scroll.scrollY
        }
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
