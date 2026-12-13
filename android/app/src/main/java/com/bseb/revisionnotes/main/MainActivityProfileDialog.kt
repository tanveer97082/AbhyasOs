package com.bseb.revisionnotes

import android.Manifest
import android.annotation.SuppressLint
import android.app.Dialog
import android.app.DownloadManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.pdf.PdfRenderer
import android.app.ActivityManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.graphics.BitmapFactory
import java.io.ByteArrayOutputStream
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.Base64
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowManager
import android.view.animation.OvershootInterpolator
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.CheckBox
import android.widget.CompoundButton
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import com.bseb.revisionnotes.databinding.DialogPrintStudioBinding
import com.bseb.revisionnotes.databinding.DialogSearchablePickerBinding
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.card.MaterialCardView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.switchmaterial.SwitchMaterial
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import kotlin.math.roundToInt


@SuppressLint("SetTextI18n")
internal fun MainActivity.showStudentProfileDialog() {
    val hostActivity = this
    if (isFinishing || isDestroyed) return
    val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
    val pal = resolveNoticeDrawerPalette()
    val panelBg = pal[0]
    val cardBg = pal[1]
    val unreadBg = pal[2]
    val primaryInk = pal[3]
    val secondaryInk = pal[4]
    val accentInk = pal[5]
    val borderCol = pal[6]
    val accentBtnText = if (
        (Color.red(accentInk) * 0.299 + Color.green(accentInk) * 0.587 + Color.blue(accentInk) * 0.114) > 165
    ) Color.parseColor("#0F172A") else Color.WHITE
    val dp = resources.displayMetrics.density

    val dialog = BottomSheetDialog(this)
    val root = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(panelBg)
        val p = (16 * dp).roundToInt()
        setPadding(p, p, p, (22 * dp).roundToInt())
    }

    val topRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }
    topRow.addView(TextView(this).apply {
        text = if (isEn) "👤 Student Profile" else "👤 विद्यार्थी प्रोफ़ाइल"
        setTextColor(primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
        setTypeface(null, Typeface.BOLD)
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    })
    topRow.addView(MaterialButton(this, null, android.R.attr.borderlessButtonStyle).apply {
        text = "✕"
        setTextColor(secondaryInk)
        minWidth = 0
        minimumWidth = 0
        setOnClickListener { dialog.dismiss() }
    })
    root.addView(topRow)

    val scroll = ScrollView(this).apply {
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            (470 * dp).roundToInt()
        ).apply { topMargin = (10 * dp).roundToInt() }
    }
    val body = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
    scroll.addView(body)
    root.addView(scroll)

    // Editable Student Name
    body.addView(TextView(this).apply {
        text = if (isEn) "Student Name" else "विद्यार्थी का नाम"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTypeface(null, Typeface.BOLD)
    })
    val etName = EditText(this).apply {
        setText(AppPreferences.getStudentName(hostActivity))
        hint = if (isEn) "Enter your name (e.g., Student)" else "अपना नाम लिखें (जैसे: Student)"
        setTextColor(primaryInk)
        setHintTextColor(secondaryInk)
        background = GradientDrawable().apply {
            cornerRadius = 10 * dp
            setColor(cardBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), borderCol)
        }
        setPadding((12 * dp).roundToInt(), (10 * dp).roundToInt(), (12 * dp).roundToInt(), (10 * dp).roundToInt())
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            topMargin = (4 * dp).roundToInt()
            bottomMargin = (12 * dp).roundToInt()
        }
    }
    body.addView(etName)

    // Bihar District (for Leaderboard Rank)
    val districts = AppPreferences.BIHAR_DISTRICTS
    val currentDist = AppPreferences.getStudentDistrict(this)
    body.addView(TextView(this).apply {
        text = if (isEn) "Bihar District (for Leaderboard Rank)" else "बिहार जिला (लीडरबोर्ड रैंक के लिए)"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTypeface(null, Typeface.BOLD)
    })
    val spDistrict = android.widget.Spinner(this).apply {
        adapter = android.widget.ArrayAdapter(
            hostActivity,
            android.R.layout.simple_spinner_dropdown_item,
            districts
        )
        setSelection(districts.indexOfFirst { it.equals(currentDist, ignoreCase = true) }.coerceAtLeast(0))
        background = GradientDrawable().apply {
            cornerRadius = 10 * dp
            setColor(cardBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), borderCol)
        }
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            topMargin = (4 * dp).roundToInt()
            bottomMargin = (12 * dp).roundToInt()
        }
    }
    body.addView(spDistrict)

    // Target Board Score (75% / 85% / 90%+ / 95%+)
    var selectedTargetScore = AppPreferences.getTargetBoardScore(this)
    body.addView(TextView(this).apply {
        text = if (isEn) "Target Board Exam Score" else "लक्ष्य बोर्ड परीक्षा स्कोर"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTypeface(null, Typeface.BOLD)
    })
    val scoreRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            topMargin = (5 * dp).roundToInt()
            bottomMargin = (12 * dp).roundToInt()
        }
    }
    val scoreBtns = mutableListOf<Pair<Int, MaterialButton>>()
    fun styleScoreBtns() {
        scoreBtns.forEach { (sc, btn) ->
            val active = sc == selectedTargetScore
            btn.backgroundTintList = ColorStateList.valueOf(if (active) accentInk else cardBg)
            btn.setTextColor(if (active) accentBtnText else primaryInk)
            btn.strokeColor = ColorStateList.valueOf(if (active) accentInk else borderCol)
        }
    }
    listOf(75, 85, 90, 95).forEach { sc ->
        val b = MaterialButton(this).apply {
            text = "${sc}%+"
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            cornerRadius = (9 * dp).roundToInt()
            strokeWidth = (1 * dp).roundToInt()
            insetTop = 0
            insetBottom = 0
            minHeight = (38 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = if (sc != 95) (5 * dp).roundToInt() else 0
            }
            setOnClickListener {
                selectedTargetScore = sc
                styleScoreBtns()
            }
        }
        scoreBtns.add(sc to b)
        scoreRow.addView(b)
    }
    styleScoreBtns()
    body.addView(scoreRow)

    // Study Medium Selector
    var selectedMedium = AppPreferences.getStudyMedium(this)
    body.addView(TextView(this).apply {
        text = if (isEn) "Study Medium" else "अध्ययन माध्यम"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTypeface(null, Typeface.BOLD)
    })
    val medRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            topMargin = (5 * dp).roundToInt()
            bottomMargin = (12 * dp).roundToInt()
        }
    }
    val btnMedHi = MaterialButton(this).apply {
        text = "हिंदी माध्यम"
        isAllCaps = false
        cornerRadius = (9 * dp).roundToInt()
        strokeWidth = (1 * dp).roundToInt()
        insetTop = 0
        insetBottom = 0
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
            marginEnd = (6 * dp).roundToInt()
        }
    }
    val btnMedEn = MaterialButton(this).apply {
        text = "English Medium"
        isAllCaps = false
        cornerRadius = (9 * dp).roundToInt()
        strokeWidth = (1 * dp).roundToInt()
        insetTop = 0
        insetBottom = 0
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    fun styleMedBtns() {
        val hiOn = selectedMedium == StudyMedium.HINDI
        btnMedHi.backgroundTintList = ColorStateList.valueOf(if (hiOn) accentInk else cardBg)
        btnMedHi.setTextColor(if (hiOn) accentBtnText else primaryInk)
        btnMedHi.strokeColor = ColorStateList.valueOf(if (hiOn) accentInk else borderCol)
        btnMedEn.backgroundTintList = ColorStateList.valueOf(if (!hiOn) accentInk else cardBg)
        btnMedEn.setTextColor(if (!hiOn) accentBtnText else primaryInk)
        btnMedEn.strokeColor = ColorStateList.valueOf(if (!hiOn) accentInk else borderCol)
    }
    btnMedHi.setOnClickListener { selectedMedium = StudyMedium.HINDI; styleMedBtns() }
    btnMedEn.setOnClickListener { selectedMedium = StudyMedium.ENGLISH; styleMedBtns() }
    styleMedBtns()
    medRow.addView(btnMedHi)
    medRow.addView(btnMedEn)
    body.addView(medRow)

    // Daily Study Goal (Questions / day)
    var selectedDailyGoal = AppPreferences.getDailyTargetGoal(this)
    body.addView(TextView(this).apply {
        text = if (isEn) "Daily Practice Goal (Questions / Day)" else "दैनिक अभ्यास लक्ष्य (प्रश्न / दिन)"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTypeface(null, Typeface.BOLD)
    })
    val goalRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            topMargin = (5 * dp).roundToInt()
            bottomMargin = (12 * dp).roundToInt()
        }
    }
    val goalBtns = mutableListOf<Pair<Int, MaterialButton>>()
    fun styleGoalBtns() {
        goalBtns.forEach { (g, btn) ->
            val active = g == selectedDailyGoal
            btn.backgroundTintList = ColorStateList.valueOf(if (active) accentInk else cardBg)
            btn.setTextColor(if (active) accentBtnText else primaryInk)
            btn.strokeColor = ColorStateList.valueOf(if (active) accentInk else borderCol)
        }
    }
    listOf(15, 25, 40, 60).forEach { g ->
        val b = MaterialButton(this).apply {
            text = "${g}Q"
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            cornerRadius = (9 * dp).roundToInt()
            strokeWidth = (1 * dp).roundToInt()
            insetTop = 0
            insetBottom = 0
            minHeight = (38 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = if (g != 60) (5 * dp).roundToInt() else 0
            }
            setOnClickListener { selectedDailyGoal = g; styleGoalBtns() }
        }
        goalBtns.add(g to b)
        goalRow.addView(b)
    }
    styleGoalBtns()
    body.addView(goalRow)

    // Active Subjects multi-select checkboxes
    val selectedSubs = AppPreferences.getEnabledSubjects(this).toMutableSet()
    body.addView(TextView(this).apply {
        text = if (isEn) "Active Class 12 Subjects" else "सक्रिय कक्षा 12 विषय"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTypeface(null, Typeface.BOLD)
    })
    val subBox = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding((10 * dp).roundToInt(), (6 * dp).roundToInt(), (10 * dp).roundToInt(), (6 * dp).roundToInt())
        background = GradientDrawable().apply {
            cornerRadius = 10 * dp
            setColor(cardBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), borderCol)
        }
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            topMargin = (5 * dp).roundToInt()
            bottomMargin = (12 * dp).roundToInt()
        }
    }
    val subjectChoices = listOf(
        "biology" to if (isEn) "Biology (जीव विज्ञान)" else "जीव विज्ञान (Biology)",
        "physics" to if (isEn) "Physics (भौतिकी)" else "भौतिकी (Physics)",
        "chemistry" to if (isEn) "Chemistry (रसायन विज्ञान)" else "रसायन विज्ञान (Chemistry)",
        "mathematics" to if (isEn) "Mathematics (गणित)" else "गणित (Mathematics)",
        "english" to if (isEn) "English (अंग्रेज़ी)" else "अंग्रेज़ी (English)",
        "hindi" to if (isEn) "Hindi (हिंदी)" else "हिंदी (Hindi)",
        "urdu" to if (isEn) "Urdu (उर्दू)" else "उर्दू (Urdu)"
    )
    subjectChoices.forEach { (sid, lbl) ->
        val cb = CheckBox(this).apply {
            text = lbl
            isChecked = sid in selectedSubs
            setTextColor(primaryInk)
            buttonTintList = ColorStateList.valueOf(accentInk)
            setOnCheckedChangeListener { _, checked ->
                if (checked) {
                    selectedSubs.add(sid)
                } else if (selectedSubs.size > 1) {
                    selectedSubs.remove(sid)
                } else {
                    isChecked = true
                }
            }
        }
        subBox.addView(cb)
    }
    body.addView(subBox)

    // Lifetime Study Badges & Streak Summary
    val analyticsObj = runCatching { JSONObject(AppPreferences.getAnalyticsJson(this).ifBlank { "{}" }) }.getOrElse { JSONObject() }
    val histLen = analyticsObj.optJSONArray("history")?.length() ?: 0
    val completedCount = runCatching { JSONObject(AppPreferences.getCompletedChaptersJson(this)).length() }.getOrDefault(0)
    val badgeCard = MaterialCardView(this).apply {
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (12 * dp).roundToInt() }
        radius = 12 * dp
        cardElevation = 0f
        strokeWidth = (1 * dp).roundToInt()
        strokeColor = borderCol
        setCardBackgroundColor(unreadBg)
    }
    val badgeBody = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        val p = (12 * dp).roundToInt()
        setPadding(p, p, p, p)
    }
    badgeBody.addView(TextView(this).apply {
        text = if (isEn) "🏆 Lifetime Study Badges & Streak" else "🏆 लाइफटाइम स्टडी बैज व स्ट्रीक"
        setTextColor(primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTypeface(null, Typeface.BOLD)
    })
    val badgeSummary = buildList {
        add("🔥 ${binding.topAppBar.btnTopBarStreak.text} Streak")
        add("📖 $completedCount ${if (isEn) "Chapters Done" else "अध्याय पूर्ण"}")
        add("📝 $histLen ${if (isEn) "Tests Taken" else "टेस्ट पूर्ण"}")
        if (completedCount >= 5) add("🏅 NCERT Finisher")
        if (histLen >= 3) add("⚡ Mock Warrior")
    }.joinToString(" · ")
    badgeBody.addView(TextView(this).apply {
        text = badgeSummary
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setPadding(0, (4 * dp).roundToInt(), 0, 0)
    })
    badgeCard.addView(badgeBody)
    body.addView(badgeCard)

    // Pin Countdown Widget to Home Screen
    val btnPinWidget = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = if (isEn) "📌 Add Countdown Widget to Home Screen" else "📌 होम स्क्रीन पर काउंटडाउन विजेट जोड़ें"
        isAllCaps = false
        cornerRadius = (10 * dp).roundToInt()
        strokeColor = ColorStateList.valueOf(accentInk)
        setTextColor(accentInk)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
        setOnClickListener {
            val ok = ExamCountdownWidgetProvider.requestPinWidget(hostActivity)
            if (ok) {
                Toast.makeText(
                    hostActivity,
                    if (isEn) "📌 Confirm on your Home Screen to place the AbhyasOS Countdown Widget!"
                    else "📌 विजेट जोड़ने के लिए अपने होम स्क्रीन पर पुष्टि करें!",
                    Toast.LENGTH_LONG
                ).show()
            } else {
                MaterialAlertDialogBuilder(hostActivity)
                    .setTitle(if (isEn) "Add Countdown Widget" else "काउंटडाउन विजेट जोड़ें")
                    .setMessage(
                        if (isEn) "Long-press an empty space on your phone Home Screen → tap 'Widgets' → search 'AbhyasOS' → drag 'AbhyasOS Exam Countdown' onto your screen."
                        else "अपने फोन के होम स्क्रीन पर खाली जगह को देर तक दबाएँ → 'Widgets' चुनें → 'AbhyasOS' खोजें → 'AbhyasOS Exam Countdown' को स्क्रीन पर रखें।"
                    )
                    .setPositiveButton("OK", null)
                    .show()
            }
        }
    }
    body.addView(btnPinWidget)

    // Save Profile Button
    val btnSaveProfile = MaterialButton(this).apply {
        text = if (isEn) "✓ Save Student Profile" else "✓ प्रोफ़ाइल सहेजें"
        isAllCaps = false
        cornerRadius = (10 * dp).roundToInt()
        backgroundTintList = ColorStateList.valueOf(accentInk)
        setTextColor(accentBtnText)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        )
        setOnClickListener {
            val cleanName = etName.text?.toString()?.trim().orEmpty().take(36).ifBlank { "Student" }
            val pickedDistrict = districts.getOrElse(spDistrict.selectedItemPosition) { "Patna" }
            AppPreferences.setStudentName(hostActivity, cleanName)
            AppPreferences.setStudentDistrict(hostActivity, pickedDistrict)
            AppPreferences.setTargetBoardScore(hostActivity, selectedTargetScore)
            AppPreferences.setStudyMedium(hostActivity, selectedMedium)
            printState = printState.copy(studyMedium = selectedMedium)
            AppPreferences.setDailyTargetGoal(hostActivity, selectedDailyGoal)
            AppPreferences.setEnabledSubjects(hostActivity, selectedSubs)
            ExamCountdownWidgetProvider.updateAllWidgets(hostActivity)
            applyMediumLocalizationToChrome()
            pushNativeStateToWebViews()
            dialog.dismiss()
            Toast.makeText(
                hostActivity,
                if (selectedMedium == StudyMedium.ENGLISH) "✓ Student Profile saved!" else "✓ विद्यार्थी प्रोफ़ाइल सहेजी गई!",
                Toast.LENGTH_SHORT
            ).show()
        }
    }
    body.addView(btnSaveProfile)

    dialog.setContentView(root)
    dialog.show()
}


