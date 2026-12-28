package com.abhyasos.prep

import android.app.TimePickerDialog
import android.text.InputType
import android.widget.EditText
import android.widget.Toast
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import java.util.Calendar

internal fun SettingsActivity.setupStudyPreferencesCard() {
    binding.cardStudyPrefs.btnEditStudentName.setOnClickListener {
        runUiSafely("Edit student profile name") { showEditStudentNameDialog() }
    }
    binding.cardStudyPrefs.btnSelectMedium.setOnClickListener {
        runUiSafely("Select study medium") { showStudyMediumPickerDialog() }
    }
    binding.cardStudyPrefs.btnSelectSubjects.setOnClickListener {
        runUiSafely("Select active subjects") { showActiveSubjectsPickerDialog() }
    }
    binding.cardStudyPrefs.btnSelectEvaluator.setOnClickListener {
        runUiSafely("Select 2M/5M evaluator") { showEvaluatorPickerDialog() }
    }
}


internal fun SettingsActivity.showEditStudentNameDialog() {
    val hostActivity = this
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val pad = (16 * resources.displayMetrics.density).toInt()
    val container = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.VERTICAL
        setPadding(pad, pad / 2, pad, pad / 2)
    }
    val uuidShort = AppPreferences.getOrCreateDeviceUuid(this).take(8).uppercase()
    container.addView(android.widget.TextView(this).apply {
        text = if (isEn) "Zero-Login Device ID: #$uuidShort" else "जीरो-लॉगिन डिवाइस ID: #$uuidShort"
        textSize = 11.5f
        alpha = 0.72f
        setPadding(0, 0, 0, pad / 2)
    })
    val input = EditText(this).apply {
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_WORDS
        hint = if (isEn) "Enter your name (blank = Student)" else "अपना नाम लिखें (खाली = विद्यार्थी)"
        setText(AppPreferences.getStudentName(hostActivity))
        setSelection(text?.length ?: 0)
    }
    container.addView(input)

    val districts = AppPreferences.BIHAR_DISTRICTS
    val currentDist = AppPreferences.getStudentDistrict(this)
    val spinner = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(
            hostActivity,
            android.R.layout.simple_spinner_dropdown_item,
            districts
        )
        setSelection(districts.indexOfFirst { it.equals(currentDist, ignoreCase = true) }.coerceAtLeast(0))
    }
    container.addView(android.widget.TextView(this).apply {
        text = if (isEn) "Bihar District (for Leaderboard Rank)" else "बिहार जिला (लीडरबोर्ड रैंक के लिए)"
        textSize = 12f
        setPadding(0, pad / 2, 0, 4)
    })
    container.addView(spinner)

    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Student Profile & District" else "विद्यार्थी प्रोफ़ाइल और जिला")
        .setMessage(
            if (isEn) "Zero-login identity used in top bar and Bihar Leaderboard."
            else "शीर्ष हेडर और बिहार लीडरबोर्ड में बिना लॉगिन आपकी पहचान दिखेगी।"
        )
        .setView(container)
        .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
        .setPositiveButton(if (isEn) "Save" else "सहेजें") { _, _ ->
            val raw = input.text?.toString()?.trim().orEmpty().take(36)
            val pickedDist = districts.getOrElse(spinner.selectedItemPosition) { "Patna" }
            AppPreferences.setStudentName(this, raw)
            AppPreferences.setStudentDistrict(this, pickedDist)
            applyMediumLocalization()
            Toast.makeText(
                this,
                if (isEn) "Profile & district updated ($pickedDist)." else "प्रोफ़ाइल व जिला ($pickedDist) अपडेट हो गया।",
                Toast.LENGTH_SHORT
            ).show()
        }
        .show()
}


internal fun SettingsActivity.showEvaluatorPickerDialog() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val modelActive = OfflineAiTutorEngine.getStatus(this).state == AiModelState.SMALL_MODEL_ACTIVE
    val items = arrayOf(
        if (isEn) "NCERT Rubric (0 MB · Instant Offline)" else "NCERT रुब्रिक (0 MB · तुरंत ऑफ़लाइन)",
        if (modelActive) {
            if (isEn) "Small On-Device AI Model (~350 MB · Active)" else "स्मॉल ऑन-डिवाइस AI मॉडल (~350 MB · सक्रिय)"
        } else {
            if (isEn) "Small On-Device AI Model (~350 MB · Download Below)" else "स्मॉल ऑन-डिवाइस AI मॉडल (~350 MB · नीचे डाउनलोड करें)"
        }
    )
    val currentIdx = if (AppPreferences.getSubjectiveEvaluator(this) == "small_ai") 1 else 0
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "2M / 5M Answer Evaluator" else "2M / 5M उत्तर मूल्यांकन चुनें")
        .setSingleChoiceItems(items, currentIdx) { dialog, which ->
            val nextMode = if (which == 1) "small_ai" else "rubric"
            AppPreferences.setSubjectiveEvaluator(this, nextMode)
            applyMediumLocalization()
            applyCurrentThemePalette()
            dialog.dismiss()
        }
        .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
        .show()
}


