package com.abhyasos.prep

import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import com.abhyasos.prep.theme.NativeThemePalette

/**
 * Theme preview screen (Phase 6.2).
 *
 * Standalone admin surface that:
 *   * fetches the current design tokens (draft when one exists on the server,
 *     else the published set) via AdminPanelManager,
 *   * renders a sample UI card (header, body, button, notice, chip, typography)
 *     styled through themeTokenAndroidMap(),
 *   * offers a device size selector (phone / tablet / desktop) that scales the
 *     preview container width,
 *   * publishes the draft with a confirmation dialog, resets or discards it,
 *   * tracks a dirty flag and confirms on navigate away when a draft is
 *     unpublished.
 *
 * Cross-platform consistency (Phase 6.7): the tokens rendered here come from
 * the same published source every other surface uses — the web portal emits
 * site_settings.theme_tokens as :root --tt-* variables and the published
 * theme_custom_css as a <style> overlay (views/layout.php), the builder
 * preview fetches both via GET /api/v1/theme/tokens|css?published=1, and this
 * screen fetches the same theme via AdminPanelManager (same API, same
 * fallbacks: missing tokens → bundled light defaults server-side, missing CSS
 * → empty string). applyTokensToPreview() maps those tokens onto native views
 * with the same token groups the --tt-* contract uses (color, radius,
 * spacing and typography), so phone, tablet and desktop previews match the web preview
 * shell. Raw custom CSS cannot be applied to native Android views, so it is
 * displayed read-only here (6.6 scope) and applied on the web surfaces (portal
 * pages + builder preview) instead. Android-side theme *editing* remains
 * deferred: admins publish/reset token drafts from this screen, but the full
 * token and CSS editing UX lives in the web admin only.
 *
 * HAND-REVIEWED: no Kotlin compiler in this environment. Not yet wired into
 * app navigation; launch via Intent when an admin entry point exists (6.3+).
 */
class ThemePreviewActivity : AppCompatActivity() {

    private lateinit var previewFrame: LinearLayout
    private lateinit var previewSurface: LinearLayout
    private lateinit var statusPill: TextView
    private lateinit var dirtyHint: TextView
    private lateinit var publishBtn: Button
    private lateinit var resetBtn: Button
    private lateinit var discardBtn: Button
    private lateinit var refreshBtn: Button

    private var deviceSize: String = "phone"
    private var tokens: Map<String, String> = emptyMap()
    private var draftSource: String = "published"
    private var isDirty: Boolean = false
    private var isBusy: Boolean = false

    // Phase 6.6: read-only custom CSS display (edited in the web admin).
    private lateinit var customCssBox: LinearLayout
    private var customCss: String = ""

    private lateinit var themePal: NativeThemePalette

    private val DEVICE_WIDTH_DP = mapOf("phone" to 375f, "tablet" to 768f, "desktop" to 1024f)

