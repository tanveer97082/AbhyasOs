package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.view.View
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import com.abhyasos.prep.databinding.SheetSettingsOfflineStorageBinding
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.launch

internal fun SettingsActivity.setupStudyAndOfflineSection() {
    binding.cardStudyPrefs.rowClassSubjects.setOnClickListener {
        runUiSafely("Open Class & Subjects") {
            profileLauncher.launch(
                Intent(this, StudentProfileActivity::class.java).apply {
                    putExtra(StudentProfileActivity.EXTRA_PROFILE_MODE, StudentProfileActivity.MODE_STUDENT)
                }
            )
        }
    }
    binding.cardStudyPrefs.rowStudyMedium.setOnClickListener {
        runUiSafely("Select study medium") { showStudyMediumPickerDialog() }
    }
    binding.cardStudyPrefs.rowEvaluator.setOnClickListener {
        runUiSafely("Select 2M/5M evaluator") { showEvaluatorPickerDialog() }
    }
    binding.cardStudyPrefs.rowOfflineClass.setOnClickListener {
        runUiSafely("Open Offline Study Library") { showOfflineClassAndStorageSheet() }
    }
    binding.cardStudyPrefs.rowStorageManager.setOnClickListener {
        runUiSafely("Open Storage Management") { showOfflineClassAndStorageSheet() }
    }
}

internal fun SettingsActivity.showEvaluatorPickerDialog() {
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
    val modelActive = OfflineAiTutorEngine.getStatus(this).state == AiModelState.SMALL_MODEL_ACTIVE
    val openCfg = OpenCodeAiClient.getConfig(this)
    val aiLabel = when {
        openCfg.isReady && openCfg.preferOnline ->
            if (isEn) "AI Evaluator (OpenCode: ${openCfg.model})" else "AI मूल्यांकन (OpenCode: ${openCfg.model})"
        modelActive ->
            if (isEn) "Small On-Device AI Model (~${OfflineAiTutorEngine.getStatus(this).approxMb} MB · Active)" else "स्मॉल ऑन-डिवाइस AI (~${OfflineAiTutorEngine.getStatus(this).approxMb} MB · सक्रिय)"
        else ->
            if (isEn) "AI Evaluator (Setup OpenCode or Small AI)" else "AI मूल्यांकन (OpenCode या ऑफ़लाइन AI सेट करें)"
    }
    val items = arrayOf(
        when {
            isUr -> "NCERT Rubric (0 MB · فوری آफलائن)"
            isEn -> "NCERT Rubric (0 MB · Instant Offline)"
            else -> "NCERT रुब्रिक (0 MB · तुरंत ऑफ़लाइन)"
        },
        aiLabel
    )
    val currentIdx = if (AppPreferences.getSubjectiveEvaluator(this) == "small_ai") 1 else 0
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isUr) "جواب کا جائزہ (2M / 5M) منتخب کریں" else if (isEn) "2M / 5M Answer Evaluator" else "2M / 5M उत्तर मूल्यांकन चुनें")
        .setSingleChoiceItems(items, currentIdx) { dialog, which ->
            val nextMode = if (which == 1) "small_ai" else "rubric"
            AppPreferences.setSubjectiveEvaluator(this, nextMode)
            applyMediumLocalization()
            dialog.dismiss()
        }
        .setNegativeButton(if (isUr) "منسوخ کریں" else if (isEn) "Cancel" else "रद्द करें", null)
        .show()
}

