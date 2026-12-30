package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.Editable
import android.text.TextWatcher
import android.util.TypedValue
import android.view.View
import android.view.ViewGroup
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.CheckBox
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.abhyasos.prep.databinding.ActivityStudentProfileBinding
import com.abhyasos.prep.theme.NativeThemePalette
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.Locale
import kotlin.math.roundToInt

private data class StudentTrackOption(
    val id: String,
    val label: String,
    val goalCategory: String
)

private val STUDENT_TRACK_CATALOG = listOf(
    StudentTrackOption("bseb_science", "⚡ BSEB Science (Class 10–12)", "board"),
    StudentTrackOption("cbse_science", "📗 CBSE Science (Class 10–12)", "board"),
    StudentTrackOption("icse_science", "📐 ICSE / ISC Science", "board"),
    StudentTrackOption("state_boards_science", "🗺️ State Boards NCERT", "board"),
    StudentTrackOption("navodaya_jnvst", "🏫 Navodaya JNVST (Class 6 & 9)", "entrance"),
    StudentTrackOption("sainik_school", "🛡️ Sainik School AISSEE (Class 6 & 9)", "entrance"),
    StudentTrackOption("rms_cet", "🎖️ Rashtriya Military School CET", "entrance"),
    StudentTrackOption("nmms_scholarship", "🏅 NMMS Scholarship (Class 8)", "entrance"),
    StudentTrackOption("junior_olympiads", "🌟 NSEJS → IJSO (Junior Science)", "entrance"),
    StudentTrackOption("ioqm_imo", "🧮 IOQM → INMO (Maths Olympiad)", "entrance"),
    StudentTrackOption("simultala", "🏛️ Simultala Awasiya Entrance", "entrance"),
    StudentTrackOption("amu_entrance", "🎓 AMU School Entrance (6/9/11)", "entrance"),
    StudentTrackOption("jmi_entrance", "📘 JMI School Entrance", "entrance"),
    StudentTrackOption("emrs_selection", "🌿 EMRS Selection Test", "entrance"),
    StudentTrackOption("private_school_olympiads", "🥇 School Olympiads (SOF / SilverZone)", "entrance"),
    StudentTrackOption("neet_ug", "🧬 NEET UG Medical", "competitive"),
    StudentTrackOption("jee_main_adv", "🚀 JEE Main & Advanced", "competitive"),
    StudentTrackOption("iiser_iat", "🔬 IISER IAT Research", "competitive"),
    StudentTrackOption("olympiad_pcmb", "🏆 Senior PCMB Olympiad", "competitive")
)

private fun resolveClassBoardSuffix(classLevel: String, board: String): String = when (classLevel) {
    "6", "7", "8", "9", "10" -> classLevel
    "11" -> if (board == "BSEB") "bseb11" else "cb11"
    else -> ""
}

/**
 * Full-screen Student Profile & Account screen for AbhyasOS.
 * Replaces the legacy bottom-sheet profile builder with a minimal, theme-aware,
 * edge-to-edge screen covering account status, study identity, class/goal setup,
 * subject selection, and daily target configuration.
 */
class StudentProfileActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_ACTION = "student_profile_action"
        const val ACTION_SAVED = "saved"
        const val ACTION_OPEN_AUTH = "open_auth"
        const val ACTION_SIGNED_OUT = "signed_out"
    }

    private lateinit var binding: ActivityStudentProfileBinding
    private lateinit var palette: NativeThemePalette

    private var selectedGoal = "board"
    private var selectedBoard = "BSEB"
    private var selectedClass = "12"
    private var selectedStream = "pcmb"
    private var selectedTrackId = "bseb_science"
    private var selectedDistrict = "Patna"
    private var selectedTargetScore = 90
    private var selectedMedium = StudyMedium.HINDI
    private var selectedDailyGoal = 25
    private val selectedBaseSubs = mutableSetOf<String>()

    private var currentTrackList = STUDENT_TRACK_CATALOG
    private val mediumButtons = mutableListOf<Pair<StudyMedium, MaterialButton>>()
    private val goalButtons = mutableListOf<Pair<String, MaterialButton>>()
    private val classButtons = mutableListOf<Pair<String, MaterialButton>>()
    private val boardButtons = mutableListOf<Pair<String, MaterialButton>>()
    private val streamButtons = mutableListOf<Pair<String, MaterialButton>>()
    private val scoreButtons = mutableListOf<Pair<Int, MaterialButton>>()
    private val dailyGoalButtons = mutableListOf<Pair<Int, MaterialButton>>()
    private val subjectCheckBoxes = mutableListOf<Pair<String, CheckBox>>()

    override fun onCreate(savedInstanceState: Bundle?) {
        AppPreferences.applyNightMode(AppPreferences.getThemeMode(this))
        super.onCreate(savedInstanceState)
        SystemBarInsets.enableEdgeToEdgeForTheme(this)
        CrashLog.install(this)

        binding = ActivityStudentProfileBinding.inflate(layoutInflater)
        setContentView(binding.root)

        SystemBarInsets.apply(
            window = window,
            root = binding.studentProfileRoot,
            header = binding.studentProfileTopBar,
            bottomInsetView = binding.studentProfileBottomBar,
            applyImeToBottomView = true
        ) { snapshot ->
            binding.studentProfileContent.setPadding(snapshot.left, 0, snapshot.right, snapshot.bottom)
        }

        loadSavedProfileState()
        palette = NativeThemePaletteResolver.resolve(this)

        binding.btnStudentProfileBack.setOnClickListener { finish() }
        setupNameWatcher()
        setupDistrictSpinner()
        setupPillSelectors()
        setupTrackSpinner()
        setupSubjectGrid()
        setupActions()

        applyThemeAndLocalization()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        palette = NativeThemePaletteResolver.resolve(this)
        applyThemeAndLocalization()
    }

    private fun loadSavedProfileState() {
        selectedGoal = AppPreferences.getGoalCategory(this)
        selectedBoard = AppPreferences.getStudentBoard(this)
        selectedClass = AppPreferences.getClassLevel(this)
        selectedStream = AppPreferences.getStudentStream(this)
        selectedTrackId = AppPreferences.getTargetTrackId(this)
        selectedDistrict = AppPreferences.getStudentDistrict(this)
        selectedTargetScore = AppPreferences.getTargetBoardScore(this)
        selectedMedium = AppPreferences.getStudyMedium(this)
        selectedDailyGoal = AppPreferences.getDailyTargetGoal(this)
        selectedBaseSubs.clear()
        selectedBaseSubs.addAll(
            AppPreferences.getEnabledSubjects(this).map { AppPreferences.baseSubjectIdOf(it) }
        )
        if (selectedBaseSubs.isEmpty()) {
            selectedBaseSubs.addAll(listOf("biology", "physics", "chemistry", "mathematics", "english", "hindi"))
        }
    }

    private fun isEnglishUi(): Boolean = selectedMedium == StudyMedium.ENGLISH

    private fun accentTextColor(): Int =
        if (NativeThemePaletteResolver.isLightColorInt(palette.accentColor)) {
            Color.parseColor("#0F172A")
        } else {
            Color.WHITE
        }

    private fun setupNameWatcher() {
        binding.etStudentName.setText(AppPreferences.getStudentName(this))
        binding.etStudentName.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                refreshIdentityHeader()
            }
        })
    }

    private fun setupDistrictSpinner() {
        val districts = AppPreferences.BIHAR_DISTRICTS
        binding.spDistrict.onItemSelectedListener = null
        binding.spDistrict.adapter = makeThemedSpinnerAdapter(districts)
        val idx = districts.indexOfFirst { it.equals(selectedDistrict, ignoreCase = true) }.coerceAtLeast(0)
        binding.spDistrict.setSelection(idx, false)
        binding.spDistrict.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                selectedDistrict = districts.getOrElse(position) { selectedDistrict }
            }

            override fun onNothingSelected(parent: AdapterView<*>?) = Unit
        }
    }

    private fun setupTrackSpinner() {
        refreshTrackSpinner()
    }

    private fun refreshTrackSpinner() {
        currentTrackList = when (selectedGoal) {
            "entrance" -> STUDENT_TRACK_CATALOG.filter { it.goalCategory == "entrance" }
            "competitive" -> STUDENT_TRACK_CATALOG.filter { it.goalCategory == "competitive" }
            else -> STUDENT_TRACK_CATALOG.filter { it.goalCategory == "board" }
        }
        binding.spTrack.onItemSelectedListener = null
        binding.spTrack.adapter = makeThemedSpinnerAdapter(currentTrackList.map { it.label })
        val idx = currentTrackList.indexOfFirst { it.id == selectedTrackId }.takeIf { it >= 0 } ?: 0
        binding.spTrack.setSelection(idx, false)
        selectedTrackId = currentTrackList.getOrNull(idx)?.id ?: selectedTrackId
        binding.spTrack.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                selectedTrackId = currentTrackList.getOrNull(position)?.id ?: selectedTrackId
                refreshAutofetchStatus()
            }

            override fun onNothingSelected(parent: AdapterView<*>?) = Unit
        }
    }

    private fun makeThemedSpinnerAdapter(items: List<String>): ArrayAdapter<String> {
        val dp = resources.displayMetrics.density
        return object : ArrayAdapter<String>(this, android.R.layout.simple_spinner_item, items) {
            override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
                val tv = super.getView(position, convertView, parent) as TextView
                tv.setTextColor(palette.primaryInk)
                tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                tv.setPadding((12 * dp).roundToInt(), (10 * dp).roundToInt(), (12 * dp).roundToInt(), (10 * dp).roundToInt())
                return tv
            }

            override fun getDropDownView(position: Int, convertView: View?, parent: ViewGroup): View {
                val tv = super.getDropDownView(position, convertView, parent) as TextView
                tv.setBackgroundColor(palette.panelBg)
                tv.setTextColor(palette.primaryInk)
                tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                tv.setPadding((14 * dp).roundToInt(), (12 * dp).roundToInt(), (14 * dp).roundToInt(), (12 * dp).roundToInt())
                return tv
            }
        }
    }

    private fun <T> buildPillRow(
        container: LinearLayout,
        options: List<Pair<T, String>>,
        targetList: MutableList<Pair<T, MaterialButton>>,
        textSizeSp: Float = 11.5f,
        minHeightDp: Int = 38,
        onSelect: (T) -> Unit
    ) {
        container.removeAllViews()
        targetList.clear()
        val dp = resources.displayMetrics.density
        options.forEachIndexed { idx, (value, label) ->
            val btn = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = label
                isAllCaps = false
                setTextSize(TypedValue.COMPLEX_UNIT_SP, textSizeSp)
                cornerRadius = (9 * dp).roundToInt()
                strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                val vInset = ((48 - minHeightDp).coerceAtLeast(0) / 2f * dp).roundToInt()
                insetTop = vInset
                insetBottom = vInset
                minWidth = 0
                minimumWidth = 0
                minHeight = (48 * dp).roundToInt()
                setPadding((6 * dp).roundToInt(), 0, (6 * dp).roundToInt(), 0)
                maxLines = 1
                ellipsize = android.text.TextUtils.TruncateAt.END
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                    marginEnd = if (idx < options.lastIndex) (5 * dp).roundToInt() else 0
                }
                setOnClickListener { onSelect(value) }
            }
            targetList.add(value to btn)
            container.addView(btn)
        }
    }

    private fun <T> stylePillGroup(buttons: List<Pair<T, MaterialButton>>, activeValue: T) {
        val accentBtnInk = accentTextColor()
        buttons.forEach { (value, btn) ->
            val active = value == activeValue
            btn.backgroundTintList = ColorStateList.valueOf(if (active) palette.accentColor else palette.inputBg)
            btn.setTextColor(if (active) accentBtnInk else palette.primaryInk)
            btn.strokeColor = ColorStateList.valueOf(if (active) palette.accentColor else palette.borderColor)
        }
    }

    private fun setupPillSelectors() {
        buildPillRow(
            binding.mediumRow,
            listOf(StudyMedium.HINDI to "हिंदी माध्यम", StudyMedium.ENGLISH to "English"),
            mediumButtons,
            textSizeSp = 12f
        ) { med ->
            selectedMedium = med
            applyThemeAndLocalization()
        }

        buildPillRow(
            binding.goalRow,
            listOf("board" to "Board", "entrance" to "Under-10", "competitive" to "NEET / JEE"),
            goalButtons
        ) { gid ->
            selectedGoal = gid
            selectedTrackId = when (gid) {
                "entrance" -> if ((selectedClass.toIntOrNull() ?: 12) >= 8) "junior_olympiads" else "navodaya_jnvst"
                "competitive" -> "neet_ug"
                else -> if (selectedBoard == "CBSE") "cbse_science" else "bseb_science"
            }
            stylePillGroup(goalButtons, selectedGoal)
            refreshTrackSpinner()
            refreshAutofetchStatus()
        }

        buildPillRow(
            binding.classRow,
            listOf("6", "7", "8", "9", "10", "11", "12").map { it to it },
            classButtons,
            textSizeSp = 11.5f,
            minHeightDp = 36
        ) { cls ->
            selectedClass = cls
            stylePillGroup(classButtons, selectedClass)
            refreshIdentityHeader()
            refreshSubjectHeading()
            refreshAutofetchStatus()
        }

        buildPillRow(
            binding.boardRow,
            listOf("BSEB" to "BSEB", "CBSE" to "CBSE", "ICSE" to "ICSE", "State Board" to "State"),
            boardButtons,
            minHeightDp = 36
        ) { brd ->
            selectedBoard = brd
            stylePillGroup(boardButtons, selectedBoard)
            refreshIdentityHeader()
            refreshSubjectHeading()
            refreshAutofetchStatus()
        }

        buildPillRow(
            binding.streamRow,
            listOf("pcmb" to "PCMB", "pcm" to "PCM", "pcb" to "PCB", "custom" to "Custom"),
            streamButtons,
            minHeightDp = 36
        ) { st ->
            selectedStream = st
            stylePillGroup(streamButtons, selectedStream)
            syncSubjectsFromStream()
        }

        buildPillRow(
            binding.scoreRow,
            listOf(75, 85, 90, 95).map { it to "${it}%+" },
            scoreButtons,
            minHeightDp = 36
        ) { sc ->
            selectedTargetScore = sc
            stylePillGroup(scoreButtons, selectedTargetScore)
        }

        buildPillRow(
            binding.dailyGoalRow,
            listOf(15, 25, 40, 60).map { it to "${it}Q" },
            dailyGoalButtons,
            minHeightDp = 36
        ) { g ->
            selectedDailyGoal = g
            stylePillGroup(dailyGoalButtons, selectedDailyGoal)
        }
    }

    private fun setupSubjectGrid() {
        binding.subjectGrid.removeAllViews()
        subjectCheckBoxes.clear()
        val dp = resources.displayMetrics.density
        val subjectIds = listOf("biology", "physics", "chemistry", "mathematics", "english", "hindi", "urdu")

        for (i in subjectIds.indices step 2) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (2 * dp).roundToInt() }
            }
            for (col in 0..1) {
                val sid = subjectIds.getOrNull(i + col)
                if (sid == null) {
                    row.addView(View(this).apply {
                        layoutParams = LinearLayout.LayoutParams(0, 1, 1f)
                    })
                    continue
                }
                val cb = CheckBox(this).apply {
                    isChecked = sid in selectedBaseSubs
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                    layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                    setOnCheckedChangeListener { _, checked ->
                        if (checked) {
                            selectedBaseSubs.add(sid)
                        } else if (selectedBaseSubs.size > 1) {
                            selectedBaseSubs.remove(sid)
                        } else {
                            isChecked = true
                            return@setOnCheckedChangeListener
                        }
                        selectedStream = "custom"
                        stylePillGroup(streamButtons, selectedStream)
                    }
                }
                subjectCheckBoxes.add(sid to cb)
                row.addView(cb)
            }
            binding.subjectGrid.addView(row)
        }
    }

    private fun syncSubjectsFromStream() {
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
        subjectCheckBoxes.forEach { (sid, cb) -> cb.isChecked = sid in selectedBaseSubs }
    }

    private fun setupActions() {
        binding.btnProfileAuthAction.setOnClickListener {
            val user = GoogleSignInManager.currentUser(this)
            if (user == null) {
                setResult(RESULT_OK, Intent().putExtra(EXTRA_ACTION, ACTION_OPEN_AUTH))
                finish()
                return@setOnClickListener
            }
            val isEn = isEnglishUi()
            MaterialAlertDialogBuilder(this)
                .setTitle(if (isEn) "Sign out?" else "साइन आउट करें?")
                .setMessage(
                    if (isEn) "Your local study progress remains safe on this device."
                    else "आपकी लोकल पढ़ाई की प्रगति इस डिवाइस पर सुरक्षित रहेगी।"
                )
                .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
                .setPositiveButton(if (isEn) "Sign Out" else "साइन आउट") { _, _ ->
                    lifecycleScope.launch {
                        GoogleSignInManager.signOut(this@StudentProfileActivity)
                        AppPreferences.setPortalGuestModeActive(this@StudentProfileActivity, false)
                        setResult(RESULT_OK, Intent().putExtra(EXTRA_ACTION, ACTION_SIGNED_OUT))
                        finish()
                    }
                }
                .show()
        }

        binding.btnPinWidget.setOnClickListener {
            val isEn = isEnglishUi()
            val ok = ExamCountdownWidgetProvider.requestPinWidget(this)
            if (ok) {
                Toast.makeText(
                    this,
                    if (isEn) "Confirm on Home Screen to add widget." else "होम स्क्रीन पर विजेट जोड़ने की पुष्टि करें।",
                    Toast.LENGTH_LONG
                ).show()
            } else {
                MaterialAlertDialogBuilder(this)
                    .setTitle(if (isEn) "Add Countdown Widget" else "काउंटडाउन विजेट जोड़ें")
                    .setMessage(
                        if (isEn) "Long-press Home Screen → Widgets → AbhyasOS Exam Countdown."
                        else "होम स्क्रीन पर देर तक दबाएँ → Widgets → AbhyasOS Exam Countdown चुनें।"
                    )
                    .setPositiveButton("OK", null)
                    .show()
            }
        }

        binding.btnSaveStudentProfile.setOnClickListener {
            saveAndFinish()
        }
    }

    private fun saveAndFinish() {
        val cleanName = binding.etStudentName.text?.toString()?.trim().orEmpty().take(36).ifBlank { "Student" }
        val districts = AppPreferences.BIHAR_DISTRICTS
        val pickedDistrict = districts.getOrElse(binding.spDistrict.selectedItemPosition) { selectedDistrict }
        val suffix = resolveClassBoardSuffix(selectedClass, selectedBoard)
        // Competitive tracks: save ONLY the exam's fixed subjects.
        val fixedBases = AppPreferences.competitiveFixedBasesFor(
            selectedGoal,
            selectedTrackId,
            if ("urdu" in selectedBaseSubs && "hindi" !in selectedBaseSubs) "urdu" else "hindi"
        )
        val resolvedSubjects = if (fixedBases != null) {
            fixedBases.map { it + suffix }.toSet()
        } else {
            selectedBaseSubs.map { "${it}$suffix" }.toSet()
        }

        AppPreferences.setStudentName(this, cleanName)
        AppPreferences.setStudentDistrict(this, pickedDistrict)
        AppPreferences.setGoalCategory(this, selectedGoal)
        AppPreferences.setStudentBoard(this, selectedBoard)
        AppPreferences.setClassLevel(this, selectedClass)
        AppPreferences.setStudentStream(this, selectedStream)
        AppPreferences.setTargetTrackId(this, selectedTrackId)
        AppPreferences.setTargetBoardScore(this, selectedTargetScore)
        AppPreferences.setStudyMedium(this, selectedMedium)
        AppPreferences.setDailyTargetGoal(this, selectedDailyGoal)
        AppPreferences.setEnabledSubjects(this, resolvedSubjects)
        ExamCountdownWidgetProvider.updateAllWidgets(this)

        Toast.makeText(
            this,
            if (selectedMedium == StudyMedium.ENGLISH) {
                "✓ Profile saved (Class $selectedClass · $selectedBoard)"
            } else {
                "✓ प्रोफ़ाइल सहेजी गई (कक्षा $selectedClass · $selectedBoard)"
            },
            Toast.LENGTH_SHORT
        ).show()

        setResult(RESULT_OK, Intent().putExtra(EXTRA_ACTION, ACTION_SAVED))
        finish()
    }

    @SuppressLint("SetTextI18n")
    private fun applyThemeAndLocalization() {
        val isEn = isEnglishUi()
        val dp = resources.displayMetrics.density
        val isLightTopBar = NativeThemePaletteResolver.isLightColorInt(palette.topBarBg)
        val topBarInk = if (isLightTopBar) palette.primaryInk else Color.WHITE
        val accentBtnInk = accentTextColor()

        SystemBarInsets.applySystemBarColors(
            window = window,
            statusBarColor = palette.topBarBg,
            navigationBarColor = palette.panelBg,
            lightStatusBars = isLightTopBar,
            lightNavigationBars = !palette.isDark
        )

        binding.studentProfileRoot.setBackgroundColor(palette.surfaceBg)
        binding.studentProfileTopBar.setBackgroundColor(palette.topBarBg)
        binding.btnStudentProfileBack.setTextColor(topBarInk)
        binding.tvStudentProfileTopTitle.setTextColor(topBarInk)
        binding.tvStudentProfileTopTitle.text = if (isEn) "Student Profile" else "विद्यार्थी प्रोफ़ाइल"

        listOf(
            binding.cardIdentity,
            binding.cardStats,
            binding.cardBasicInfo,
            binding.cardClassGoal,
            binding.cardSubjects,
            binding.cardTarget
        ).forEach { card ->
            card.setCardBackgroundColor(palette.panelBg)
            card.strokeColor = palette.borderColor
        }

        listOf(
            binding.viewIdentityDivider,
            binding.viewStatDiv1,
            binding.viewStatDiv2,
            binding.viewBottomBarDivider
        ).forEach { it.setBackgroundColor(palette.borderColor) }

        listOf(
            binding.tvProfileDisplayName,
            binding.tvAccountTitle,
            binding.tvBasicInfoHeading,
            binding.tvClassGoalHeading,
            binding.tvSubjectsHeading,
            binding.tvTargetHeading,
            binding.tvStatStreakVal,
            binding.tvStatChaptersVal,
            binding.tvStatTestsVal
        ).forEach { it.setTextColor(palette.primaryInk) }

        listOf(
            binding.tvProfileMetaLine,
            binding.tvAccountSub,
            binding.tvNameLbl,
            binding.tvDistrictLbl,
            binding.tvMediumLbl,
            binding.tvGoalLbl,
            binding.tvClassLbl,
            binding.tvBoardLbl,
            binding.tvTrackLbl,
            binding.tvActiveSubjectsSubLbl,
            binding.tvTargetScoreLbl,
            binding.tvDailyGoalLbl,
            binding.tvStatStreakLbl,
            binding.tvStatChaptersLbl,
            binding.tvStatTestsLbl
        ).forEach { it.setTextColor(palette.secondaryInk) }

        val inputDrawable = {
            GradientDrawable().apply {
                cornerRadius = 10 * dp
                setColor(palette.inputBg)
                setStroke((1 * dp).roundToInt().coerceAtLeast(1), palette.borderColor)
            }
        }
        binding.etStudentName.background = inputDrawable()
        binding.etStudentName.setTextColor(palette.primaryInk)
        binding.etStudentName.setHintTextColor(palette.secondaryInk)
        binding.etStudentName.hint = if (isEn) "Enter your full name" else "अपना पूरा नाम लिखें"
        binding.districtSpinnerBox.background = inputDrawable()
        binding.trackSpinnerBox.background = inputDrawable()
        setupDistrictSpinner()
        refreshTrackSpinner()

        // Localized minimal labels
        binding.tvBasicInfoHeading.text = if (isEn) "Basic Info" else "बुनियादी जानकारी"
        binding.tvNameLbl.text = if (isEn) "Name" else "नाम"
        binding.tvDistrictLbl.text = if (isEn) "District" else "ज़िला"
        binding.tvMediumLbl.text = if (isEn) "Study Medium" else "माध्यम"

        binding.tvClassGoalHeading.text = if (isEn) "Class & Goal" else "कक्षा व लक्ष्य"
        binding.tvGoalLbl.text = if (isEn) "Goal" else "लक्ष्य"
        binding.tvClassLbl.text = if (isEn) "Class" else "कक्षा"
        binding.tvBoardLbl.text = if (isEn) "Board" else "बोर्ड"
        binding.tvTrackLbl.text = if (isEn) "Exam Track" else "परीक्षा ट्रैक"

        goalButtons.forEach { (id, btn) ->
            btn.text = when (id) {
                "entrance" -> if (isEn) "Under-10" else "अंडर-10"
                "competitive" -> "NEET / JEE"
                else -> if (isEn) "Board" else "बोर्ड"
            }
        }

        binding.tvSubjectsHeading.text = if (isEn) "Subjects" else "विषय व स्ट्रीम"
        refreshSubjectHeading()

        val subjectLabels = mapOf(
            "biology" to if (isEn) "Biology" else "जीव विज्ञान",
            "physics" to if (isEn) "Physics" else "भौतिकी",
            "chemistry" to if (isEn) "Chemistry" else "रसायन",
            "mathematics" to if (isEn) "Maths" else "गणित",
            "english" to if (isEn) "English" else "अंग्रेज़ी",
            "hindi" to if (isEn) "Hindi" else "हिंदी",
            "urdu" to if (isEn) "Urdu" else "उर्दू"
        )
        subjectCheckBoxes.forEach { (sid, cb) ->
            cb.text = subjectLabels[sid] ?: sid
            cb.setTextColor(palette.primaryInk)
            cb.buttonTintList = ColorStateList.valueOf(palette.accentColor)
        }

        binding.tvTargetHeading.text = if (isEn) "Daily Target" else "दैनिक लक्ष्य"
        binding.tvTargetScoreLbl.text = if (isEn) "Target Score" else "लक्ष्य स्कोर"
        binding.tvDailyGoalLbl.text = if (isEn) "Questions / Day" else "प्रश्न / दिन"

        binding.btnPinWidget.text = if (isEn) "📌 Add Countdown Widget" else "📌 काउंटडाउन विजेट जोड़ें"
        binding.btnPinWidget.setTextColor(palette.accentColor)
        binding.btnPinWidget.strokeColor = ColorStateList.valueOf(palette.borderColor)
        binding.btnPinWidget.backgroundTintList = ColorStateList.valueOf(palette.panelBg)

        binding.studentProfileBottomBar.setBackgroundColor(palette.panelBg)
        binding.btnSaveStudentProfile.text = if (isEn) "✓ Save Profile" else "✓ प्रोफ़ाइल सहेजें"
        binding.btnSaveStudentProfile.backgroundTintList = ColorStateList.valueOf(palette.accentColor)
        binding.btnSaveStudentProfile.setTextColor(accentBtnInk)

        stylePillGroup(mediumButtons, selectedMedium)
        stylePillGroup(goalButtons, selectedGoal)
        stylePillGroup(classButtons, selectedClass)
        stylePillGroup(boardButtons, selectedBoard)
        stylePillGroup(streamButtons, selectedStream)
        stylePillGroup(scoreButtons, selectedTargetScore)
        stylePillGroup(dailyGoalButtons, selectedDailyGoal)

        refreshIdentityHeader()
        refreshStatsStrip()
        refreshAutofetchStatus()
    }

    @SuppressLint("SetTextI18n")
    private fun refreshIdentityHeader() {
        val isEn = isEnglishUi()
        val dp = resources.displayMetrics.density
        val googleUser = GoogleSignInManager.currentUser(this)
        val typedName = binding.etStudentName.text?.toString()?.trim().orEmpty()
        val displayName = typedName.ifBlank {
            if (googleUser != null) {
                googleUser.displayName.ifBlank { if (isEn) "Student" else "छात्र" }
            } else {
                if (isEn) "Guest Student" else "अतिथि छात्र"
            }
        }
        val accentBtnInk = accentTextColor()

        binding.tvProfileAvatar.text = if (googleUser != null) {
            displayName.firstOrNull()?.uppercaseChar()?.toString() ?: "S"
        } else {
            "👤"
        }
        binding.tvProfileAvatar.setTextColor(if (googleUser != null) accentBtnInk else palette.primaryInk)
        binding.tvProfileAvatar.background = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(if (googleUser != null) palette.accentColor else palette.inputBg)
            if (googleUser == null) {
                setStroke((1 * dp).roundToInt().coerceAtLeast(1), palette.borderColor)
            }
        }

        binding.tvProfileDisplayName.maxWidth =
            (resources.displayMetrics.widthPixels - (210 * dp).roundToInt()).coerceAtLeast((120 * dp).roundToInt())
        binding.tvProfileDisplayName.text = displayName

        val isAdminUser = GoogleSignInManager.isAdmin(this)
        val resolvedRole = GoogleSignInManager.getResolvedUserRole(this).trim().lowercase(Locale.ENGLISH)
        val staffRoles = setOf("super_admin", "admin", "tutor", "mentor", "tester", "topper", "owner")
        val isStaff = googleUser != null && (isAdminUser || resolvedRole in staffRoles)
        val roleLabel = when {
            googleUser == null -> if (isEn) "Guest" else "अतिथि"
            resolvedRole == "super_admin" -> if (isEn) "Super Admin" else "सुपर एडमिन"
            isAdminUser || resolvedRole == "admin" -> if (isEn) "Admin" else "एडमिन"
            resolvedRole == "student" || resolvedRole.isBlank() -> if (isEn) "Student" else "छात्र"
            else -> resolvedRole.replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.ENGLISH) else it.toString() }
        }
        binding.tvProfileRoleBadge.text = roleLabel
        val badgeBg = when {
            isStaff -> Color.parseColor("#DC2626")
            googleUser != null -> palette.accentColor
            else -> palette.inputBg
        }
        val badgeInk = when {
            isStaff -> Color.WHITE
            googleUser != null -> accentBtnInk
            else -> palette.secondaryInk
        }
        binding.tvProfileRoleBadge.setTextColor(badgeInk)
        binding.tvProfileRoleBadge.background = GradientDrawable().apply {
            cornerRadius = 8 * dp
            setColor(badgeBg)
            if (googleUser == null) {
                setStroke((1 * dp).roundToInt().coerceAtLeast(1), palette.borderColor)
            }
        }

        binding.tvProfileMetaLine.text = if (isEn) {
            "Class $selectedClass · $selectedBoard"
        } else {
            "कक्षा $selectedClass · $selectedBoard"
        }

        if (googleUser != null) {
            val identityLabel = listOf(
                googleUser.email.ifBlank { null },
                googleUser.phoneNumber.ifBlank { null }
            ).filterNotNull().joinToString(" · ").ifBlank { googleUser.displayName.ifBlank { displayName } }
            binding.tvAccountTitle.text = identityLabel
            binding.tvAccountSub.text = if (isEn) "Cloud sync active" else "क्लाउड सिंक सक्रिय"
            binding.btnProfileAuthAction.text = if (isEn) "Sign Out" else "साइन आउट"
            binding.btnProfileAuthAction.backgroundTintList = ColorStateList.valueOf(palette.inputBg)
            binding.btnProfileAuthAction.setTextColor(palette.primaryInk)
            binding.btnProfileAuthAction.strokeColor = ColorStateList.valueOf(palette.borderColor)
            binding.btnProfileAuthAction.strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
        } else {
            binding.tvAccountTitle.text = if (isEn) "Account not signed in" else "खाता लॉगिन नहीं है"
            binding.tvAccountSub.text = if (isEn) "Sign in for cloud sync" else "क्लाउड सिंक के लिए साइन इन करें"
            binding.btnProfileAuthAction.text = if (isEn) "Login / Sign Up" else "लॉग इन / साइन अप"
            binding.btnProfileAuthAction.backgroundTintList = ColorStateList.valueOf(palette.accentColor)
            binding.btnProfileAuthAction.setTextColor(accentBtnInk)
            binding.btnProfileAuthAction.strokeColor = ColorStateList.valueOf(palette.accentColor)
            binding.btnProfileAuthAction.strokeWidth = 0
        }
    }

    @SuppressLint("SetTextI18n")
    private fun refreshStatsStrip() {
        val isEn = isEnglishUi()
        val analyticsObj = runCatching {
            JSONObject(AppPreferences.getAnalyticsJson(this).ifBlank { "{}" })
        }.getOrElse { JSONObject() }
        val streakDays = analyticsObj.optInt("streakDays", 1).coerceAtLeast(1)
        val testsCount = analyticsObj.optJSONArray("history")?.length() ?: 0
        val chaptersCount = runCatching {
            JSONObject(AppPreferences.getCompletedChaptersJson(this)).length()
        }.getOrDefault(0)

        binding.tvStatStreakVal.text = "🔥 ${streakDays}d"
        binding.tvStatStreakLbl.text = if (isEn) "Streak" else "स्ट्रीक"
        binding.tvStatChaptersVal.text = "📖 $chaptersCount"
        binding.tvStatChaptersLbl.text = if (isEn) "Chapters" else "अध्याय"
        binding.tvStatTestsVal.text = "📝 $testsCount"
        binding.tvStatTestsLbl.text = if (isEn) "Tests" else "टेस्ट"
    }

    private fun refreshSubjectHeading() {
        binding.tvActiveSubjectsSubLbl.text = if (isEnglishUi()) {
            "Class $selectedClass ($selectedBoard) Subjects"
        } else {
            "कक्षा $selectedClass ($selectedBoard) विषय"
        }
    }

    @SuppressLint("SetTextI18n")
    private fun refreshAutofetchStatus() {
        val isEn = isEnglishUi()
        val dp = resources.displayMetrics.density
        val eligible = selectedClass in setOf("9", "10", "11", "12") ||
            selectedGoal == "entrance" || selectedGoal == "competitive"
        binding.tvAutofetchStatus.text = if (eligible) {
            if (isEn) "🔔 Board notice sync: ON (Class $selectedClass · $selectedBoard)"
            else "🔔 बोर्ड सूचना सिंक: चालू (कक्षा $selectedClass · $selectedBoard)"
        } else {
            if (isEn) "🔕 Notice sync: Classes 9–12 & exam tracks"
            else "🔕 सूचना सिंक: कक्षा 9–12 व परीक्षा ट्रैक हेतु"
        }
        binding.tvAutofetchStatus.setTextColor(if (eligible) palette.accentColor else palette.secondaryInk)
        binding.tvAutofetchStatus.background = GradientDrawable().apply {
            cornerRadius = 9 * dp
            setColor(palette.inputBg)
            setStroke(
                (1 * dp).roundToInt().coerceAtLeast(1),
                if (eligible) palette.accentColor else palette.borderColor
            )
        }
    }
}
