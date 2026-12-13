package com.bseb.revisionnotes

import android.accessibilityservice.AccessibilityService
import android.content.ComponentName
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.text.InputType
import android.text.TextUtils
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

/**
 * BSEB Focus Shield Accessibility Service:
 * 1) Blocks Instagram Reels & YouTube Shorts via instant GLOBAL_ACTION_BACK.
 * 2) Smart On-Screen YouTube Entertainment / Non-Study Blocker:
 *    - Inspects active YouTube player title, channel, hashtags & description nodes.
 *    - Always ALLOWS educational/study videos (NCERT, BSEB, Class 12, Physics, Chemistry,
 *      Biology, Maths, Lectures, One Shot, PW, Unacademy, Khan Academy, NEET/JEE, PYQs).
 *    - Immediately locks Entertainment / Gaming / Vlogs / Music / Comedy / Movie videos
 *      behind a Full-Screen Focus Lock Overlay (TYPE_ACCESSIBILITY_OVERLAY) until the user
 *      returns to study or enters their Parent / Study Unlock Key (PIN).
 */
class ReelBlockerAccessibilityService : AccessibilityService() {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var lastBlockElapsedMs: Long = 0L
    private var lastToastElapsedMs: Long = 0L
    private var lastYtScanElapsedMs: Long = 0L
    private var entertainmentUnlockedUntilMs: Long = 0L

    private var lockOverlayView: View? = null
    private var lockOverlayTitleSnippetView: TextView? = null
    private var lockOverlayErrorView: TextView? = null
    private var lockOverlayPinInput: EditText? = null

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        val pkg = event.packageName?.toString().orEmpty()

        // If user switched away from YouTube, dismiss any lingering Focus Lock Overlay
        if (pkg.isNotBlank() && pkg != PKG_YOUTUBE && pkg != packageName) {
            removeLockOverlayOnMain()
        }

        if (pkg != PKG_INSTAGRAM && pkg != PKG_YOUTUBE) return
        if (!AppPreferences.isFocusShieldEffectivelyActive(this)) {
            removeLockOverlayOnMain()
            return
        }

        val now = SystemClock.elapsedRealtime()
        val root = runCatching { rootInActiveWindow }.getOrNull() ?: return

