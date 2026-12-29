package com.abhyasos.prep

import android.annotation.SuppressLint
import android.app.Dialog
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.Window
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.core.view.WindowCompat
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import com.google.android.material.switchmaterial.SwitchMaterial
import kotlinx.coroutines.launch
import org.json.JSONArray
import java.util.Locale
import kotlin.math.roundToInt


@SuppressLint("SetTextI18n")
internal fun MainActivity.showNavigationDrawerDialog() {
    val hostActivity = this
    if (isPreLoginGateActive || isFinishing || isDestroyed) return
    navDrawerDialog?.takeIf { it.isShowing }?.dismiss()
    if (dashboardWebViewReady) {
        dashboardWebView?.evaluateJavascript(
            "if (window.closeAllPortalModals) { window.closeAllPortalModals(); if (window.refreshDashboard) window.refreshDashboard(); }",
            null
        )
    }

    val isEn = printState.studyMedium == StudyMedium.ENGLISH
    val pal = resolveNoticeDrawerPalette()
    val panelBg = pal[0]
    val cardBg = pal[1]
    val primaryInk = pal[3]
    val secondaryInk = pal[4]
    val accentInk = pal[5]
    val borderCol = pal[6]
    val dp = resources.displayMetrics.density
    val userName = AppPreferences.getStudentName(this).trim()
        .ifBlank { if (isEn) "Student" else "विद्यार्थी" }
    val unreadNotices = countUnreadOfficialNotices()
    val themeKey = AppPreferences.getResolvedThemeKey(this)
    val themeName = when (themeKey) {
        "editorial" -> if (isEn) "Editorial Paper" else "एडिटोरियल पेपर"
        "sepia" -> if (isEn) "Warm Sepia" else "वॉर्म सेपिया"
        "midnight", "navy" -> if (isEn) "Midnight Slate" else "मिडनाइट स्लेट"
        "abhyas-dark", "amoled", "forest" -> if (isEn) "Pitch-Black AMOLED" else "पिच-ब्लैक AMOLED"
        "cyber", "high-contrast" -> if (isEn) "Cyber High-Contrast" else "साइबर हाई-कंट्रास्ट"
        "eye-shield" -> if (isEn) "Amber Eye-Shield" else "एम्बर आई-शील्ड"
        else -> if (isEn) "Studio Light" else "स्टूडियो लाइट"
    }

    val dialog = Dialog(this, android.R.style.Theme_Translucent_NoTitleBar)
    dialog.requestWindowFeature(Window.FEATURE_NO_TITLE)

    val backdrop = FrameLayout(this).apply {
        setBackgroundColor(Color.argb(140, 2, 6, 23))
        setOnClickListener { dialog.dismiss() }
    }

    val drawerWidth = (resources.displayMetrics.widthPixels * 0.84f)
        .roundToInt()
        .coerceIn((270 * dp).roundToInt(), (336 * dp).roundToInt())

    val drawerPanel = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(panelBg)
        isClickable = true
        isFocusable = true
        layoutParams = FrameLayout.LayoutParams(
            drawerWidth,
            FrameLayout.LayoutParams.MATCH_PARENT,
            Gravity.START
        )
        elevation = 18 * dp
    }

    val topPad = (lastStatusBarTopInset + (14 * dp).roundToInt()).coerceAtLeast((20 * dp).roundToInt())
    val padH = (16 * dp).roundToInt() + lastSystemLeftInset
    val header = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(padH, topPad, (10 * dp).roundToInt(), (14 * dp).roundToInt())
        setBackgroundColor(cardBg)
    }
    val avatar = TextView(this).apply {
        text = userName.firstOrNull()?.uppercaseChar()?.toString() ?: "S"
        setTextColor(Color.WHITE)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
        setTypeface(null, Typeface.BOLD)
        gravity = Gravity.CENTER
        background = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(accentInk)
        }
        layoutParams = LinearLayout.LayoutParams((42 * dp).roundToInt(), (42 * dp).roundToInt()).apply {
            marginEnd = (12 * dp).roundToInt()
        }
    }
    val titleCol = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    titleCol.addView(TextView(this).apply {
        text = userName
        setTextColor(primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
        setTypeface(null, Typeface.BOLD)
        maxLines = 1
    })
    val isAdminUser = GoogleSignInManager.isAdmin(hostActivity)
    val resolvedRole = GoogleSignInManager.getResolvedUserRole(hostActivity).trim().lowercase(Locale.ENGLISH)
    val staffRoles = setOf("super_admin", "admin", "tutor", "mentor", "tester", "topper", "owner")
    val hasStaffConsoleAccess = isAdminUser || resolvedRole in staffRoles
    val roleLabel = when {
        resolvedRole == "super_admin" -> if (isEn) "Super Admin" else "सुपर एडमिन"
        isAdminUser || resolvedRole == "admin" -> if (isEn) "Admin" else "एडमिन"
        resolvedRole == "student" || resolvedRole.isBlank() -> if (isEn) "Student" else "छात्र"
        else -> resolvedRole.replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.ENGLISH) else it.toString() }
    }
    titleCol.addView(TextView(this).apply {
        text = roleLabel
        setTextColor(Color.WHITE)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
        setTypeface(null, Typeface.BOLD)
        maxLines = 1
        setPadding((6 * dp).roundToInt(), (2 * dp).roundToInt(), (6 * dp).roundToInt(), (2 * dp).roundToInt())
        background = GradientDrawable().apply {
            cornerRadius = 8 * dp
            setColor(if (hasStaffConsoleAccess) Color.parseColor("#DC2626") else accentInk)
        }
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
            marginStart = (8 * dp).roundToInt()
        }
    })
    titleCol.addView(TextView(this).apply {
        text = if (isEn) "Class 12 · Bihar Board 2027" else "कक्षा 12 · बिहार बोर्ड 2027"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        maxLines = 1
    })
    val btnClose = TextView(this).apply {
        text = "✕"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
        gravity = Gravity.CENTER
        layoutParams = LinearLayout.LayoutParams((36 * dp).roundToInt(), (36 * dp).roundToInt())
        setOnClickListener { dialog.dismiss() }
    }
    header.addView(avatar)
    header.addView(titleCol)
    header.addView(btnClose)
    header.isClickable = true
    header.isFocusable = true
    header.setOnClickListener {
        dialog.dismiss()
        showStudentProfileDialog()
    }
    drawerPanel.addView(header)

    val divider = View(this).apply {
        setBackgroundColor(borderCol)
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, (1 * dp).roundToInt().coerceAtLeast(1))
    }
    drawerPanel.addView(divider)

    val scroll = ScrollView(this).apply {
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
    }
    val list = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding((12 * dp).roundToInt() + lastSystemLeftInset, (10 * dp).roundToInt(), (12 * dp).roundToInt(), (24 * dp).roundToInt())
    }

    fun makeItemCard(
        icon: String,
        title: String,
        subtitle: String? = null,
        badgeText: String? = null,
        onClick: () -> Unit
    ): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding((12 * dp).roundToInt(), (11 * dp).roundToInt(), (12 * dp).roundToInt(), (11 * dp).roundToInt())
            background = GradientDrawable().apply {
                cornerRadius = 11 * dp
                setColor(cardBg)
                setStroke((1 * dp).roundToInt().coerceAtLeast(1), borderCol)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = (8 * dp).roundToInt() }

            addView(TextView(hostActivity).apply {
                text = icon
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
                layoutParams = LinearLayout.LayoutParams((28 * dp).roundToInt(), LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = (10 * dp).roundToInt()
                }
                gravity = Gravity.CENTER
            })
            val col = LinearLayout(hostActivity).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            col.addView(TextView(hostActivity).apply {
                text = title
                setTextColor(primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTypeface(null, Typeface.BOLD)
            })
            if (!subtitle.isNullOrBlank()) {
                col.addView(TextView(hostActivity).apply {
                    text = subtitle
                    setTextColor(secondaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                })
            }
            addView(col)
            if (!badgeText.isNullOrBlank()) {
                addView(TextView(hostActivity).apply {
                    text = badgeText
                    setTextColor(Color.WHITE)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                    setTypeface(null, Typeface.BOLD)
                    setPadding((7 * dp).roundToInt(), (2 * dp).roundToInt(), (7 * dp).roundToInt(), (2 * dp).roundToInt())
                    background = GradientDrawable().apply {
                        cornerRadius = 12 * dp
                        setColor(Color.parseColor("#DC2626"))
                    }
                })
            }
            setOnClickListener { onClick() }
        }
    }

    fun makeSectionHeader(label: String): TextView = TextView(this).apply {
        text = label
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
        setTypeface(null, Typeface.BOLD)
        letterSpacing = 0.08f
        setPadding((2 * dp).roundToInt(), (6 * dp).roundToInt(), 0, (4 * dp).roundToInt())
    }

    list.addView(makeSectionHeader(if (isEn) "QUICK UTILITIES" else "त्वरित उपयोगिताएँ"))

    // 1. Official BSEB 2027 Notices & System Updates
    list.addView(
        makeItemCard(
            icon = "🔔",
            title = if (isEn) "Notices & System Updates" else "सूचनाएँ व सिस्टम अपडेट्स",
            subtitle = if (isEn) "Official board circulars & OTA feature releases" else "आधिकारिक बोर्ड परिपत्र व OTA फ़ीचर अपडेट्स",
            badgeText = if (unreadNotices > 0) (if (unreadNotices > 9) "9+" else unreadNotices.toString()) else null
        ) {
            dialog.dismiss()
            showOfficialBsebNoticesDrawer()
        }
    )

    // 1b. Google Sign-In (Personal Cloud Vault identity, same login as web view)
    run {
        val googleUser = GoogleSignInManager.currentUser(hostActivity)
        list.addView(
            makeItemCard(
                icon = if (googleUser != null && GoogleSignInManager.isAdmin(hostActivity)) "👑" else if (googleUser != null) "👤" else "🔐",
                title = googleUser?.let {
                    listOf(it.email.ifBlank { null }, it.phoneNumber.ifBlank { null })
                        .filterNotNull()
                        .joinToString(" • ")
                        .ifBlank { it.displayName.ifBlank { "Student" } }
                } ?: if (isEn) "Sign in with Google" else "Google से साइन इन करें",
                subtitle = if (googleUser != null) {
                    if (GoogleSignInManager.isAdmin(hostActivity)) {
                        if (isEn) "Owner/Admin • tap to sign out" else "मालिक/एडमिन • साइन आउट के लिए टैप करें"
                    } else if (isEn) "Google account • tap to sign out" else "Google खाता • साइन आउट के लिए टैप करें"
                } else if (isEn) {
                    "Personal Cloud Vault & cross-device sync"
                } else {
                    "पर्सनल क्लाउड वॉल्ट व सभी डिवाइस सिंक"
                }
            ) {
                dialog.dismiss()
                hostActivity.lifecycleScope.launch {
                    if (googleUser != null) {
                        GoogleSignInManager.signOut(hostActivity)
                        hostActivity.portalStudentChromeOverride = null
                        hostActivity.isPortalGuestMode = false
                        hostActivity.isPreLoginGateActive = GoogleSignInManager.isConfigured()
                        hostActivity.updateTopBarVisibility()
                        hostActivity.applyMediumLocalizationToChrome()
                        hostActivity.refreshGoogleAuthTopBarChip()
                        hostActivity.pushNativeStateToWebViews()
                        val payload = GoogleSignInManager.authStateJson(hostActivity)
                        hostActivity.broadcastJsEvent(
                            "if (window.onNativeSignedOut) window.onNativeSignedOut(); " +
                                "if (window.onNativeGoogleAuthResult) window.onNativeGoogleAuthResult(${org.json.JSONObject.quote(payload)});"
                        )
                        Toast.makeText(
                            hostActivity,
                            if (isEn) "Signed out" else "साइन आउट हो गया",
                            Toast.LENGTH_SHORT
                        ).show()
                    } else {
                        if (!GoogleSignInManager.confirmPolicyConsent(hostActivity, isEn)) {
                            return@launch
                        }
                        val res = GoogleSignInManager.signIn(hostActivity)
                        hostActivity.portalStudentChromeOverride = null
                        if (GoogleSignInManager.currentUser(hostActivity) != null) {
                            hostActivity.isPortalGuestMode = false
                            hostActivity.isPreLoginGateActive = false
                        }
                        hostActivity.updateTopBarVisibility()
                        hostActivity.applyMediumLocalizationToChrome()
                        hostActivity.refreshGoogleAuthTopBarChip()
                        hostActivity.pushNativeStateToWebViews()
                        res.onSuccess { user ->
                            Toast.makeText(
                                hostActivity,
                                "Welcome, ${user.displayName.ifBlank { user.email.ifBlank { "Student" } }}!",
                                Toast.LENGTH_SHORT
                            ).show()
                        }
                        res.onFailure { err ->
                            hostActivity.showActionError(
                                "Google sign-in failed: ${err.message ?: "Please try again"}"
                            )
                        }
                    }
                }
            }
        )
    }

    // 2. Floating AI Tutor Switch + Open Tutor
    val aiCard = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding((12 * dp).roundToInt(), (10 * dp).roundToInt(), (12 * dp).roundToInt(), (10 * dp).roundToInt())
        background = GradientDrawable().apply {
            cornerRadius = 11 * dp
            setColor(cardBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), borderCol)
        }
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (8 * dp).roundToInt() }
    }
    val aiToggleRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }
    val aiLabelCol = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    aiLabelCol.addView(TextView(this).apply {
        text = if (isEn) "✦ Floating AI Tutor Bubble" else "✦ फ्लोटिंग AI ट्यूटर बबल"
        setTextColor(primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
        setTypeface(null, Typeface.BOLD)
    })
    aiLabelCol.addView(TextView(this).apply {
        text = if (isEn) "Screen-area crop & Aasan Bhasha AI" else "स्क्रीन क्रॉप व आसान भाषा AI व्याख्या"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
    })
    val swAi = SwitchMaterial(this).apply {
        isChecked = AppPreferences.isFloatingAiBubbleEnabled(hostActivity) || FloatingAiTutorService.isRunning
        thumbTintList = ColorStateList.valueOf(accentInk)
        trackTintList = ColorStateList.valueOf(Color.argb(72, Color.red(accentInk), Color.green(accentInk), Color.blue(accentInk)))
        setOnCheckedChangeListener { _, checked ->
            if (checked) {
                if (!Settings.canDrawOverlays(hostActivity)) {
                    pendingFloatingTutorText = ""
                    val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))
                    overlayPermissionLauncher.launch(intent)
                    dialog.dismiss()
                } else {
                    AppPreferences.setFloatingAiBubbleEnabled(hostActivity, true)
                    FloatingAiTutorService.start(hostActivity, "")
                    pushNativeStateToWebViews()
                }
            } else {
                AppPreferences.setFloatingAiBubbleEnabled(hostActivity, false)
                FloatingAiTutorService.stop(hostActivity)
                pushNativeStateToWebViews()
            }
        }
    }
    aiToggleRow.addView(aiLabelCol)
    aiToggleRow.addView(swAi)
    aiCard.addView(aiToggleRow)

    val aiActionRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (8 * dp).roundToInt() }
    }
    val btnCropFromDrawer = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = if (isEn) "✂️ Select Area" else "✂️ एरिया चुनें"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTextColor(accentInk)
        strokeColor = ColorStateList.valueOf(accentInk)
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            .apply { marginEnd = (6 * dp).roundToInt() }
        setOnClickListener {
            dialog.dismiss()
            binding.root.postDelayed({ showScreenAreaCropOverlay() }, 120L)
        }
    }
    val btnOpenAiTutor = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = if (isEn) "💬 Open Tutor" else "💬 ट्यूटर खोलें"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTextColor(primaryInk)
        strokeColor = ColorStateList.valueOf(borderCol)
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        setOnClickListener {
            dialog.dismiss()
            handleToggleFloatingAiTutor("")
        }
    }
    aiActionRow.addView(btnCropFromDrawer)
    aiActionRow.addView(btnOpenAiTutor)
    aiCard.addView(aiActionRow)
    list.addView(aiCard)

    // 3. Test History & Performance Analytics Hub
    val testsBadgeText = if (cachedCompletedTestsCount == 1) {
        if (isEn) "1 Test" else "1 टेस्ट"
    } else {
        if (isEn) "$cachedCompletedTestsCount Tests" else "$cachedCompletedTestsCount टेस्ट"
    }
    list.addView(
        makeItemCard(
            icon = "📊",
            title = if (isEn) "Test History & Analytics" else "टेस्ट इतिहास व विश्लेषण",
            subtitle = if (isEn) "Scores, trends, weak chapters & AI review · $testsBadgeText" else "स्कोर, ट्रेंड, कमज़ोर अध्याय व AI समीक्षा · $testsBadgeText"
        ) {
            dialog.dismiss()
            pendingOpenTestHistoryHub = true
            switchTab(R.id.nav_tests)
            if (testsWebViewReady) {
                pendingOpenTestHistoryHub = false
                testsWebView?.evaluateJavascript(
                    "if (typeof window.openTestHistoryHub === 'function') window.openTestHistoryHub();",
                    null
                )
            }
        }
    )

    // 4. Saved Bookmarks (Expandable quick-jump list)
    val bookmarksArr = runCatching { JSONArray(AppPreferences.getBookmarksJson(this)) }.getOrElse { JSONArray() }
    val bmBox = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        visibility = View.GONE
        setPadding((10 * dp).roundToInt(), (4 * dp).roundToInt(), (10 * dp).roundToInt(), (8 * dp).roundToInt())
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { bottomMargin = (8 * dp).roundToInt() }
    }
    if (bookmarksArr.length() == 0) {
        bmBox.addView(TextView(this).apply {
            text = if (isEn) "No chapters bookmarked yet. Tap ★ while reading any chapter." else "अभी कोई अध्याय बुकमार्क नहीं है। नोट्स पढ़ते समय ★ दबाएँ।"
            setTextColor(secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
            setPadding((4 * dp).roundToInt(), (4 * dp).roundToInt(), (4 * dp).roundToInt(), (4 * dp).roundToInt())
        })
    } else {
        val maxItems = bookmarksArr.length().coerceAtMost(15)
        for (i in 0 until maxItems) {
            val obj = bookmarksArr.optJSONObject(i) ?: continue
            val subId = obj.optString("subjectId").ifBlank { obj.optString("subject").ifBlank { "biology" } }
            val chId = obj.optInt("chapterId", obj.optInt("id", 1))
            val title = obj.optString("title").ifBlank { "$subId · Ch $chId" }
            bmBox.addView(TextView(this).apply {
                text = "★  $title"
                setTextColor(primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
                setPadding((10 * dp).roundToInt(), (8 * dp).roundToInt(), (10 * dp).roundToInt(), (8 * dp).roundToInt())
                background = GradientDrawable().apply {
                    cornerRadius = 8 * dp
                    setColor(cardBg)
                    setStroke((1 * dp).roundToInt().coerceAtLeast(1), borderCol)
                }
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (5 * dp).roundToInt() }
                setOnClickListener {
                    dialog.dismiss()
                    activeScope = ExportScope.SINGLE
                    loadSubject(subId, initialChapterId = chId, switchToNotes = true)
                }
            })
        }
    }
    list.addView(
        makeItemCard(
            icon = "🔖",
            title = if (isEn) "Saved Bookmarks (${bookmarksArr.length()})" else "बुकमार्क किए गए अध्याय (${bookmarksArr.length()})",
            subtitle = if (isEn) "Tap to expand & jump to chapter" else "अध्याय पर जाने के लिए टैप करें"
        ) {
            bmBox.visibility = if (bmBox.visibility == View.VISIBLE) View.GONE else View.VISIBLE
        }
    )
    list.addView(bmBox)

    // 5. Visual 6-Theme Swatch Picker Card
    data class DrawerThemeSwatch(
        val mode: AppThemeMode,
        val labelEn: String,
        val labelHi: String,
        val bgHex: String,
        val accentHex: String
    )
    val themeSwatches = listOf(
        DrawerThemeSwatch(AppThemeMode.AMOLED_DARK, "AbhyasOS Dark", "ऑब्सीडियन डार्क", "#09090B", "#2563EB"),
        DrawerThemeSwatch(AppThemeMode.LIGHT, "AbhyasOS Light", "स्टूडियो लाइट", "#FFFFFF", "#2563EB"),
        DrawerThemeSwatch(AppThemeMode.EDITORIAL, "Editorial", "एडिटोरियल", "#FAF8F5", "#2563EB"),
        DrawerThemeSwatch(AppThemeMode.SEPIA, "Sepia", "सेपिया", "#F4ECD8", "#1D4ED8"),
        DrawerThemeSwatch(AppThemeMode.MIDNIGHT, "Midnight", "मिडनाइट", "#0B1120", "#10B981"),
        DrawerThemeSwatch(AppThemeMode.CYBER, "Cyber High-Contrast", "साइबर हाई-कंट्रास्ट", "#050505", "#FACC15"),
        DrawerThemeSwatch(AppThemeMode.EYE_SHIELD, "Amber Eye-Shield", "एम्बर आई-शील्ड", "#080705", "#D97706")
    )
    val themeBox = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding((12 * dp).roundToInt(), (11 * dp).roundToInt(), (12 * dp).roundToInt(), (11 * dp).roundToInt())
        background = GradientDrawable().apply {
            cornerRadius = 11 * dp
            setColor(cardBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), borderCol)
        }
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            bottomMargin = (8 * dp).roundToInt()
        }
    }
    val themeHdr = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            bottomMargin = (9 * dp).roundToInt()
        }
    }
    themeHdr.addView(TextView(this).apply {
        text = if (isEn) "🎨 Reading Theme" else "🎨 पठन थीम"
        setTextColor(primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
        setTypeface(null, Typeface.BOLD)
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    })
    themeHdr.addView(TextView(this).apply {
        text = themeName
        setTextColor(accentInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        setTypeface(null, Typeface.BOLD)
    })
    themeBox.addView(themeHdr)

    val currentNormTheme = AppThemeMode.fromPref(themeKey)
    val rowStarts = (themeSwatches.indices step 2).toList()
    for ((rIdx, rowStart) in rowStarts.withIndex()) {
        val rowLayout = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                if (rIdx < rowStarts.lastIndex) bottomMargin = (6 * dp).roundToInt()
            }
        }
        for (colIdx in 0..1) {
            val sw = themeSwatches.getOrNull(rowStart + colIdx)
            if (sw == null) {
                rowLayout.addView(View(this).apply {
                    layoutParams = LinearLayout.LayoutParams(0, 1, 1f).apply {
                        if (colIdx < 1) marginEnd = (6 * dp).roundToInt()
                    }
                })
                continue
            }
            val isSelected = currentNormTheme == sw.mode
            val pill = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding((8 * dp).roundToInt(), (8 * dp).roundToInt(), (8 * dp).roundToInt(), (8 * dp).roundToInt())
                background = GradientDrawable().apply {
                    cornerRadius = 9 * dp
                    setColor(if (isSelected) pal[2] else panelBg)
                    setStroke(
                        ((if (isSelected) 2f else 1f) * dp).roundToInt().coerceAtLeast(1),
                        if (isSelected) accentInk else borderCol
                    )
                }
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                    if (colIdx < 1) marginEnd = (6 * dp).roundToInt()
                }
                isClickable = true
                isFocusable = true
                setOnClickListener {
                    AppPreferences.setThemeMode(hostActivity, sw.mode)
                    applyLiveThemeToUi()
                    dialog.dismiss()
                    showNavigationDrawerDialog()
                }
            }
            val dotSize = (13 * dp).roundToInt()
            val bgDot = View(this).apply {
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.parseColor(sw.bgHex))
                    setStroke((1 * dp).roundToInt().coerceAtLeast(1), Color.parseColor("#64748B"))
                }
                layoutParams = LinearLayout.LayoutParams(dotSize, dotSize)
            }
            val accDot = View(this).apply {
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.parseColor(sw.accentHex))
                    setStroke((1.5f * dp).roundToInt().coerceAtLeast(1), panelBg)
                }
                layoutParams = LinearLayout.LayoutParams(dotSize, dotSize).apply {
                    marginStart = (-5 * dp).roundToInt()
                    marginEnd = (5 * dp).roundToInt()
                }
            }
            val swLbl = TextView(this).apply {
                text = if (isEn) sw.labelEn else sw.labelHi
                setTextColor(if (isSelected) accentInk else primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTypeface(null, if (isSelected) Typeface.BOLD else Typeface.NORMAL)
                maxLines = 1
                ellipsize = android.text.TextUtils.TruncateAt.END
            }
            pill.addView(bgDot)
            pill.addView(accDot)
            pill.addView(swLbl)
            rowLayout.addView(pill)
        }
        themeBox.addView(rowLayout)
    }
    list.addView(themeBox)

    // 6. Settings (Purely App Preferences, Focus Shield, AI & Updates)
    list.addView(
        makeItemCard(
            icon = "⚙️",
            title = if (isEn) "Settings" else "सेटिंग्स",
            subtitle = if (isEn) "Theme, Focus Shield, offline AI & backup" else "थीम, फोकस शील्ड, ऑफ़लाइन AI और बैकअप"
        ) {
            dialog.dismiss()
            openSettingsScreen()
        }
    )

    // 7. Study navigation links (unified with web drawer sections)
    list.addView(makeSectionHeader(if (isEn) "STUDY WORKSPACE" else "अध्ययन कार्यक्षेत्र"))
    list.addView(
        makeItemCard(
            icon = "🃏",
            title = if (isEn) "Flashcards" else "फ़्लैशकार्ड",
            subtitle = if (isEn) "Spaced-repetition cards for quick recall" else "तेज़ याददाश्त के लिए रिवीज़न कार्ड"
        ) {
            dialog.dismiss()
            pendingOpenFlashcardsInRevision = true
            switchTab(R.id.nav_revision)
        }
    )
    list.addView(
        makeItemCard(
            icon = "📅",
            title = if (isEn) "Syllabus & Calendar" else "पाठ्यक्रम व कैलेंडर",
            subtitle = if (isEn) "Board syllabus, exam dates & academic calendar" else "बोर्ड पाठ्यक्रम, परीक्षा तिथियां व अकादमिक कैलेंडर"
        ) {
            dialog.dismiss()
            pendingOpenSyllabusInDashboard = true
            if (activeTabId == R.id.nav_dashboard && dashboardWebViewReady) {
                pendingOpenSyllabusInDashboard = false
                dashboardWebView?.evaluateJavascript(
                    "if (window.openPortalSyllabusModal) window.openPortalSyllabusModal();",
                    null
                )
            } else {
                switchTab(R.id.nav_dashboard)
            }
        }
    )
    list.addView(
        makeItemCard(
            icon = "📰",
            title = if (isEn) "Official Feeds" else "आधिकारिक फ़ीड्स",
            subtitle = if (isEn) "Board notifications & official study updates" else "बोर्ड अधिसूचनाएँ व आधिकारिक अपडेट्स"
        ) {
            dialog.dismiss()
            showOfficialBsebNoticesDrawer()
        }
    )
    list.addView(
        makeItemCard(
            icon = "🏆",
            title = if (isEn) "Leaderboard" else "लीडरबोर्ड",
            subtitle = if (isEn) "Top scorers & class rankings" else "शीर्ष स्कोरर व क्लास रैंकिंग"
        ) {
            dialog.dismiss()
            if (activeTabId != R.id.nav_dashboard) {
                switchTab(R.id.nav_dashboard)
            }
            if (dashboardWebViewReady) {
                dashboardWebView?.evaluateJavascript(
                    "if (window.openLeaderboardModal) window.openLeaderboardModal();",
                    null
                )
            }
        }
    )

    list.addView(makeSectionHeader(if (isEn) "PORTAL & TOOLS" else "पोर्टल व टूल्स"))
    list.addView(
        makeItemCard(
            icon = "💬",
            title = if (isEn) "Community Chat" else "कम्युनिटी चैट",
            subtitle = if (isEn) "Student community & discussion rooms" else "छात्र समुदाय व चर्चा कक्ष"
        ) {
            dialog.dismiss()
            switchTab(R.id.nav_community)
        }
    )
    list.addView(
        makeItemCard(
            icon = "👥",
            title = if (isEn) "Team Hub" else "टीम हब",
            subtitle = if (isEn) "Study groups & team rooms" else "अध्ययन समूह व टीम रूम"
        ) {
            dialog.dismiss()
            openPortalWebModal("/team", if (isEn) "Team Study Hub" else "टीम स्टडी हब")
        }
    )
    list.addView(
        makeItemCard(
            icon = "🖨️",
            title = if (isEn) "Print Studio" else "प्रिंट स्टूडियो",
            subtitle = if (isEn) "Export notes & worksheets to PDF" else "नोट्स व वर्कशीट को पीडीएफ में निर्यात करें"
        ) {
            dialog.dismiss()
            showPrintStudioModal()
        }
    )
    // Admin Console — staff-only (Google sign-in admin OR canonical staff role)
    if (hasStaffConsoleAccess) {
        list.addView(
            makeItemCard(
                icon = "🛡️",
                title = if (isEn) "Admin Console" else "एडमिन कंसोल",
                subtitle = if (isEn) "Staff-only administration panel" else "स्टाफ-केवल प्रशासन पैनल"
            ) {
                dialog.dismiss()
                openPortalWebModal("/admin", if (isEn) "Admin Console" else "एडमिन कंसोल")
            }
        )
    }

    scroll.addView(list)
    drawerPanel.addView(scroll)

    val footerDivider = View(this).apply {
        setBackgroundColor(borderCol)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            (1 * dp).roundToInt().coerceAtLeast(1)
        )
    }
    val otaTag = AppPreferences.getOtaBundleVersion(this).ifBlank { "bundled" }
    val verLabel = BuildConfig.VERSION_NAME.trimStart('v', 'V')
    val footer = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setBackgroundColor(cardBg)
        setPadding(
            (14 * dp).roundToInt() + lastSystemLeftInset,
            (10 * dp).roundToInt(),
            (14 * dp).roundToInt(),
            (12 * dp).roundToInt() + lastSystemBottomInset
        )
        addView(TextView(hostActivity).apply {
            text = "AbhyasOS · v$verLabel · OTA $otaTag"
            setTextColor(secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
            maxLines = 1
            ellipsize = android.text.TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        })
    }
    drawerPanel.addView(footerDivider)
    drawerPanel.addView(footer)
    backdrop.addView(drawerPanel)

    dialog.setContentView(backdrop)
    dialog.window?.apply {
        setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT)
        setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
        WindowCompat.setDecorFitsSystemWindows(this, false)
        SystemBarInsets.applyDisplayCutoutMode(this)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            @Suppress("DEPRECATION")
            statusBarColor = Color.TRANSPARENT
        }
    }
    // Smooth 60fps compositor slide-in from left
    drawerPanel.translationX = -drawerWidth.toFloat()
    backdrop.alpha = 0f
    dialog.setOnShowListener {
        backdrop.animate().alpha(1f).setDuration(180L).start()
        drawerPanel.animate().translationX(0f).setDuration(220L).start()
    }
    dialog.setOnDismissListener {
        navDrawerDialog = null
        updateBackCallbackState()
    }
    navDrawerDialog = dialog
    updateBackCallbackState()
    dialog.show()
}


