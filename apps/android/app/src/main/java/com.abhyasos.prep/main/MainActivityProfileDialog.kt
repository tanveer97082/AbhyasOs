package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.AdapterView
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import org.json.JSONObject
import kotlin.math.roundToInt

private data class NativeTrackOption(
    val id: String,
    val label: String,
    val goalCategory: String
)

private val NATIVE_TRACK_CATALOG = listOf(
    NativeTrackOption("bseb_science", "⚡ BSEB Science (Class 10–12)", "board"),
    NativeTrackOption("cbse_science", "📗 CBSE Science (Class 10–12)", "board"),
    NativeTrackOption("icse_science", "📐 ICSE / ISC Science", "board"),
    NativeTrackOption("state_boards_science", "🗺️ State Boards NCERT", "board"),
    NativeTrackOption("navodaya_jnvst", "🏫 Navodaya JNVST (Class 6 & 9)", "entrance"),
    NativeTrackOption("sainik_school", "🛡️ Sainik School AISSEE (Class 6 & 9)", "entrance"),
    NativeTrackOption("rms_cet", "🎖️ Rashtriya Military School CET", "entrance"),
    NativeTrackOption("nmms_scholarship", "🏅 NMMS Scholarship (Class 8)", "entrance"),
    NativeTrackOption("junior_olympiads", "🌟 NSEJS → IJSO (Junior Science)", "entrance"),
    NativeTrackOption("ioqm_imo", "🧮 IOQM → INMO (Maths Olympiad)", "entrance"),
    NativeTrackOption("simultala", "🏛️ Simultala Awasiya Entrance", "entrance"),
    NativeTrackOption("amu_entrance", "🎓 AMU School Entrance (6/9/11)", "entrance"),
    NativeTrackOption("jmi_entrance", "📘 JMI School Entrance", "entrance"),
    NativeTrackOption("emrs_selection", "🌿 EMRS Selection Test", "entrance"),
    NativeTrackOption("private_school_olympiads", "🥇 School Olympiads (SOF / SilverZone)", "entrance"),
    NativeTrackOption("neet_ug", "🧬 NEET UG Medical", "competitive"),
    NativeTrackOption("jee_main_adv", "🚀 JEE Main & Advanced", "competitive"),
    NativeTrackOption("iiser_iat", "🔬 IISER IAT Research", "competitive"),
    NativeTrackOption("olympiad_pcmb", "🏆 Senior PCMB Olympiad", "competitive")
)