    override fun onCreate(savedInstanceState: Bundle?) {
        AppPreferences.applyNightMode(AppPreferences.getThemeMode(this))
        super.onCreate(savedInstanceState)
        SystemBarInsets.enableEdgeToEdgeForTheme(this)

        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val scroll = ScrollView(this).apply { isFillViewport = true }
        root.addView(scroll)
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                setMargins(dp(16).toInt(), dp(16).toInt(), dp(16).toInt(), dp(16).toInt())
            }
        }
        scroll.addView(content)

        content.addView(TextView(this).apply {
            text = getString(R.string.theme_preview_title)
            textSize = 20f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(themePal.primaryInk)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(4).toInt()
            }
        })
        content.addView(TextView(this).apply {
            text = getString(R.string.theme_preview_desc)
            textSize = 14f
            setTextColor(themePal.secondaryInk)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(4).toInt(); bottomMargin = dp(20).toInt()
            }
        })

        // ---- Device size selector ----
        content.addView(TextView(this).apply {
            text = getString(R.string.theme_preview_size)
            textSize = 14f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(themePal.primaryInk)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(8).toInt(); bottomMargin = dp(8).toInt()
            }
        })
        val seg = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        for (size in listOf("phone", "tablet", "desktop")) {
            val label = when (size) {
                "phone" -> getString(R.string.theme_preview_phone)
                "tablet" -> getString(R.string.theme_preview_tablet)
                else -> getString(R.string.theme_preview_desktop)
            }
            seg.addView(actionButton(label) { setDeviceSize(size) }.apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    leftMargin = dp(4).toInt(); rightMargin = dp(4).toInt()
                }
            })
        }
        content.addView(seg)

        // ---- Status pill ----
        val pillRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(12).toInt(); bottomMargin = dp(4).toInt()
            }
        }
        statusPill = TextView(this).apply {
            textSize = 12f
            setTypeface(Typeface.DEFAULT_BOLD)
            setPadding(dp(10).toInt(), dp(4).toInt(), dp(10).toInt(), dp(4).toInt())
        }
        pillRow.addView(statusPill)
        content.addView(pillRow)

        // ---- Preview frame (device width, centered) ----
        previewFrame = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(dp(DEVICE_WIDTH_DP[deviceSize] ?: 375f).toInt(), ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val frameBg = GradientDrawable().apply {
            setColor(themePal.surfaceBg)
            setStroke(1, themePal.borderColor)
            setCornerRadius(12f)
        }
        previewFrame.background = frameBg
        previewSurface = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                setMargins(dp(16).toInt(), dp(16).toInt(), dp(16).toInt(), dp(16).toInt())
            }
        }
        previewFrame.addView(previewSurface)

        val previewContainer = previewContainer()
        previewContainer.addView(previewFrame)
        content.addView(previewContainer)

        // ---- Custom CSS (read-only, Phase 6.6) ----
        customCssBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(12).toInt()
            }
        }
        content.addView(customCssBox)

        // ---- Action bar ----
        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(12).toInt()
            }
        }
        refreshBtn = actionButton(getString(R.string.theme_preview_refresh)) { loadTokens() }
        publishBtn = actionButton(getString(R.string.theme_preview_publish)) { confirmPublish() }
        resetBtn = actionButton(getString(R.string.theme_preview_reset_draft)) { resetDraft() }
        discardBtn = actionButton(getString(R.string.theme_preview_discard)) { discardEdits() }
        for (b in listOf(refreshBtn, publishBtn, resetBtn, discardBtn)) actions.addView(b)
        content.addView(actions)

        dirtyHint = TextView(this).apply {
            textSize = 12f
            setTextColor(themePal.accentColor)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(6).toInt()
            }
        }
        content.addView(dirtyHint)

        setContentView(root)
        SystemBarInsets.applyContainer(window, root, includeIme = true)
        themePal = com.abhyasos.prep.theme.NativeThemePaletteResolver.resolve(this)
        root.setBackgroundColor(themePal.surfaceBg)
        SystemBarInsets.applySystemBarColors(
            window = window,
            statusBarColor = themePal.surfaceBg,
            navigationBarColor = themePal.surfaceBg,
            lightStatusBars = com.abhyasos.prep.theme.NativeThemePaletteResolver.isLightColorInt(themePal.surfaceBg),
            lightNavigationBars = !themePal.isDark
        )

        loadTokens()
    }

    private fun previewContainer(): LinearLayout {
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(12).toInt()
            }
        }
        return container
    }

    // ---- Token fetch & apply ----

    private fun loadTokens() {
        setBusy(true)
        lifecycleScope.launch {
            val current = withContext(Dispatchers.IO) {
                AdminPanelManager.fetchThemeTokens(this@ThemePreviewActivity)
            }
            val draft = withContext(Dispatchers.IO) {
                AdminPanelManager.fetchThemeTokensDraft(this@ThemePreviewActivity)
            }
            val css = withContext(Dispatchers.IO) {
                AdminPanelManager.fetchThemeCss(this@ThemePreviewActivity)
            }
            withContext(Dispatchers.Main) {
                setBusy(false)
                tokens = emptyMap()
                draftSource = "published"
                tokens = current.getOrNull()?.let { parseTokenMap(it) } ?: emptyMap()
                if (current.isFailure) {
                    toast(getString(R.string.theme_fetch_failed))
                }
                if (draft.isSuccess) {
                    draftSource = extractDraftSource(draft.getOrNull() ?: "")
                    if (draftSource == "draft") isDirty = true
                }
                // Phase 6.6: custom CSS is read-only here; failures are silent
                // (the card simply shows the empty state).
                customCss = css.getOrNull() ?: ""
                applyTokensToPreview()
                renderCustomCssCard()
                updateStatusUI()
            }
        }
    }

    /**
     * Phase 6.6: render the custom CSS read-only card. Editing custom CSS is
     * done in the web admin (Custom CSS panel); Android only displays it.
     */
    private fun renderCustomCssCard() {
        if (!::customCssBox.isInitialized) return
        customCssBox.removeAllViews()

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val cardBg = GradientDrawable().apply {
            setColor(themePal.surfaceBg)
            setStroke(1, themePal.borderColor)
            setCornerRadius(12f)
        }
        card.background = cardBg
        card.setPadding(dp(12).toInt(), dp(10).toInt(), dp(12).toInt(), dp(10).toInt())

        card.addView(TextView(this).apply {
            text = getString(R.string.theme_css_readonly_title)
            textSize = 14f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(themePal.primaryInk)
        })

        card.addView(TextView(this).apply {
            text = if (customCss.isEmpty()) {
                getString(R.string.theme_css_readonly_empty)
            } else {
                customCss + "\n\n" + getString(R.string.theme_css_readonly_size, customCss.toByteArray(Charsets.UTF_8).size)
            }
            textSize = 12f
            setTextColor(themePal.secondaryInk)
            setTypeface(Typeface.MONOSPACE)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(6).toInt()
            }
        })

        card.addView(TextView(this).apply {
            text = getString(R.string.theme_css_readonly_note)
            textSize = 11f
            setTextColor(themePal.secondaryInk)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(6).toInt()
            }
        })

        customCssBox.addView(card)
    }

    private fun parseTokenMap(tt: AdminPanelManager.ThemeTokens): Map<String, String> {
        val out = mutableMapOf<String, String>()
        for (t in tt.tokens) {
            out[t.group + "/" + t.key] = t.value
        }
        return out
    }

    private fun setDeviceSize(size: String) {
        deviceSize = if (DEVICE_WIDTH_DP.containsKey(size)) size else "phone"
        if (::previewFrame.isInitialized) {
            val lp = previewFrame.layoutParams
            lp.width = dp(DEVICE_WIDTH_DP[deviceSize] ?: 375f).toInt()
            previewFrame.layoutParams = lp
            previewFrame.requestLayout()
        }
    }

    private fun extractDraftSource(json: String): String {
        return try {
            JSONObject(json).optString("source", "")
        } catch (_: Exception) {
            ""
        }
    }

    private fun applyTokensToPreview() {
        previewSurface.removeAllViews()

        val surface = safeColor(tokens["color/surface"], "#FFFFFF")
        val border = safeColor(tokens["color/border"], "#E2E8F0")
        val borderStrong = safeColor(tokens["color/border-strong"], "#CBD5E1")
        val ink = safeColor(tokens["color/ink"], "#0F172A")
        val ink2 = safeColor(tokens["color/ink-2"], "#334155")
        val muted = safeColor(tokens["color/muted"], "#475569")
        val brand = safeColor(tokens["color/brand"], "#059669")
        val brandHover = safeColor(tokens["color/brand-hover"], "#047857")
        val ok = safeColor(tokens["color/ok"], "#059669")
        val okSoft = safeColor(tokens["color/ok-soft"], "#ECFDF5")
        val okInk = safeColor(tokens["color/ok-ink"], "#047857")
        val warn = safeColor(tokens["color/warn"], "#B45309")
        val warnSoft = safeColor(tokens["color/warn-soft"], "#FEF3C7")
        val warnInk = safeColor(tokens["color/warn-ink"], "#B45309")
        val danger = safeColor(tokens["color/danger"], "#B91C1C")
        val dangerSoft = safeColor(tokens["color/danger-soft"], "#FEE2E2")
        val dangerInk = safeColor(tokens["color/danger-ink"], "#BE123C")
        val radiusSm = tokenLength("radius/sm", 6f)
        val radiusMd = tokenLength("radius/md", 10f)
        val spacingMd = tokenLength("spacing/md", 16f)
        val spacingSm = tokenLength("spacing/sm", 8f)
        val baseSp = tokenSp("typography/font-scale-base", 1f)
        val lgSp = tokenSp("typography/font-scale-lg", 1.125f)
        val xlSp = tokenSp("typography/font-scale-xl", 1.5f)
        val lineHeight = tokens["typography/line-height"]?.toFloatOrNull() ?: 1.5f

        // ---- Sample card (header, body, button, notice, chip, typography) ----
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val cardBg = GradientDrawable().apply {
            setColor(surface)
            setStroke(1, border)
            setCornerRadius(radiusMd)
        }
        card.background = cardBg
        card.setPadding(dp(spacingMd).toInt(), dp(spacingMd).toInt(), dp(spacingMd).toInt(), dp(spacingMd).toInt())

        card.addView(TextView(this).apply {
            text = "AbhyasOS"
            textSize = xlSp
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(brand)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(spacingSm).toInt()
            }
        })

        card.addView(sectionTitle("Class 12 · Physics", ink, baseSp, spacingSm))

        card.addView(bodyText("Electric Charges and Fields — Coulomb's law, electric field, and electric flux, with notes and live MCQs.", ink2, baseSp, lineHeight, spacingMd * 1.5f))

        card.addView(TextView(this).apply {
            text = "Start chapter"
            setAllCaps(false)
            setTextColor(themePal.onAccentInk)
            textSize = tokenSp("typography/font-scale-sm", 0.875f)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(spacingSm).toInt()
                bottomMargin = dp(spacingMd).toInt()
            }
            background = GradientDrawable().apply {
                setColor(brand)
                setCornerRadius(radiusSm)
            }
            setPadding(dp(10).toInt(), dp(6).toInt(), dp(10).toInt(), dp(6).toInt())
        })

        card.addView(spacer(dp(spacingSm)))

        card.addView(noticeRow(warnSoft, warn, warnInk, "!", "Draft is not yet published."))

        card.addView(spacer(dp(spacingSm)))

        val chips = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        for (label in listOf("NEET", "JEE", "Board")) {
            val chip = TextView(this).apply {
                text = label
                textSize = tokenSp("typography/font-scale-sm", 0.875f)
                setTextColor(muted)
                setPadding(dp(6).toInt(), dp(2).toInt(), dp(6).toInt(), dp(2).toInt())
            }
            val chipBg = GradientDrawable().apply {
                setColor(safeColor(tokens["color/surface-subtle"], "#F1F5F9"))
                setStroke(1, borderStrong)
                setCornerRadius(16f)
            }
            chip.background = chipBg
            chips.addView(chip)
        }
        card.addView(chips)

        card.addView(spacer(dp(spacingMd)))

        card.addView(sectionTitle("Heading 2", ink, xlSp, spacingSm))
        card.addView(sectionTitle("Heading 3", ink2, lgSp, spacingSm))
        card.addView(bodyText("Body paragraph at the base font scale with the line-height token applied.", ink2, baseSp, lineHeight, spacingMd))
        card.addView(TextView(this).apply {
            text = "Caption text — smaller and muted."
            textSize = tokenSp("typography/font-scale-sm", 0.875f)
            setTextColor(muted)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        })
        card.addView(TextView(this).apply {
            text = "monospace sample"
            textSize = tokenSp("typography/font-scale-sm", 0.875f)
            setTypeface(Typeface.MONOSPACE)
            setTextColor(muted)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        })

        previewSurface.addView(card)
    }

    private fun sectionTitle(text: String, color: Int, sp: Float, bottomDp: Float): TextView {
        return TextView(this).apply {
            this.text = text
            textSize = sp
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(color)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(6).toInt(); bottomMargin = dp(bottomDp).toInt()
            }
        }
    }

    private fun bodyText(text: String, color: Int, sp: Float, lineHeight: Float, bottomDp: Float): TextView {
        return TextView(this).apply {
            this.text = text
            textSize = sp
            setTextColor(color)
            setLineSpacing(0f, lineHeight)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(2).toInt(); bottomMargin = dp(bottomDp).toInt()
            }
        }
    }

    private fun noticeRow(bg: Int, stroke: Int, ink: Int, badge: String, message: String): LinearLayout {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            gravity = Gravity.CENTER_VERTICAL
        }
        row.setPadding(dp(10).toInt(), dp(8).toInt(), dp(10).toInt(), dp(8).toInt())
        val rowBg = GradientDrawable().apply {
            setColor(bg)
            setStroke(1, stroke)
            setCornerRadius(8f)
        }
        row.background = rowBg
        row.addView(TextView(this).apply {
            text = badge
            textSize = 11f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(ink)
        })
        row.addView(TextView(this).apply {
            text = message
            textSize = 13f
            setTextColor(ink)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { leftMargin = dp(8).toInt() }
        })
        return row
    }

    private fun spacer(heightDp: Float): View {
        return View(this).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(heightDp).toInt())
        }
    }

    private fun safeColor(value: String?, fallback: String): Int {
        return try { Color.parseColor(value ?: fallback) } catch (_: Exception) { Color.parseColor(fallback) }
    }

    private fun tokenLength(path: String, fallback: Float): Float {
        val v = tokens[path] ?: return fallback
        return v.replace(Regex("[^0-9.]"), "").toFloatOrNull() ?: fallback
    }

    private fun tokenSp(path: String, fallbackRem: Float): Float {
        return tokenLength(path, fallbackRem) * 16f // rem -> sp (1 rem ~= 16 sp)
    }

    private fun dp(dps: Float): Float = dps * resources.displayMetrics.density
    private fun dp(dps: Int): Float = dp(dps.toFloat())

    // ---- Publish / reset-draft / discard ----

    private fun confirmPublish() {
        if (isBusy) return
        AlertDialog.Builder(this)
            .setTitle(getString(R.string.theme_preview_publish_confirm_title))
            .setMessage(getString(R.string.theme_preview_publish_confirm_body))
            .setPositiveButton(getString(android.R.string.ok)) { _, _ -> publish() }
            .setNegativeButton(getString(android.R.string.cancel), null)
            .show()
    }

    private fun publish() {
        setBusy(true)
        lifecycleScope.launch {
            val res = withContext(Dispatchers.IO) {
                AdminPanelManager.publishThemeTokens(this@ThemePreviewActivity)
            }
            withContext(Dispatchers.Main) {
                setBusy(false)
                if (res.isSuccess) {
                    isDirty = false
                    toast(getString(R.string.theme_published))
                    loadTokens()
                } else {
                    toast(res.exceptionOrNull()?.message ?: getString(R.string.theme_publish_failed))
                }
            }
        }
    }

    private fun resetDraft() {
        setBusy(true)
        lifecycleScope.launch {
            val res = withContext(Dispatchers.IO) {
                AdminPanelManager.resetThemeTokensDraft(this@ThemePreviewActivity)
            }
            withContext(Dispatchers.Main) {
                setBusy(false)
                if (res.isSuccess) {
                    isDirty = false
                    toast(getString(R.string.theme_draft_reset))
                    loadTokens()
                } else {
                    toast(res.exceptionOrNull()?.message ?: "Failed to reset draft.")
                }
            }
        }
    }

    private fun discardEdits() {
        loadTokens()
        toast(getString(R.string.theme_discarded))
    }

    // ---- Dirty state & navigation protection ----

    private fun updateStatusUI() {
        val isDraft = draftSource == "draft"
        statusPill.text = if (isDraft) {
            getString(R.string.theme_preview_status_draft) + "  ·  " + getString(R.string.theme_preview_source_draft)
        } else {
            getString(R.string.theme_preview_status_published)
        }
        statusPill.setTextColor(if (isDraft) themePal.accentColor else themePal.onAccentInk)
        val pillBg = GradientDrawable().apply {
            setColor(if (isDraft) themePal.panelBg else themePal.inputBg)
            setCornerRadius(12f)
        }
        statusPill.background = pillBg
        publishBtn.isEnabled = !isBusy && isDirty
        resetBtn.isEnabled = !isBusy && isDirty
        discardBtn.isEnabled = !isBusy
        refreshBtn.isEnabled = !isBusy
        dirtyHint.text = if (isDirty) getString(R.string.theme_preview_dirty) else ""
        dirtyHint.visibility = if (isDirty) View.VISIBLE else View.GONE
    }

    private fun setBusy(busy: Boolean) {
        isBusy = busy
        publishBtn.isEnabled = !busy && isDirty
        resetBtn.isEnabled = !busy && isDirty
        discardBtn.isEnabled = !busy
        refreshBtn.isEnabled = !busy
    }

    private fun toast(message: String) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
    }

    private fun actionButton(label: String, onClick: () -> Unit): Button {
        return Button(this).apply {
            text = label
            setAllCaps(false)
            setOnClickListener { onClick() }
        }
    }

    override fun onBackPressed() {
        if (!isDirty) {
            super.onBackPressed()
            return
        }
        AlertDialog.Builder(this)
            .setTitle(getString(R.string.theme_preview_dirty_title))
            .setMessage(getString(R.string.theme_preview_dirty_body))
            .setPositiveButton(getString(android.R.string.ok)) { _, _ -> super.onBackPressed() }
            .setNegativeButton(getString(android.R.string.cancel), null)
            .show()
    }
}
