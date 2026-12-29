package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.res.ColorStateList
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.InputType
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.abhyasos.prep.theme.NativeThemePalette
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.switchmaterial.SwitchMaterial
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlin.math.roundToInt

/**
 * Reusable themed BottomSheet for configuring OpenCode / OpenAI-compatible
 * BYO API Key settings from either [SettingsActivity] or [OnlineAiClassActivity].
 */
@SuppressLint("SetTextI18n")
internal fun showOpenCodeConfigSheet(
    activity: AppCompatActivity,
    onSaved: (OpenCodeConfigSnapshot) -> Unit
) {
    val isEn = AppPreferences.getStudyMedium(activity) == StudyMedium.ENGLISH
    val pal: NativeThemePalette = NativeThemePaletteResolver.resolve(activity)
    val dp = activity.resources.displayMetrics.density
    val cfg = OpenCodeAiClient.getConfig(activity)

    val dialog = BottomSheetDialog(activity)
    val scroll = android.widget.ScrollView(activity)
    val root = LinearLayout(activity).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(pal.panelBg)
        val p = (16 * dp).roundToInt()
        setPadding(p, p, p, (24 * dp).roundToInt())
    }
    scroll.addView(root)

    fun makeLabel(txt: String): TextView = TextView(activity).apply {
        text = txt
        setTextColor(pal.secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.8f)
        setTypeface(null, Typeface.BOLD)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (10 * dp).roundToInt(); bottomMargin = (4 * dp).roundToInt() }
    }

    fun styleInputBox(et: EditText) {
        et.setTextColor(pal.primaryInk)
        et.setHintTextColor(pal.secondaryInk)
        et.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
        et.setPadding((12 * dp).roundToInt(), (10 * dp).roundToInt(), (12 * dp).roundToInt(), (10 * dp).roundToInt())
        et.background = GradientDrawable().apply {
            cornerRadius = 10 * dp
            setColor(pal.inputBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), pal.borderColor)
        }
    }

    fun makeSpinnerAdapter(items: List<String>): ArrayAdapter<String> {
        return object : ArrayAdapter<String>(activity, android.R.layout.simple_spinner_item, items) {
            override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
                val tv = super.getView(position, convertView, parent) as TextView
                tv.setTextColor(pal.primaryInk)
                tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.2f)
                tv.setPadding((12 * dp).roundToInt(), (10 * dp).roundToInt(), (12 * dp).roundToInt(), (10 * dp).roundToInt())
                return tv
            }

            override fun getDropDownView(position: Int, convertView: View?, parent: ViewGroup): View {
                val tv = super.getDropDownView(position, convertView, parent) as TextView
                tv.setBackgroundColor(pal.panelBg)
                tv.setTextColor(pal.primaryInk)
                tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.2f)
                tv.setPadding((14 * dp).roundToInt(), (12 * dp).roundToInt(), (14 * dp).roundToInt(), (12 * dp).roundToInt())
                return tv
            }
        }
    }

    // Header
    val header = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }
    val titleCol = LinearLayout(activity).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    titleCol.addView(TextView(activity).apply {
        text = if (isEn) "🌐 OpenCode Online AI (BYO Key)" else "🌐 OpenCode ऑनलाइन AI (अपनी API Key)"
        setTextColor(pal.primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setTypeface(null, Typeface.BOLD)
    })
    titleCol.addView(TextView(activity).apply {
        text = if (isEn) {
            "Use your own OpenCode / OpenRouter / Gemini / OpenAI key. Encrypted on device with Android Keystore."
        } else {
            "अपनी OpenCode / OpenRouter / Gemini / OpenAI Key डालें। Key सुरक्षित (Encrypted) स्टोर होती है।"
        }
        setTextColor(pal.secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
    })
    val btnClose = TextView(activity).apply {
        text = "✕"
        gravity = Gravity.CENTER
        setTextColor(pal.secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
        layoutParams = LinearLayout.LayoutParams((44 * dp).roundToInt(), (44 * dp).roundToInt())
        setOnClickListener { dialog.dismiss() }
    }
    header.addView(titleCol)
    header.addView(btnClose)
    root.addView(header)

    val swEnabled = SwitchMaterial(activity).apply {
        text = if (isEn) "Enable OpenCode Online AI" else "OpenCode ऑनलाइन AI चालू करें"
        isChecked = cfg.enabled
        setTextColor(pal.primaryInk)
        thumbTintList = ColorStateList.valueOf(pal.accentColor)
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (10 * dp).roundToInt() }
    }
    root.addView(swEnabled)

    val swPreferOnline = SwitchMaterial(activity).apply {
        text = if (isEn) "Prefer OpenCode when online (auto-fallback offline)" else "ऑनलाइन होने पर OpenCode उपयोग करें (ऑफ़लाइन फ़ॉलबैक)"
        isChecked = cfg.preferOnline
        setTextColor(pal.primaryInk)
        thumbTintList = ColorStateList.valueOf(pal.accentColor)
    }
    root.addView(swPreferOnline)

    // Provider preset spinner
    root.addView(makeLabel(if (isEn) "Provider Preset" else "AI प्रदाता (Provider)"))
    val presets = OpenCodeProviderPreset.entries
    val spProvider = Spinner(activity).apply {
        adapter = makeSpinnerAdapter(presets.map { if (isEn) it.labelEn else it.labelHi })
        background = GradientDrawable().apply {
            cornerRadius = 10 * dp
            setColor(pal.inputBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), pal.borderColor)
        }
    }
    val initProviderIdx = presets.indexOfFirst { it.id == cfg.providerId }.coerceAtLeast(0)
    spProvider.setSelection(initProviderIdx, false)
    root.addView(spProvider)

    // Base URL
    root.addView(makeLabel(if (isEn) "HTTPS Base URL (OpenAI-Compatible)" else "HTTPS Base URL (OpenAI-Compatible)"))
    val etBaseUrl = EditText(activity).apply {
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
        hint = "https://opencode.ai/zen/v1"
        setText(cfg.baseUrl)
    }
    styleInputBox(etBaseUrl)
    root.addView(etBaseUrl)

    // Model ID + Quick preset chips
    root.addView(makeLabel(if (isEn) "Model ID" else "मॉडल ID"))
    val etModel = EditText(activity).apply {
        inputType = InputType.TYPE_CLASS_TEXT
        hint = "qwen3-coder"
        setText(cfg.model)
    }
    styleInputBox(etModel)
    root.addView(etModel)

    val modelChipScroll = android.widget.HorizontalScrollView(activity).apply {
        isHorizontalScrollBarEnabled = false
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (6 * dp).roundToInt() }
    }
    val modelChipRow = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
    }
    modelChipScroll.addView(modelChipRow)
    root.addView(modelChipScroll)

    fun refreshModelChips(preset: OpenCodeProviderPreset) {
        modelChipRow.removeAllViews()
        preset.suggestedModels.forEach { mId ->
            val chip = MaterialButton(activity, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = mId
                isAllCaps = false
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                setTextColor(pal.primaryInk)
                backgroundTintList = ColorStateList.valueOf(pal.inputBg)
                strokeColor = ColorStateList.valueOf(pal.borderColor)
                cornerRadius = (16 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                minHeight = (34 * dp).roundToInt()
                setPadding((10 * dp).roundToInt(), 0, (10 * dp).roundToInt(), 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    (34 * dp).roundToInt()
                ).apply { marginEnd = (6 * dp).roundToInt() }
                setOnClickListener { etModel.setText(mId) }
            }
            modelChipRow.addView(chip)
        }
        modelChipScroll.visibility = if (preset.suggestedModels.isEmpty()) View.GONE else View.VISIBLE
    }
    refreshModelChips(presets[initProviderIdx])

    spProvider.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
        override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
            val picked = presets.getOrElse(position) { OpenCodeProviderPreset.OPENCODE_ZEN }
            if (picked != OpenCodeProviderPreset.CUSTOM) {
                etBaseUrl.setText(picked.defaultBaseUrl)
                etModel.setText(picked.defaultModel)
            }
            refreshModelChips(picked)
        }
        override fun onNothingSelected(parent: AdapterView<*>?) = Unit
    }

    // API Key
    val keyStatusTxt = if (cfg.hasApiKey) {
        if (isEn) "API Key (Saved: ${cfg.apiKeyMask})" else "API Key (सेव: ${cfg.apiKeyMask})"
    } else {
        if (isEn) "API Key (Not set)" else "API Key (सेट नहीं है)"
    }
    root.addView(makeLabel(keyStatusTxt))
    val etApiKey = EditText(activity).apply {
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        hint = if (cfg.hasApiKey) {
            if (isEn) "Leave blank to keep existing key" else "मौजूदा Key रखने के लिए खाली छोड़ें"
        } else {
            "sk-... / oc-... / AIza..."
        }
    }
    styleInputBox(etApiKey)
    root.addView(etApiKey)

    val tvTestStatus = TextView(activity).apply {
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTextColor(pal.secondaryInk)
        visibility = View.GONE
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (8 * dp).roundToInt() }
    }
    root.addView(tvTestStatus)

    val btnRow = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (14 * dp).roundToInt() }
    }

    val btnTest = MaterialButton(activity, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
        text = if (isEn) "⚡ Test" else "⚡ टेस्ट"
        isAllCaps = false
        setTextColor(pal.accentColor)
        strokeColor = ColorStateList.valueOf(pal.accentColor)
        backgroundTintList = ColorStateList.valueOf(pal.inputBg)
        cornerRadius = (10 * dp).roundToInt()
        layoutParams = LinearLayout.LayoutParams(0, (48 * dp).roundToInt(), 0.9f)
            .apply { marginEnd = (8 * dp).roundToInt() }
    }

    val btnSave = MaterialButton(activity).apply {
        text = if (isEn) "💾 Save OpenCode" else "💾 सहेजें"
        isAllCaps = false
        setTextColor(pal.onAccentInk)
        backgroundTintList = ColorStateList.valueOf(pal.brandSolid)
        cornerRadius = (10 * dp).roundToInt()
        layoutParams = LinearLayout.LayoutParams(0, (48 * dp).roundToInt(), 1.2f)
    }

    fun persistCurrentInputs(): Result<OpenCodeConfigSnapshot> {
        val pickedPreset = presets.getOrElse(spProvider.selectedItemPosition) { OpenCodeProviderPreset.OPENCODE_ZEN }
        return OpenCodeAiClient.saveConfig(
            context = activity,
            enabled = swEnabled.isChecked,
            providerId = pickedPreset.id,
            baseUrl = etBaseUrl.text?.toString().orEmpty(),
            model = etModel.text?.toString().orEmpty(),
            newApiKeyOrNull = etApiKey.text?.toString(),
            clearKey = false,
            preferOnline = swPreferOnline.isChecked
        )
    }

    btnTest.setOnClickListener {
        val saved = persistCurrentInputs()
        saved.onFailure { err ->
            tvTestStatus.visibility = View.VISIBLE
            tvTestStatus.setTextColor(android.graphics.Color.parseColor("#DC2626"))
            tvTestStatus.text = err.message ?: "Invalid configuration"
            return@setOnClickListener
        }
        val latest = saved.getOrThrow()
        if (!latest.hasApiKey) {
            tvTestStatus.visibility = View.VISIBLE
            tvTestStatus.setTextColor(android.graphics.Color.parseColor("#DC2626"))
            tvTestStatus.text = if (isEn) "Enter an API key first to test." else "टेस्ट करने के लिए पहले API Key डालें।"
            return@setOnClickListener
        }
        btnTest.isEnabled = false
        tvTestStatus.visibility = View.VISIBLE
        tvTestStatus.setTextColor(pal.secondaryInk)
        tvTestStatus.text = if (isEn) "⏳ Testing connection to ${latest.model}..." else "⏳ कनेक्शन टेस्ट हो रहा है..."
        activity.lifecycleScope.launch {
            val testRes = withContext(Dispatchers.IO) { OpenCodeAiClient.testConnection(activity) }
            btnTest.isEnabled = true
            testRes.onSuccess { (ms, reply) ->
                tvTestStatus.setTextColor(android.graphics.Color.parseColor("#10B981"))
                tvTestStatus.text = "✓ Connected in ${ms}ms: ${reply.take(80)}"
                onSaved(OpenCodeAiClient.getConfig(activity))
            }.onFailure { err ->
                tvTestStatus.setTextColor(android.graphics.Color.parseColor("#DC2626"))
                tvTestStatus.text = "✕ ${err.message ?: "Connection failed"}"
            }
        }
    }

    btnSave.setOnClickListener {
        val res = persistCurrentInputs()
        res.onSuccess { nextCfg ->
            onSaved(nextCfg)
            Toast.makeText(
                activity,
                if (isEn) "✓ OpenCode AI settings saved." else "✓ OpenCode AI सेटिंग्स सहेजी गईं।",
                Toast.LENGTH_SHORT
            ).show()
            dialog.dismiss()
        }.onFailure { err ->
            tvTestStatus.visibility = View.VISIBLE
            tvTestStatus.setTextColor(android.graphics.Color.parseColor("#DC2626"))
            tvTestStatus.text = err.message ?: "Could not save OpenCode settings."
        }
    }

    btnRow.addView(btnTest)
    btnRow.addView(btnSave)
    root.addView(btnRow)

    if (cfg.hasApiKey) {
        val btnClearKey = MaterialButton(activity, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = if (isEn) "🗑 Remove Saved API Key" else "🗑 सेव API Key हटाएँ"
            isAllCaps = false
            setTextColor(android.graphics.Color.parseColor("#DC2626"))
            strokeColor = ColorStateList.valueOf(android.graphics.Color.parseColor("#DC2626"))
            backgroundTintList = ColorStateList.valueOf(pal.inputBg)
            cornerRadius = (10 * dp).roundToInt()
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                (46 * dp).roundToInt()
            ).apply { topMargin = (8 * dp).roundToInt() }
            setOnClickListener {
                OpenCodeAiClient.saveConfig(
                    context = activity,
                    enabled = swEnabled.isChecked,
                    providerId = presets.getOrElse(spProvider.selectedItemPosition) { OpenCodeProviderPreset.OPENCODE_ZEN }.id,
                    baseUrl = etBaseUrl.text?.toString().orEmpty(),
                    model = etModel.text?.toString().orEmpty(),
                    newApiKeyOrNull = null,
                    clearKey = true,
                    preferOnline = swPreferOnline.isChecked
                )
                onSaved(OpenCodeAiClient.getConfig(activity))
                Toast.makeText(
                    activity,
                    if (isEn) "API key removed." else "API Key हटा दी गई।",
                    Toast.LENGTH_SHORT
                ).show()
                dialog.dismiss()
            }
        }
        root.addView(btnClearKey)
    }

    dialog.setContentView(scroll)
    dialog.show()
}
