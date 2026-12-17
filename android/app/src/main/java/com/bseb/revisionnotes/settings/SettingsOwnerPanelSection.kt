package com.bseb.revisionnotes

import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.Settings
import android.text.InputType
import android.util.Log
import android.view.View
import android.widget.EditText
import android.widget.Toast
import androidx.annotation.RequiresApi
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.OutputStreamWriter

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

    // 1. Live Mega Test Launcher
    addSectionTitle("1. 🔴 Launch Simultaneous Live Mega Test")
    val subjects = subjectCatalog.map { it.first }
    val spMegaSubject = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, subjects)
    }
    root.addView(spMegaSubject)

    val patterns = listOf("70M BSEB Pattern (70 MCQs / 35 Cap)", "100M BSEB Pattern (100 MCQs / 50 Cap)", "Chapter Sprint (25 MCQs)")
    val spMegaPattern = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, patterns)
    }
    root.addView(spMegaPattern)

    val etMegaTitle = EditText(this).apply { hint = "Event Title (e.g., Sunday All-Bihar Mega Test)" }
    val etMegaChapters = EditText(this).apply { hint = "Chapters CSV (blank = Full Paper, e.g. 1,2,3)" }
    val etMegaDuration = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_NUMBER
        hint = "Duration in minutes (default 60)"
        setText("60")
    }
    val etMegaWindowMins = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_NUMBER
        hint = "Active window minutes from now (default 120)"
        setText("120")
    }
    root.addView(etMegaTitle)
    root.addView(etMegaChapters)
    root.addView(etMegaDuration)
    root.addView(etMegaWindowMins)

    val btnLaunchMega = MaterialButton(this).apply {
        text = "🚀 Launch Live Mega Test Now"
        isAllCaps = false
        setOnClickListener {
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
                val res = FirebaseCommunityStore.publishLiveMegaTest(hostActivity, payload)
                Toast.makeText(
                    hostActivity,
                    if (res.isSuccess) "🔴 Live Mega Test launched!" else "Failed: ${res.exceptionOrNull()?.message}",
                    Toast.LENGTH_LONG
                ).show()
            }
        }
    }
    val btnCloseMega = MaterialButton(this).apply {
        text = "⏹ End Active Live Mega Test"
        isAllCaps = false
        setOnClickListener {
            lifecycleScope.launch {
                val res = FirebaseCommunityStore.closeActiveLiveMegaTest(hostActivity)
                Toast.makeText(
                    hostActivity,
                    if (res.isSuccess) "Live Mega Test closed." else "Failed: ${res.exceptionOrNull()?.message}",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }
    root.addView(btnLaunchMega)
    root.addView(btnCloseMega)

    // 2. Schedule Modular / Subject Tests
    addSectionTitle("2. 📅 Schedule Modular / Subject Test")
    val etModTitle = EditText(this).apply { hint = "Modular Test Title (e.g., Electrostatics Unit Test)" }
    val spModSubject = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, subjects)
    }
    val etModChapters = EditText(this).apply { hint = "Chapters CSV (e.g., 1,2)" }
    val etModQCount = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_NUMBER
        hint = "Question count (e.g., 35)"
        setText("35")
    }
    val etModDur = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_NUMBER
        hint = "Duration minutes (e.g., 45)"
        setText("45")
    }
    root.addView(etModTitle)
    root.addView(spModSubject)
    root.addView(etModChapters)
    root.addView(etModQCount)
    root.addView(etModDur)

    val btnPublishMod = MaterialButton(this).apply {
        text = "📢 Publish Modular Test"
        isAllCaps = false
        setOnClickListener {
            val sid = subjects.getOrElse(spModSubject.selectedItemPosition) { "physics" }
            val payload = org.json.JSONObject().apply {
                put("title", etModTitle.text?.toString()?.trim().orEmpty().ifBlank { "${sid.uppercase()} Modular Test" })
                put("subject_id", sid)
                put("chapters_csv", etModChapters.text?.toString()?.trim().orEmpty())
                put("question_count", etModQCount.text?.toString()?.toIntOrNull()?.coerceIn(10, 100) ?: 35)
                put("duration_minutes", etModDur.text?.toString()?.toIntOrNull()?.coerceIn(10, 195) ?: 45)
            }
            lifecycleScope.launch {
                val res = FirebaseCommunityStore.publishModularTest(hostActivity, payload)
                Toast.makeText(
                    hostActivity,
                    if (res.isSuccess) "✓ Modular test published!" else "Failed: ${res.exceptionOrNull()?.message}",
                    Toast.LENGTH_LONG
                ).show()
            }
        }
    }
    root.addView(btnPublishMod)

    // 3. Broadcast Notice & Leaderboard Moderation
    addSectionTitle("3. 📢 Broadcast Notice & 🛡️ Moderation")
    val etBcTitle = EditText(this).apply { hint = "Announcement Title (e.g., Mega Test Tonight 8 PM!)" }
    val etBcMsg = EditText(this).apply { hint = "Announcement Message" }
    val btnPushBc = MaterialButton(this).apply {
        text = "📢 Push Dashboard Announcement"
        isAllCaps = false
        setOnClickListener {
            val t = etBcTitle.text?.toString()?.trim().orEmpty()
            val m = etBcMsg.text?.toString()?.trim().orEmpty()
            if (t.isBlank() && m.isBlank()) return@setOnClickListener
            lifecycleScope.launch {
                val res = FirebaseCommunityStore.publishBroadcastNotice(hostActivity, t.ifBlank { "AbhyasOS Notice" }, m, true)
                Toast.makeText(
                    hostActivity,
                    if (res.isSuccess) "📢 Broadcast sent to all dashboards!" else "Failed: ${res.exceptionOrNull()?.message}",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }
    val btnClearBc = MaterialButton(this).apply {
        text = "✕ Clear Broadcast Banner"
        isAllCaps = false
        setOnClickListener {
            lifecycleScope.launch {
                FirebaseCommunityStore.publishBroadcastNotice(hostActivity, "", "", false)
                Toast.makeText(hostActivity, "Broadcast banner cleared.", Toast.LENGTH_SHORT).show()
            }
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

    MaterialAlertDialogBuilder(this)
        .setTitle("👑 Master Owner Control Panel")
        .setView(scroll)
        .setPositiveButton("Done", null)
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

    MaterialAlertDialogBuilder(this)
        .setTitle("🎛️ Class / Competition Feature Controls")
        .setView(root)
        .setNegativeButton("Cancel", null)
        .setPositiveButton("💾 Save & Sync") { _, _ ->
            cfgObj.put("version", 1)
            cfgObj.put("updatedAtIso", java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", java.util.Locale.US).format(java.util.Date()))
            val json = cfgObj.toString()
            AppPreferences.setFeatureControlsJson(hostActivity, json)
            lifecycleScope.launch {
                val res = AdminPanelManager.upsertDoc(hostActivity, "app_config/feature_controls", json)
                Toast.makeText(
                    hostActivity,
                    if (res.isSuccess) "✓ Feature controls saved & synced!" else "Saved locally (Cloud: ${res.exceptionOrNull()?.message})",
                    Toast.LENGTH_LONG
                ).show()
            }
        }
        .show()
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
                lifecycleScope.launch {
                    FirebaseCommunityStore.deleteLeaderboardEntry(hostActivity, id)
                    Toast.makeText(hostActivity, "Entry removed.", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("Close", null)
            .show()
    }
}
