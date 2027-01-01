package com.abhyasos.prep

import android.annotation.SuppressLint
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.Editable
import android.text.TextUtils
import android.text.TextWatcher
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.text.HtmlCompat
import com.abhyasos.prep.theme.NativeThemePalette
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.Executors
import kotlin.math.roundToInt

/**
 * Native screen showcasing all v2 competitive, entrance, and additional board exams
 * fetched from `/api/exams`, `/api/exams/{examId}`, and `/api/exams/{examId}/chapter`
 * through [NotesRepository] (7-day disk cache + stale-offline fallback).
 *
 * Pure programmatic Android Views following AbhyasOS palette and inset conventions,
 * requiring zero extra Gradle dependencies.
 */
class CompetitiveExamsActivity : AppCompatActivity() {

    private enum class ExamFilter(val labelEn: String, val labelHi: String) {
        ALL("All", "सभी"),
        UNDER10("Under-10", "अंडर-10"),
        SAINIK_RMS_JNVST("Sainik/RMS/JNVST", "सैनिक/RMS/JNVST"),
        MADARSA("Madarsa", "मदरसा"),
        ICSE_ISC("ICSE/ISC", "ICSE/ISC"),
        AMU_JMI_NTSE("AMU/JMI/NTSE", "AMU/JMI/NTSE")
    }

    private enum class DetailSection(val apiSection: String, val labelEn: String, val labelHi: String) {
        NOTES("notes", "Notes", "नोट्स"),
        PYQS("pyqSets", "PYQs", "PYQs"),
        TESTS("testSets", "Tests", "टेस्ट"),
        REVISION("revisionSheets", "Revision", "रिवीजन")
    }

    private data class ExamSummaryItem(
        val examId: String,
        val title: String,
        val titleHi: String,
        val tier: String,
        val targetClasses: List<Int>,
        val subjectCount: Int,
        val totalMarks: Int,
        val durationMinutes: Int,
        val examDate: String,
        val daysRemaining: Int?,
        val notesCount: Int,
        val pyqSetsCount: Int,
        val testSetsCount: Int,
        val revisionSheetsCount: Int
    )

    private data class ChapterRef(
        val chapterId: Int,
        val titleHindi: String,
        val titleEnglish: String
    )

    private data class SubjectSummaryItem(
        val subjectId: String,
        val chapterCount: Int,
        val chapters: List<ChapterRef>,
        val pyqMcqCount: Int,
        val testMcqCount: Int,
        val revisionSheetCount: Int
    )

    private data class ExamDetailState(
        val examId: String,
        val title: String,
        val titleHi: String,
        val description: String,
        val descriptionHi: String,
        val tier: String,
        val targetClasses: List<Int>,
        val totalMarks: Int,
        val durationMinutes: Int,
        val examDate: String,
        val daysRemaining: Int?,
        val subjectSummaries: List<SubjectSummaryItem>
    )

    private lateinit var repository: NotesRepository
    private lateinit var pal: NativeThemePalette
    private var isEn: Boolean = false
    private val dp: Float by lazy { resources.displayMetrics.density }
    private val executor = Executors.newSingleThreadExecutor()

    private lateinit var rootLayout: LinearLayout
    private lateinit var headerTitleView: TextView
    private lateinit var headerSubtitleView: TextView
    private lateinit var bannerView: TextView
    private lateinit var listControlsContainer: LinearLayout
    private lateinit var searchInput: EditText
    private lateinit var filterChipRow: LinearLayout
    private lateinit var contentScroll: ScrollView
    private lateinit var contentContainer: LinearLayout

    private var allExams: List<ExamSummaryItem> = emptyList()
    private var activeFilter: ExamFilter = ExamFilter.ALL
    private var searchQuery: String = ""
    private var isShowingStaleBanner: Boolean = false

    private var selectedExamId: String? = null
    private var selectedExamDetail: ExamDetailState? = null
    private var selectedSubjectId: String = ""
    private var activeSection: DetailSection = DetailSection.NOTES
    private val sectionPayloadCache = mutableMapOf<String, JSONArray>()
    private var openChapterDialog: AlertDialog? = null

    private var requestToken: Int = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        AppPreferences.applyNightMode(AppPreferences.getThemeMode(this))
        super.onCreate(savedInstanceState)
        SystemBarInsets.enableEdgeToEdgeForTheme(this)

        repository = NotesRepository(this)
        pal = NativeThemePaletteResolver.resolve(this)
        isEn = true

