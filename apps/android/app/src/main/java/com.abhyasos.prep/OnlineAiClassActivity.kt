package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.abhyasos.prep.databinding.ActivityOnlineAiClassBinding
import com.abhyasos.prep.theme.NativeThemePalette
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlin.math.roundToInt

/**
 * Interactive "AI Online Class" powered by the student's OpenCode BYO API Key
 * (with seamless fallback to On-Device / Rule-Based Offline AI when offline),
 * grounded directly in the selected class's NCERT/BSEB chapter syllabus.
 */
class OnlineAiClassActivity : AppCompatActivity() {

    private data class UiMessage(
        val id: String,
        val role: String, // "user" | "assistant"
        val text: String,
        val engineTag: String
    )

    private lateinit var binding: ActivityOnlineAiClassBinding
    private lateinit var palette: NativeThemePalette
    private lateinit var repository: NotesRepository

    private var subjects: List<SubjectSummaryModel> = emptyList()
    private var selectedSubject: SubjectSummaryModel? = null
    private var selectedChapterId: Int = 1
    private var loadedChapter: ChapterModel? = null

    private val chatMessages = ArrayList<UiMessage>()
    private val modeButtons = ArrayList<MaterialButton>()
    private var isSending = false

    override fun onCreate(savedInstanceState: Bundle?) {
        AppPreferences.applyNightMode(AppPreferences.getThemeMode(this))
        super.onCreate(savedInstanceState)
        SystemBarInsets.enableEdgeToEdgeForTheme(this)
        CrashLog.install(this)

        binding = ActivityOnlineAiClassBinding.inflate(layoutInflater)
        setContentView(binding.root)

        SystemBarInsets.apply(
            window = window,
            root = binding.onlineAiClassRoot,
            header = binding.onlineAiClassTopBar,
            bottomInsetView = binding.onlineClassComposerBar,
            applyImeToBottomView = true
        )

        repository = NotesRepository(this)
        palette = NativeThemePaletteResolver.resolve(this)

        binding.btnOnlineClassBack.setOnClickListener { finish() }
        binding.btnOnlineClassClear.setOnClickListener { clearSession() }
        binding.btnOnlineClassApiKey.setOnClickListener { openApiKeySetup() }
        binding.btnSetupBannerAction.setOnClickListener { openApiKeySetup() }
        binding.btnClassPickSubject.setOnClickListener { showSubjectPicker() }
        binding.btnClassPickChapter.setOnClickListener { showChapterPicker() }
        binding.btnOnlineClassSend.setOnClickListener {
            val txt = binding.etOnlineClassPrompt.text?.toString().orEmpty().trim()
            if (txt.isNotEmpty()) {
                binding.etOnlineClassPrompt.setText("")
                sendUserQuery(txt)
            }
        }

        setupModeChips()
        loadInitialSubjectsAndChapter()
        applyThemeAndLocalization()
        seedWelcomeMessage()
    }

    override fun onResume() {
        super.onResume()
        palette = NativeThemePaletteResolver.resolve(this)
        applyThemeAndLocalization()
    }

    override fun onDestroy() {
        OfflineTtsManager.stop()
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        palette = NativeThemePaletteResolver.resolve(this)
        applyThemeAndLocalization()
    }

    private fun isEnglishUi(): Boolean = true

    private fun openApiKeySetup() {
        showOpenCodeConfigSheet(this) {
            applyThemeAndLocalization()
        }
    }

    private fun loadInitialSubjectsAndChapter() {
        val scope = OfflineClassContentManager.resolveSelectedClassScope(this)
        subjects = scope.activeSubjects.ifEmpty { scope.allClassSubjects }
        val defaultSid = AppPreferences.getDefaultSubjectId(this)
        selectedSubject = subjects.firstOrNull { it.id == defaultSid } ?: subjects.firstOrNull()
        selectedChapterId = selectedSubject?.chapterSummaries?.firstOrNull()?.id ?: 1
        refreshSubjectChapterLabels()
        loadActiveChapterContextAsync()
    }

    private fun loadActiveChapterContextAsync() {
        val sub = selectedSubject ?: return
        val chId = selectedChapterId
        lifecycleScope.launch {
            val full = withContext(Dispatchers.IO) {
                runCatching { repository.getSubjectFull(sub.id, setOf(chId)) }.getOrNull()
            }
            if (!isFinishing && !isDestroyed) {
                loadedChapter = full?.chapters?.firstOrNull()
            }
        }
    }

