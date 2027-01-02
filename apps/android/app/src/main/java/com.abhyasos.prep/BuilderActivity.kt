package com.abhyasos.prep

import android.os.Bundle
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.GridLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.abhyasos.prep.theme.NativeThemePalette
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import androidx.cardview.widget.CardView
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.abhyasos.prep.AdminPanelManager
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

/**
 * Page Builder screen (sub-phase 5.1 — builder foundation).
 *
 * A native Android counterpart of the web page builder: a widget palette, a canvas
 * where blocks render, an outline/layers list, per-block settings in a bottom sheet,
 * command-pattern undo/redo, preview size toggles, and save to the PHP
 * /api/v1/builder endpoint.
 *
 * Widget *rendering* is a stub here (real widgets arrive in 5.2); this screen
 * manages block layout, ordering, selection, and persistence.
 */
class BuilderActivity : AppCompatActivity() {

    private lateinit var canvas: LinearLayout
    private lateinit var outlineList: LinearLayout
    private lateinit var paletteChips: LinearLayout
    private var blocks: MutableList<BuilderBlock> = mutableListOf()
    private var selectedIndex: Int = -1
    private var previewSize: String = "desktop"
    private var isDirty: Boolean = false
    private val undoStack: MutableList<Pair<() -> Unit, () -> Unit>> = mutableListOf()
    private val redoStack: MutableList<Pair<() -> Unit, () -> Unit>> = mutableListOf()
    private lateinit var themePal: NativeThemePalette

    private val WIDGET_TYPES = listOf(
        "heading" to R.string.widget_heading,
        "richtext" to R.string.widget_richtext,
        "image" to R.string.widget_image,
        "button" to R.string.widget_button,
        "card" to R.string.widget_card,
        "iconlist" to R.string.widget_iconlist,
        "notice" to R.string.widget_notice,
        "subjectgrid" to R.string.widget_subjectgrid,
        "faq" to R.string.widget_faq,
        "cta" to R.string.widget_cta
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        AppPreferences.applyNightMode(AppPreferences.getThemeMode(this))
        super.onCreate(savedInstanceState)
        SystemBarInsets.enableEdgeToEdgeForTheme(this)
        setContentView(R.layout.activity_builder)
        SystemBarInsets.applyContainer(window, findViewById(android.R.id.content), includeIme = true)
        themePal = com.abhyasos.prep.theme.NativeThemePaletteResolver.resolve(this)
        SystemBarInsets.applySystemBarColors(
            window = window,
            statusBarColor = themePal.surfaceBg,
            navigationBarColor = themePal.surfaceBg,
            lightStatusBars = com.abhyasos.prep.theme.NativeThemePaletteResolver.isLightColorInt(themePal.surfaceBg),
            lightNavigationBars = !themePal.isDark
        )

        canvas = findViewById(R.id.builderCanvas)
        outlineList = findViewById(R.id.builderOutlineList)
        paletteChips = findViewById(R.id.builderPaletteChips)

        for ((typeId, labelRes) in WIDGET_TYPES) {
            val chip = Button(this).apply {
                text = getString(labelRes)
                setAllCaps(false)
                // Theme-aware label color so palette chips stay ≥4.6:1 on both
                // light and dark surfaces (default button text would fail on light).
                setTextColor(if (themePal.isDark) Color.WHITE else Color.BLACK)
                setOnClickListener { addWidget(typeId) }
            }
            paletteChips.addView(chip)
        }

        findViewById<Button>(R.id.builderBtnUndo).setOnClickListener { undo() }
        findViewById<Button>(R.id.builderBtnRedo).setOnClickListener { redo() }
        findViewById<Button>(R.id.builderBtnPreview).setOnClickListener { cyclePreview() }
        val builderBtnSave = findViewById<Button>(R.id.builderBtnSave)
        builderBtnSave.setOnClickListener { saveLayout() }
        // White text on the accent tint fails 4.6:1 AA on light themes; switch to
        // ink based on surface brightness.
        builderBtnSave.setTextColor(if (NativeThemePaletteResolver.isLightColorInt(themePal.surfaceBg)) Color.BLACK else Color.WHITE)
        findViewById<Button>(R.id.builderBtnTemplateSave).setOnClickListener { showTemplateSaveDialog() }
        findViewById<Button>(R.id.builderBtnTemplateApply).setOnClickListener { showTemplateApplyDialog() }
        findViewById<Button>(R.id.builderBtnTemplateDelete).setOnClickListener { showTemplateDeleteDialog() }

        refreshPreview()
        fetchLayoutFromServer()
    }

    // ---- Block model ----
    data class BuilderBlock(val id: String, val type: String, val props: MutableMap<String, String>)

    private fun newBlockId(): String = "bw_${System.currentTimeMillis()}_${Math.random()}"

