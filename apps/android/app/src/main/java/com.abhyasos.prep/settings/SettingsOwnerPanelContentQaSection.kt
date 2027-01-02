package com.abhyasos.prep

import android.annotation.SuppressLint
import android.util.TypedValue
import android.widget.EditText
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.launch

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.addOwnerPanelContentChecksSection(
    root: android.widget.LinearLayout,
    dp: Float
) {
    val hostActivity = this

    // 6. 🔍 Content Quality / Checks (sub-phase 7.1) — automated validation of
    // chapter JSONs via GET /api/admin/content/checks on the PHP backend.
    addOwnerPanelSectionTitle(root, "6. 🔍 Content Quality / Checks", dp)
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
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.addOwnerPanelBilingualReportSection(
    root: android.widget.LinearLayout,
    dp: Float
) {
    val hostActivity = this

    // 7. 🌐 Bilingual Completeness / Missing-Field Report (sub-phase 7.3) —
    // EN/HI/UR completion status per chapter via GET /api/admin/content/bilingual-report.
    addOwnerPanelSectionTitle(root, "7. 🌐 Bilingual Completeness / Missing-Field Report", dp)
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
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.addOwnerPanelReviewWorkflowSection(
    root: android.widget.LinearLayout,
    dp: Float
) {
    val hostActivity = this

    // 8. 🔄 Review Workflow (Phase 7.2) — chapter reviewer, comments, change summary, scheduling
    addOwnerPanelSectionTitle(root, "8. 🔄 Review Workflow (Chapter)", dp)
    val tvRwHint = android.widget.TextView(this).apply {
        text = "Assign reviewers, add review comments, transition chapter status (draft → in-review → approved → published), " +
               "schedule publish, or unpublish via the PHP backend."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvRwHint)

    val etRwClass = EditText(this).apply { hint = "Class (e.g. class12)"; setText("class12"); setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((48 * dp).toInt()) }
    val etRwSubject = EditText(this).apply { hint = "Subject (e.g. physics)"; setText("physics"); setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((48 * dp).toInt()) }
    val etRwChapter = EditText(this).apply { hint = "Chapter ID"; setText("1"); setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((48 * dp).toInt()); inputType = android.text.InputType.TYPE_CLASS_NUMBER }
    root.addView(etRwClass)
    root.addView(etRwSubject)
    root.addView(etRwChapter)

    // Reviewer assignment
    val etRwReviewerId = EditText(this).apply { hint = "Reviewer ID (e.g. mentor_01)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((48 * dp).toInt()) }
    val etRwReviewerName = EditText(this).apply { hint = "Reviewer Name (e.g. Mr. Sharma)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((48 * dp).toInt()) }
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
    val etRwComment = EditText(this).apply { hint = "Review Comment"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((48 * dp).toInt()) }
    val etRwCommentReviewerId = EditText(this).apply { hint = "Reviewer ID"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((48 * dp).toInt()) }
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
    val etRwChangeSummary = EditText(this).apply { hint = "Change Summary (optional)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((48 * dp).toInt()) }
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
    val etRwPublishAt = EditText(this).apply { hint = "Publish At (ISO-8601, e.g. 2027-01-15T10:00:00Z)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f); setMinHeight((48 * dp).toInt()) }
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
        MaterialAlertDialogBuilder(hostActivity)
            .setTitle("⏹ Unpublish Chapter?")
            .setMessage("This will set the chapter to ${spRwUnpublish.selectedItem} and hide it from students.")
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Unpublish") { _, _ ->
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
            .show()
    }
    root.addView(spRwUnpublish)
    root.addView(btnRwUnpublish)

    val tvRwResult = android.widget.TextView(this).apply {
        text = "Review workflow actions will appear here."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvRwResult)
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.addOwnerPanelMcqQaReportSection(
    root: android.widget.LinearLayout,
    dp: Float
) {
    val hostActivity = this

    // 9. ❓ MCQ QA Report (sub-phase 7.4) — answer key, explanation, difficulty, topic mapping, duplicates, approve/reject
    addOwnerPanelSectionTitle(root, "9. ❓ MCQ QA Report", dp)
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
}