    private fun showSubjectPicker() {
        if (subjects.isEmpty()) return
        val isEn = isEnglishUi()
        val labels = subjects.map { if (isEn) it.nameEnglish else it.nameHindi }.toTypedArray()
        val curIdx = subjects.indexOfFirst { it.id == selectedSubject?.id }.coerceAtLeast(0)
        MaterialAlertDialogBuilder(this)
            .setTitle(if (isEn) "Select Subject" else "विषय चुनें")
            .setSingleChoiceItems(labels, curIdx) { dialog, which ->
                selectedSubject = subjects[which]
                selectedChapterId = selectedSubject?.chapterSummaries?.firstOrNull()?.id ?: 1
                loadedChapter = null
                refreshSubjectChapterLabels()
                loadActiveChapterContextAsync()
                dialog.dismiss()
            }
            .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
            .show()
    }

    private fun showChapterPicker() {
        val chapters = selectedSubject?.chapterSummaries ?: return
        if (chapters.isEmpty()) return
        val isEn = isEnglishUi()
        val labels = chapters.map { ch ->
            val t = if (isEn) ch.titleEnglish.ifBlank { ch.titleHindi } else ch.titleHindi.ifBlank { ch.titleEnglish }
            "Ch ${ch.id}: $t"
        }.toTypedArray()
        val curIdx = chapters.indexOfFirst { it.id == selectedChapterId }.coerceAtLeast(0)
        MaterialAlertDialogBuilder(this)
            .setTitle(if (isEn) "Select Chapter" else "अध्याय चुनें")
            .setSingleChoiceItems(labels, curIdx) { dialog, which ->
                selectedChapterId = chapters[which].id
                loadedChapter = null
                refreshSubjectChapterLabels()
                loadActiveChapterContextAsync()
                dialog.dismiss()
            }
            .setNegativeButton(if (isEn) "Cancel" else "रद्द करें", null)
            .show()
    }

    @SuppressLint("SetTextI18n")
    private fun refreshSubjectChapterLabels() {
        val isEn = isEnglishUi()
        val sub = selectedSubject
        binding.btnClassPickSubject.text = if (sub != null) {
            "${if (isEn) sub.nameEnglish else sub.nameHindi} ▾"
        } else {
            if (isEn) "Subject ▾" else "विषय ▾"
        }
        val chSum = sub?.chapterSummaries?.firstOrNull { it.id == selectedChapterId }
        binding.btnClassPickChapter.text = if (chSum != null) {
            val title = if (isEn) chSum.titleEnglish.ifBlank { chSum.titleHindi } else chSum.titleHindi.ifBlank { chSum.titleEnglish }
            "Ch ${chSum.id}: $title ▾"
        } else {
            if (isEn) "Chapter ▾" else "अध्याय ▾"
        }
    }

    private fun setupModeChips() {
        binding.onlineClassChipsRow.removeAllViews()
        modeButtons.clear()
        val isEn = isEnglishUi()
        val dp = resources.displayMetrics.density
        val modes = listOf(
            "teach" to (if (isEn) "📖 Teach Chapter" else "📖 अध्याय पढ़ाएँ"),
            "analogy" to (if (isEn) "💡 Real-Life Analogy" else "💡 आसान उदाहरण"),
            "board_ans" to (if (isEn) "✍️ 2M / 5M Answer" else "✍️ 2M / 5M उत्तर"),
            "quiz" to (if (isEn) "❓ Interactive Quiz" else "❓ लाइव क्विज़"),
            "recap" to (if (isEn) "⚡ 60s Recap" else "⚡ त्वरित रिवीज़न")
        )
        modes.forEach { (modeKey, label) ->
            val btn = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = label
                contentDescription = label
                isAllCaps = false
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                cornerRadius = (18 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                minHeight = (36 * dp).roundToInt()
                setPadding((12 * dp).roundToInt(), 0, (12 * dp).roundToInt(), 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    (36 * dp).roundToInt()
                ).apply { marginEnd = (7 * dp).roundToInt() }
                setOnClickListener { triggerClassModePrompt(modeKey) }
            }
            modeButtons.add(btn)
            binding.onlineClassChipsRow.addView(btn)
        }
    }

