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
import android.text.TextUtils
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
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import kotlinx.coroutines.launch
import com.google.android.material.button.MaterialButton
import com.google.android.material.switchmaterial.SwitchMaterial
import org.json.JSONArray
import java.util.Locale
import kotlin.math.roundToInt


private data class DrawerAdminNavItem(
    val icon: String,
    val title: String,
    val subtitle: String,
    val tab: String,
    val isHomeHub: Boolean = false
)

@SuppressLint("SetTextI18n")
internal fun MainActivity.showNavigationDrawerDialog(forceMode: String? = null) {
    val hostActivity = this
    if (isPreLoginGateActive || isFinishing || isDestroyed) return
    navDrawerDialog?.takeIf { it.isShowing }?.dismiss()

    val isAdminUser = GoogleSignInManager.isAdmin(hostActivity)
    val resolvedRole = GoogleSignInManager.getResolvedUserRole(hostActivity).trim().lowercase(Locale.ENGLISH)
    val staffRoles = setOf("super_admin", "admin", "tutor", "mentor", "tester", "topper", "owner")
    val hasStaffConsoleAccess = isAdminUser || resolvedRole in staffRoles
    val effectiveRole = portalEffectiveRole.ifBlank { resolvedRole }
    val isAdminDrawerActive = when (forceMode) {
        "admin" -> hasStaffConsoleAccess
        "student" -> false
        else -> hasStaffConsoleAccess && effectiveRole !in setOf("student", "topper")
    }

    // Always close portal modals when the drawer opens so no modal leaks out
    // from behind the drawer, for both student and admin drawers.
    if (dashboardWebViewReady && !isFinishing && !isDestroyed) {
        dashboardWebView?.evaluateJavascript(
            "if (window.closeAllPortalModals) { window.closeAllPortalModals(); if (window.refreshDashboard) window.refreshDashboard(); }",
            null
        )
    }

    val isEn = resources.configuration.locale.language == "en"
    val pal = resolveNoticeDrawerPalette()
    val panelBg = pal[0]
    val cardBg = pal[1]
    val softBg = pal[2]
    val primaryInk = pal[3]
    val secondaryInk = pal[4]
    val accentInk = pal[5]
    val borderCol = pal[6]
    val accentBtnInk = if (NativeThemePaletteResolver.isLightColorInt(accentInk)) {
        Color.parseColor("#0F172A")
    } else {
        Color.WHITE
    }
    val dp = resources.displayMetrics.density

    val googleUser = GoogleSignInManager.currentUser(hostActivity)
    val userName = AppPreferences.getStudentName(this).trim()
        .ifBlank { if (isEn) "Student" else "छात्र" }
    val classLevel = AppPreferences.getClassLevel(this)
    val boardName = AppPreferences.getStudentBoard(this)
    val classBoardLabel = if (isEn) "Class $classLevel · $boardName" else "कक्षा $classLevel · $boardName"
    val unreadNotices = countUnreadOfficialNotices()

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

    val roleLabel = when {
        resolvedRole == "super_admin" -> "Super Admin"
        isAdminUser || resolvedRole == "admin" -> "Admin"
        resolvedRole == "student" || resolvedRole.isBlank() -> "Student"
        else -> resolvedRole.replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.ENGLISH) else it.toString() }
    }

    val topPad = (lastStatusBarTopInset + (14 * dp).roundToInt()).coerceAtLeast((20 * dp).roundToInt())
    val padH = (16 * dp).roundToInt() + lastSystemLeftInset
    val header = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(padH, topPad, (10 * dp).roundToInt(), (14 * dp).roundToInt())
        setBackgroundColor(cardBg)
    }

    val btnClose = TextView(this).apply {
        text = "✕"
        contentDescription = if (isEn) "Close menu" else "मेनू बंद करें"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
        gravity = Gravity.CENTER
        layoutParams = LinearLayout.LayoutParams((48 * dp).roundToInt(), (48 * dp).roundToInt())
        setOnClickListener { dialog.dismiss() }
    }

    if (googleUser != null) {
        val displayTitle = if (isAdminDrawerActive) {
            AppPreferences.getAdminDisplayName(this)
                .ifBlank { roleLabel }
        } else {
            userName
        }
        val headerSubtitle = if (isAdminDrawerActive) {
            val desig = AppPreferences.getAdminDesignation(this)
            val mail = googleUser.email.trim()
            if (mail.isNotBlank()) "$desig · $mail" else "$desig · $roleLabel"
        } else {
            classBoardLabel
        }
        val headerActionLabel = if (isAdminDrawerActive) {
            "Admin Profile ›"
        } else if (isEn) {
            "Profile & Account ›"
        } else {
            "प्रोफ़ाइल व खाता ›"
        }

        val headerRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            isClickable = true
            isFocusable = true
            setOnClickListener {
                dialog.dismiss()
                if (isAdminDrawerActive) {
                    openAdminProfileScreen()
                } else {
                    openStudentProfileScreen(forceMode = StudentProfileActivity.MODE_STUDENT)
                }
            }
        }
        val avatar = TextView(this).apply {
            text = displayTitle.firstOrNull()?.uppercaseChar()?.toString() ?: if (isAdminDrawerActive) "A" else "S"
            setTextColor(accentBtnInk)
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
        val nameRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val maxNameWidth = (drawerWidth - (176 * dp).roundToInt()).coerceAtLeast((92 * dp).roundToInt())
        nameRow.addView(TextView(this).apply {
            text = displayTitle
            setTextColor(primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setTypeface(null, Typeface.BOLD)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            maxWidth = maxNameWidth
        })
        nameRow.addView(TextView(this).apply {
            text = roleLabel
            setTextColor(if (hasStaffConsoleAccess) Color.WHITE else accentBtnInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            setTypeface(null, Typeface.BOLD)
            maxLines = 1
            setPadding((6 * dp).roundToInt(), (2 * dp).roundToInt(), (6 * dp).roundToInt(), (2 * dp).roundToInt())
            background = GradientDrawable().apply {
                cornerRadius = 8 * dp
                setColor(if (hasStaffConsoleAccess) Color.parseColor("#DC2626") else accentInk)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginStart = (6 * dp).roundToInt()
            }
        })
        titleCol.addView(nameRow)
        titleCol.addView(TextView(this).apply {
            text = headerSubtitle
            setTextColor(secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = (2 * dp).roundToInt() }
        })
        titleCol.addView(TextView(this).apply {
            text = headerActionLabel
            setTextColor(accentInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setTypeface(null, Typeface.BOLD)
            maxLines = 1
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = (2 * dp).roundToInt() }
        })
        headerRow.addView(avatar)
        headerRow.addView(titleCol)
        headerRow.addView(btnClose)
        header.addView(headerRow)
    } else {
        val headerRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            isClickable = true
            isFocusable = true
            setOnClickListener {
                dialog.dismiss()
                openAccountAuthFlow()
            }
        }
        val avatar = TextView(this).apply {
            text = "👤"
            setTextColor(primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(softBg)
                setStroke((1 * dp).roundToInt().coerceAtLeast(1), borderCol)
            }
            layoutParams = LinearLayout.LayoutParams((40 * dp).roundToInt(), (40 * dp).roundToInt()).apply {
                marginEnd = (12 * dp).roundToInt()
            }
        }
        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        titleCol.addView(TextView(this).apply {
            text = if (isEn) "Login / Sign Up" else "लॉग इन / साइन अप"
            setTextColor(primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
            setTypeface(null, Typeface.BOLD)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        })
        val hasCustomName = userName.isNotBlank() &&
            !userName.equals("Student", ignoreCase = true) &&
            userName != "छात्र"
        val guestMeta = if (hasCustomName) {
            "$userName · $classBoardLabel"
        } else {
            if (isEn) "Guest · $classBoardLabel" else "अतिथि · $classBoardLabel"
        }
        titleCol.addView(TextView(this).apply {
            text = guestMeta
            setTextColor(secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = (2 * dp).roundToInt() }
        })
        headerRow.addView(avatar)
        headerRow.addView(titleCol)
        headerRow.addView(btnClose)
        header.addView(headerRow)

        val authActionsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = (10 * dp).roundToInt()
                marginEnd = (6 * dp).roundToInt()
            }
        }
        val btnLoginPrimary = MaterialButton(this).apply {
            text = if (isEn) "Login / Sign Up →" else "लॉग इन / साइन अप →"
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTypeface(null, Typeface.BOLD)
            cornerRadius = (10 * dp).roundToInt()
            backgroundTintList = ColorStateList.valueOf(accentInk)
            setTextColor(accentBtnInk)
            insetTop = (4 * dp).roundToInt()
            insetBottom = (4 * dp).roundToInt()
            minHeight = (48 * dp).roundToInt()
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = (8 * dp).roundToInt()
            }
            setOnClickListener {
                dialog.dismiss()
                openAccountAuthFlow()
            }
        }
        val btnGuestProfile = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = if (isEn) "Profile ›" else "प्रोफ़ाइल ›"
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTypeface(null, Typeface.BOLD)
            cornerRadius = (10 * dp).roundToInt()
            strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
            strokeColor = ColorStateList.valueOf(borderCol)
            backgroundTintList = ColorStateList.valueOf(panelBg)
            setTextColor(primaryInk)
            insetTop = (4 * dp).roundToInt()
            insetBottom = (4 * dp).roundToInt()
            minWidth = 0
            minimumWidth = 0
            minHeight = (48 * dp).roundToInt()
            setPadding((12 * dp).roundToInt(), 0, (12 * dp).roundToInt(), 0)
            maxLines = 1
            setOnClickListener {
                dialog.dismiss()
                openStudentProfileScreen()
            }
        }
        authActionsRow.addView(btnLoginPrimary)
        authActionsRow.addView(btnGuestProfile)
        header.addView(authActionsRow)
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
        showChevron: Boolean = true,
        onClick: () -> Unit
    ): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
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

            addView(TextView(hostActivity).apply {
                text = icon
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16.5f)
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
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
            })
            if (!subtitle.isNullOrBlank()) {
                col.addView(TextView(hostActivity).apply {
                    text = subtitle
                    setTextColor(secondaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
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
            } else if (showChevron) {
                addView(TextView(hostActivity).apply {
                    text = "›"
                    setTextColor(secondaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                    setPadding((6 * dp).roundToInt(), 0, (2 * dp).roundToInt(), 0)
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

    fun isDashboardPortalLoadedNow(): Boolean {
        val currentUri = dashboardWebView?.url?.let { runCatching { Uri.parse(it) }.getOrNull() }
        return dashboardWebViewReady &&
            currentUri?.host.equals(APP_ASSETS_HOST, ignoreCase = true) &&
            currentUri?.path == "/assets/exam_portal.html" &&
            currentUri.query?.contains("mode=dashboard") == true
    }

    fun openAdminDrawerDestination(tab: String, isHomeHub: Boolean) {
        dialog.dismiss()
        val needsSwitch = activeTabId != R.id.nav_dashboard
        if (needsSwitch) switchTab(R.id.nav_dashboard)
        val jsCall = if (isHomeHub) {
            "if (window.__AbhyasOpenAdminHome) window.__AbhyasOpenAdminHome('$tab');"
        } else {
            "if (window.__AbhyasOpenAdminTab) window.__AbhyasOpenAdminTab('$tab');"
        }
        val dispatch = Runnable {
            if (isFinishing || isDestroyed) return@Runnable
            if (dashboardWebViewReady) dashboardWebView?.evaluateJavascript(jsCall, null)
        }
        if (needsSwitch) binding.root.postDelayed(dispatch, 120L) else dispatch.run()
    }

    if (isAdminDrawerActive) {
        val adminSections = listOf(
            "ADMIN OVERVIEW" to listOf(
                DrawerAdminNavItem("🏠", "Admin Home", "Command center & alerts", "home", isHomeHub = true),
                DrawerAdminNavItem("👥", "Users Hub", "Accounts, roles & preview", "users", isHomeHub = true),
                DrawerAdminNavItem("📚", "Content Hub", "Questions, notes & tests", "content", isHomeHub = true),
                DrawerAdminNavItem("⚙️", "System Hub", "Flags, logs & diagnostics", "system", isHomeHub = true)
            ),
            "USERS & ACCESS" to listOf(
                DrawerAdminNavItem("👥", "Users & Students", "Manage accounts & vaults", "users"),
                DrawerAdminNavItem("🎭", "Role Architect", "Custom staff permissions", "roles"),
                DrawerAdminNavItem("🔒", "Uninstall Queue", "Approve or deny lock requests", "uninstall"),
                DrawerAdminNavItem("🗑️", "Deletion Requests", "Account removal queue", "deletions")
            ),
            "CONTENT & EXAMS" to listOf(
                DrawerAdminNavItem("📚", "Question Bank", "MCQs, PYQs & tags", "questions"),
                DrawerAdminNavItem("📝", "Notes & CMS", "Chapter notes editor", "notes"),
                DrawerAdminNavItem("🔴", "Live Tests", "Schedule & manage mocks", "tests"),
                DrawerAdminNavItem("🏆", "Leaderboard Rules", "Rankings & display rules", "leaderboard")
            ),
            "SYSTEM & CONTROLS" to listOf(
                DrawerAdminNavItem("🧩", "Feature Flags", "Modules, themes & limits", "features"),
                DrawerAdminNavItem("🔐", "Auth & OTP", "Google, Email & WhatsApp", "auth"),
                DrawerAdminNavItem("🏪", "Update Router", "APK & store rollout", "updates"),
                DrawerAdminNavItem("🔥", "Firebase Studio", "Collections & security rules", "studio"),
                DrawerAdminNavItem("🐞", "Crash Reports", "Open errors & triage", "crashes"),
                DrawerAdminNavItem("📜", "Audit Log", "Recent admin activity", "audit")
            )
        )
        adminSections.forEach { (sectionTitle, items) ->
            list.addView(makeSectionHeader(sectionTitle))
            items.forEach { item ->
                list.addView(
                    makeItemCard(
                        icon = item.icon,
                        title = item.title,
                        subtitle = item.subtitle
                    ) {
                        openAdminDrawerDestination(item.tab, item.isHomeHub)
                    }
                )
            }
        }

        list.addView(makeSectionHeader("APP"))
        list.addView(
            makeItemCard(
                icon = "👤",
                title = "Admin Profile",
                subtitle = "Identity, designation, role & console hub"
            ) {
                dialog.dismiss()
                openAdminProfileScreen()
            }
        )
        list.addView(
            makeItemCard(
                icon = "⚙️",
                title = "Settings",
                subtitle = "Theme, admin controls & APK updates"
            ) {
                dialog.dismiss()
                openSettingsScreen(forceAdminMode = true)
            }
        )
    } else {
        if (hasStaffConsoleAccess) {
            val btnAdminMenu = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = "🛡️ Switch to Admin Navigation"
                isAllCaps = false
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTextColor(accentInk)
                strokeColor = ColorStateList.valueOf(accentInk)
                minHeight = (48 * dp).roundToInt()
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (8 * dp).roundToInt() }
                setOnClickListener {
                    dialog.dismiss()
                    binding.root.post { showNavigationDrawerDialog(forceMode = "admin") }
                }
            }
            list.addView(btnAdminMenu)
        }

        // ---- STUDY section ----
        list.addView(makeSectionHeader(resources.getString(R.string.drawer_section_study)))
        list.addView(
            makeItemCard(
                icon = "📊",
                title = if (isEn) "Test History" else "टेस्ट इतिहास",
                subtitle = if (isEn) "Scores & AI review" else "स्कोर व एआई समीक्षा"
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
        list.addView(
            makeItemCard(
                icon = "📅",
                title = if (isEn) "Syllabus & Calendar" else "पाठ्यक्रम व कैलेंडर",
                subtitle = if (isEn) "Syllabus & exam dates" else "सिलेबस व परीक्षा तिथियां"
            ) {
                dialog.dismiss()
                if (isDashboardPortalLoadedNow()) {
                    pendingOpenSyllabusInDashboard = false
                    if (activeTabId != R.id.nav_dashboard) switchTab(R.id.nav_dashboard)
                    dashboardWebView?.evaluateJavascript(
                        "if (window.openPortalSyllabusModal) window.openPortalSyllabusModal();",
                        null
                    )
                } else {
                    pendingOpenSyllabusInDashboard = true
                    switchTab(R.id.nav_dashboard)
                }
            }
        )
        list.addView(
            makeItemCard(
                icon = "📰",
                title = if (isEn) "Official Feeds" else "आधिकारिक फ़ीड्स",
                subtitle = if (isEn) "Board updates & circulars" else "बोर्ड अपडेट व परिपत्र",
                badgeText = if (unreadNotices > 0) (if (unreadNotices > 9) "9+" else unreadNotices.toString()) else null
            ) {
                dialog.dismiss()
                showOfficialBsebNoticesDrawer()
            }
        )
        list.addView(
            makeItemCard(
                icon = "🏆",
                title = if (isEn) "Leaderboard" else "लीडरबोर्ड",
                subtitle = if (isEn) "Top scorers & rankings" else "शीर्ष स्कोरर व रैंकिंग"
            ) {
                dialog.dismiss()
                if (isDashboardPortalLoadedNow()) {
                    pendingOpenLeaderboardInDashboard = false
                    if (activeTabId != R.id.nav_dashboard) switchTab(R.id.nav_dashboard)
                    dashboardWebView?.evaluateJavascript(
                        "if (window.openLeaderboardModal) window.openLeaderboardModal();",
                        null
                    )
                } else {
                    pendingOpenLeaderboardInDashboard = true
                    switchTab(R.id.nav_dashboard)
                }
            }
        )
        list.addView(
            makeItemCard(
                icon = "💬",
                title = if (isEn) "Community Chat" else "कम्युनिटी चैट",
                subtitle = if (isEn) "Student discussions" else "छात्र चर्चा कक्ष"
            ) {
                dialog.dismiss()
                switchTab(R.id.nav_community)
            }
        )
        list.addView(
            makeItemCard(
                icon = "👥",
                title = if (isEn) "Team Hub" else "टीम हब",
                subtitle = if (isEn) "Study groups" else "अध्ययन समूह"
            ) {
                dialog.dismiss()
                openPortalWebModal("/team", if (isEn) "Team Study Hub" else "टीम स्टडी हब")
            }
        )

        // ---- APP section ----
        list.addView(makeSectionHeader(resources.getString(R.string.drawer_section_app)))
        list.addView(
            makeItemCard(
                icon = "⚙️",
                title = resources.getString(R.string.nav_settings),
                subtitle = resources.getString(R.string.drawer_item_settings_sub)
            ) {
                dialog.dismiss()
                openSettingsScreen()
            }
        )
        list.addView(
            makeItemCard(
                icon = resources.getString(R.string.symbol_download),
                title = resources.getString(R.string.nav_download_apk),
                subtitle = resources.getString(R.string.drawer_item_download_apk_sub)
            ) {
                dialog.dismiss()
                openDownloadApkAction()
            }
        )
        list.addView(
            makeItemCard(
                icon = resources.getString(R.string.icon_updates_github),
                title = resources.getString(R.string.nav_github),
                subtitle = resources.getString(R.string.drawer_item_github_sub)
            ) {
                dialog.dismiss()
                val url = "https://github.com/tanveer97082/AbhyasOs"
                val intent = Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url)).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                runCatching { startActivity(intent) }.onFailure {
                    Toast.makeText(hostActivity, "Could not open GitHub.", Toast.LENGTH_SHORT).show()
                }
            }
        )
        if (googleUser != null) {
            list.addView(
                makeItemCard(
                    icon = resources.getString(R.string.symbol_sign_out),
                    title = resources.getString(R.string.nav_sign_out),
                    subtitle = resources.getString(R.string.drawer_item_sign_out_sub)
                ) {
                    dialog.dismiss()
                    hostActivity.performSignOut()
                }
            )
        }

        // ---- QUICK TOOLS section ----
        list.addView(makeSectionHeader(resources.getString(R.string.drawer_section_quick_tools)))

        // Floating AI Tutor Switch + Open Tutor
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
            text = if (isEn) "✦ AI Tutor Bubble" else "✦ AI ट्यूटर बबल"
            setTextColor(primaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTypeface(null, Typeface.BOLD)
        })
        aiLabelCol.addView(TextView(this).apply {
            text = if (isEn) "Screen crop & quick explain" else "स्क्रीन क्रॉप व आसान व्याख्या"
            setTextColor(secondaryInk)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.2f)
        })
        val swAi = SwitchMaterial(this).apply {
            contentDescription = if (isEn) "AI Tutor Bubble" else "AI ट्यूटर बबल"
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
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(accentInk)
            strokeColor = ColorStateList.valueOf(accentInk)
            insetTop = (4 * dp).roundToInt()
            insetBottom = (4 * dp).roundToInt()
            minHeight = (48 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                .apply { marginEnd = (6 * dp).roundToInt() }
            setOnClickListener {
                dialog.dismiss()
                binding.root.postDelayed({ showScreenAreaCropOverlay() }, 120L)
            }
        }
        val btnOpenAiTutor = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = if (isEn) "💬 Tutor" else "💬 ट्यूटर"
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(primaryInk)
            strokeColor = ColorStateList.valueOf(borderCol)
            insetTop = (4 * dp).roundToInt()
            insetBottom = (4 * dp).roundToInt()
            minHeight = (48 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                .apply { marginEnd = (6 * dp).roundToInt() }
            setOnClickListener {
                dialog.dismiss()
                handleToggleFloatingAiTutor("")
            }
        }
        val btnOpenOnlineAiClass = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = if (isEn) "🎓 AI Class" else "🎓 AI क्लास"
            isAllCaps = false
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
            setTextColor(accentInk)
            strokeColor = ColorStateList.valueOf(accentInk)
            insetTop = (4 * dp).roundToInt()
            insetBottom = (4 * dp).roundToInt()
            minHeight = (48 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            setOnClickListener {
                dialog.dismiss()
                startActivity(Intent(hostActivity, OnlineAiClassActivity::class.java))
            }
        }
        aiActionRow.addView(btnCropFromDrawer)
        aiActionRow.addView(btnOpenAiTutor)
        aiActionRow.addView(btnOpenOnlineAiClass)
        aiCard.addView(aiActionRow)
        list.addView(aiCard)

        // Saved Bookmarks (Expandable quick-jump list)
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
                text = if (isEn) "No bookmarks yet. Tap ★ in any chapter." else "अभी कोई बुकमार्क नहीं है। अध्याय में ★ दबाएँ।"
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
                title = if (isEn) "Bookmarks (${bookmarksArr.length()})" else "बुकमार्क (${bookmarksArr.length()})",
                subtitle = if (isEn) "Saved chapters" else "सहेजे गए अध्याय",
                showChevron = false
            ) {
                bmBox.visibility = if (bmBox.visibility == View.VISIBLE) View.GONE else View.VISIBLE
            }
        )
        list.addView(bmBox)

        list.addView(
            makeItemCard(
                icon = "🈷️",
                title = if (isEn) "Language / माध्यम" else "भाषा / माध्यम",
                subtitle = "अध्ययन भाषा हिंदी/अंग्रेज़ी"
            ) {
                dialog.dismiss()
                Toast.makeText(this, "Language switcher opens Settings → Study Medium", Toast.LENGTH_SHORT).show()
            }
        )
        list.addView(
            makeItemCard(
                icon = "🧙‍♂️",
                title = if (isEn) "Relaunch Setup Wizard" else "सेटअप विज़ार्ड दोबारा चलाएँ",
                subtitle = "प्रारंभिक सेटअप दोबारा चलाएँ"
            ) {
                dialog.dismiss()
                Toast.makeText(this, "Setup wizard — open Settings to reset profile", Toast.LENGTH_SHORT).show()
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
            ellipsize = TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        })
        if (googleUser != null) {
            val btnLogout = MaterialButton(hostActivity, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = resources.getString(R.string.nav_sign_out)
                isAllCaps = false
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTypeface(null, Typeface.BOLD)
                cornerRadius = (10 * dp).roundToInt()
                strokeWidth = (1 * dp).roundToInt().coerceAtLeast(1)
                strokeColor = ColorStateList.valueOf(Color.parseColor("#DC2626"))
                backgroundTintList = ColorStateList.valueOf(Color.TRANSPARENT)
                setTextColor(Color.parseColor("#DC2626"))
                insetTop = (4 * dp).roundToInt()
                insetBottom = (4 * dp).roundToInt()
                minHeight = (44 * dp).roundToInt()
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { marginStart = (8 * dp).roundToInt() }
                setOnClickListener {
                    dialog.dismiss()
                    hostActivity.lifecycleScope.launch { GoogleSignInManager.signOut(hostActivity) }
                    Toast.makeText(hostActivity, "Signed out / साइन आउट हो गया", Toast.LENGTH_SHORT).show()
                }
            }
            addView(btnLogout)
        }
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