internal fun SettingsActivity.showStudyMediumPickerDialog() {
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
    val items = arrayOf("हिंदी माध्यम (Hindi Medium)", "English Medium")
    val currentIdx = if (isEn) 1 else 0
    MaterialAlertDialogBuilder(this)
        .setTitle(if (isUr) "مطالعہ کا میڈیم منتخب کریں" else if (isEn) "Select Study Medium" else "अध्ययन माध्यम चुनें")
        .setSingleChoiceItems(items, currentIdx) { dialog, which ->
            val nextMedium = if (which == 1) StudyMedium.ENGLISH else StudyMedium.HINDI
            AppPreferences.setStudyMedium(this, nextMedium)
            applyMediumLocalization()
            applyCurrentThemePalette()
            dialog.dismiss()
        }
        .setNegativeButton(if (isUr) "منسوخ کریں" else if (isEn) "Cancel" else "रद्द करें", null)
        .show()
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.refreshOfflineAndStorageSummaryUi() {
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
    val syncSummary = OfflineClassContentManager.getLastSyncSummary(this)
    val plan = OfflineClassContentManager.buildDownloadPlan(this, includeAllClassSubjects = false, includeEbooks = false)

    if (syncSummary.savedJsonCount > 0) {
        val sizeStr = OfflineClassContentManager.formatBytes(syncSummary.savedBytes)
        val ready = syncSummary.savedJsonCount >= plan.totalJsonCount && plan.totalJsonCount > 0
        binding.cardStudyPrefs.tvOfflineSub.text = if (isUr) {
            "${syncSummary.savedJsonCount}/${plan.totalJsonCount} فائلیں محفوظ · $sizeStr"
        } else if (isEn) {
            "${syncSummary.savedJsonCount}/${plan.totalJsonCount} files saved · $sizeStr"
        } else {
            "${syncSummary.savedJsonCount}/${plan.totalJsonCount} फ़ाइलें सेव · $sizeStr"
        }
        binding.cardStudyPrefs.tvOfflineStatusBadge.text = if (ready) {
            if (isUr) "آफलائن" else if (isEn) "OFFLINE" else "तैयार"
        } else {
            if (isUr) "ناقص" else if (isEn) "PARTIAL" else "अधूरा"
        }
    } else {
        binding.cardStudyPrefs.tvOfflineSub.text = if (isUr) {
            "صفر انٹرنیٹ مطالعے کے لیے ${plan.totalJsonCount} فائلیں محفوظ کریں"
        } else if (isEn) {
            "Save ${plan.totalJsonCount} study files for zero-internet reading"
        } else {
            "बिना इंटरनेट पढ़ने के लिए ${plan.totalJsonCount} फ़ाइलें सेव करें"
        }
        binding.cardStudyPrefs.tvOfflineStatusBadge.text = if (isUr) "محفوظ کریں" else if (isEn) "SAVE" else "सेव करें"
    }

    lifecycleScope.launch {
        val br = OfflineClassContentManager.computeStorageBreakdown(this@refreshOfflineAndStorageSummaryUi)
        if (!isFinishing && !isDestroyed) {
            val totalStr = OfflineClassContentManager.formatBytes(br.totalBytes)
            val cacheStr = OfflineClassContentManager.formatBytes(br.tempCacheBytes)
            binding.cardStudyPrefs.tvStorageSub.text = if (isUr) {
                "$totalStr استعمال · کیش: $cacheStr"
            } else if (isEn) {
                "$totalStr used · Cache: $cacheStr"
            } else {
                "$totalStr उपयोग · कैश: $cacheStr"
            }
        }
    }
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.showOfflineClassAndStorageSheet() {
    val host = this
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
    val pal = NativeThemePaletteResolver.resolve(this)
    val sheetBinding = SheetSettingsOfflineStorageBinding.inflate(layoutInflater)
    activeOfflineStorageBinding = sheetBinding

    val dialog = BottomSheetDialog(this)
    dialog.setContentView(sheetBinding.root)
    dialog.setOnDismissListener {
        activeOfflineStorageBinding = null
    }

    // Apply active theme palette to the sheet
    sheetBinding.offlineStorageSheetRoot.setBackgroundColor(pal.panelBg)
    sheetBinding.tvOfflineSheetTitle.setTextColor(pal.primaryInk)
    sheetBinding.tvOfflineSheetClassLabel.setTextColor(pal.accentColor)
    sheetBinding.tvOfflineSheetClose.setTextColor(pal.secondaryInk)
    sheetBinding.tvOfflineSheetDesc.setTextColor(pal.secondaryInk)
    sheetBinding.tvOfflinePlanSummary.setTextColor(pal.secondaryInk)
    sheetBinding.tvOfflineDownloadProgress.setTextColor(pal.secondaryInk)
    sheetBinding.divOfflineSheet.setBackgroundColor(pal.borderColor)
    sheetBinding.tvStorageMgmtHeading.setTextColor(pal.primaryInk)
    sheetBinding.tvStorageBreakdown.setTextColor(pal.secondaryInk)

    val trackCol = Color.argb(70, Color.red(pal.accentColor), Color.green(pal.accentColor), Color.blue(pal.accentColor))
    listOf(sheetBinding.switchOfflineAllClassSubjects, sheetBinding.switchOfflineIncludeEbooks).forEach { sw ->
        sw.setTextColor(pal.primaryInk)
        sw.thumbTintList = ColorStateList.valueOf(pal.accentColor)
        sw.trackTintList = ColorStateList.valueOf(trackCol)
    }

    sheetBinding.btnStartOfflineDownload.backgroundTintList = ColorStateList.valueOf(pal.brandSolid)
    sheetBinding.btnStartOfflineDownload.setTextColor(pal.onAccentInk)
    listOf(sheetBinding.btnCancelOfflineDownload, sheetBinding.btnClearTempCache).forEach { btn ->
        btn.backgroundTintList = ColorStateList.valueOf(pal.inputBg)
        btn.setTextColor(pal.primaryInk)
        btn.strokeColor = ColorStateList.valueOf(pal.borderColor)
    }
    listOf(sheetBinding.btnDeleteOfflineClass, sheetBinding.btnDeleteOfflineEbooks).forEach { btn ->
        btn.backgroundTintList = ColorStateList.valueOf(pal.inputBg)
    }
    val dangerText = if (pal.isDark) Color.parseColor("#F87171") else Color.parseColor("#B91C1C")
    listOf(sheetBinding.btnDeleteOfflineClass, sheetBinding.btnDeleteOfflineEbooks).forEach { btn ->
        btn.setTextColor(dangerText)
        btn.strokeColor = ColorStateList.valueOf(dangerText)
    }


    // Localize labels
    sheetBinding.tvOfflineSheetTitle.text = if (isUr) "آفلائن سٹوریج اور سٹوریج" else if (isEn) "Offline Study & Storage" else "ऑफ़लाइन स्टडी व स्टोरेज"
    sheetBinding.tvOfflineSheetDesc.text = if (isUr) {
        "آپ کے منتخب کلاس کےباب کے نوٹس، ایم سی کیوز، پریکٹس بینک، ماڈل پیپرز اور سلیبس محفوظ کرتا ہے تاکہ ہر ٹیب 100% آفلائن کام کرے۔"
    } else if (isEn) {
        "Saves all chapter notes, MCQs, practice banks, model papers, and syllabus for your selected class so every tab works 100% offline."
    } else {
        "आपकी चुनी गई कक्षा के सभी नोट्स, MCQ, प्रैक्टिस बैंक, मॉडल पेपर और सिलेबस सेव करता है ताकि बिना इंटरनेट के भी सब कुछ चले।"
    }
    sheetBinding.switchOfflineAllClassSubjects.text = if (isUr) {
        "اس کلاس کے تمام مضامین شامل کریں"
    } else if (isEn) {
        "Include all subjects in this class"
    } else {
        "इस कक्षा के सभी विषय शामिल करें"
    }
    sheetBinding.switchOfflineIncludeEbooks.text = if (isUr) {
        "سرکاری این سی این ٹی ای بک پی ڈی ایف بھی ڈاؤن لوڈ کریں"
    } else if (isEn) {
        "Also download Official NCERT E-Book PDFs"
    } else {
        "आधिकारिक NCERT ई-बुक PDF भी डाउनलोड करें"
    }
    sheetBinding.tvStorageMgmtHeading.text = if (isUr) "💾 سٹوریج انتظام" else if (isEn) "💾 Storage Management" else "💾 स्टोरेज प्रबंधन"
    sheetBinding.btnClearTempCache.text = if (isUr) "🧹 کیش صاف کریں" else if (isEn) "🧹 Clear Cache" else "🧹 कैश साफ़ करें"
    sheetBinding.btnDeleteOfflineClass.text = if (isUr) "🗑 آفلائن کلاس ہٹائیں" else if (isEn) "🗑 Remove Offline Class" else "🗑 ऑफ़लाइन डेटा हटाएँ"
    sheetBinding.btnDeleteOfflineEbooks.text = if (isUr) "📕 محفوظ ای بک پی ڈی ایف ہٹائیں" else if (isEn) "📕 Delete Saved E-Book PDFs" else "📕 सेव ई-बुक PDF हटाएँ"

    val scope = OfflineClassContentManager.resolveSelectedClassScope(this)
    sheetBinding.tvOfflineSheetClassLabel.text = if (isUr) {
        "منتخب کلاس: ${scope.displayLabelEn} (${scope.activeSubjects.size}/${scope.allClassSubjects.size} مضامین)"
    } else if (isEn) {
        "Selected Class: ${scope.displayLabelEn} (${scope.activeSubjects.size}/${scope.allClassSubjects.size} subjects)"
    } else {
        "चुनी गई कक्षा: ${scope.displayLabelHi} (${scope.activeSubjects.size}/${scope.allClassSubjects.size} विषय)"
    }

    var currentPlan = OfflineClassContentManager.buildDownloadPlan(this, false, false)

    fun refreshPlanLabel() {
        currentPlan = OfflineClassContentManager.buildDownloadPlan(
            host,
            includeAllClassSubjects = sheetBinding.switchOfflineAllClassSubjects.isChecked,
            includeEbooks = sheetBinding.switchOfflineIncludeEbooks.isChecked
        )
        val ebookLine = if (currentPlan.includeEbooks) {
            if (isUr) " + ${currentPlan.totalEbookCount} E-Book PDFs (${currentPlan.alreadySavedEbookCount} محفوظ)"
            else if (isEn) " + ${currentPlan.totalEbookCount} E-Book PDFs (${currentPlan.alreadySavedEbookCount} saved)"
            else " + ${currentPlan.totalEbookCount} ई-बुक PDF (${currentPlan.alreadySavedEbookCount} सेव)"
        } else ""
        sheetBinding.tvOfflinePlanSummary.text = if (isUr) {
            "پلان: ${currentPlan.totalJsonCount} سٹڈی فائلیں (${currentPlan.alreadySavedJsonCount} محفوظ)$ebookLine"
        } else if (isEn) {
            "Plan: ${currentPlan.totalJsonCount} study files (${currentPlan.alreadySavedJsonCount} saved)$ebookLine"
        } else {
            "प्लान: ${currentPlan.totalJsonCount} स्टडी फ़ाइलें (${currentPlan.alreadySavedJsonCount} सेव)$ebookLine"
        }
        val allSaved = currentPlan.alreadySavedTotalCount >= currentPlan.totalFilesCount && currentPlan.totalFilesCount > 0
        sheetBinding.btnStartOfflineDownload.text = if (allSaved) {
            if (isUr) "🔄 آفلائن کلاس اپ ڈیٹ کریں (${currentPlan.totalFilesCount} فائلیں)"
            else if (isEn) "🔄 Refresh Offline Class (${currentPlan.totalFilesCount} files)"
            else "🔄 ऑफ़लाइन क्लास अपडेट करें (${currentPlan.totalFilesCount} फ़ाइलें)"
        } else {
            if (isUr) "⬇️ ${scope.displayLabelEn} کو 100% آفلائن بنائیں"
            else if (isEn) "⬇️ Make ${scope.displayLabelEn} 100% Offline"
            else "⬇️ ${scope.displayLabelHi} को 100% ऑफ़लाइन करें"
        }
    }

    fun refreshBreakdown() {
        lifecycleScope.launch {
            val br = OfflineClassContentManager.computeStorageBreakdown(host)
            if (isFinishing || isDestroyed) return@launch
            sheetBinding.tvStorageBreakdown.text = if (isUr) {
                buildString {
                    append("• آفلائن کلاس فائلیں (${br.offlineClassFilesCount}): ${OfflineClassContentManager.formatBytes(br.offlineClassBytes)}\n")
                    append("• محفوظ E-Book PDFs (${br.ebookPdfCount}): ${OfflineClassContentManager.formatBytes(br.ebookPdfBytes)}\n")
                    append("• آفلائن AI ماڈل: ${OfflineClassContentManager.formatBytes(br.aiModelBytes)}\n")
                    append("• عارضی کیش: ${OfflineClassContentManager.formatBytes(br.tempCacheBytes)}\n")
                    append("• کل ایپ ڈیٹا: ${OfflineClassContentManager.formatBytes(br.totalBytes)}")
                }
            } else if (isEn) {
                buildString {
                    append("• Offline Class Files (${br.offlineClassFilesCount}): ${OfflineClassContentManager.formatBytes(br.offlineClassBytes)}\n")
                    append("• Saved E-Book PDFs (${br.ebookPdfCount}): ${OfflineClassContentManager.formatBytes(br.ebookPdfBytes)}\n")
                    append("• Offline AI Model: ${OfflineClassContentManager.formatBytes(br.aiModelBytes)}\n")
                    append("• Temporary Cache: ${OfflineClassContentManager.formatBytes(br.tempCacheBytes)}\n")
                    append("• Total App Data: ${OfflineClassContentManager.formatBytes(br.totalBytes)}")
                }
            } else {
                buildString {
                    append("• ऑफ़लाइन क्लास फ़ाइलें (${br.offlineClassFilesCount}): ${OfflineClassContentManager.formatBytes(br.offlineClassBytes)}\n")
                    append("• सेव ई-बुक PDF (${br.ebookPdfCount}): ${OfflineClassContentManager.formatBytes(br.ebookPdfBytes)}\n")
                    append("• ऑफ़लाइन AI मॉडल: ${OfflineClassContentManager.formatBytes(br.aiModelBytes)}\n")
                    append("• अस्थायी कैश (Cache): ${OfflineClassContentManager.formatBytes(br.tempCacheBytes)}\n")
                    append("• कुल उपयोग: ${OfflineClassContentManager.formatBytes(br.totalBytes)}")
                }
            }
            sheetBinding.btnDeleteOfflineClass.isEnabled = br.offlineClassFilesCount > 0
            sheetBinding.btnDeleteOfflineEbooks.visibility = if (br.ebookPdfCount > 0) View.VISIBLE else View.GONE
            refreshOfflineAndStorageSummaryUi()
        }
    }

    sheetBinding.switchOfflineAllClassSubjects.setOnCheckedChangeListener { _, _ -> refreshPlanLabel() }
    sheetBinding.switchOfflineIncludeEbooks.setOnCheckedChangeListener { _, _ -> refreshPlanLabel() }
    sheetBinding.tvOfflineSheetClose.setOnClickListener { dialog.dismiss() }

    sheetBinding.btnStartOfflineDownload.setOnClickListener {
        if (!OpenCodeAiClient.isOnlineAvailable(host)) {
            Toast.makeText(
                host,
                if (isUr) "کلاس فائلیں ڈاؤن لوڈ کرنے کے لیے انٹرنیٹ چالو کریں۔" else if (isEn) "Connect to the internet to download your class files." else "क्लास की फ़ाइलें डाउनलोड करने के लिए इंटरनेट चालू करें।",
                Toast.LENGTH_LONG
            ).show()
            return@setOnClickListener
        }
        sheetBinding.btnStartOfflineDownload.isEnabled = false
        sheetBinding.switchOfflineAllClassSubjects.isEnabled = false
        sheetBinding.switchOfflineIncludeEbooks.isEnabled = false
        sheetBinding.btnCancelOfflineDownload.visibility = View.VISIBLE
        sheetBinding.progressOfflineDownload.visibility = View.VISIBLE
        sheetBinding.progressOfflineDownload.progress = 0
        sheetBinding.tvOfflineDownloadProgress.visibility = View.VISIBLE
        sheetBinding.tvOfflineDownloadProgress.text = if (isUr) "ڈاؤن لوڈ شروع ہو رہا ہے..." else if (isEn) "Starting download..." else "डाउनलोड शुरू हो रहा है..."

        val forceRefresh = currentPlan.alreadySavedTotalCount >= currentPlan.totalFilesCount
        lifecycleScope.launch {
            val res = OfflineClassContentManager.downloadPlan(host, currentPlan, forceRefresh = forceRefresh) { prog ->
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    val pct = ((prog.completed * 100) / prog.total.coerceAtLeast(1)).coerceIn(0, 100)
                    sheetBinding.progressOfflineDownload.progress = pct
                    sheetBinding.tvOfflineDownloadProgress.text =
                        "${prog.completed}/${prog.total} ($pct%) · ${OfflineClassContentManager.formatBytes(prog.downloadedBytes)} · ${prog.currentLabel}"
                }
            }
            if (!isFinishing && !isDestroyed) {
                sheetBinding.btnStartOfflineDownload.isEnabled = true
                sheetBinding.switchOfflineAllClassSubjects.isEnabled = true
                sheetBinding.switchOfflineIncludeEbooks.isEnabled = true
                sheetBinding.btnCancelOfflineDownload.visibility = View.GONE
                res.onSuccess { sum ->
                    sheetBinding.progressOfflineDownload.progress = 100
                    sheetBinding.tvOfflineDownloadProgress.text = if (isUr) {
                        "✓ آفلائن تیار: ${sum.savedJsonCount} فائلیں (${OfflineClassContentManager.formatBytes(sum.savedBytes)})"
                    } else if (isEn) {
                        "✓ Ready Offline: ${sum.savedJsonCount} files (${OfflineClassContentManager.formatBytes(sum.savedBytes)})"
                    } else {
                        "✓ ऑफ़लाइन तैयार: ${sum.savedJsonCount} फ़ाइलें (${OfflineClassContentManager.formatBytes(sum.savedBytes)})"
                    }
                    Toast.makeText(
                        host,
                        if (isUr) "✓ ${sum.classLabel} اب 100% آफलائن تیار ہے!" else if (isEn) "✓ ${sum.classLabel} is now 100% offline!" else "✓ ${sum.classLabel} अब 100% ऑफ़लाइन तैयार है!",
                        Toast.LENGTH_LONG
                    ).show()
                }.onFailure { err ->
                    sheetBinding.tvOfflineDownloadProgress.text = err.message ?: "Download stopped"
                }
                refreshPlanLabel()
                refreshBreakdown()
            }
        }
    }

    sheetBinding.btnCancelOfflineDownload.setOnClickListener {
        OfflineClassContentManager.cancelOngoingDownload()
        sheetBinding.btnCancelOfflineDownload.visibility = View.GONE
    }

    sheetBinding.btnClearTempCache.setOnClickListener {
        lifecycleScope.launch {
            val freed = OfflineClassContentManager.clearTemporaryCacheOnly(host)
            Toast.makeText(
                host,
                if (isUr) "کیش صاف کر دیا گیا (${OfflineClassContentManager.formatBytes(freed)}). آفلائن کلاس فائلیں محفوظ ہیں۔"
                else if (isEn) "Cache cleared (${OfflineClassContentManager.formatBytes(freed)}). Offline class files kept."
                else "कैश साफ़ किया गया (${OfflineClassContentManager.formatBytes(freed)})। ऑफ़लाइन फ़ाइलें सुरक्षित हैं।",
                Toast.LENGTH_LONG
            ).show()
            refreshBreakdown()
        }
    }

    sheetBinding.btnDeleteOfflineClass.setOnClickListener {
        MaterialAlertDialogBuilder(host)
            .setTitle(if (isUr) "آفلائن کلاس فائلیں ہٹائیں؟" else if (isEn) "Remove Offline Class Files?" else "ऑफ़लाइन क्लास फ़ाइलें हटाएँ?")
            .setMessage(
                if (isUr) "یہ محفوظ آفلائن باب کے نوٹس اور بینک ہٹا دے گا تاکہ اسٹورेज خالی ہو۔ آپ کی پیشرفت، بک مارک اور ٹیسٹ تاریخ محفوظ رہے گی۔"
                else if (isEn) "This deletes saved offline chapter notes & banks to free storage. Your progress, bookmarks, and test history stay intact."
                else "यह स्टोरेज खाली करने के लिए सेव ऑफ़लाइन नोट्स व प्रश्न बैंक हटा देगा। आपकी प्रगति व टेस्ट इतिहास सुरक्षित रहेंगे।"
            )
            .setNegativeButton(if (isUr) "منسوخ کریں" else if (isEn) "Cancel" else "रद्द करें", null)
            .setPositiveButton(if (isUr) "ہٹائیں" else if (isEn) "Delete" else "हटाएँ") { _, _ ->
                lifecycleScope.launch {
                    val freed = OfflineClassContentManager.clearOfflineClassContent(host)
                    Toast.makeText(
                        host,
                        if (isUr) "${OfflineClassContentManager.formatBytes(freed)} خالی کیا گیا۔"
                        else if (isEn) "Freed ${OfflineClassContentManager.formatBytes(freed)}."
                        else "${OfflineClassContentManager.formatBytes(freed)} स्पेस खाली किया गया।",
                        Toast.LENGTH_SHORT
                    ).show()
                    refreshPlanLabel()
                    refreshBreakdown()
                }
            }
            .show()
    }

    sheetBinding.btnDeleteOfflineEbooks.setOnClickListener {
        MaterialAlertDialogBuilder(host)
            .setTitle(if (isUr) "محفوظ E-Book PDFs ہٹائیں؟" else if (isEn) "Delete Saved E-Book PDFs?" else "सेव ई-बुक PDF हटाएँ?")
            .setMessage(
                if (isUr) "ڈاؤن لوڈ شدہ این سی این ٹی پی ڈی ایف اندرونی ایپ سٹوریج سے مٹا دیے جائیں گے۔"
                else if (isEn) "Deletes downloaded NCERT PDFs from internal app storage."
                else "ऐप के अंदर सेव NCERT PDF हटा दिए जाएँगे।"
            )
            .setNegativeButton(if (isUr) "منسوخ کریں" else if (isEn) "Cancel" else "रद्द करें", null)
            .setPositiveButton(if (isUr) "ہٹائیں" else if (isEn) "Delete" else "हटाएँ") { _, _ ->
                lifecycleScope.launch {
                    val freed = OfflineClassContentManager.clearOfflineEbookPdfs(host)
                    Toast.makeText(
                        host,
                        if (isUr) "${OfflineClassContentManager.formatBytes(freed)} خالی کیا گیا۔"
                        else if (isEn) "Freed ${OfflineClassContentManager.formatBytes(freed)}."
                        else "${OfflineClassContentManager.formatBytes(freed)} स्पेस खाली किया गया।",
                        Toast.LENGTH_SHORT
                    ).show()
                    refreshPlanLabel()
                    refreshBreakdown()
                }
            }
            .show()
    }

    refreshPlanLabel()
    refreshBreakdown()
    dialog.show()
}