internal fun SettingsActivity.showStudyMediumPickerDialog() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val items = arrayOf("हिंदी माध्यम (Hindi Medium)", "English Medium")
    val currentIdx = if (isEn) 1 else 0
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Select Study Medium" else "अध्ययन माध्यम चुनें")
        .setSingleChoiceItems(items, currentIdx) { dialog, which ->
            val nextMedium = if (which == 1) StudyMedium.ENGLISH else StudyMedium.HINDI
            AppPreferences.setStudyMedium(this, nextMedium)
            applyMediumLocalization()
            applyCurrentThemePalette()
            dialog.dismiss()
        }
        .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
        .show()
}


internal fun SettingsActivity.showActiveSubjectsPickerDialog() {
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val currentEnabled = AppPreferences.getEnabledSubjects(this).toMutableSet()
    val labels = subjectCatalog.map { if (isEn) it.third else it.second }.toTypedArray()
    val checked = BooleanArray(subjectCatalog.size) { idx -> subjectCatalog[idx].first in currentEnabled }

    MaterialAlertDialogBuilder(this)
        .setTitle(if (isEn) "Select Active Subjects" else "सक्रिय विषय चुनें")
        .setMultiChoiceItems(labels, checked) { _, which, isChecked ->
            checked[which] = isChecked
        }
        .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
        .setPositiveButton(if (isEn) "Save" else "सहेजें") { _, _ ->
            val selected = LinkedHashSet<String>()
            for (i in subjectCatalog.indices) {
                if (checked[i]) selected.add(subjectCatalog[i].first)
            }
            if (selected.isEmpty()) {
                Toast.makeText(
                    this,
                    if (isEn) "Keep at least 1 subject active." else "कम से कम 1 विषय सक्रिय रखें।",
                    Toast.LENGTH_SHORT
                ).show()
                return@setPositiveButton
            }
            AppPreferences.setEnabledSubjects(this, selected)
            applyMediumLocalization()
            applyCurrentThemePalette()
            Toast.makeText(
                this,
                if (isEn) "${selected.size} subjects active." else "${selected.size} विषय सक्रिय किए गए।",
                Toast.LENGTH_SHORT
            ).show()
        }
        .show()
}


internal fun SettingsActivity.setupReadingPreferences() {
    binding.cardReadingPrefs.switchKeepScreenAwake.isChecked = AppPreferences.isKeepScreenAwakeEnabled(this)
    binding.cardReadingPrefs.switchKeepScreenAwake.setOnCheckedChangeListener { _, checked ->
        AppPreferences.setKeepScreenAwakeEnabled(this, checked)
    }
    binding.cardReadingPrefs.switchHapticFeedback.isChecked = AppPreferences.isHapticFeedbackEnabled(this)
    binding.cardReadingPrefs.switchHapticFeedback.setOnCheckedChangeListener { _, checked ->
        AppPreferences.setHapticFeedbackEnabled(this, checked)
    }

    // ---- Notification controls (Phase 8.4) ----
    val notifSwitch = binding.cardReadingPrefs.switchNotificationsEnabled
    notifSwitch.isChecked = AppPreferences.isNotificationsEnabled(this)
    notifSwitch.setOnCheckedChangeListener { _, checked ->
        AppPreferences.setNotificationsEnabled(this, checked)
        val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
        Toast.makeText(
            this,
            if (checked) (if (isEn) "Notifications enabled" else "सूचनाएँ चालू की गईं")
            else (if (isEn) "Notifications disabled" else "सूचनाएँ बंद कर दी गईं"),
            Toast.LENGTH_SHORT
        ).show()
    }

    fun showTimePicker(btn: android.widget.Button, initial: String, onSet: (String) -> Unit) {
        val calendar = Calendar.getInstance()
        var hour = calendar.get(Calendar.HOUR_OF_DAY)
        var minute = 0
        if (initial.contains(":")) {
            val parts = initial.split(":")
            hour = parts[0].toIntOrNull() ?: hour
            minute = parts[1].toIntOrNull() ?: minute
        }
        TimePickerDialog(this, { _, selectedHour, selectedMinute ->
            val time = String.format("%02d:%02d", selectedHour, selectedMinute)
            btn.text = time
            onSet(time)
        }, hour, minute, true).show()
    }

    binding.cardReadingPrefs.btnQuietHoursStart.text = AppPreferences.getNotificationQuietStart(this).takeIf { it.isNotEmpty() } ?: binding.cardReadingPrefs.btnQuietHoursStart.text
    binding.cardReadingPrefs.btnQuietHoursEnd.text = AppPreferences.getNotificationQuietEnd(this).takeIf { it.isNotEmpty() } ?: binding.cardReadingPrefs.btnQuietHoursEnd.text
    binding.cardReadingPrefs.btnQuietHoursStart.setOnClickListener {
        runUiSafely("Quiet hours start") {
            showTimePicker(binding.cardReadingPrefs.btnQuietHoursStart, AppPreferences.getNotificationQuietStart(this)) { t ->
                AppPreferences.setNotificationQuietStart(this, t)
            }
        }
    }
    binding.cardReadingPrefs.btnQuietHoursEnd.setOnClickListener {
        runUiSafely("Quiet hours end") {
            showTimePicker(binding.cardReadingPrefs.btnQuietHoursEnd, AppPreferences.getNotificationQuietEnd(this)) { t ->
                AppPreferences.setNotificationQuietEnd(this, t)
            }
        }
    }
}