    private fun triggerClassModePrompt(modeKey: String) {
        val isEn = isEnglishUi()
        val sub = selectedSubject
        val chSum = sub?.chapterSummaries?.firstOrNull { it.id == selectedChapterId }
        val chName = if (chSum != null) {
            "Ch ${chSum.id}: " + if (isEn) chSum.titleEnglish.ifBlank { chSum.titleHindi } else chSum.titleHindi.ifBlank { chSum.titleEnglish }
        } else {
            if (isEn) "this chapter" else "यह अध्याय"
        }
        val prompt = when (modeKey) {
            "teach" -> if (isEn) "Teach me $chName from basics like a friendly live classroom teacher, with key formulas & concepts." else "एक अच्छे शिक्षक की तरह $chName को शुरू से बिल्कुल आसान भाषा में पढ़ाएँ, मुख्य सूत्र व सिद्धांत सहित।"
            "analogy" -> if (isEn) "Explain the core concepts of $chName using simple everyday real-life examples." else "$chName के मुख्य सिद्धांतों को रोज़मर्रा के आसान उदाहरणों से समझाएँ।"
            "board_ans" -> if (isEn) "Give 1 high-yield 2-mark and 1 full 5-mark board exam answer from $chName with marking tips." else "$chName से 1 महत्वपूर्ण 2-अंक और 1 पूरा 5-अंक बोर्ड उत्तर लिखें व अंक लाने की टिप्स दें।"
            "quiz" -> if (isEn) "Ask me 1 conceptual board-level MCQ from $chName and wait for my answer before revealing the solution." else "$chName से मुझसे 1 महत्वपूर्ण प्रश्न/MCQ पूछें और मेरे जवाब देने का इंतज़ार करें।"
            else -> if (isEn) "Give a crisp 60-second bullet revision sheet of $chName (formulas, units, VVI facts)." else "$chName का 60-सेकंड का त्वरित रिवीज़न (मुख्य सूत्र, मात्रक और VVI तथ्य) दें।"
        }
        sendUserQuery(prompt)
    }

    private fun buildChapterContextBlock(): String {
        val sub = selectedSubject
        val ch = loadedChapter
        val chSum = sub?.chapterSummaries?.firstOrNull { it.id == selectedChapterId }
        val cls = AppPreferences.getClassLevel(this)
        val brd = AppPreferences.getStudentBoard(this)
        val isEn = isEnglishUi()
        return buildString {
            append("Student Class: Class $cls ($brd), Medium: ${if (isEn) "English" else "Hindi / Hinglish"}\n")
            if (sub != null) {
                append("Subject: ${sub.nameEnglish} (${sub.nameHindi})\n")
            }
            if (chSum != null) {
                append("Chapter ${chSum.id}: ${chSum.titleEnglish} / ${chSum.titleHindi}\n")
            }
            if (ch != null) {
                val overview = (if (isEn) ch.overviewEn.ifBlank { ch.overview } else ch.overview.ifBlank { ch.overviewEn }).trim()
                if (overview.isNotBlank()) {
                    append("Chapter Overview: ").append(overview.take(650)).append('\n')
                }
                val facts = (if (isEn) ch.importantFactsEn.ifEmpty { ch.importantFacts } else ch.importantFacts.ifEmpty { ch.importantFactsEn }).take(6)
                if (facts.isNotEmpty()) {
                    append("Key NCERT Facts:\n")
                    facts.forEach { append("- ").append(it.take(160)).append('\n') }
                }
                val defs = ch.definitions.take(4)
                if (defs.isNotEmpty()) {
                    append("Key Definitions:\n")
                    defs.forEach { append("- ${it.term}: ${it.definition.take(140)}\n") }
                }
            }
        }
    }