    private fun defaultProps(type: String): MutableMap<String, String> = when (type) {
        "heading" -> mapOf("text" to "New Heading", "level" to "2", "align" to "center").toMutableMap()
        "richtext" -> mapOf("body" to "Write something here...").toMutableMap()
        "image" -> mapOf("url" to "", "alt" to "Image", "width" to "auto").toMutableMap()
        "button" -> mapOf("text" to "Click me", "url" to "#", "variant" to "primary").toMutableMap()
        "card" -> mapOf("title" to "Card title", "body" to "Card body text.").toMutableMap()
        "iconlist" -> mapOf("items" to "Item one,Item two,Item three").toMutableMap()
        "notice" -> mapOf("kind" to "info", "message" to "This is a notice.").toMutableMap()
        "subjectgrid" -> mapOf("subject" to "Physics", "class" to "Class 12").toMutableMap()
        "faq" -> mapOf("question" to "Question?", "answer" to "The answer.").toMutableMap()
        "cta" -> mapOf("title" to "Get started", "body" to "Join us.", "btnText" to "Enroll now", "btnUrl" to "#").toMutableMap()
        else -> mutableMapOf()
    }

    // ---- Mutations ----
    private fun addWidget(type: String) {
        val block = BuilderBlock(newBlockId(), type, defaultProps(type))
        val index = if (selectedIndex >= 0) selectedIndex + 1 else blocks.size
        pushCommand(
            undo = { blocks.removeAt(index); selectedIndex = -1; rebuildUi() },
            redo = { blocks.add(index, block); selectedIndex = index; rebuildUi() }
        )
        blocks.add(index, block)
        selectedIndex = index
        isDirty = true
        rebuildUi()
        toast(getString(R.string.builder_block_added))
    }

    private fun selectBlock(index: Int) {
        selectedIndex = index
        rebuildUi()
        if (index >= 0) openSettingsSheet() else closeSettingsSheet()
    }

    private fun deleteBlock(index: Int) {
        if (index < 0 || index >= blocks.size) return
        val removed = blocks.removeAt(index)
        val wasSelected = selectedIndex == index
        if (selectedIndex > index) selectedIndex-- else if (selectedIndex == index) selectedIndex = -1
        pushCommand(
            undo = { blocks.add(index, removed); if (wasSelected) selectedIndex = index; rebuildUi() },
            redo = { blocks.removeAt(index); if (wasSelected) selectedIndex = -1; rebuildUi() }
        )
        isDirty = true
        rebuildUi()
        toast(getString(R.string.builder_block_removed))
    }

    private fun moveBlock(from: Int, to: Int) {
        if (from == to || from < 0 || to < 0 || from >= blocks.size || to >= blocks.size) return
        val block = blocks.removeAt(from)
        blocks.add(to, block)
        if (selectedIndex == from) selectedIndex = to
        else if (selectedIndex > from && selectedIndex <= to) selectedIndex--
        else if (selectedIndex < from && selectedIndex >= to) selectedIndex++
        isDirty = true
        rebuildUi()
    }

    private fun updateProp(index: Int, key: String, value: String) {
        if (index < 0 || index >= blocks.size) return
        val old = blocks[index].props[key] ?: ""
        blocks[index].props[key] = value
        pushCommand(
            undo = { blocks[index].props[key] = old; rebuildUi() },
            redo = { blocks[index].props[key] = value; rebuildUi() }
        )
        isDirty = true
        rebuildUi()
    }

    // ---- Command stack ----
    private fun pushCommand(undo: () -> Unit, redo: () -> Unit) {
        undoStack.add(Pair(undo, redo))
        redoStack.clear()
        if (undoStack.size > 50) undoStack.removeAt(0)
        updateActionBar()
    }

    private fun undo() {
        if (undoStack.isEmpty()) return
        val (u, r) = undoStack.removeAt(undoStack.lastIndex)
        u()
        redoStack.add(Pair(r, u))
        updateActionBar()
        toast(getString(R.string.builder_change_undone))
    }

    private fun redo() {
        if (redoStack.isEmpty()) return
        val (r, u) = redoStack.removeAt(redoStack.lastIndex)
        r()
        undoStack.add(Pair(u, r))
        updateActionBar()
        toast(getString(R.string.builder_change_redone))
    }

    // ---- UI ----
    private fun rebuildUi() {
        rebuildCanvas()
        rebuildOutline()
        updateActionBar()
    }

    private fun rebuildCanvas() {
        canvas.removeAllViews()
        if (blocks.isEmpty()) {
            findViewById<TextView>(R.id.builderCanvasEmpty).visibility = View.VISIBLE
            return
        }
        findViewById<TextView>(R.id.builderCanvasEmpty).visibility = View.GONE
        for (i in blocks.indices) {
            val b = blocks[i]
            val view = buildBlockView(i, b)
            canvas.addView(view)
        }
    }

    private fun buildBlockView(index: Int, b: BuilderBlock): LinearLayout {
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            setPadding(12, 12, 12, 12)
            setBackgroundResource(android.R.drawable.btn_default) // subtle border placeholder
        }
        // Real widget preview (sub-phase 5.2).
        val preview = when (b.type) {
            "heading" -> headingView(b)
            "richtext" -> richTextView(b)
            "image" -> imageView(b)
            "button" -> buttonView(b)
            "card" -> cardView(b)
            "iconlist" -> iconListView(b)
            "notice" -> noticeView(b)
            "subjectgrid" -> subjectGridView(b)
            "faq" -> faqView(b)
            "cta" -> ctaView(b)
            else -> TextView(this).apply { text = b.type; setTextColor(themePal.primaryInk) }
        }
        container.addView(preview)