private fun nativeClassBoardSuffix(classLevel: String, board: String): String = when (classLevel) {
    "6", "7", "8", "9", "10" -> classLevel
    "11" -> if (board == "BSEB") "bseb11" else "cb11"
    else -> ""
}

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
        text = if (isEn) "👤 AbhyasOS Profile Builder" else "👤 AbhyasOS प्रोफ़ाइल बिल्डर"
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
            (510 * dp).roundToInt()
        ).apply { topMargin = (8 * dp).roundToInt() }
    }
    val body = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
    scroll.addView(body)
    root.addView(scroll)

    fun sectionLabel(title: String) {
        body.addView(TextView(this).apply {
            text = title
            setTextColor(secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTypeface(null, Typeface.BOLD)
            setPadding(0, (4 * dp).roundToInt(), 0, (4 * dp).roundToInt())
        })
    }

    // 1. Name
    sectionLabel(if (isEn) "Student Name" else "विद्यार्थी का नाम")
    val etName = EditText(this).apply {
        setText(AppPreferences.getStudentName(hostActivity))
        hint = if (isEn) "Enter your full name" else "अपना पूरा नाम लिखें"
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
        ).apply { bottomMargin = (10 * dp).roundToInt() }
    }
    body.addView(etName)

    // 2. District
    val districts = AppPreferences.BIHAR_DISTRICTS
    val currentDist = AppPreferences.getStudentDistrict(this)
    sectionLabel(if (isEn) "District (for Leaderboard Rank)" else "ज़िला (लीडरबोर्ड रैंक के लिए)")
    val spDistrict = Spinner(this).apply {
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
        ).apply { bottomMargin = (10 * dp).roundToInt() }
    }
    body.addView(spDistrict)

    // State variables for cascading profile builder
    var selectedGoal = AppPreferences.getGoalCategory(this)
    var selectedBoard = AppPreferences.getStudentBoard(this)
    var selectedClass = AppPreferences.getClassLevel(this)
    var selectedStream = AppPreferences.getStudentStream(this)
    var selectedTrackId = AppPreferences.getTargetTrackId(this)
    var selectedTargetScore = AppPreferences.getTargetBoardScore(this)
    var selectedMedium = AppPreferences.getStudyMedium(this)
    var selectedDailyGoal = AppPreferences.getDailyTargetGoal(this)
    val selectedBaseSubs = AppPreferences.getEnabledSubjects(this)
        .map { AppPreferences.baseSubjectIdOf(it) }
        .toMutableSet()
    if (selectedBaseSubs.isEmpty()) selectedBaseSubs.addAll(listOf("biology", "physics", "chemistry", "mathematics", "english", "hindi"))

    val tvAutofetchStatus = TextView(this).apply {
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
        setPadding((10 * dp).roundToInt(), (7 * dp).roundToInt(), (10 * dp).roundToInt(), (7 * dp).roundToInt())
        background = GradientDrawable().apply {
            cornerRadius = 9 * dp
            setColor(unreadBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), accentInk)
        }
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
    }

    fun updateAutofetchPill() {
        val eligible = selectedClass in setOf("9", "10", "11", "12") ||
            selectedGoal == "entrance" || selectedGoal == "competitive"
        tvAutofetchStatus.text = if (eligible) {
            if (isEn) "🔔 Official Notices Auto-Fetch: ON (Active for Class $selectedClass · $selectedBoard · Track)"
            else "🔔 आधिकारिक सूचना ऑटो-फ़ेच: चालू (कक्षा $selectedClass · $selectedBoard / प्रतियोगी ट्रैक)"
        } else {
            if (isEn) "🔕 Official Notices Auto-Fetch: OFF (Enabled only for Class 9–12, CBSE/BSEB Boards & Competition Exams)"
            else "🔕 आधिकारिक सूचना ऑटो-फ़ेच: बंद (केवल कक्षा 9–12, CBSE/BSEB और प्रतियोगी परीक्षाओं के लिए)"
        }
        tvAutofetchStatus.setTextColor(if (eligible) accentInk else secondaryInk)
    }

    // 3. Goal Category
    sectionLabel(if (isEn) "1. Goal Category" else "1. लक्ष्य वर्ग चुनें")
    val goalCatRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
    }
    val goalChoices = listOf(
        "board" to if (isEn) "🏫 School Board" else "🏫 स्कूल बोर्ड",
        "entrance" to if (isEn) "🏛️ Under-10 Exam" else "🏛️ अंडर-10 परीक्षा",
        "competitive" to if (isEn) "🔬 NEET / JEE" else "🔬 NEET / JEE"
    )
    val goalBtns = mutableListOf<Pair<String, MaterialButton>>()

    // Track Spinner & Subject Checkboxes refs populated below
    val spTrack = Spinner(this).apply {
        background = GradientDrawable().apply {
            cornerRadius = 10 * dp
            setColor(cardBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), borderCol)
        }
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
    }
    var currentTrackList = NATIVE_TRACK_CATALOG

    fun refreshTrackSpinner() {
        currentTrackList = when (selectedGoal) {
            "entrance" -> NATIVE_TRACK_CATALOG.filter { it.goalCategory == "entrance" }
            "competitive" -> NATIVE_TRACK_CATALOG.filter { it.goalCategory == "competitive" }
            else -> NATIVE_TRACK_CATALOG.filter { it.goalCategory == "board" }
        }
        spTrack.adapter = android.widget.ArrayAdapter(
            hostActivity,
            android.R.layout.simple_spinner_dropdown_item,
            currentTrackList.map { it.label }
        )
        val idx = currentTrackList.indexOfFirst { it.id == selectedTrackId }.takeIf { it >= 0 } ?: 0
        spTrack.setSelection(idx)
        selectedTrackId = currentTrackList.getOrNull(idx)?.id ?: selectedTrackId
    }

    val subTitleTv = TextView(this).apply {
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTypeface(null, Typeface.BOLD)
    }
    val subjectCbs = mutableListOf<Pair<String, CheckBox>>()

    fun syncSubjectsFromStream() {
        val lang = if ("urdu" in selectedBaseSubs && "hindi" !in selectedBaseSubs) "urdu" else "hindi"
        when (selectedStream) {
            "pcm" -> {
                selectedBaseSubs.clear()
                selectedBaseSubs.addAll(listOf("physics", "chemistry", "mathematics", "english", lang))
            }
            "pcb" -> {
                selectedBaseSubs.clear()
                selectedBaseSubs.addAll(listOf("biology", "physics", "chemistry", "english", lang))
            }
            "pcmb" -> {
                selectedBaseSubs.clear()
                selectedBaseSubs.addAll(listOf("biology", "physics", "chemistry", "mathematics", "english", lang))
            }
        }
        subjectCbs.forEach { (baseId, cb) -> cb.isChecked = baseId in selectedBaseSubs }
    }

    fun updateSubjectHeading() {
        subTitleTv.text = if (isEn) {
            "Active Class $selectedClass ($selectedBoard) Subjects"
        } else {
            "सक्रिय कक्षा $selectedClass ($selectedBoard) विषय"
        }
    }

    fun styleGoalCatBtns() {
        goalBtns.forEach { (id, btn) ->
            val active = id == selectedGoal
            btn.backgroundTintList = ColorStateList.valueOf(if (active) accentInk else cardBg)
            btn.setTextColor(if (active) accentBtnText else primaryInk)
            btn.strokeColor = ColorStateList.valueOf(if (active) accentInk else borderCol)
        }
    }

    goalChoices.forEachIndexed { idx, (gid, lbl) ->
        val b = MaterialButton(this).apply {
            text = lbl
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            cornerRadius = (9 * dp).roundToInt()
            strokeWidth = (1 * dp).roundToInt()
            insetTop = 0
            insetBottom = 0
            minHeight = (38 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = if (idx < goalChoices.lastIndex) (4 * dp).roundToInt() else 0
            }
            setOnClickListener {
                selectedGoal = gid
                selectedTrackId = when (gid) {
                    "entrance" -> if ((selectedClass.toIntOrNull() ?: 12) >= 8) "junior_olympiads" else "navodaya_jnvst"
                    "competitive" -> "neet_ug"
                    else -> if (selectedBoard == "CBSE") "cbse_science" else "bseb_science"
                }
                styleGoalCatBtns()
                refreshTrackSpinner()
                updateAutofetchPill()
            }
        }
        goalBtns.add(gid to b)
        goalCatRow.addView(b)
    }
    styleGoalCatBtns()
    body.addView(goalCatRow)

    // 4. Class (6–12) + Board (BSEB / CBSE / ICSE / State Board)
    sectionLabel(if (isEn) "2. Class (6th – 12th)" else "2. कक्षा चुनें (6th – 12th)")
    val classRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
    }
    val classBtns = mutableListOf<Pair<String, MaterialButton>>()
    fun styleClassBtns() {
        classBtns.forEach { (cls, btn) ->
            val active = cls == selectedClass
            btn.backgroundTintList = ColorStateList.valueOf(if (active) accentInk else cardBg)
            btn.setTextColor(if (active) accentBtnText else primaryInk)
            btn.strokeColor = ColorStateList.valueOf(if (active) accentInk else borderCol)
        }
    }
    listOf("6", "7", "8", "9", "10", "11", "12").forEachIndexed { idx, cls ->
        val b = MaterialButton(this).apply {
            text = cls
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            cornerRadius = (8 * dp).roundToInt()
            strokeWidth = (1 * dp).roundToInt()
            insetTop = 0
            insetBottom = 0
            minWidth = 0
            minimumWidth = 0
            minHeight = (36 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = if (idx < 6) (4 * dp).roundToInt() else 0
            }
            setOnClickListener {
                selectedClass = cls
                styleClassBtns()
                updateSubjectHeading()
                updateAutofetchPill()
            }
        }
        classBtns.add(cls to b)
        classRow.addView(b)
    }
    styleClassBtns()
    body.addView(classRow)

    sectionLabel(if (isEn) "3. Education Board" else "3. शिक्षा बोर्ड")
    val boardRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
    }
    val boardBtns = mutableListOf<Pair<String, MaterialButton>>()
    fun styleBoardBtns() {
        boardBtns.forEach { (brd, btn) ->
            val active = brd == selectedBoard
            btn.backgroundTintList = ColorStateList.valueOf(if (active) accentInk else cardBg)
            btn.setTextColor(if (active) accentBtnText else primaryInk)
            btn.strokeColor = ColorStateList.valueOf(if (active) accentInk else borderCol)
        }
    }
    listOf("BSEB", "CBSE", "ICSE", "State Board").forEachIndexed { idx, brd ->
        val b = MaterialButton(this).apply {
            text = if (brd == "State Board") "State" else brd
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            cornerRadius = (8 * dp).roundToInt()
            strokeWidth = (1 * dp).roundToInt()
            insetTop = 0
            insetBottom = 0
            minWidth = 0
            minimumWidth = 0
            minHeight = (36 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = if (idx < 3) (4 * dp).roundToInt() else 0
            }
            setOnClickListener {
                selectedBoard = brd
                styleBoardBtns()
                updateSubjectHeading()
                updateAutofetchPill()
            }
        }
        boardBtns.add(brd to b)
        boardRow.addView(b)
    }
    styleBoardBtns()
    body.addView(boardRow)

    // 5. Target Exam Track
    sectionLabel(if (isEn) "4. Target Competition / Board Track" else "4. लक्ष्य परीक्षा / बोर्ड ट्रैक")
    refreshTrackSpinner()
    spTrack.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
        override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
            selectedTrackId = currentTrackList.getOrNull(position)?.id ?: selectedTrackId
            updateAutofetchPill()
        }
        override fun onNothingSelected(parent: AdapterView<*>?) {}
    }
    body.addView(spTrack)

    // Auto-fetch info pill
    updateAutofetchPill()
    body.addView(tvAutofetchStatus)

    // 6. Stream Preset (PCMB / PCM / PCB / Custom)
    sectionLabel(if (isEn) "5. Subject Stream" else "5. विषय स्ट्रीम")
    val streamRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
    }
    val streamBtns = mutableListOf<Pair<String, MaterialButton>>()
    fun styleStreamBtns() {
        streamBtns.forEach { (st, btn) ->
            val active = st == selectedStream
            btn.backgroundTintList = ColorStateList.valueOf(if (active) accentInk else cardBg)
            btn.setTextColor(if (active) accentBtnText else primaryInk)
            btn.strokeColor = ColorStateList.valueOf(if (active) accentInk else borderCol)
        }
    }
    listOf("pcmb" to "PCMB", "pcm" to "PCM", "pcb" to "PCB", "custom" to "Custom").forEachIndexed { idx, (st, lbl) ->
        val b = MaterialButton(this).apply {
            text = lbl
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            cornerRadius = (8 * dp).roundToInt()
            strokeWidth = (1 * dp).roundToInt()
            insetTop = 0
            insetBottom = 0
            minHeight = (36 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = if (idx < 3) (4 * dp).roundToInt() else 0
            }
            setOnClickListener {
                selectedStream = st
                styleStreamBtns()
                syncSubjectsFromStream()
            }
        }
        streamBtns.add(st to b)
        streamRow.addView(b)
    }
    styleStreamBtns()
    body.addView(streamRow)

    // 7. Target Score
    sectionLabel(if (isEn) "Target Exam Score" else "लक्ष्य परीक्षा स्कोर")
    val scoreRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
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
            minHeight = (36 * dp).roundToInt()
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

    // 8. Study Medium Selector
    sectionLabel(if (isEn) "Study Medium" else "अध्ययन माध्यम")
    val medRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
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

    // 9. Daily Study Goal
    sectionLabel(if (isEn) "Daily Practice Goal (Questions / Day)" else "दैनिक अभ्यास लक्ष्य (प्रश्न / दिन)")
    val goalRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (10 * dp).roundToInt() }
    }
    val goalBtnsDaily = mutableListOf<Pair<Int, MaterialButton>>()
    fun styleGoalBtns() {
        goalBtnsDaily.forEach { (g, btn) ->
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
            minHeight = (36 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = if (g != 60) (5 * dp).roundToInt() else 0
            }
            setOnClickListener { selectedDailyGoal = g; styleGoalBtns() }
        }
        goalBtnsDaily.add(g to b)
        goalRow.addView(b)
    }
    styleGoalBtns()
    body.addView(goalRow)

    // 10. Dynamic Class/Board Subjects checkboxes
    updateSubjectHeading()
    body.addView(subTitleTv)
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
    subjectChoices.forEach { (baseSid, lbl) ->
        val cb = CheckBox(this).apply {
            text = lbl
            isChecked = baseSid in selectedBaseSubs
            setTextColor(primaryInk)
            buttonTintList = ColorStateList.valueOf(accentInk)
            setOnCheckedChangeListener { _, checked ->
                if (checked) {
                    selectedBaseSubs.add(baseSid)
                } else if (selectedBaseSubs.size > 1) {
                    selectedBaseSubs.remove(baseSid)
                } else {
                    isChecked = true
                }
                selectedStream = "custom"
                styleStreamBtns()
            }
        }
        subjectCbs.add(baseSid to cb)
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
    val streakSingleLine = binding.topAppBar.btnTopBarStreak.text.toString().replace("\n", " ").trim()
    val badgeSummary = buildList {
        add("$streakSingleLine Streak")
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
        text = if (isEn) "✓ Save Profile & Sync App" else "✓ प्रोफ़ाइल सहेजें व सिंक करें"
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
            val suffix = nativeClassBoardSuffix(selectedClass, selectedBoard)
            val resolvedSubjects = selectedBaseSubs.map { "${it}$suffix" }.toSet()
            AppPreferences.setStudentName(hostActivity, cleanName)
            AppPreferences.setStudentDistrict(hostActivity, pickedDistrict)
            AppPreferences.setGoalCategory(hostActivity, selectedGoal)
            AppPreferences.setStudentBoard(hostActivity, selectedBoard)
            AppPreferences.setClassLevel(hostActivity, selectedClass)
            AppPreferences.setStudentStream(hostActivity, selectedStream)
            AppPreferences.setTargetTrackId(hostActivity, selectedTrackId)
            AppPreferences.setTargetBoardScore(hostActivity, selectedTargetScore)
            AppPreferences.setStudyMedium(hostActivity, selectedMedium)
            printState = printState.copy(studyMedium = selectedMedium)
            AppPreferences.setDailyTargetGoal(hostActivity, selectedDailyGoal)
            AppPreferences.setEnabledSubjects(hostActivity, resolvedSubjects)
            ExamCountdownWidgetProvider.updateAllWidgets(hostActivity)
            applyMediumLocalizationToChrome()
            refreshOfficialNoticesBadgeAsync()
            renderNotesSubjectsLanding()
            pushNativeStateToWebViews()
            dialog.dismiss()
            Toast.makeText(
                hostActivity,
                if (selectedMedium == StudyMedium.ENGLISH) "✓ Profile updated (Class $selectedClass · $selectedBoard)!"
                else "✓ प्रोफ़ाइल सहेजी गई (कक्षा $selectedClass · $selectedBoard)!",
                Toast.LENGTH_SHORT
            ).show()
        }
    }
    body.addView(btnSaveProfile)

    dialog.setContentView(root)
    dialog.show()
}