    private fun sendUserQuery(userText: String) {
        if (isSending) {
            Toast.makeText(this, "Please wait for the AI teacher to finish...", Toast.LENGTH_SHORT).show()
            return
        }
        isSending = true
        binding.btnOnlineClassSend.isEnabled = false
        OfflineTtsManager.stop()

        chatMessages.add(UiMessage("u_${System.currentTimeMillis()}", "user", userText, ""))
        renderChatMessages(showTyping = true)

        val historySnapshot = chatMessages.filter { it.role == "user" || it.role == "assistant" }
            .takeLast(12)
            .map { OpenCodeChatMessage(it.role, it.text) }

        val isEn = isEnglishUi()
        val sysPrompt = buildString {
            append("You are an interactive, warm, expert Class teacher for AbhyasOS.\n")
            append(buildChapterContextBlock())
            if (isEn) {
                append("\nRespond in clear, simple English suited for school/competitive exams. Use structured headings/bullets and highlight board exam tips.")
            } else {
                append("\nबिल्कुल आसान, स्पष्ट हिंदी / Hinglish (Aasan Bhasha) में पढ़ाएँ ताकि छात्र तुरंत समझ सके। मुख्य सूत्र, उदाहरण व बोर्ड टिप्स ज़रूर शामिल करें।")
            }
        }

        lifecycleScope.launch {
            val openCfg = OpenCodeAiClient.getConfig(this@OnlineAiClassActivity)
            val replyPair: Pair<String, String> = if (OpenCodeAiClient.shouldUseOnlineNow(this@OnlineAiClassActivity)) {
                val remoteRes = withContext(Dispatchers.IO) {
                    OpenCodeAiClient.chatCompletion(
                        context = this@OnlineAiClassActivity,
                        messages = historySnapshot,
                        systemPrompt = sysPrompt,
                        temperature = 0.4,
                        maxTokens = 1400
                    )
                }
                remoteRes.fold(
                    onSuccess = { reply ->
                        reply.text to "🌐 OpenCode · ${reply.model} (${reply.latencyMs}ms)"
                    },
                    onFailure = { err ->
                        val fallback = OfflineAiTutorEngine.explainInAasanBhasha(
                            this@OnlineAiClassActivity,
                            userText,
                            AppPreferences.getStudyMedium(this@OnlineAiClassActivity)
                        )
                        val note = if (isEn) {
                            "⚠️ OpenCode unreachable (${err.message ?: "network error"}) — Offline fallback:\n\n"
                        } else {
                            "⚠️ OpenCode उपलब्ध नहीं (${err.message ?: "नेटवर्क त्रुटि"}) — ऑफ़लाइन उत्तर:\n\n"
                        }
                        (note + fallback) to "⚡ Offline Fallback"
                    }
                )
            } else {
                val fallback = OfflineAiTutorEngine.explainInAasanBhasha(
                    this@OnlineAiClassActivity,
                    userText,
                    AppPreferences.getStudyMedium(this@OnlineAiClassActivity)
                )
                val tag = if (openCfg.isReady) "⚡ Offline Fallback" else "⚡ Offline Tutor (0 MB)"
                fallback to tag
            }

            if (!isFinishing && !isDestroyed) {
                chatMessages.add(
                    UiMessage(
                        id = "a_${System.currentTimeMillis()}",
                        role = "assistant",
                        text = replyPair.first,
                        engineTag = replyPair.second
                    )
                )
                isSending = false
                binding.btnOnlineClassSend.isEnabled = true
                renderChatMessages(showTyping = false)
            }
        }
    }

    private fun seedWelcomeMessage() {
        if (chatMessages.isNotEmpty()) return
        val isEn = isEnglishUi()
        val openCfg = OpenCodeAiClient.getConfig(this)
        val subName = selectedSubject?.let { if (isEn) it.nameEnglish else it.nameHindi } ?: "your syllabus"
        val welcome = if (isEn) {
            "Welcome to **AI Online Class**! Select your Subject & Chapter above, tap **📖 Teach Chapter** or **❓ Interactive Quiz**, or type any question below.\n\n" +
                if (openCfg.isReady) "Connected model: **${openCfg.model}**" else "Tip: Tap 🔑 in the top bar to add your OpenCode / OpenRouter / Gemini API key for full online AI classes."
        } else {
            "**AI ऑनलाइन क्लास** में आपका स्वागत है! ऊपर से अपना विषय व अध्याय चुनें, **📖 अध्याय पढ़ाएँ** या **❓ लाइव क्विज़** दबाएँ, या नीचे अपना कोई भी डाउट पूछें।\n\n" +
                if (openCfg.isReady) "सक्रिय मॉडल: **${openCfg.model}**" else "टिप: फुल ऑनलाइन AI क्लास के लिए ऊपर 🔑 दबाकर अपनी OpenCode / OpenRouter / Gemini API Key डालें।"
        }
        chatMessages.add(
            UiMessage(
                id = "welcome",
                role = "assistant",
                text = welcome,
                engineTag = if (openCfg.isReady) "🌐 OpenCode Ready" else "⚡ Offline Tutor Ready"
            )
        )
        renderChatMessages(showTyping = false)
        val _unused = subName
    }

    private fun clearSession() {
        OfflineTtsManager.stop()
        chatMessages.clear()
        seedWelcomeMessage()
    }