        // Remove button (click does not bubble to container's selection handler).
        val remove = Button(this).apply {
            text = getString(R.string.builder_delete)
            setAllCaps(false)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            setOnClickListener { deleteBlock(index) }
        }
        container.addView(remove)

        container.setOnClickListener { selectBlock(index) }
        if (selectedIndex == index) {
            container.setBackgroundColor(themePal.accentColor) // themed selection highlight
        } else {
            container.setBackgroundColor(Color.TRANSPARENT)
        }
        return container
    }

    // ---- Widget preview renderers (sub-phase 5.2) ----

    private fun headingView(b: BuilderBlock): TextView {
        val tv = TextView(this).apply {
            text = b.props["text"] ?: "New Heading"
            setTextColor(themePal.primaryInk)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val level = (b.props["level"] ?: "2").toIntOrNull()?.coerceIn(1, 4) ?: 2
        tv.textSize = when (level) {
            1 -> 26f; 2 -> 22f; 3 -> 20f; else -> 18f
        }
        tv.gravity = when (b.props["align"]) {
            "left" -> Gravity.START; "right" -> Gravity.END; else -> Gravity.CENTER
        }
        return tv
    }

    private fun richTextView(b: BuilderBlock): TextView {
        val tv = TextView(this).apply {
            setTextColor(themePal.primaryInk)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val html = b.props["html"] ?: b.props["body"] ?: "Write something here..."
        tv.text = android.text.Html.fromHtml(html, android.text.Html.FROM_HTML_MODE_LEGACY)
        tv.textSize = 15f
        return tv
    }

    private fun imageView(b: BuilderBlock): LinearLayout {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val iv = ImageView(this).apply {
            layoutParams = LinearLayout.LayoutParams(120, 120)
            setScaleType(ImageView.ScaleType.CENTER_CROP)
            background = GradientDrawable().apply {
                setColor(themePal.panelBg)
                setShape(GradientDrawable.RECTANGLE)
                setCornerRadius(8f)
            }
            setImageResource(android.R.drawable.ic_menu_gallery)
            setColorFilter(themePal.secondaryInk)
            contentDescription = b.props["alt"] ?: "Image placeholder"
        }
        val src = b.props["src"] ?: ""
        if (src.isNotBlank()) {
            iv.setImageURI(Uri.parse(src))
        }
        wrap.addView(iv)
        val alt = b.props["alt"] ?: "Image"
        val altTv = TextView(this).apply {
            text = alt
            textSize = 13f
            setTextColor(themePal.secondaryInk)
            gravity = Gravity.CENTER
        }
        altTv.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = 6 }
        wrap.addView(altTv)
        val cap = b.props["caption"] ?: ""
        if (cap.isNotBlank()) {
            val capTv = TextView(this).apply {
                text = cap
                textSize = 12f
                setTextColor(themePal.secondaryInk)
                gravity = Gravity.CENTER
            }
            capTv.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = 4 }
            wrap.addView(capTv)
        }
        return wrap
    }

    private fun buttonView(b: BuilderBlock): LinearLayout {
        val btn = Button(this).apply {
            text = b.props["text"] ?: "Button"
            setAllCaps(false)
        }
        val wrap = LinearLayout(this).apply {
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        wrap.addView(btn)
        return wrap
    }

    private fun cardView(b: BuilderBlock): CardView {
        val card = CardView(this).apply {
            setRadius(8f)
            setCardBackgroundColor(themePal.surfaceBg)
            setUseCompatPadding(true)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val inner = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(12, 12, 12, 12)
        }
        val title = b.props["title"] ?: ""
        if (title.isNotBlank()) {
            val tv = TextView(this).apply {
                text = title
                textSize = 16f
                setTypeface(null, Typeface.BOLD)
                setTextColor(themePal.primaryInk)
            }
            tv.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            inner.addView(tv)
        }
        val body = b.props["body"] ?: ""
        if (body.isNotBlank()) {
            val tv = TextView(this).apply {
                text = body
                textSize = 14f
                setTextColor(themePal.primaryInk)
            }
            tv.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            inner.addView(tv)
        }
        val src = b.props["image"] ?: ""
        if (src.isNotBlank()) {
            val iv = ImageView(this).apply {
                layoutParams = LinearLayout.LayoutParams(80, 80)
                setImageResource(android.R.drawable.ic_menu_gallery)
                setColorFilter(themePal.secondaryInk)
                contentDescription = "Card image placeholder"
            }
            inner.addView(iv)
        }
        val footer = b.props["footer"] ?: ""
        if (footer.isNotBlank()) {
            val tv = TextView(this).apply {
                text = footer
                textSize = 12f
                setTextColor(themePal.secondaryInk)
            }
            tv.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            inner.addView(tv)
        }
        card.addView(inner)
        return card
    }

    private fun iconListView(b: BuilderBlock): LinearLayout {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val items = b.props["items"] ?: ""
        items.split("\n").forEach { line ->
            val trimmed = line.trim()
            if (trimmed.isBlank()) return@forEach
            val sep = trimmed.indexOf(' ')
            val icon = if (sep > 0) trimmed.substring(0, sep) else "\u25aa"
            val itemText = if (sep > 0) trimmed.substring(sep + 1) else trimmed
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            }
            val ic = TextView(this).apply {
                this.text = icon
                textSize = 17f
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            }
            val tv = TextView(this).apply {
                this.text = itemText
                textSize = 14f
                setTextColor(themePal.primaryInk)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
            row.addView(ic)
            row.addView(tv)
            row.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = 5 }
            wrap.addView(row)
        }
        return wrap
    }

    private fun noticeView(b: BuilderBlock): LinearLayout {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(10, 10, 10, 10)
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val kind = b.props["type"] ?: "info"
        val (bg, fg, border) = when (kind) {
            "warn" -> Triple(
                if (themePal.isDark) Color.parseColor("#3a3410") else Color.parseColor("#fff9c4"),
                if (themePal.isDark) Color.parseColor("#fbbf24") else Color.parseColor("#8d6e00"),
                if (themePal.isDark) Color.parseColor("#5b4614") else Color.parseColor("#ffe082")
            )
            "danger" -> Triple(
                if (themePal.isDark) Color.parseColor("#4a1a1a") else Color.parseColor("#ffcdd2"),
                if (themePal.isDark) Color.parseColor("#ef4444") else Color.parseColor("#b71c1c"),
                if (themePal.isDark) Color.parseColor("#6b2121") else Color.parseColor("#ef9a9a")
            )
            "success" -> Triple(
                if (themePal.isDark) Color.parseColor("#1a3a1a") else Color.parseColor("#c8e6c9"),
                if (themePal.isDark) Color.parseColor("#4ade80") else Color.parseColor("#1b5e20"),
                if (themePal.isDark) Color.parseColor("#166534") else Color.parseColor("#a5d6a7")
            )
            else -> Triple(
                if (themePal.isDark) Color.parseColor("#1a2a4a") else Color.parseColor("#bbdefb"),
                if (themePal.isDark) Color.parseColor("#60a5fa") else Color.parseColor("#0d47a1"),
                if (themePal.isDark) Color.parseColor("#1e3a5f") else Color.parseColor("#90caf9")
            )
        }
        wrap.background = GradientDrawable().apply {
            setColor(bg)
            setCornerRadius(8f)
            setStroke(1, border)
        }
        val badge = TextView(this).apply {
            text = kind.substring(0, 1).uppercase() + kind.substring(1)
            textSize = 11f
            setTypeface(null, Typeface.BOLD)
            setTextColor(fg)
        }
        val msg = TextView(this).apply {
            text = b.props["message"] ?: ""
            textSize = 14f
            setTextColor(fg)
        }
        msg.layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { leftMargin = 8 }
        wrap.addView(badge)
        wrap.addView(msg)
        return wrap
    }

    private fun subjectGridView(b: BuilderBlock): GridLayout {
        val grid = GridLayout(this).apply {
            columnCount = (b.props["cols"] ?: "3").toIntOrNull()?.coerceIn(1, 4) ?: 3
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val subjects = (b.props["subjects"] ?: "Physics,Chemistry,Maths,Biology").split(",").map { it.trim() }.filter { it.isNotBlank() }
        val chipLp = GridLayout.LayoutParams().apply {
            width = ViewGroup.LayoutParams.WRAP_CONTENT
            height = ViewGroup.LayoutParams.WRAP_CONTENT
            setMargins(4, 4, 4, 4)
        }
        subjects.forEach { subj ->
            val chip = TextView(this).apply {
                text = subj
                textSize = 13f
                setTextColor(themePal.primaryInk)
                gravity = Gravity.CENTER
                setPadding(10, 6, 10, 6)
                background = GradientDrawable().apply {
                    setColor(themePal.surfaceBg)
                    setCornerRadius(16f)
                    setStroke(1, themePal.borderColor)
                }
                layoutParams = chipLp
            }
            grid.addView(chip)
        }
        return grid
    }

    private fun faqView(b: BuilderBlock): LinearLayout {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        val raw = b.props["questions"] ?: ""
        raw.split("\n").forEach { line ->
            val trimmed = line.trim()
            if (trimmed.isBlank()) return@forEach
            val sep = trimmed.indexOf("::")
            val q = if (sep >= 0) trimmed.substring(0, sep).trim() else trimmed
            val a = if (sep >= 0) trimmed.substring(sep + 2).trim() else ""
            val item = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = 6; bottomMargin = 6 }
                background = GradientDrawable().apply {
                    setColor(themePal.surfaceBg)
                    setCornerRadius(6f)
                    setStroke(1, themePal.borderColor)
                }
            }
            val qTv = TextView(this).apply {
                text = "Q. $q"
                textSize = 14f
                setTypeface(null, Typeface.BOLD)
                setTextColor(themePal.primaryInk)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
                setPadding(12, 10, 12, 6)
                isClickable = true
            }
            val aTv = TextView(this).apply {
                text = "A. $a"
                textSize = 13f
                setTextColor(themePal.secondaryInk)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
                setPadding(12, 0, 12, 10)
                visibility = View.GONE
            }
            qTv.setOnClickListener { aTv.visibility = if (aTv.visibility == View.VISIBLE) View.GONE else View.VISIBLE }
            item.addView(qTv)
            item.addView(aTv)
            wrap.addView(item)
        }
        return wrap
    }

    private fun ctaView(b: BuilderBlock): LinearLayout {
        val wrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(14, 14, 14, 14)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            background = GradientDrawable().apply {
                setColor(themePal.panelBg)
                setCornerRadius(8f)
                setStroke(1, themePal.accentColor)
            }
        }
        val title = b.props["title"] ?: "Get started"
        val body = b.props["body"] ?: ""
        val btnText = b.props["buttonText"] ?: "Enroll now"
        val tvTitle = TextView(this).apply {
            text = title
            textSize = 18f
            setTypeface(null, Typeface.BOLD)
            setTextColor(themePal.primaryInk)
            gravity = Gravity.CENTER
        }
        tvTitle.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        val tvBody = TextView(this).apply {
            text = body
            textSize = 14f
            setTextColor(themePal.secondaryInk)
            gravity = Gravity.CENTER
        }
        tvBody.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        val btn = Button(this).apply {
            text = btnText
            setAllCaps(false)
        }
        wrap.addView(tvTitle)
        wrap.addView(tvBody)
        wrap.addView(btn)
        return wrap
    }

    private fun rebuildOutline() {
        outlineList.removeAllViews()
        if (blocks.isEmpty()) return
        for (i in blocks.indices) {
            val b = blocks[i]
            val item = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
                setPadding(8, 6, 8, 6)
            }
            val label = TextView(this).apply {
                text = "${i + 1}. ${typeLabel(b.type)}"
                textSize = 13f
                setTextColor(themePal.primaryInk)
            }
            val controls = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            }
            fun moveBtn(text: String, delta: Int) = Button(this).apply {
                this.text = text
                setAllCaps(false)
                setOnClickListener { moveBlock(i, i + delta) }
                isEnabled = (i + delta) in 0 until blocks.size
            }
            controls.addView(moveBtn("\u2191", -1))
            controls.addView(moveBtn("\u2193", 1))
            controls.addView(Button(this).apply {
                text = getString(R.string.builder_delete)
                setAllCaps(false)
                setOnClickListener { deleteBlock(i) }
            })
            item.addView(label)
            item.addView(controls)
            item.setOnClickListener { selectBlock(i) }
            if (selectedIndex == i) {
                // Theme-aware selection highlight (light blue washes out on dark).
                item.setBackgroundColor(if (themePal.isDark) Color.parseColor("#1F2937") else Color.parseColor("#E3F2FD"))
            }
            outlineList.addView(item)
        }
    }

    private fun typeLabel(type: String): String = when (type) {
        "heading" -> getString(R.string.widget_heading)
        "richtext" -> getString(R.string.widget_richtext)
        "image" -> getString(R.string.widget_image)
        "button" -> getString(R.string.widget_button)
        "card" -> getString(R.string.widget_card)
        "iconlist" -> getString(R.string.widget_iconlist)
        "notice" -> getString(R.string.widget_notice)
        "subjectgrid" -> getString(R.string.widget_subjectgrid)
        "faq" -> getString(R.string.widget_faq)
        "cta" -> getString(R.string.widget_cta)
        else -> type
    }

    private fun updateActionBar() {
        findViewById<Button>(R.id.builderBtnUndo).isEnabled = undoStack.isNotEmpty()
        findViewById<Button>(R.id.builderBtnRedo).isEnabled = redoStack.isNotEmpty()
    }

    private fun cyclePreview() {
        previewSize = when (previewSize) {
            "desktop" -> "tablet"
            "tablet" -> "mobile"
            else -> "desktop"
        }
        refreshPreview()
        val btn = findViewById<Button>(R.id.builderBtnPreview)
        btn.text = when (previewSize) {
            "desktop" -> getString(R.string.builder_preview_desktop)
            "tablet" -> getString(R.string.builder_preview_tablet)
            else -> getString(R.string.builder_preview_mobile)
        }
    }

    private fun refreshPreview() {
        val wrap = findViewById<LinearLayout>(R.id.builderCanvasWrap)
        val params = wrap.layoutParams
        when (previewSize) {
            "desktop" -> params.width = ViewGroup.LayoutParams.MATCH_PARENT
            "tablet" -> params.width = 768
            else -> params.width = 375
        }
        wrap.layoutParams = params
        val padding = when (previewSize) { "mobile" -> 8; "tablet" -> 16; else -> 24 }
        canvas.setPadding(padding, padding, padding, padding)
    }

    // ---- Sub-phase 5.6 — Consistent rendering (server layout fetch) ----

    private fun fetchLayoutFromServer() {
        lifecycleScope.launch {
            val res = withContext(Dispatchers.IO) {
                AdminPanelManager.getBuilderLayout(this@BuilderActivity)
            }
            withContext(Dispatchers.Main) {
                if (!res.isSuccess) {
                    // Server unavailable — silently keep local canvas
                    return@withContext
                }
                if (isDirty || undoStack.isNotEmpty()) {
                    // Preserve unsaved local edits made before initial fetch completed
                    return@withContext
                }
                val json = res.getOrNull() ?: "{}"
                try {
                    val root = JSONObject(json)
                    val builder = root.optJSONObject("builder") ?: JSONObject()
                    val layout = builder.optJSONObject("layout")
                    if (layout == null) return@withContext
                    blocks.clear()
                    val widgets = layout.optJSONArray("widgets") ?: JSONArray()
                    for (i in 0 until widgets.length()) {
                        val w = widgets.getJSONObject(i)
                        val props = mutableMapOf<String, String>()
                        val pObj = w.optJSONObject("props") ?: JSONObject()
                        val keys = pObj.keys()
                        while (keys.hasNext()) {
                            val k = keys.next()
                            props[k] = pObj.optString(k, "")
                        }
                        blocks.add(BuilderBlock(w.optString("id", ""), w.optString("type", "richtext"), props))
                    }
                    selectedIndex = if (blocks.isNotEmpty()) 0 else -1
                    rebuildUi()
                } catch (e: Exception) {
                    // Silent fail — keep local canvas
                }
            }
        }
    }

    // ---- Settings bottom sheet ----
    private var settingsSheet: BottomSheetDialog? = null

    private fun openSettingsSheet() {
        if (selectedIndex < 0) return
        val b = blocks[selectedIndex]
        val sheet = BottomSheetDialog(this)
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            setPadding(16, 16, 16, 16)
        }
        val title = TextView(this).apply {
            text = getString(R.string.builder_block_settings)
            textSize = 16f
            setTextColor(themePal.primaryInk)
        }
        content.addView(title)
        content.addView(View(this).apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1) })
        settingsFields(b, content)
        content.addView(View(this).apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 8) })
        val done = Button(this).apply {
            text = getString(android.R.string.ok)
            setAllCaps(false)
            setOnClickListener { sheet.dismiss() }
        }
        content.addView(done)
        sheet.setContentView(content)
        sheet.show()
        settingsSheet = sheet
    }

    private fun closeSettingsSheet() {
        settingsSheet?.dismiss()
        settingsSheet = null
    }

    private fun settingsFields(b: BuilderBlock, container: LinearLayout) {
        val fields = when (b.type) {
            "heading" -> listOf("text" to R.string.prop_text, "level" to R.string.prop_level, "align" to R.string.prop_align)
            "richtext" -> listOf("body" to R.string.prop_body)
            "image" -> listOf("url" to R.string.prop_url, "alt" to R.string.prop_alt, "width" to R.string.prop_width)
            "button" -> listOf("text" to R.string.prop_button_text, "url" to R.string.prop_url, "variant" to R.string.prop_variant)
            "card" -> listOf("title" to R.string.prop_title, "body" to R.string.prop_body)
            "iconlist" -> listOf("items" to R.string.prop_items)
            "notice" -> listOf("kind" to R.string.prop_kind, "message" to R.string.prop_message)
            "subjectgrid" -> listOf("subject" to R.string.prop_subject, "class" to R.string.prop_class)
            "faq" -> listOf("question" to R.string.prop_question, "answer" to R.string.prop_answer)
            "cta" -> listOf("title" to R.string.prop_title, "body" to R.string.prop_body, "btnText" to R.string.prop_button_text, "btnUrl" to R.string.prop_url)
            else -> emptyList()
        }
        for ((key, labelRes) in fields) {
            val current = b.props[key] ?: ""
            val label = TextView(this).apply {
                text = getString(labelRes)
                textSize = 13f
                setTextColor(themePal.secondaryInk)
            }
            container.addView(label)
            val input = when (key) {
                "level" -> levelSpinner(current)
                "align" -> alignSpinner(current)
                "width" -> widthSpinner(current)
                "variant" -> variantSpinner(current)
                "kind" -> kindSpinner(current)
                else -> editText(current)
            }
            input.setOnFocusChangeListener { _, hasFocus ->
                if (!hasFocus) saveField(b, key, inputValue(input))
            }
            // Also save on text change for EditText via a watcher-less blur approach is enough for foundation.
            container.addView(input)
            container.addView(View(this).apply { layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 6) })
        }
    }

    private fun editText(text: String): TextView {
        val et = android.widget.EditText(this)
        et.setText(text)
        et.setSingleLine(true)
        et.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        return et
    }

    private fun spinner(current: String, options: List<String>): android.widget.Spinner {
        val sp = android.widget.Spinner(this)
        val adapter = android.widget.ArrayAdapter(this, android.R.layout.simple_spinner_item, options.toTypedArray())
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
        sp.adapter = adapter
        sp.setSelection(options.indexOf(current).coerceAtLeast(0))
        sp.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        return sp
    }

    private fun levelSpinner(current: String) = spinner(current, listOf("1", "2", "3", "4", "5", "6"))
    private fun alignSpinner(current: String) = spinner(current, listOf("left", "center", "right"))
    private fun widthSpinner(current: String) = spinner(current, listOf("auto", "50%", "100%"))
    private fun variantSpinner(current: String) = spinner(current, listOf("primary", "outline", "ghost"))
    private fun kindSpinner(current: String) = spinner(current, listOf("info", "warn", "danger"))

    private fun inputValue(view: View): String = when (view) {
        is android.widget.EditText -> view.text.toString()
        is android.widget.Spinner -> view.selectedItem.toString()
        else -> ""
    }

    private fun saveField(b: BuilderBlock, key: String, value: String) {
        val index = blocks.indexOf(b)
        if (index >= 0) updateProp(index, key, value)
    }

    // ---- Persistence ----
    private fun saveLayout() {
        val btn = findViewById<Button>(R.id.builderBtnSave)
        btn.isEnabled = false
        toast(getString(R.string.builder_saving))
        val payload = JSONObject().apply {
            put("version", "1.0.0")
            put("page", "home")
            put("layout", blocksJson())
        }
        lifecycleScope.launch {
            val res = withContext(Dispatchers.IO) {
                AdminPanelManager.saveBuilderLayout(this@BuilderActivity, payload.toString())
            }
            withContext(Dispatchers.Main) {
                btn.isEnabled = true
                if (res.isSuccess) {
                    isDirty = false
                    toast(getString(R.string.builder_saved))
                } else {
                    toast(getString(R.string.builder_save_failed))
                }
            }
        }
    }

    // ---- Sub-phase 5.5 — Templates ----

    private fun showTemplateSaveDialog() {
        val input = android.widget.EditText(this)
        input.hint = getString(R.string.builder_template_name)
        input.inputType = android.text.InputType.TYPE_CLASS_TEXT
        val catInput = android.widget.EditText(this)
        catInput.hint = getString(R.string.builder_template_category)
        catInput.inputType = android.text.InputType.TYPE_CLASS_TEXT
        val layout = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            addView(input)
            addView(catInput)
        }
        android.app.AlertDialog.Builder(this)
            .setTitle(getString(R.string.builder_template_save))
            .setView(layout)
            .setPositiveButton(getString(android.R.string.ok)) { _, _ ->
                val name = input.text.toString().trim()
                val category = catInput.text.toString().trim().takeIf { it.isNotEmpty() } ?: "untitled"
                if (name.isEmpty()) {
                    toast("Template name required")
                    return@setPositiveButton
                }
                val payload = JSONObject().apply {
                    put("name", name)
                    put("category", category)
                    put("layout", blocksJson())
                }
                lifecycleScope.launch {
                    val res = withContext(Dispatchers.IO) {
                        AdminPanelManager.saveBuilderTemplate(this@BuilderActivity, name, category, payload.toString())
                    }
                    withContext(Dispatchers.Main) {
                        if (res.isSuccess) {
                            toast(getString(R.string.builder_template_saved))
                        } else {
                            toast(res.exceptionOrNull()?.message ?: "Template save failed")
                        }
                    }
                }
            }
            .setNegativeButton(getString(android.R.string.cancel), null)
            .show()
    }

    private fun showTemplateApplyDialog() {
        lifecycleScope.launch {
            val res = withContext(Dispatchers.IO) {
                AdminPanelManager.getBuilderTemplates(this@BuilderActivity)
            }
            withContext(Dispatchers.Main) {
                if (!res.isSuccess) {
                    toast(res.exceptionOrNull()?.message ?: "Failed to load templates")
                    return@withContext
                }
                val json = res.getOrNull() ?: "{}"
                try {
                    val root = JSONObject(json)
                    val templates = root.optJSONArray("templates") ?: JSONArray()
                    if (templates.length() == 0) {
                        toast(getString(R.string.builder_template_no_templates))
                        return@withContext
                    }
                    val names = ArrayList<String>()
                    val ids = ArrayList<String>()
                    for (i in 0 until templates.length()) {
                        val t = templates.getJSONObject(i)
                        ids.add(t.optString("templateId", ""))
                        names.add("${t.optString("name", "Untitled")} [${t.optString("category", "untitled")}]")
                    }
                    android.app.AlertDialog.Builder(this@BuilderActivity)
                        .setTitle(getString(R.string.builder_template_apply))
                        .setItems(names.toTypedArray()) { _, which ->
                            val templateId = ids[which]
                            android.app.AlertDialog.Builder(this@BuilderActivity)
                                .setTitle(getString(R.string.builder_template_apply_confirm))
                                .setPositiveButton(getString(R.string.builder_template_apply)) { _, _ ->
                                    applyTemplateFromServer(templateId)
                                }
                                .setNegativeButton(getString(android.R.string.cancel), null)
                                .show()
                        }
                        .setNegativeButton(getString(android.R.string.cancel), null)
                        .show()
                } catch (e: Exception) {
                    toast("Failed to parse templates: ${e.message}")
                }
            }
        }
    }

    private fun showTemplateDeleteDialog() {
        lifecycleScope.launch {
            val res = withContext(Dispatchers.IO) {
                AdminPanelManager.getBuilderTemplates(this@BuilderActivity)
            }
            withContext(Dispatchers.Main) {
                if (!res.isSuccess) {
                    toast(res.exceptionOrNull()?.message ?: "Failed to load templates")
                    return@withContext
                }
                val json = res.getOrNull() ?: "{}"
                try {
                    val root = JSONObject(json)
                    val templates = root.optJSONArray("templates") ?: JSONArray()
                    if (templates.length() == 0) {
                        toast(getString(R.string.builder_template_no_templates))
                        return@withContext
                    }
                    val names = ArrayList<String>()
                    val ids = ArrayList<String>()
                    for (i in 0 until templates.length()) {
                        val t = templates.getJSONObject(i)
                        ids.add(t.optString("templateId", ""))
                        names.add("${t.optString("name", "Untitled")} [${t.optString("category", "untitled")}]")
                    }
                    android.app.AlertDialog.Builder(this@BuilderActivity)
                        .setTitle(getString(R.string.builder_template_delete))
                        .setItems(names.toTypedArray()) { _, which ->
                            val templateId = ids[which]
                            android.app.AlertDialog.Builder(this@BuilderActivity)
                                .setTitle("Delete template?")
                                .setPositiveButton(getString(android.R.string.ok)) { _, _ ->
                                    deleteTemplateFromServer(templateId)
                                }
                                .setNegativeButton(getString(android.R.string.cancel), null)
                                .show()
                        }
                        .setNegativeButton(getString(android.R.string.cancel), null)
                        .show()
                } catch (e: Exception) {
                    toast("Failed to parse templates: ${e.message}")
                }
            }
        }
    }

    private fun applyTemplateFromServer(templateId: String) {
        toast(getString(R.string.builder_template_creating))
        lifecycleScope.launch {
            val res = withContext(Dispatchers.IO) {
                AdminPanelManager.getBuilderTemplates(this@BuilderActivity)
            }
            withContext(Dispatchers.Main) {
                if (!res.isSuccess) {
                    toast(res.exceptionOrNull()?.message ?: "Failed to load templates")
                    return@withContext
                }
                val json = res.getOrNull() ?: "{}"
                try {
                    val root = JSONObject(json)
                    val templates = root.optJSONArray("templates") ?: JSONArray()
                    var target: JSONObject? = null
                    for (i in 0 until templates.length()) {
                        val t = templates.getJSONObject(i)
                        if (t.optString("templateId", "") == templateId) {
                            target = t
                            break
                        }
                    }
                    if (target == null) {
                        toast("Template not found")
                        return@withContext
                    }
                    val layout = target.optJSONObject("layout")
                    if (layout == null) {
                        toast("Template has no layout")
                        return@withContext
                    }
                    // Apply layout to canvas
                    blocks.clear()
                    val widgets = layout.optJSONArray("widgets") ?: JSONArray()
                    for (i in 0 until widgets.length()) {
                        val w = widgets.getJSONObject(i)
                        val props = mutableMapOf<String, String>()
                        val pObj = w.optJSONObject("props") ?: JSONObject()
                        val keys = pObj.keys()
                        while (keys.hasNext()) {
                            val k = keys.next()
                            props[k] = pObj.optString(k, "")
                        }
                        blocks.add(BuilderBlock(w.optString("id", ""), w.optString("type", "richtext"), props))
                    }
                    selectedIndex = if (blocks.isNotEmpty()) 0 else -1
                    isDirty = true
                    rebuildUi()
                    toast(getString(R.string.builder_template_saved))
                } catch (e: Exception) {
                    toast("Failed to apply template: ${e.message}")
                }
            }
        }
    }

    private fun deleteTemplateFromServer(templateId: String) {
        lifecycleScope.launch {
            val res = withContext(Dispatchers.IO) {
                AdminPanelManager.deleteBuilderTemplate(this@BuilderActivity, templateId)
            }
            withContext(Dispatchers.Main) {
                if (res.isSuccess) {
                    toast(getString(R.string.builder_template_deleted))
                } else {
                    toast(res.exceptionOrNull()?.message ?: "Template delete failed")
                }
            }
        }
    }

    private fun blocksJson(): JSONArray {
        val arr = JSONArray()
        for (b in blocks) {
            val obj = JSONObject().apply {
                put("id", b.id)
                put("type", b.type)
                put("props", JSONObject(b.props))
            }
            arr.put(obj)
        }
        return arr
    }

    private fun toast(msg: CharSequence) {
        runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_SHORT).show() }
    }

    // Keep a reference so the sheet isn't GC'd while shown (handled by BottomSheetDialog).
}