        try {
            val isInstaBlocked = pkg == PKG_INSTAGRAM &&
                AppPreferences.isBlockInstaReelsEnabled(this) &&
                isInstagramReelsActive(root)

            val isYtShortsBlocked = pkg == PKG_YOUTUBE &&
                AppPreferences.isBlockYtShortsEnabled(this) &&
                isYouTubeShortsActive(root)

            if (isInstaBlocked || isYtShortsBlocked) {
                if (now - lastBlockElapsedMs >= BLOCK_COOLDOWN_MS) {
                    lastBlockElapsedMs = now
                    val totalBlocked = AppPreferences.incrementFocusShieldBlockedCount(this)
                    performGlobalAction(GLOBAL_ACTION_BACK)
                    if (now - lastToastElapsedMs >= TOAST_COOLDOWN_MS) {
                        lastToastElapsedMs = now
                        val label = if (isInstaBlocked) "Instagram Reels" else "YouTube Shorts"
                        mainHandler.post {
                            Toast.makeText(
                                applicationContext,
                                "🛡️ Focus Shield blocked $label · Back to BSEB 2027! ($totalBlocked blocked)",
                                Toast.LENGTH_SHORT
                            ).show()
                        }
                    }
                }
                return
            }

            // Smart YouTube Entertainment / Non-Study Video Blocker
            if (pkg == PKG_YOUTUBE && AppPreferences.isBlockYtEntertainmentEnabled(this)) {
                if (now < entertainmentUnlockedUntilMs) return
                if (lockOverlayView != null) return
                if (now - lastYtScanElapsedMs < YT_SCAN_INTERVAL_MS) return
                lastYtScanElapsedMs = now

                val verdict = inspectYouTubeWatchContent(root)
                if (verdict != null && verdict.isEntertainment) {
                    AppPreferences.incrementFocusShieldBlockedCount(this)
                    mainHandler.post {
                        showEntertainmentLockOverlay(verdict.matchedKeyword, verdict.titleSnippet)
                    }
                }
            }
        } catch (ex: Exception) {
            Log.w(TAG, "Focus Shield inspection error", ex)
        } finally {
            runCatching { root.recycle() }
        }
    }

    override fun onInterrupt() {
        removeLockOverlayOnMain()
    }

    override fun onDestroy() {
        removeLockOverlayOnMain()
        super.onDestroy()
    }

    private data class YtContentVerdict(
        val isEntertainment: Boolean,
        val matchedKeyword: String,
        val titleSnippet: String
    )

    private fun inspectYouTubeWatchContent(root: AccessibilityNodeInfo): YtContentVerdict? {
        var isWatchPlayerVisible = false
        val collectedSnippets = ArrayList<String>(24)
        var bestTitleCandidate = ""

        val queue = ArrayDeque<AccessibilityNodeInfo>()
        queue.add(root)
        var visited = 0

        while (queue.isNotEmpty() && visited < MAX_YT_SCAN_NODES) {
            val node = queue.removeFirst()
            visited++

            val resId = node.viewIdResourceName?.lowercase().orEmpty()
            val text = node.text?.toString()?.trim().orEmpty()
            val desc = node.contentDescription?.toString()?.trim().orEmpty()

            if (resId.contains("watch_player") ||
                resId.contains("next_gen_watch_layout") ||
                resId.contains("watch_while_time_bar") ||
                resId.contains("player_view") ||
                resId.contains("video_metadata") ||
                resId.contains("watch_metadata")
            ) {
                isWatchPlayerVisible = true
            }

            if (text.length in 3..180) {
                collectedSnippets.add(text)
                if (bestTitleCandidate.isEmpty() &&
                    (resId.contains("title") || resId.contains("metadata") || text.length >= 16) &&
                    !text.startsWith("http", ignoreCase = true)
                ) {
                    bestTitleCandidate = text
                }
            }
            if (desc.length in 4..180 && !desc.equals(text, ignoreCase = true)) {
                collectedSnippets.add(desc)
            }

            val childCount = node.childCount
            for (i in 0 until childCount) {
                val child = node.getChild(i) ?: continue
                queue.add(child)
            }
            if (node !== root) {
                runCatching { node.recycle() }
            }
        }
        while (queue.isNotEmpty()) {
            val leftover = queue.removeFirst()
            if (leftover !== root) runCatching { leftover.recycle() }
        }

        if (!isWatchPlayerVisible || collectedSnippets.isEmpty()) return null

        val combinedLower = collectedSnippets.joinToString(" | ").lowercase()

        // 1. Always allow educational / BSEB / NCERT study videos
        for (studyTerm in STUDY_ALLOWLIST_KEYWORDS) {
            if (combinedLower.contains(studyTerm)) {
                return YtContentVerdict(false, "", bestTitleCandidate)
            }
        }

        // 2. Check against entertainment / gaming / comedy / music / movie blocklist
        for (entTerm in ENTERTAINMENT_BLOCKLIST_KEYWORDS) {
            if (combinedLower.contains(entTerm)) {
                val snippet = bestTitleCandidate.ifBlank {
                    collectedSnippets.firstOrNull { it.length >= 10 } ?: "Non-Study YouTube Video"
                }
                return YtContentVerdict(true, entTerm, snippet.take(110))
            }
        }

        return null
    }

    private fun dp(value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()
    }

    private fun showEntertainmentLockOverlay(matchedKeyword: String, titleSnippet: String) {
        if (lockOverlayView != null) {
            lockOverlayTitleSnippetView?.text = titleSnippet
            return
        }

        val wm = getSystemService(Context.WINDOW_SERVICE) as? WindowManager ?: return

        val backdrop = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#F2080D1A"))
            setPadding(dp(20), dp(32), dp(20), dp(32))
            isClickable = true
            isFocusable = true
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(22), dp(24), dp(22), dp(24))
            background = GradientDrawable().apply {
                cornerRadius = dp(20).toFloat()
                setColor(Color.parseColor("#111827"))
                setStroke(dp(1), Color.parseColor("#334155"))
            }
        }

        val badgeView = TextView(this).apply {
            text = "🛡️ FOCUS SHIELD LOCKED"
            setTextColor(Color.parseColor("#FBBF24"))
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(12), dp(5), dp(12), dp(5))
            background = GradientDrawable().apply {
                cornerRadius = dp(999).toFloat()
                setColor(Color.parseColor("#2A220A"))
                setStroke(dp(1), Color.parseColor("#B45309"))
            }
        }
        card.addView(badgeView)

        val headingView = TextView(this).apply {
            text = "Non-Study YouTube Video Blocked"
            setTextColor(Color.WHITE)
            textSize = 20f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setPadding(0, dp(14), 0, dp(6))
        }
        card.addView(headingView)

        val subView = TextView(this).apply {
            text = "Matched entertainment filter: \"${matchedKeyword.uppercase()}\". Educational & NCERT/BSEB videos remain completely open."
            setTextColor(Color.parseColor("#94A3B8"))
            textSize = 13f
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, dp(12))
        }
        card.addView(subView)

        val snippetView = TextView(this).apply {
            text = titleSnippet
            setTextColor(Color.parseColor("#E2E8F0"))
            textSize = 13f
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            gravity = Gravity.CENTER
            setPadding(dp(12), dp(10), dp(12), dp(10))
            background = GradientDrawable().apply {
                cornerRadius = dp(12).toFloat()
                setColor(Color.parseColor("#1E293B"))
            }
        }
        lockOverlayTitleSnippetView = snippetView
        card.addView(
            snippetView,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(16) }
        )

        val backToStudyBtn = Button(this).apply {
            text = "← Back to BSEB 2027 Study"
            setTextColor(Color.WHITE)
            textSize = 15f
            typeface = Typeface.DEFAULT_BOLD
            isAllCaps = false
            setPadding(dp(16), dp(13), dp(16), dp(13))
            background = GradientDrawable().apply {
                cornerRadius = dp(12).toFloat()
                setColor(Color.parseColor("#10B981"))
            }
            setOnClickListener {
                removeLockOverlayOnMain()
                performGlobalAction(GLOBAL_ACTION_HOME)
            }
        }
        card.addView(
            backToStudyBtn,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(18) }
        )

        val pinLabel = TextView(this).apply {
            val hasCustom = AppPreferences.hasFocusShieldPin(this@ReelBlockerAccessibilityService)
            text = if (hasCustom) {
                "Parent / Study Unlock Key (PIN)"
            } else {
                "Enter Study Unlock Key (Default: 2027 · Change in Settings)"
            }
            setTextColor(Color.parseColor("#CBD5E1"))
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
        }
        card.addView(
            pinLabel,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(8) }
        )

        val pinRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val pinInput = EditText(this).apply {
            hint = "Enter PIN"
            setHintTextColor(Color.parseColor("#64748B"))
            setTextColor(Color.WHITE)
            textSize = 15f
            inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD
            gravity = Gravity.CENTER
            setPadding(dp(12), dp(11), dp(12), dp(11))
            background = GradientDrawable().apply {
                cornerRadius = dp(10).toFloat()
                setColor(Color.parseColor("#0F172A"))
                setStroke(dp(1), Color.parseColor("#475569"))
            }
        }
        lockOverlayPinInput = pinInput

        val unlockBtn = Button(this).apply {
            text = "🔓 Unlock"
            setTextColor(Color.WHITE)
            textSize = 13.5f
            typeface = Typeface.DEFAULT_BOLD
            isAllCaps = false
            setPadding(dp(14), dp(11), dp(14), dp(11))
            background = GradientDrawable().apply {
                cornerRadius = dp(10).toFloat()
                setColor(Color.parseColor("#2563EB"))
            }
            setOnClickListener {
                val entered = lockOverlayPinInput?.text?.toString().orEmpty()
                if (AppPreferences.verifyFocusShieldPin(this@ReelBlockerAccessibilityService, entered)) {
                    entertainmentUnlockedUntilMs = SystemClock.elapsedRealtime() + PIN_UNLOCK_GRACE_MS
                    removeLockOverlayOnMain()
                    Toast.makeText(
                        applicationContext,
                        "✓ Unlocked for 15 minutes via Study Unlock Key",
                        Toast.LENGTH_SHORT
                    ).show()
                } else {
                    lockOverlayErrorView?.visibility = View.VISIBLE
                    lockOverlayErrorView?.text = "✕ Incorrect Unlock Key. Stay focused or ask parent."
                    lockOverlayPinInput?.setText("")
                }
            }
        }

        pinRow.addView(
            pinInput,
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(8)
            }
        )
        pinRow.addView(
            unlockBtn,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        )
        card.addView(
            pinRow,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        )

        val errView = TextView(this).apply {
            setTextColor(Color.parseColor("#FCA5A5"))
            textSize = 12f
            gravity = Gravity.CENTER
            visibility = View.GONE
            setPadding(0, dp(8), 0, 0)
        }
        lockOverlayErrorView = errView
        card.addView(errView)

        backdrop.addView(
            card,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        )

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.CENTER
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
        }

        runCatching {
            wm.addView(backdrop, params)
            lockOverlayView = backdrop
        }.onFailure { ex ->
            Log.w(TAG, "Could not show TYPE_ACCESSIBILITY_OVERLAY; falling back to BACK", ex)
            performGlobalAction(GLOBAL_ACTION_BACK)
        }
    }

    private fun removeLockOverlayOnMain() {
        mainHandler.post {
            val view = lockOverlayView ?: return@post
            lockOverlayView = null
            lockOverlayTitleSnippetView = null
            lockOverlayErrorView = null
            lockOverlayPinInput = null
            runCatching {
                val wm = getSystemService(Context.WINDOW_SERVICE) as? WindowManager
                wm?.removeViewImmediate(view)
            }
        }
    }

    /**
     * Detects ONLY the Instagram Reels player/tab — allows DMs, Home feed, Search, Profile.
     */
    private fun isInstagramReelsActive(root: AccessibilityNodeInfo): Boolean {
        if (hasAnyViewId(
                root,
                listOf(
                    "com.instagram.android:id/clips_viewer_view_pager",
                    "com.instagram.android:id/clips_video_container",
                    "com.instagram.android:id/clips_media_component",
                    "com.instagram.android:id/clips_ufi_component",
                    "com.instagram.android:id/clips_author_info_component"
                )
            )
        ) {
            return true
        }
        return hasSelectedNodeWithLabel(root, setOf("reels", "reel"))
    }

    /**
     * Detects ONLY the YouTube Shorts vertical player — regular YouTube watch/search/subscriptions stay usable.
     */
    private fun isYouTubeShortsActive(root: AccessibilityNodeInfo): Boolean {
        if (hasAnyViewId(
                root,
                listOf(
                    "com.google.android.youtube:id/reel_recycler",
                    "com.google.android.youtube:id/reel_watch_fragment_root",
                    "com.google.android.youtube:id/reel_player_page_container",
                    "com.google.android.youtube:id/reel_progress_bar",
                    "com.google.android.youtube:id/reel_dyn_like",
                    "com.google.android.youtube:id/shorts_pivot_button"
                )
            )
        ) {
            return true
        }
        return hasSelectedNodeWithLabel(root, setOf("shorts"))
    }

    private fun hasAnyViewId(root: AccessibilityNodeInfo, ids: List<String>): Boolean {
        for (id in ids) {
            val found = runCatching { root.findAccessibilityNodeInfosByViewId(id) }.getOrNull()
            if (!found.isNullOrEmpty()) {
                val anyVisible = found.any { it.isVisibleToUser }
                found.forEach { runCatching { it.recycle() } }
                if (anyVisible) return true
            }
        }
        return false
    }

    private fun hasSelectedNodeWithLabel(root: AccessibilityNodeInfo, labelsLower: Set<String>): Boolean {
        val queue = ArrayDeque<AccessibilityNodeInfo>()
        queue.add(root)
        var visited = 0
        while (queue.isNotEmpty() && visited < 90) {
            val node = queue.removeFirst()
            visited++
            val desc = node.contentDescription?.toString()?.trim()?.lowercase().orEmpty()
            val text = node.text?.toString()?.trim()?.lowercase().orEmpty()
            val resId = node.viewIdResourceName?.lowercase().orEmpty()

            if (resId.contains("clips_viewer") || resId.contains("reel_watch_fragment") || resId.contains("reel_player_page")) {
                if (node !== root) runCatching { node.recycle() }
                while (queue.isNotEmpty()) {
                    val leftover = queue.removeFirst()
                    if (leftover !== root) runCatching { leftover.recycle() }
                }
                return true
            }

            if ((node.isSelected || node.isChecked) &&
                (labelsLower.contains(desc) || labelsLower.contains(text))
            ) {
                if (node !== root) runCatching { node.recycle() }
                while (queue.isNotEmpty()) {
                    val leftover = queue.removeFirst()
                    if (leftover !== root) runCatching { leftover.recycle() }
                }
                return true
            }

            val childCount = node.childCount
            for (i in 0 until childCount) {
                val child = node.getChild(i) ?: continue
                queue.add(child)
            }
            if (node !== root) {
                runCatching { node.recycle() }
            }
        }
        while (queue.isNotEmpty()) {
            val leftover = queue.removeFirst()
            if (leftover !== root) runCatching { leftover.recycle() }
        }
        return false
    }

    companion object {
        private const val TAG = "ReelBlockerService"
        private const val PKG_INSTAGRAM = "com.instagram.android"
        private const val PKG_YOUTUBE = "com.google.android.youtube"
        private const val BLOCK_COOLDOWN_MS = 1400L
        private const val TOAST_COOLDOWN_MS = 3500L
        private const val YT_SCAN_INTERVAL_MS = 950L
        private const val PIN_UNLOCK_GRACE_MS = 15 * 60 * 1000L
        private const val MAX_YT_SCAN_NODES = 140

        private val STUDY_ALLOWLIST_KEYWORDS = listOf(
            "ncert", "bseb", "bihar board", "class 12", "class 11", "class 10",
            "12th board", "physics", "chemistry", "biology", "maths", "mathematics",
            "lecture", "one shot", "oneshot", "physics wallah", "alakh pandey", "pw ",
            "unacademy", "khan academy", "vedantu", "byju", "science", "exam",
            "revision", "pyq", "formula", "neet", "jee", "cuet", "derivation",
            "hindi grammar", "english grammar", "urdu", "chapter", "board exam",
            "study", "tutorial", "course", "numerical", "organic", "inorganic",
            "calculus", "genetics", "biotechnology", "electrostatics", "optics",
            "mcq", "model paper", "syllabus", "topper", "notes", "solved",
            "theorem", "experiment", "practical", "vvi question", "important question",
            "khan sir", "disha online", "target board", "science sangrah", "education"
        )

        private val ENTERTAINMENT_BLOCKLIST_KEYWORDS = listOf(
            "entertainment", "gaming", "gameplay", "bgmi", "free fire", "pubg",
            "gta", "minecraft", "comedy", "standup", "stand-up", "vlog", "vlogs",
            "daily vlog", "music video", "official music", "official video",
            "full song", "song", "movie", "full movie", "trailer", "teaser",
            "prank", "pranks", "roast", "meme", "memes", "funny", "cartoon",
            "web series", "bigg boss", "ipl", "cricket highlights", "bhojpuri",
            "dance", "status video", "reaction", "troll", "skit", "skits",
            "full episode", "episode ", "serial", "dj remix", "remix",
            "try not to laugh", "booyah", "headshot", "clash squad", "unboxing",
            "celebrity", "gossip", "short film"
        )

        fun isServiceEnabled(context: Context): Boolean {
            return runCatching {
                val expected = ComponentName(context, ReelBlockerAccessibilityService::class.java)
                    .flattenToString()
                val enabledServices = Settings.Secure.getString(
                    context.contentResolver,
                    Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
                ).orEmpty()
                if (enabledServices.isBlank()) return false
                val splitter = TextUtils.SimpleStringSplitter(':')
                splitter.setString(enabledServices)
                while (splitter.hasNext()) {
                    val component = splitter.next()
                    if (component.equals(expected, ignoreCase = true) ||
                        component.endsWith("/.ReelBlockerAccessibilityService", ignoreCase = true)
                    ) {
                        return true
                    }
                }
                false
            }.getOrDefault(false)
        }

        fun openAccessibilitySettings(context: Context) {
            runCatching {
                val intent = android.content.Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
                    addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
            }
        }
    }
}