        buildLayout()
        registerBackHandler()
        loadExamsList()
    }

    override fun onDestroy() {
        openChapterDialog?.takeIf { it.isShowing }?.dismiss()
        openChapterDialog = null
        executor.shutdownNow()
        super.onDestroy()
    }

    private fun registerBackHandler() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (selectedExamId != null) {
                    returnToExamList()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    private fun dpInt(value: Float): Int = (value * dp).roundToInt()

    private fun buildLayout() {
        rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(pal.surfaceBg)
        }

        // Header bar
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(pal.topBarBg)
            setPadding(dpInt(8f), dpInt(8f), dpInt(14f), dpInt(8f))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        val btnBack = TextView(this).apply {
            text = "←"
            contentDescription = if (isEn) "Back" else "वापस"
            setTextColor(pal.primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
            setTypeface(null, Typeface.BOLD)
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(dpInt(48f), dpInt(48f))
            setOnClickListener { onBackPressedDispatcher.onBackPressed() }
        }
        header.addView(btnBack)

        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginStart = dpInt(4f)
            }
        }
        headerTitleView = TextView(this).apply {
            text = if (isEn) "All Exams & Entrances" else "सभी परीक्षाएँ और प्रवेश"
            setTextColor(pal.primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            setTypeface(null, Typeface.BOLD)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }
        headerSubtitleView = TextView(this).apply {
            text = if (isEn) "Competitive, Entrance & Board Exams" else "प्रतियोगी, प्रवेश व बोर्ड परीक्षाएँ"
            setTextColor(pal.secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }
        titleCol.addView(headerTitleView)
        titleCol.addView(headerSubtitleView)
        header.addView(titleCol)
        rootLayout.addView(header)

        // Subtle divider
        rootLayout.addView(View(this).apply {
            setBackgroundColor(pal.borderColor)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dpInt(1f).coerceAtLeast(1)
            )
        })

        // Offline / stale cache banner
        bannerView = TextView(this).apply {
            visibility = View.GONE
            text = if (isEn) {
                "Offline mode — showing saved copy. Pull/retry when online for updates."
            } else {
                "ऑफ़लाइन मोड — सहेजी गई प्रति दिख रही है। अपडेट के लिए ऑनलाइन होने पर पुनः प्रयास करें।"
            }
            setTextColor(Color.parseColor("#92400E"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setBackgroundColor(Color.parseColor("#FEF3C7"))
            setPadding(dpInt(14f), dpInt(8f), dpInt(14f), dpInt(8f))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }
        rootLayout.addView(bannerView)

        // Search + filter chip strip (visible in list mode)
        listControlsContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(pal.surfaceBg)
            setPadding(dpInt(14f), dpInt(10f), dpInt(14f), dpInt(6f))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        searchInput = EditText(this).apply {
            hint = if (isEn) "Search exam (e.g. Sainik, JNVST, Madarsa)..." else "परीक्षा खोजें (जैसे सैनिक, JNVST, मदरसा)..."
            setHintTextColor(pal.secondaryInk)
            setTextColor(pal.primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            isSingleLine = true
            setPadding(dpInt(14f), dpInt(10f), dpInt(14f), dpInt(10f))
            background = GradientDrawable().apply {
                cornerRadius = 12f * dp
                setColor(pal.inputBg)
                setStroke(dpInt(1f).coerceAtLeast(1), pal.borderColor)
            }
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
                override fun afterTextChanged(s: Editable?) {
                    searchQuery = s?.toString().orEmpty().trim()
                    if (selectedExamId == null && allExams.isNotEmpty()) {
                        renderExamList()
                    }
                }
            })
        }
        listControlsContainer.addView(searchInput)

        val chipsScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dpInt(10f) }
        }
        filterChipRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        chipsScroll.addView(filterChipRow)
        listControlsContainer.addView(chipsScroll)
        rootLayout.addView(listControlsContainer)

        renderFilterChips()

        // Scrollable content area
        contentScroll = ScrollView(this).apply {
            isFillViewport = true
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        }
        contentContainer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dpInt(14f), dpInt(8f), dpInt(14f), dpInt(24f))
        }
        contentScroll.addView(contentContainer)
        rootLayout.addView(contentScroll)

        setContentView(rootLayout)
        SystemBarInsets.apply(
            window = window,
            root = rootLayout,
            header = header,
            bottomInsetView = contentContainer,
            applyImeToBottomView = true
        )
        SystemBarInsets.applySystemBarColors(
            window = window,
            statusBarColor = pal.topBarBg,
            navigationBarColor = pal.surfaceBg,
            lightStatusBars = NativeThemePaletteResolver.isLightColorInt(pal.topBarBg),
            lightNavigationBars = !pal.isDark
        )
    }

    private fun renderFilterChips() {
        filterChipRow.removeAllViews()
        ExamFilter.entries.forEach { filter ->
            val selected = filter == activeFilter
            filterChipRow.addView(makeChip(
                text = if (isEn) filter.labelEn else filter.labelHi,
                selected = selected
            ) {
                activeFilter = filter
                renderFilterChips()
                if (allExams.isNotEmpty()) {
                    renderExamList()
                }
            })
        }
    }

    private fun makeChip(text: String, selected: Boolean, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            this.text = text
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
            setTypeface(null, if (selected) Typeface.BOLD else Typeface.NORMAL)
            setTextColor(if (selected) pal.onAccentInk else pal.primaryInk)
            setPadding(dpInt(12f), dpInt(7f), dpInt(12f), dpInt(7f))
            background = GradientDrawable().apply {
                cornerRadius = 18f * dp
                setColor(if (selected) pal.accentColor else pal.panelBg)
                setStroke(
                    dpInt(1f).coerceAtLeast(1),
                    if (selected) pal.accentColor else pal.borderColor
                )
            }
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                marginEnd = dpInt(8f)
            }
            setOnClickListener { onClick() }
        }
    }

    private fun updateBanner(stale: Boolean) {
        isShowingStaleBanner = stale
        bannerView.visibility = if (stale) View.VISIBLE else View.GONE
    }

    private fun showLoading(message: String) {
        contentContainer.removeAllViews()
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dpInt(20f), dpInt(48f), dpInt(20f), dpInt(48f))
        }
        box.addView(ProgressBar(this).apply {
            isIndeterminate = true
        })
        box.addView(TextView(this).apply {
            text = message
            setTextColor(pal.secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dpInt(12f) }
        })
        contentContainer.addView(box)
    }

    private fun showError(message: String, onRetry: () -> Unit) {
        contentContainer.removeAllViews()
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dpInt(20f), dpInt(48f), dpInt(20f), dpInt(48f))
        }
        box.addView(TextView(this).apply {
            text = message
            setTextColor(pal.primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            gravity = Gravity.CENTER
        })
        val retryBtn = TextView(this).apply {
            text = if (isEn) "Retry" else "पुनः प्रयास करें"
            setTextColor(pal.onAccentInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTypeface(null, Typeface.BOLD)
            gravity = Gravity.CENTER
            setPadding(dpInt(24f), dpInt(10f), dpInt(24f), dpInt(10f))
            background = GradientDrawable().apply {
                cornerRadius = 10f * dp
                setColor(pal.accentColor)
            }
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dpInt(14f) }
            setOnClickListener { onRetry() }
        }
        box.addView(retryBtn)
        contentContainer.addView(box)
    }

    private fun loadExamsList() {
        val token = ++requestToken
        listControlsContainer.visibility = View.VISIBLE
        headerTitleView.text = if (isEn) "All Exams & Entrances" else "सभी परीक्षाएँ और प्रवेश"
        headerSubtitleView.text = if (isEn) "Loading exams..." else "परीक्षाएँ लोड हो रही हैं..."
        showLoading(if (isEn) "Loading exams & countdowns..." else "परीक्षाएँ व काउंटडाउन लोड हो रहे हैं...")

        executor.execute {
            val raw = runCatching { repository.fetchExamsIndex() }.getOrDefault("")
            val stale = repository.isApiCacheStale("api:exams:::")
            val parsed = parseExamsIndex(raw)

            runOnUiThread {
                if (isDestroyed || isFinishing || token != requestToken) return@runOnUiThread
                updateBanner(stale)
                if (parsed == null) {
                    headerSubtitleView.text = if (isEn) "Unable to load" else "लोड नहीं हो सका"
                    showError(
                        if (isEn) {
                            "Could not load exams right now. Check your internet connection and retry."
                        } else {
                            "अभी परीक्षाएँ लोड नहीं हो सकीं। इंटरनेट कनेक्शन जांचकर पुनः प्रयास करें।"
                        }
                    ) { loadExamsList() }
                    return@runOnUiThread
                }
                allExams = parsed
                renderExamList()
            }
        }
    }

    private fun parseExamsIndex(raw: String): List<ExamSummaryItem>? {
        if (raw.isBlank()) return null
        return runCatching {
            val root = JSONObject(raw)
            val arr = root.optJSONArray("exams") ?: return@runCatching null
            val list = mutableListOf<ExamSummaryItem>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val classesArr = obj.optJSONArray("targetClasses")
                val classes = mutableListOf<Int>()
                if (classesArr != null) {
                    for (j in 0 until classesArr.length()) {
                        classes.add(classesArr.optInt(j))
                    }
                }
                val counts = obj.optJSONObject("counts")
                val examDate = obj.optString("examDate", "")
                val serverDays = if (obj.has("daysRemaining") && !obj.isNull("daysRemaining")) {
                    obj.optInt("daysRemaining")
                } else {
                    computeDaysRemainingIst(examDate)
                }
                list.add(
                    ExamSummaryItem(
                        examId = obj.optString("examId"),
                        title = obj.optString("title"),
                        titleHi = obj.optString("titleHi"),
                        tier = obj.optString("tier"),
                        targetClasses = classes,
                        subjectCount = obj.optInt("subjectCount", counts?.optInt("subjects") ?: 0),
                        totalMarks = obj.optInt("totalMarks", 0),
                        durationMinutes = obj.optInt("durationMinutes", 0),
                        examDate = examDate,
                        daysRemaining = serverDays,
                        notesCount = counts?.optInt("notes") ?: 0,
                        pyqSetsCount = counts?.optInt("pyqSets") ?: 0,
                        testSetsCount = counts?.optInt("testSets") ?: 0,
                        revisionSheetsCount = counts?.optInt("revisionSheets") ?: 0
                    )
                )
            }
            list
        }.getOrNull()
    }

    private fun matchesFilter(item: ExamSummaryItem, filter: ExamFilter): Boolean {
        val id = item.examId.lowercase(Locale.US)
        return when (filter) {
            ExamFilter.ALL -> true
            ExamFilter.UNDER10 ->
                item.targetClasses.any { it < 10 } ||
                    id in setOf("jnvst", "olympiad", "kvs", "islamic", "emrs")
            ExamFilter.SAINIK_RMS_JNVST ->
                id.startsWith("sainik") || id.startsWith("rms") || id == "rimc" ||
                    id.startsWith("simutala") || id == "jnvst" || id == "emrs" || id == "kvs"
            ExamFilter.MADARSA ->
                id.startsWith("madarsa-") || id == "islamic"
            ExamFilter.ICSE_ISC ->
                id.startsWith("icse-") || id.startsWith("isc-")
            ExamFilter.AMU_JMI_NTSE ->
                id.startsWith("amu") || id.startsWith("jmi") || id == "ntse" || id == "olympiad"
        }
    }

    @SuppressLint("SetTextI18n")
    private fun renderExamList() {
        val q = searchQuery.lowercase(Locale.US)
        val filtered = allExams.filter { item ->
            matchesFilter(item, activeFilter) && (
                q.isEmpty() ||
                    item.examId.lowercase(Locale.US).contains(q) ||
                    item.title.lowercase(Locale.US).contains(q) ||
                    item.titleHi.lowercase(Locale.US).contains(q)
                )
        }

        headerSubtitleView.text = if (isEn) {
            "${filtered.size} of ${allExams.size} exams"
        } else {
            "${allExams.size} में से ${filtered.size} परीक्षाएँ"
        }

        contentContainer.removeAllViews()
        if (filtered.isEmpty()) {
            contentContainer.addView(TextView(this).apply {
                text = if (isEn) "No exams match this filter." else "इस फ़िल्टर से कोई परीक्षा नहीं मिली।"
                setTextColor(pal.secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                gravity = Gravity.CENTER
                setPadding(dpInt(16f), dpInt(48f), dpInt(16f), dpInt(48f))
            })
            return
        }

        filtered.forEach { item ->
            contentContainer.addView(buildExamCard(item))
        }
        contentScroll.scrollTo(0, 0)
    }

    @SuppressLint("SetTextI18n")
    private fun buildExamCard(item: ExamSummaryItem): LinearLayout {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dpInt(14f), dpInt(12f), dpInt(14f), dpInt(12f))
            background = GradientDrawable().apply {
                cornerRadius = 14f * dp
                setColor(pal.panelBg)
                setStroke(dpInt(1f).coerceAtLeast(1), pal.borderColor)
            }
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dpInt(10f) }
            isClickable = true
            isFocusable = true
            setOnClickListener { openExamDetail(item.examId) }
        }

        // Top badges row: tier badge + countdown pill
        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dpInt(6f) }
        }
        topRow.addView(makeTierBadge(item.tier))
        topRow.addView(View(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, 0, 1f)
        })
        makeCountdownPill(item.daysRemaining, item.examDate)?.let { topRow.addView(it) }
        card.addView(topRow)

        val primaryTitle = if (isEn) item.title.ifBlank { item.titleHi } else item.titleHi.ifBlank { item.title }
        val secondaryTitle = if (isEn) item.titleHi else item.title

        card.addView(TextView(this).apply {
            text = primaryTitle
            setTextColor(pal.primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTypeface(null, Typeface.BOLD)
        })
        if (secondaryTitle.isNotBlank() && secondaryTitle != primaryTitle) {
            card.addView(TextView(this).apply {
                text = secondaryTitle
                setTextColor(pal.secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                maxLines = 2
                ellipsize = TextUtils.TruncateAt.END
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = dpInt(2f) }
            })
        }

        val classesLabel = if (item.targetClasses.isEmpty()) {
            ""
        } else {
            val joined = item.targetClasses.joinToString(", ")
            if (isEn) "Class $joined" else "कक्षा $joined"
        }
        val subjectLabel = if (isEn) "${item.subjectCount} Subjects" else "${item.subjectCount} विषय"
        val metaParts = mutableListOf<String>()
        if (classesLabel.isNotBlank()) metaParts.add(classesLabel)
        metaParts.add(subjectLabel)
        if (item.notesCount > 0) {
            metaParts.add(if (isEn) "${item.notesCount} Notes" else "${item.notesCount} नोट्स")
        }
        if (item.totalMarks > 0) {
            metaParts.add(if (isEn) "${item.totalMarks} Marks" else "${item.totalMarks} अंक")
        }

        card.addView(TextView(this).apply {
            text = metaParts.joinToString(" · ")
            setTextColor(pal.secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dpInt(8f) }
        })

        return card
    }

    private fun makeTierBadge(tier: String): TextView {
        val norm = tier.lowercase(Locale.US)
        val (bgHex, fgHex, label) = when (norm) {
            "foundation" -> Triple(
                if (pal.isDark) "#14532d" else "#DCFCE7",
                if (pal.isDark) "#4ade80" else "#166534",
                if (isEn) "FOUNDATION" else "फ़ाउंडेशन"
            )
            "board" -> Triple(
                if (pal.isDark) "#312e81" else "#EDE9FE",
                if (pal.isDark) "#a5b4fc" else "#5B21B6",
                if (isEn) "BOARD" else "बोर्ड"
            )
            else -> Triple(
                if (pal.isDark) "#1e3a8a" else "#DBEAFE",
                if (pal.isDark) "#bfdbfe" else "#1E40AF",
                if (isEn) "COMPETITIVE" else "प्रतियोगी"
            )
        }
        return TextView(this).apply {
            text = label
            setTextColor(Color.parseColor(fgHex))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            setTypeface(null, Typeface.BOLD)
            setPadding(dpInt(8f), dpInt(3f), dpInt(8f), dpInt(3f))
            background = GradientDrawable().apply {
                cornerRadius = 8f * dp
                setColor(Color.parseColor(bgHex))
            }
        }
    }

    private fun makeCountdownPill(daysRemaining: Int?, examDate: String): TextView? {
        val effectiveDays = daysRemaining ?: computeDaysRemainingIst(examDate)
        val (text, bgHex, fgHex) = when {
            effectiveDays != null && effectiveDays > 0 -> Triple(
                if (isEn) "${effectiveDays}d left" else "$effectiveDays दिन शेष",
                if (effectiveDays <= 30) (if (pal.isDark) "#450a0a" else "#FEE2E2") else (if (pal.isDark) "#064e3b" else "#ECFDF5"),
                if (effectiveDays <= 30) (if (pal.isDark) "#fca5a5" else "#991B1B") else (if (pal.isDark) "#34d399" else "#065F46")
            )
            effectiveDays == 0 -> Triple(
                if (isEn) "Today!" else "आज परीक्षा!",
                if (pal.isDark) "#450a0a" else "#FEE2E2",
                if (pal.isDark) "#fca5a5" else "#991B1B"
            )
            examDate.isNotBlank() -> Triple(
                examDate,
                if (pal.isDark) "#1e293b" else "#F1F5F9",
                if (pal.isDark) "#cbd5e1" else "#334155"
            )
            else -> return null
        }
        return TextView(this).apply {
            this.text = "⏳ $text"
            setTextColor(Color.parseColor(fgHex))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
            setTypeface(null, Typeface.BOLD)
            setPadding(dpInt(8f), dpInt(3f), dpInt(8f), dpInt(3f))
            background = GradientDrawable().apply {
                cornerRadius = 10f * dp
                setColor(Color.parseColor(bgHex))
            }
        }
    }

    private fun computeDaysRemainingIst(examDate: String): Int? {
        val trimmed = examDate.trim()
        if (trimmed.length < 10) return null
        return runCatching {
            val tz = TimeZone.getTimeZone("Asia/Kolkata")
            val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
                timeZone = tz
                isLenient = false
            }
            val targetDate = sdf.parse(trimmed.substring(0, 10)) ?: return@runCatching null
            val today = Calendar.getInstance(tz).apply {
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            val target = Calendar.getInstance(tz).apply {
                time = targetDate
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            ((target.timeInMillis - today.timeInMillis) / (24L * 60L * 60L * 1000L)).toInt()
        }.getOrNull()
    }

    private fun returnToExamList() {
        requestToken++
        selectedExamId = null
        selectedExamDetail = null
        selectedSubjectId = ""
        activeSection = DetailSection.NOTES
        listControlsContainer.visibility = View.VISIBLE
        headerTitleView.text = if (isEn) "All Exams & Entrances" else "सभी परीक्षाएँ और प्रवेश"
        if (allExams.isNotEmpty()) {
            renderExamList()
        } else {
            loadExamsList()
        }
    }

    private fun openExamDetail(examId: String) {
        val token = ++requestToken
        selectedExamId = examId
        selectedExamDetail = null
        selectedSubjectId = ""
        activeSection = DetailSection.NOTES
        listControlsContainer.visibility = View.GONE
        headerTitleView.text = examId.uppercase(Locale.US)
        headerSubtitleView.text = if (isEn) "Loading exam details..." else "परीक्षा विवरण लोड हो रहा है..."
        showLoading(if (isEn) "Loading subjects & chapters..." else "विषय व अध्याय लोड हो रहे हैं...")

        executor.execute {
            val raw = runCatching { repository.fetchExamDetail(examId) }.getOrDefault("")
            val stale = repository.isApiCacheStale("api:exam:${examId.lowercase(Locale.US)}::")
            val detail = parseExamDetail(raw)

            runOnUiThread {
                if (isDestroyed || isFinishing || token != requestToken) return@runOnUiThread
                updateBanner(stale || isShowingStaleBanner)
                if (detail == null) {
                    showError(
                        if (isEn) "Could not load this exam's details." else "इस परीक्षा का विवरण लोड नहीं हो सका।"
                    ) { openExamDetail(examId) }
                    return@runOnUiThread
                }
                selectedExamDetail = detail
                selectedSubjectId = detail.subjectSummaries.firstOrNull()?.subjectId.orEmpty()
                renderExamDetail()
            }
        }
    }

    private fun parseExamDetail(raw: String): ExamDetailState? {
        if (raw.isBlank()) return null
        return runCatching {
            val root = JSONObject(raw)
            val exam = root.optJSONObject("exam") ?: return@runCatching null
            val classes = mutableListOf<Int>()
            exam.optJSONArray("targetClasses")?.let { arr ->
                for (i in 0 until arr.length()) classes.add(arr.optInt(i))
            }
            val summaries = mutableListOf<SubjectSummaryItem>()
            root.optJSONArray("subjectSummaries")?.let { arr ->
                for (i in 0 until arr.length()) {
                    val s = arr.optJSONObject(i) ?: continue
                    val chList = mutableListOf<ChapterRef>()
                    s.optJSONArray("chapters")?.let { chArr ->
                        for (j in 0 until chArr.length()) {
                            val ch = chArr.optJSONObject(j) ?: continue
                            chList.add(
                                ChapterRef(
                                    chapterId = ch.optInt("chapterId"),
                                    titleHindi = ch.optString("titleHindi"),
                                    titleEnglish = ch.optString("titleEnglish")
                                )
                            )
                        }
                    }
                    summaries.add(
                        SubjectSummaryItem(
                            subjectId = s.optString("subjectId"),
                            chapterCount = s.optInt("chapterCount", chList.size),
                            chapters = chList,
                            pyqMcqCount = s.optInt("pyqMcqCount", 0),
                            testMcqCount = s.optInt("testMcqCount", 0),
                            revisionSheetCount = s.optInt("revisionSheetCount", 0)
                        )
                    )
                }
            }
            val examDate = exam.optString("examDate", "")
            val days = if (exam.has("daysRemaining") && !exam.isNull("daysRemaining")) {
                exam.optInt("daysRemaining")
            } else {
                computeDaysRemainingIst(examDate)
            }
            ExamDetailState(
                examId = exam.optString("examId"),
                title = exam.optString("title"),
                titleHi = exam.optString("titleHi"),
                description = exam.optString("description"),
                descriptionHi = exam.optString("descriptionHi"),
                tier = exam.optString("tier"),
                targetClasses = classes,
                totalMarks = exam.optInt("totalMarks", 0),
                durationMinutes = exam.optInt("durationMinutes", 0),
                examDate = examDate,
                daysRemaining = days,
                subjectSummaries = summaries
            )
        }.getOrNull()
    }

    @SuppressLint("SetTextI18n")
    private fun renderExamDetail() {
        val detail = selectedExamDetail ?: return
        val displayTitle = if (isEn) detail.title.ifBlank { detail.titleHi } else detail.titleHi.ifBlank { detail.title }
        headerTitleView.text = displayTitle
        val meta = mutableListOf<String>()
        if (detail.targetClasses.isNotEmpty()) {
            meta.add(
                if (isEn) "Class ${detail.targetClasses.joinToString(", ")}"
                else "कक्षा ${detail.targetClasses.joinToString(", ")}"
            )
        }
        if (detail.totalMarks > 0) {
            meta.add(if (isEn) "${detail.totalMarks} marks" else "${detail.totalMarks} अंक")
        }
        if (detail.durationMinutes > 0) {
            meta.add(if (isEn) "${detail.durationMinutes} min" else "${detail.durationMinutes} मिनट")
        }
        headerSubtitleView.text = meta.joinToString(" · ")

        contentContainer.removeAllViews()

        // Summary card
        val summaryCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dpInt(14f), dpInt(12f), dpInt(14f), dpInt(12f))
            background = GradientDrawable().apply {
                cornerRadius = 14f * dp
                setColor(pal.panelBg)
                setStroke(dpInt(1f).coerceAtLeast(1), pal.borderColor)
            }
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dpInt(12f) }
        }
        val badgeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        badgeRow.addView(makeTierBadge(detail.tier))
        badgeRow.addView(View(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, 0, 1f)
        })
        makeCountdownPill(detail.daysRemaining, detail.examDate)?.let { badgeRow.addView(it) }
        summaryCard.addView(badgeRow)

        val desc = if (isEn) detail.description.ifBlank { detail.descriptionHi } else detail.descriptionHi.ifBlank { detail.description }
        if (desc.isNotBlank()) {
            summaryCard.addView(TextView(this).apply {
                text = desc
                setTextColor(pal.secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = dpInt(8f) }
            })
        }
        contentContainer.addView(summaryCard)

        // Subject chips
        if (detail.subjectSummaries.isNotEmpty()) {
            contentContainer.addView(TextView(this).apply {
                text = if (isEn) "SUBJECTS" else "विषय"
                setTextColor(pal.secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTypeface(null, Typeface.BOLD)
                letterSpacing = 0.08f
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dpInt(6f) }
            })

            val subScroll = HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dpInt(12f) }
            }
            val subRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            detail.subjectSummaries.forEach { s ->
                subRow.addView(makeChip(
                    text = formatSubjectLabel(s.subjectId),
                    selected = s.subjectId == selectedSubjectId
                ) {
                    if (selectedSubjectId != s.subjectId) {
                        selectedSubjectId = s.subjectId
                        renderExamDetail()
                    }
                })
            }
            subScroll.addView(subRow)
            contentContainer.addView(subScroll)
        }

        // 4 section tabs
        val tabRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dpInt(12f) }
        }
        DetailSection.entries.forEach { sec ->
            val selected = sec == activeSection
            val tab = TextView(this).apply {
                text = if (isEn) sec.labelEn else sec.labelHi
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
                setTypeface(null, if (selected) Typeface.BOLD else Typeface.NORMAL)
                setTextColor(if (selected) pal.onAccentInk else pal.primaryInk)
                setPadding(dpInt(6f), dpInt(9f), dpInt(6f), dpInt(9f))
                background = GradientDrawable().apply {
                    cornerRadius = 10f * dp
                    setColor(if (selected) pal.accentColor else pal.panelBg)
                    setStroke(
                        dpInt(1f).coerceAtLeast(1),
                        if (selected) pal.accentColor else pal.borderColor
                    )
                }
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                    if (sec != DetailSection.REVISION) marginEnd = dpInt(6f)
                }
                setOnClickListener {
                    if (activeSection != sec) {
                        activeSection = sec
                        renderExamDetail()
                    }
                }
            }
            tabRow.addView(tab)
        }
        contentContainer.addView(tabRow)

        val sectionBody = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }
        contentContainer.addView(sectionBody)

        val currentSubject = detail.subjectSummaries.firstOrNull { it.subjectId == selectedSubjectId }
        if (currentSubject == null) {
            sectionBody.addView(TextView(this).apply {
                text = if (isEn) "No subjects available for this exam yet." else "इस परीक्षा के लिए अभी विषय उपलब्ध नहीं हैं।"
                setTextColor(pal.secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            })
            return
        }

        if (activeSection == DetailSection.NOTES) {
            renderChaptersList(sectionBody, detail.examId, currentSubject)
        } else {
            loadAndRenderSection(sectionBody, detail.examId, currentSubject.subjectId, activeSection)
        }
    }

    private fun renderChaptersList(container: LinearLayout, examId: String, subject: SubjectSummaryItem) {
        if (subject.chapters.isEmpty()) {
            container.addView(TextView(this).apply {
                text = if (isEn) "No chapter notes available yet." else "अभी अध्याय नोट्स उपलब्ध नहीं हैं।"
                setTextColor(pal.secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setPadding(dpInt(8f), dpInt(20f), dpInt(8f), dpInt(20f))
            })
            return
        }
        subject.chapters.forEach { ch ->
            val title = if (isEn) ch.titleEnglish.ifBlank { ch.titleHindi } else ch.titleHindi.ifBlank { ch.titleEnglish }
            val subTitle = if (isEn) ch.titleHindi else ch.titleEnglish
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dpInt(14f), dpInt(12f), dpInt(14f), dpInt(12f))
                background = GradientDrawable().apply {
                    cornerRadius = 12f * dp
                    setColor(pal.panelBg)
                    setStroke(dpInt(1f).coerceAtLeast(1), pal.borderColor)
                }
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dpInt(8f) }
                isClickable = true
                isFocusable = true
                setOnClickListener { openChapterReader(examId, subject.subjectId, ch) }
            }
            card.addView(TextView(this).apply {
                text = ch.chapterId.toString()
                setTextColor(pal.accentColor)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTypeface(null, Typeface.BOLD)
                gravity = Gravity.CENTER
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(pal.inputBg)
                    setStroke(dpInt(1f).coerceAtLeast(1), pal.borderColor)
                }
                layoutParams = LinearLayout.LayoutParams(dpInt(34f), dpInt(34f)).apply {
                    marginEnd = dpInt(12f)
                }
            })
            val col = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
            col.addView(TextView(this).apply {
                text = title.ifBlank { "Chapter ${ch.chapterId}" }
                setTextColor(pal.primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                setTypeface(null, Typeface.BOLD)
            })
            if (subTitle.isNotBlank() && subTitle != title) {
                col.addView(TextView(this).apply {
                    text = subTitle
                    setTextColor(pal.secondaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
                })
            }
            card.addView(col)
            card.addView(TextView(this).apply {
                text = "›"
                setTextColor(pal.secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
                setPadding(dpInt(8f), 0, 0, 0)
            })
            container.addView(card)
        }
    }

    private fun openChapterReader(examId: String, subjectId: String, chapter: ChapterRef) {
        val token = requestToken
        val title = if (isEn) {
            chapter.titleEnglish.ifBlank { chapter.titleHindi }
        } else {
            chapter.titleHindi.ifBlank { chapter.titleEnglish }
        }
        val loadingDialog = MaterialAlertDialogBuilder(this)
            .setTitle(title.ifBlank { "Chapter ${chapter.chapterId}" })
            .setMessage(if (isEn) "Loading chapter notes..." else "अध्याय नोट्स लोड हो रहे हैं...")
            .setNegativeButton(if (isEn) "Close" else "बंद करें", null)
            .show()
        openChapterDialog = loadingDialog

        executor.execute {
            val raw = runCatching {
                repository.fetchExamChapter(examId, subjectId, chapter.chapterId)
            }.getOrDefault("")
            val stale = repository.isApiCacheStale(
                "api:exam_ch:${examId.lowercase(Locale.US)}:${subjectId.lowercase(Locale.US)}:${chapter.chapterId}"
            )
            val noteObj = runCatching { JSONObject(raw).optJSONObject("chapter") }.getOrNull()

            runOnUiThread {
                if (isDestroyed || isFinishing || token != requestToken) return@runOnUiThread
                loadingDialog.takeIf { it.isShowing }?.dismiss()
                if (stale) updateBanner(true)
                if (noteObj == null) {
                    openChapterDialog = MaterialAlertDialogBuilder(this)
                        .setTitle(title)
                        .setMessage(
                            if (isEn) "Unable to load this chapter right now." else "यह अध्याय अभी लोड नहीं हो सका।"
                        )
                        .setPositiveButton(if (isEn) "Retry" else "पुनः प्रयास करें") { _, _ ->
                            openChapterReader(examId, subjectId, chapter)
                        }
                        .setNegativeButton(if (isEn) "Close" else "बंद करें", null)
                        .show()
                    return@runOnUiThread
                }

                val bodyScroll = ScrollView(this)
                val bodyLayout = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    setPadding(dpInt(18f), dpInt(10f), dpInt(18f), dpInt(18f))
                }
                bodyScroll.addView(bodyLayout)

                val html = if (isEn) {
                    noteObj.optString("fullNotesHtmlEn").ifBlank { noteObj.optString("fullNotesHtml") }
                } else {
                    noteObj.optString("fullNotesHtml").ifBlank { noteObj.optString("fullNotesHtmlEn") }
                }
                if (html.isNotBlank()) {
                    bodyLayout.addView(TextView(this).apply {
                        text = HtmlCompat.fromHtml(html, HtmlCompat.FROM_HTML_MODE_COMPACT)
                        setTextColor(pal.primaryInk)
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                        setLineSpacing(dpInt(3f).toFloat(), 1.15f)
                        setTextIsSelectable(true)
                    })
                }

                val factsArr = if (isEn) {
                    noteObj.optJSONArray("importantFactsEn") ?: noteObj.optJSONArray("importantFacts")
                } else {
                    noteObj.optJSONArray("importantFacts") ?: noteObj.optJSONArray("importantFactsEn")
                }
                if (factsArr != null && factsArr.length() > 0) {
                    bodyLayout.addView(TextView(this).apply {
                        text = if (isEn) "Important Facts" else "महत्वपूर्ण तथ्य"
                        setTextColor(pal.accentColor)
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                        setTypeface(null, Typeface.BOLD)
                        layoutParams = LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.WRAP_CONTENT
                        ).apply { topMargin = dpInt(14f); bottomMargin = dpInt(6f) }
                    })
                    for (i in 0 until factsArr.length()) {
                        val fact = factsArr.optString(i).trim()
                        if (fact.isNotEmpty()) {
                            bodyLayout.addView(TextView(this).apply {
                                text = "• $fact"
                                setTextColor(pal.primaryInk)
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                                layoutParams = LinearLayout.LayoutParams(
                                    ViewGroup.LayoutParams.MATCH_PARENT,
                                    ViewGroup.LayoutParams.WRAP_CONTENT
                                ).apply { bottomMargin = dpInt(4f) }
                            })
                        }
                    }
                }

                openChapterDialog = MaterialAlertDialogBuilder(this)
                    .setTitle(title.ifBlank { "Chapter ${chapter.chapterId}" })
                    .setView(bodyScroll)
                    .setPositiveButton(if (isEn) "Close" else "बंद करें", null)
                    .show()
            }
        }
    }

    private fun loadAndRenderSection(
        container: LinearLayout,
        examId: String,
        subjectId: String,
        section: DetailSection
    ) {
        val cacheKey = "$examId:${section.apiSection}:$subjectId"
        sectionPayloadCache[cacheKey]?.let { cached ->
            renderSectionItems(container, section, cached)
            return
        }

        val token = requestToken
        container.removeAllViews()
        container.addView(ProgressBar(this).apply {
            isIndeterminate = true
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                gravity = Gravity.CENTER_HORIZONTAL
                topMargin = dpInt(24f)
                bottomMargin = dpInt(24f)
            }
        })

        executor.execute {
            val raw = runCatching {
                repository.fetchExamDetail(examId, section = section.apiSection, subject = subjectId)
            }.getOrDefault("")
            val stale = repository.isApiCacheStale(
                "api:exam:${examId.lowercase(Locale.US)}:${section.apiSection}:${subjectId.lowercase(Locale.US)}"
            )
            val items = runCatching { JSONObject(raw).optJSONArray("items") }.getOrNull()

            runOnUiThread {
                if (isDestroyed || isFinishing || token != requestToken) return@runOnUiThread
                if (selectedSubjectId != subjectId || activeSection != section) return@runOnUiThread
                if (stale) updateBanner(true)
                if (items == null) {
                    container.removeAllViews()
                    container.addView(TextView(this).apply {
                        text = if (isEn) "Could not load this section. Tap tab to retry." else "यह सेक्शन लोड नहीं हो सका। पुनः प्रयास करें।"
                        setTextColor(pal.secondaryInk)
                        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                        gravity = Gravity.CENTER
                        setPadding(dpInt(12f), dpInt(24f), dpInt(12f), dpInt(24f))
                    })
                    return@runOnUiThread
                }
                sectionPayloadCache[cacheKey] = items
                renderSectionItems(container, section, items)
            }
        }
    }

    private fun renderSectionItems(
        container: LinearLayout,
        section: DetailSection,
        items: JSONArray
    ) {
        container.removeAllViews()
        if (items.length() == 0) {
            container.addView(TextView(this).apply {
                text = if (isEn) "No items available for this subject yet." else "इस विषय के लिए अभी सामग्री उपलब्ध नहीं है।"
                setTextColor(pal.secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setPadding(dpInt(8f), dpInt(20f), dpInt(8f), dpInt(20f))
            })
            return
        }

        when (section) {
            DetailSection.PYQS, DetailSection.TESTS -> renderQuestionSets(container, items, isTest = section == DetailSection.TESTS)
            DetailSection.REVISION -> renderRevisionSheets(container, items)
            DetailSection.NOTES -> Unit
        }
    }

    @SuppressLint("SetTextI18n")
    private fun renderQuestionSets(container: LinearLayout, sets: JSONArray, isTest: Boolean) {
        for (i in 0 until sets.length()) {
            val setObj = sets.optJSONObject(i) ?: continue
            val setTitle = if (isEn) {
                setObj.optString("title").ifBlank { setObj.optString("titleHi") }
            } else {
                setObj.optString("titleHi").ifBlank { setObj.optString("title") }
            }
            val mcqs = setObj.optJSONArray("mcqs") ?: JSONArray()

            container.addView(TextView(this).apply {
                text = "$setTitle (${mcqs.length()})"
                setTextColor(pal.primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
                setTypeface(null, Typeface.BOLD)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = if (i == 0) 0 else dpInt(12f); bottomMargin = dpInt(8f) }
            })

            for (qIdx in 0 until mcqs.length()) {
                val q = mcqs.optJSONObject(qIdx) ?: continue
                container.addView(buildMcqCard(q, qIdx + 1, isTest))
            }
        }
    }

    @SuppressLint("SetTextI18n")
    private fun buildMcqCard(q: JSONObject, number: Int, interactiveChoice: Boolean): LinearLayout {
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dpInt(14f), dpInt(12f), dpInt(14f), dpInt(12f))
            background = GradientDrawable().apply {
                cornerRadius = 12f * dp
                setColor(pal.panelBg)
                setStroke(dpInt(1f).coerceAtLeast(1), pal.borderColor)
            }
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dpInt(10f) }
        }

        val year = q.optString("year").takeIf { it.isNotBlank() && it != "0" }
        val diff = q.optString("difficulty").takeIf { it.isNotBlank() }
        val metaParts = mutableListOf("Q$number")
        if (year != null) metaParts.add(year)
        if (diff != null) metaParts.add(diff.uppercase(Locale.US))
        card.addView(TextView(this).apply {
            text = metaParts.joinToString(" · ")
            setTextColor(pal.accentColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setTypeface(null, Typeface.BOLD)
        })

        val qText = if (isEn) {
            q.optString("questionEn").ifBlank { q.optString("question") }
        } else {
            q.optString("question").ifBlank { q.optString("questionEn") }
        }
        card.addView(TextView(this).apply {
            text = qText
            setTextColor(pal.primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.8f)
            setTypeface(null, Typeface.BOLD)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dpInt(4f); bottomMargin = dpInt(8f) }
        })

        val optionsArr = if (isEn) {
            q.optJSONArray("optionsEn")?.takeIf { it.length() > 0 } ?: q.optJSONArray("options")
        } else {
            q.optJSONArray("options")?.takeIf { it.length() > 0 } ?: q.optJSONArray("optionsEn")
        } ?: JSONArray()
        val correctIndex = q.optInt("correctIndex", 0)
        val explanation = if (isEn) {
            q.optString("explanationEn").ifBlank { q.optString("explanation") }
        } else {
            q.optString("explanation").ifBlank { q.optString("explanationEn") }
        }

        val optionViews = mutableListOf<TextView>()
        val explanationView = TextView(this).apply {
            visibility = View.GONE
            val answerLetter = ('A'.code + correctIndex.coerceIn(0, 25)).toChar()
            text = if (explanation.isNotBlank()) {
                if (isEn) "Answer: $answerLetter — $explanation" else "सही उत्तर: $answerLetter — $explanation"
            } else {
                if (isEn) "Answer: $answerLetter" else "सही उत्तर: $answerLetter"
            }
            setTextColor(Color.parseColor("#065F46"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
            setPadding(dpInt(10f), dpInt(8f), dpInt(10f), dpInt(8f))
            background = GradientDrawable().apply {
                cornerRadius = 8f * dp
                setColor(Color.parseColor("#ECFDF5"))
            }
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dpInt(8f) }
        }

        fun reveal(pickedIndex: Int?) {
            optionViews.forEachIndexed { idx, tv ->
                val isCorrect = idx == correctIndex
                val isWrongPick = pickedIndex != null && idx == pickedIndex && !isCorrect
                tv.background = GradientDrawable().apply {
                    cornerRadius = 8f * dp
                    setColor(
                        when {
                            isCorrect -> Color.parseColor("#DCFCE7")
                            isWrongPick -> Color.parseColor("#FEE2E2")
                            else -> pal.inputBg
                        }
                    )
                    setStroke(
                        dpInt(1f).coerceAtLeast(1),
                        when {
                            isCorrect -> Color.parseColor("#16A34A")
                            isWrongPick -> Color.parseColor("#DC2626")
                            else -> pal.borderColor
                        }
                    )
                }
                if (isCorrect) tv.setTextColor(Color.parseColor("#166534"))
                else if (isWrongPick) tv.setTextColor(Color.parseColor("#991B1B"))
            }
            explanationView.visibility = View.VISIBLE
        }

        for (optIdx in 0 until optionsArr.length()) {
            val letter = ('A'.code + optIdx).toChar()
            val tv = TextView(this).apply {
                text = "$letter. ${optionsArr.optString(optIdx)}"
                setTextColor(pal.primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setPadding(dpInt(10f), dpInt(8f), dpInt(10f), dpInt(8f))
                background = GradientDrawable().apply {
                    cornerRadius = 8f * dp
                    setColor(pal.inputBg)
                    setStroke(dpInt(1f).coerceAtLeast(1), pal.borderColor)
                }
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dpInt(5f) }
                if (interactiveChoice) {
                    setOnClickListener { reveal(optIdx) }
                }
            }
            optionViews.add(tv)
            card.addView(tv)
        }

        val btnReveal = TextView(this).apply {
            text = if (isEn) "Show Answer & Explanation" else "उत्तर और व्याख्या देखें"
            setTextColor(pal.accentColor)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
            setTypeface(null, Typeface.BOLD)
            setPadding(0, dpInt(6f), 0, dpInt(2f))
            setOnClickListener {
                if (explanationView.visibility == View.VISIBLE) {
                    explanationView.visibility = View.GONE
                } else {
                    reveal(null)
                }
            }
        }
        card.addView(btnReveal)
        card.addView(explanationView)

        return card
    }

    private fun renderRevisionSheets(container: LinearLayout, sheets: JSONArray) {
        for (i in 0 until sheets.length()) {
            val sheet = sheets.optJSONObject(i) ?: continue
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dpInt(14f), dpInt(12f), dpInt(14f), dpInt(12f))
                background = GradientDrawable().apply {
                    cornerRadius = 12f * dp
                    setColor(pal.panelBg)
                    setStroke(dpInt(1f).coerceAtLeast(1), pal.borderColor)
                }
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dpInt(10f) }
            }

            val title = if (isEn) {
                sheet.optString("title").ifBlank { sheet.optString("titleHi") }
            } else {
                sheet.optString("titleHi").ifBlank { sheet.optString("title") }
            }
            card.addView(TextView(this).apply {
                text = title
                setTextColor(pal.primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f)
                setTypeface(null, Typeface.BOLD)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = dpInt(8f) }
            })

            val points = if (isEn) {
                sheet.optJSONArray("pointsEn")?.takeIf { it.length() > 0 } ?: sheet.optJSONArray("points")
            } else {
                sheet.optJSONArray("points")?.takeIf { it.length() > 0 } ?: sheet.optJSONArray("pointsEn")
            }
            if (points != null && points.length() > 0) {
                card.addView(TextView(this).apply {
                    text = if (isEn) "Key Points" else "मुख्य बिंदु"
                    setTextColor(pal.accentColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    setTypeface(null, Typeface.BOLD)
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT
                    ).apply { bottomMargin = dpInt(4f) }
                })
                for (p in 0 until points.length()) {
                    val line = points.optString(p).trim()
                    if (line.isNotEmpty()) {
                        card.addView(TextView(this).apply {
                            text = "• $line"
                            setTextColor(pal.primaryInk)
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                            layoutParams = LinearLayout.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.WRAP_CONTENT
                            ).apply { bottomMargin = dpInt(4f) }
                        })
                    }
                }
            }

            val formulas = if (isEn) {
                sheet.optJSONArray("formulasEn")?.takeIf { it.length() > 0 } ?: sheet.optJSONArray("formulas")
            } else {
                sheet.optJSONArray("formulas")?.takeIf { it.length() > 0 } ?: sheet.optJSONArray("formulasEn")
            }
            if (formulas != null && formulas.length() > 0) {
                card.addView(TextView(this).apply {
                    text = if (isEn) "Formulas & Rules" else "सूत्र व नियम"
                    setTextColor(pal.accentColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                    setTypeface(null, Typeface.BOLD)
                    layoutParams = LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT
                    ).apply { topMargin = dpInt(10f); bottomMargin = dpInt(4f) }
                })
                for (f in 0 until formulas.length()) {
                    val line = formulas.optString(f).trim()
                    if (line.isNotEmpty()) {
                        card.addView(TextView(this).apply {
                            text = line
                            setTextColor(pal.primaryInk)
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.8f)
                            setPadding(dpInt(10f), dpInt(7f), dpInt(10f), dpInt(7f))
                            background = GradientDrawable().apply {
                                cornerRadius = 8f * dp
                                setColor(pal.inputBg)
                                setStroke(dpInt(1f).coerceAtLeast(1), pal.borderColor)
                            }
                            layoutParams = LinearLayout.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.WRAP_CONTENT
                            ).apply { bottomMargin = dpInt(5f) }
                        })
                    }
                }
            }

            container.addView(card)
        }
    }

    private fun formatSubjectLabel(subjectId: String): String {
        return subjectId.split("-", "_")
            .filter { it.isNotBlank() }
            .joinToString(" ") { part ->
                when (part.lowercase(Locale.US)) {
                    "gk" -> "GK"
                    "mat" -> "MAT"
                    "sat" -> "SAT"
                    else -> part.replaceFirstChar { ch ->
                        if (ch.isLowerCase()) ch.titlecase(Locale.US) else ch.toString()
                    }
                }
            }
            .ifBlank { subjectId }
    }
}