    @SuppressLint("SetTextI18n")
    private fun renderChatMessages(showTyping: Boolean) {
        val container = binding.onlineClassChatContainer
        container.removeAllViews()
        val dp = resources.displayMetrics.density
        val isEn = isEnglishUi()

        for (msg in chatMessages) {
            val isUser = msg.role == "user"
            // Urdu assistant responses render right-to-left; chrome (top bar, chips) stays LTR/English.
            val isUrduMsg = Regex("[\\u0600-\\u06FF]").containsMatchIn(msg.text)
            val msgDir = if (isUrduMsg) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = if (isUser) Gravity.END else Gravity.START
                layoutDirection = msgDir
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (10 * dp).roundToInt() }
            }

            val bubble = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding((12 * dp).roundToInt(), (10 * dp).roundToInt(), (12 * dp).roundToInt(), (10 * dp).roundToInt())
                background = GradientDrawable().apply {
                    cornerRadius = 14 * dp
                    setColor(if (isUser) palette.brandSolid else palette.panelBg)
                    if (!isUser) {
                        setStroke((1 * dp).roundToInt().coerceAtLeast(1), palette.borderColor)
                    }
                }
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    if (isUser) marginStart = (48 * dp).roundToInt()
                    else marginEnd = (24 * dp).roundToInt()
                }
            }

            if (!isUser && msg.engineTag.isNotBlank()) {
                bubble.addView(TextView(this).apply {
                    text = msg.engineTag
                    setTextColor(palette.accentColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTypeface(null, Typeface.BOLD)
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply { bottomMargin = (4 * dp).roundToInt() }
                })
            }

            val bodyTv = TextView(this).apply {
                text = msg.text
                layoutDirection = msgDir
                setTextColor(if (isUser) palette.onAccentInk else palette.primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setLineSpacing(2 * dp, 1.18f)
                setTextIsSelectable(true)
            }
            bubble.addView(bodyTv)

            if (!isUser) {
                val tools = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply { topMargin = (6 * dp).roundToInt() }
                }
                val btnListen = TextView(this).apply {
                    text = if (isEn) "🔊 Listen" else "🔊 सुनें"
                    contentDescription = getString(R.string.cd_listen)
                    setTextColor(palette.accentColor)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    setTypeface(null, Typeface.BOLD)
                    setPadding((8 * dp).roundToInt(), (4 * dp).roundToInt(), (8 * dp).roundToInt(), (4 * dp).roundToInt())
                    background = GradientDrawable().apply {
                        cornerRadius = 8 * dp
                        setColor(palette.inputBg)
                    }
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply { marginEnd = (8 * dp).roundToInt() }
                    setOnClickListener {
                        if (OfflineTtsManager.isSpeaking()) {
                            OfflineTtsManager.stop()
                        } else {
                            OfflineTtsManager.speak(
                                this@OnlineAiClassActivity,
                                msg.text,
                                "",
                                AppPreferences.getTtsSpeechRate(this@OnlineAiClassActivity)
                            ) {}
                        }
                    }
                }
                val btnCopy = TextView(this).apply {
                    text = if (isEn) "📋 Copy" else "📋 कॉपी"
                    contentDescription = getString(R.string.cd_copy)
                    setTextColor(palette.secondaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
                    setTypeface(null, Typeface.BOLD)
                    setPadding((8 * dp).roundToInt(), (4 * dp).roundToInt(), (8 * dp).roundToInt(), (4 * dp).roundToInt())
                    background = GradientDrawable().apply {
                        cornerRadius = 8 * dp
                        setColor(palette.inputBg)
                    }
                    setOnClickListener {
                        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                        cm?.setPrimaryClip(ClipData.newPlainText("AbhyasOS AI", msg.text))
                        Toast.makeText(
                            this@OnlineAiClassActivity,
                            if (isEn) "Copied" else "कॉपी किया गया",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
                tools.addView(btnListen)
                tools.addView(btnCopy)
                bubble.addView(tools)
            }

            row.addView(bubble)
            container.addView(row)
        }

        if (showTyping) {
            container.addView(TextView(this).apply {
                text = if (isEn) "⏳ AI Teacher is thinking..." else "⏳ AI शिक्षक उत्तर तैयार कर रहे हैं..."
                setTextColor(palette.secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setPadding((6 * dp).roundToInt(), (6 * dp).roundToInt(), 0, (6 * dp).roundToInt())
            })
        }

        binding.onlineClassChatScroll.post {
            binding.onlineClassChatScroll.fullScroll(View.FOCUS_DOWN)
        }
    }

    @SuppressLint("SetTextI18n")
    private fun applyThemeAndLocalization() {
        val isEn = isEnglishUi()
        val dp = resources.displayMetrics.density
        val isLightTopBar = NativeThemePaletteResolver.isLightColorInt(palette.topBarBg)
        val topBarInk = if (isLightTopBar) palette.primaryInk else Color.WHITE

        SystemBarInsets.applySystemBarColors(
            window = window,
            statusBarColor = palette.topBarBg,
            navigationBarColor = palette.panelBg,
            lightStatusBars = isLightTopBar,
            lightNavigationBars = !palette.isDark
        )

        binding.onlineAiClassRoot.setBackgroundColor(palette.surfaceBg)
        binding.onlineAiClassTopBar.setBackgroundColor(palette.topBarBg)
        binding.btnOnlineClassBack.setTextColor(topBarInk)
        binding.btnOnlineClassClear.setTextColor(topBarInk)
        binding.btnOnlineClassApiKey.setTextColor(topBarInk)
        binding.tvOnlineClassTitle.setTextColor(topBarInk)
        binding.tvOnlineClassEnginePill.setTextColor(topBarInk)
        binding.tvOnlineClassTitle.text = if (isEn) "🎓 AI Online Class" else "🎓 AI ऑनलाइन क्लास"

        val openCfg = OpenCodeAiClient.getConfig(this)
        binding.tvOnlineClassEnginePill.text = if (openCfg.isReady) {
            "🌐 OpenCode · ${openCfg.model}"
        } else {
            if (isEn) "⚡ Offline Mode · Tap 🔑 to add OpenCode API Key" else "⚡ ऑफ़लाइन मोड · API Key के लिए 🔑 दबाएँ"
        }

        binding.bannerOpenCodeSetup.visibility = if (openCfg.isReady) View.GONE else View.VISIBLE
        binding.bannerOpenCodeSetup.setBackgroundColor(palette.inputBg)
        binding.tvSetupBannerDesc.setTextColor(palette.primaryInk)
        binding.tvSetupBannerDesc.text = if (isEn) {
            "Add your OpenCode / OpenRouter / Gemini API key for full AI classes."
        } else {
            "ऑनलाइन AI क्लास के लिए अपनी OpenCode / OpenRouter / Gemini API Key डालें।"
        }
        binding.btnSetupBannerAction.text = if (isEn) "Setup Key" else "Key डालें"
        binding.btnSetupBannerAction.backgroundTintList = ColorStateList.valueOf(palette.brandSolid)
        binding.btnSetupBannerAction.setTextColor(palette.onAccentInk)

        binding.onlineClassContextBar.setBackgroundColor(palette.panelBg)
        binding.onlineClassDivider.setBackgroundColor(palette.borderColor)
        binding.onlineClassComposerDivider.setBackgroundColor(palette.borderColor)
        binding.onlineClassComposerBar.setBackgroundColor(palette.panelBg)

        listOf(binding.btnClassPickSubject, binding.btnClassPickChapter).forEach { btn ->
            btn.backgroundTintList = ColorStateList.valueOf(palette.inputBg)
            btn.setTextColor(palette.primaryInk)
            btn.strokeColor = ColorStateList.valueOf(palette.borderColor)
        }

        modeButtons.forEach { btn ->
            btn.backgroundTintList = ColorStateList.valueOf(palette.panelBg)
            btn.setTextColor(palette.primaryInk)
            btn.strokeColor = ColorStateList.valueOf(palette.borderColor)
        }

        binding.etOnlineClassPrompt.setTextColor(palette.primaryInk)
        binding.etOnlineClassPrompt.setHintTextColor(palette.secondaryInk)
        binding.etOnlineClassPrompt.hint = if (isEn) {
            "Ask any doubt, numerical, or reply to quiz..."
        } else {
            "कोई भी डाउट पूछें या प्रश्न का उत्तर लिखें..."
        }
        binding.etOnlineClassPrompt.background = GradientDrawable().apply {
            cornerRadius = 12 * dp
            setColor(palette.inputBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), palette.borderColor)
        }

        binding.btnOnlineClassSend.backgroundTintList = ColorStateList.valueOf(palette.brandSolid)
        binding.btnOnlineClassSend.setTextColor(palette.onAccentInk)

        refreshSubjectChapterLabels()
        if (chatMessages.isNotEmpty()) {
            renderChatMessages(showTyping = false)
        }
    }
}
