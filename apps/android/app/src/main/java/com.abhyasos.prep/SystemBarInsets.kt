package com.abhyasos.prep

import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.view.View
import android.view.Window
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.abhyasos.prep.theme.NativeThemePaletteResolver

/**
 * Snapshot of current system bar, display cutout, and IME insets in pixels.
 */
internal data class SystemBarInsetsSnapshot(
    val top: Int,
    val bottom: Int,
    val left: Int,
    val right: Int,
    val imeBottom: Int
)

/**
 * Centralizes Android 15/16 edge-to-edge setup, light/dark bar legibility,
 * display cutout handling, 3-button/gesture navigation padding, and IME insets.
 */
internal object SystemBarInsets {

    /**
     * Enables edge-to-edge rendering before `setContentView(...)` with light/dark
     * `SystemBarStyle` matching the active theme palette and safe display cutout mode.
     */
    fun enableEdgeToEdgeForTheme(activity: ComponentActivity) {
        val pal = runCatching { NativeThemePaletteResolver.resolve(activity) }.getOrNull()
        val statusBarStyle = if (pal != null) {
            if (NativeThemePaletteResolver.isLightColorInt(pal.topBarBg)) {
                SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
            } else {
                SystemBarStyle.dark(Color.TRANSPARENT)
            }
        } else {
            SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT)
        }
        val navBarStyle = if (pal != null) {
            if (!pal.isDark) {
                SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
            } else {
                SystemBarStyle.dark(Color.TRANSPARENT)
            }
        } else {
            SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT)
        }
        activity.enableEdgeToEdge(
            statusBarStyle = statusBarStyle,
            navigationBarStyle = navBarStyle
        )
        applyDisplayCutoutMode(activity.window)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            activity.window.isStatusBarContrastEnforced = false
            activity.window.isNavigationBarContrastEnforced = false
        }
        pal?.let { activity.window.decorView.setBackgroundColor(it.surfaceBg) }
    }

    /**
     * Configures display cutout behavior (`ALWAYS` on API 30+, `SHORT_EDGES` on API 28-29)
     * so content renders edge-to-edge while insets protect interactive UI from notches.
     */
    fun applyDisplayCutoutMode(window: Window) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val attrs = window.attributes
            if (attrs.layoutInDisplayCutoutMode != WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS) {
                attrs.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                window.attributes = attrs
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val attrs = window.attributes
            if (attrs.layoutInDisplayCutoutMode != WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES) {
                attrs.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                window.attributes = attrs
            }
        }
    }

    /**
     * Keeps system bars transparent so theme-colored app surfaces extend cleanly behind
     * the notch/cutout and navigation bars, while updating light/dark bar icon legibility.
     */
    fun applySystemBarColors(
        window: Window,
        statusBarColor: Int,
        navigationBarColor: Int,
        lightStatusBars: Boolean,
        lightNavigationBars: Boolean
    ) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            @Suppress("DEPRECATION")
            run {
                window.statusBarColor = Color.TRANSPARENT
                window.navigationBarColor = Color.TRANSPARENT
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isStatusBarContrastEnforced = false
            window.isNavigationBarContrastEnforced = false
        }
        window.decorView.setBackgroundColor(navigationBarColor)
        // Paint the window background with the active palette too: the IME/keyboard
        // area and overscroll regions render over the window background, which in
        // the light qualifier theme is near-white and showed as a white bar above
        // the keyboard on the dark login screen.
        window.setBackgroundDrawable(ColorDrawable(navigationBarColor))
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = lightStatusBars
            isAppearanceLightNavigationBars = lightNavigationBars
        }
    }

    /**
     * Applies `systemBars() or displayCutout()` (and optional `ime()`) insets across
     * a top header bar and bottom view without clipping in landscape cutouts or 3-button navbars.
     */
    fun apply(
        window: Window,
        root: View,
        header: View,
        bottomInsetView: View? = null,
        applyImeToBottomView: Boolean = false,
        onInsetsChanged: ((SystemBarInsetsSnapshot) -> Unit)? = null
    ) {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        applyDisplayCutoutMode(window)

        val headerParams = header.layoutParams
        val headerHeight = headerParams.height
        val headerPaddingLeft = header.paddingLeft
        val headerPaddingTop = header.paddingTop
        val headerPaddingRight = header.paddingRight
        val headerPaddingBottom = header.paddingBottom
        val bottomPaddingLeft = bottomInsetView?.paddingLeft ?: 0
        val bottomPaddingTop = bottomInsetView?.paddingTop ?: 0
        val bottomPaddingRight = bottomInsetView?.paddingRight ?: 0
        val bottomPaddingBottom = bottomInsetView?.paddingBottom ?: 0

        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val barsAndCutout = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val effectiveTop = barsAndCutout.top
            val effectiveLeft = barsAndCutout.left
            val effectiveRight = barsAndCutout.right
            val effectiveBottom = if (applyImeToBottomView) {
                maxOf(barsAndCutout.bottom, ime.bottom)
            } else {
                barsAndCutout.bottom
            }

            headerParams.height = if (headerHeight >= 0) headerHeight + effectiveTop else headerHeight
            header.layoutParams = headerParams
            header.setPadding(
                headerPaddingLeft + effectiveLeft,
                headerPaddingTop + effectiveTop,
                headerPaddingRight + effectiveRight,
                headerPaddingBottom
            )
            bottomInsetView?.setPadding(
                bottomPaddingLeft + effectiveLeft,
                bottomPaddingTop,
                bottomPaddingRight + effectiveRight,
                bottomPaddingBottom + effectiveBottom
            )
            onInsetsChanged?.invoke(
                SystemBarInsetsSnapshot(
                    top = effectiveTop,
                    bottom = barsAndCutout.bottom,
                    left = effectiveLeft,
                    right = effectiveRight,
                    imeBottom = ime.bottom
                )
            )
            insets
        }
        ViewCompat.requestApplyInsets(root)
    }

    /**
     * Applies `systemBars() or displayCutout()` (and optional `ime()`) padding around
     * a single root container (used by standalone screens like `CrashReportActivity`).
     */
    fun applyContainer(
        window: Window,
        container: View,
        includeIme: Boolean = false
    ) {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        applyDisplayCutoutMode(window)

        val baseLeft = container.paddingLeft
        val baseTop = container.paddingTop
        val baseRight = container.paddingRight
        val baseBottom = container.paddingBottom

        ViewCompat.setOnApplyWindowInsetsListener(container) { _, insets ->
            val barsAndCutout = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val bottom = if (includeIme) maxOf(barsAndCutout.bottom, ime.bottom) else barsAndCutout.bottom
            container.setPadding(
                baseLeft + barsAndCutout.left,
                baseTop + barsAndCutout.top,
                baseRight + barsAndCutout.right,
                baseBottom + bottom
            )
            insets
        }
        ViewCompat.requestApplyInsets(container)
    }
}
