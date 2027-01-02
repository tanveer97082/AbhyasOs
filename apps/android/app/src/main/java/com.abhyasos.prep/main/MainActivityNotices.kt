package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.roundToInt
import java.util.Locale


internal fun MainActivity.resolveNoticeDrawerPalette(): IntArray {
    val mode = AppPreferences.getThemeMode(this)
    val sysDark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    val effective = if (mode == AppThemeMode.SYSTEM) {
        if (sysDark) AppThemeMode.AMOLED_DARK else AppThemeMode.LIGHT
    } else {
        mode
    }
    val customHex = AppPreferences.getCustomAccentHex(this)
    val customColor = runCatching {
        if (customHex.matches(Regex("^#[0-9A-Fa-f]{6}$"))) Color.parseColor(customHex) else null
    }.getOrNull()

    // Returns [panelBg, cardBg, unreadBg, primaryInk, secondaryInk, accentInk, borderCol]
    return when (effective) {
        AppThemeMode.AMOLED_DARK -> intArrayOf(
            Color.parseColor("#09090B"),
            Color.parseColor("#111318"),
            Color.parseColor("#181B22"),
            Color.parseColor("#F8FAFC"),
            Color.parseColor("#94A3B8"),
            customColor ?: Color.parseColor("#2563EB"),
            Color.parseColor("#1E2430")
        )
        AppThemeMode.CYBER -> intArrayOf(
            Color.parseColor("#050505"),
            Color.parseColor("#0D0D10"),
            Color.parseColor("#141419"),
            Color.parseColor("#FFFFFF"),
            Color.parseColor("#D4D4D8"),
            customColor ?: Color.parseColor("#FACC15"),
            Color.parseColor("#27272A")
        )
        AppThemeMode.EYE_SHIELD -> intArrayOf(
            Color.parseColor("#080705"),
            Color.parseColor("#12100C"),
            Color.parseColor("#1A1712"),
            Color.parseColor("#F5EFE6"),
            Color.parseColor("#C9BDA6"),
            customColor ?: Color.parseColor("#D97706"),
            Color.parseColor("#262118")
        )
        AppThemeMode.MIDNIGHT -> intArrayOf(
            Color.parseColor("#0B1120"),
            Color.parseColor("#131C31"),
            Color.parseColor("#1B2742"),
            Color.parseColor("#F8FAFC"),
            Color.parseColor("#94A3B8"),
            customColor ?: Color.parseColor("#3B82F6"),
            Color.parseColor("#1E293B")
        )
        AppThemeMode.SEPIA -> intArrayOf(
            Color.parseColor("#F4ECD8"),
            Color.parseColor("#FBF6EA"),
            Color.parseColor("#EBE0C7"),
            Color.parseColor("#3B2F2F"),
            Color.parseColor("#6B5748"),
            customColor ?: Color.parseColor("#1D4ED8"),
            Color.parseColor("#DFD1B4")
        )
        AppThemeMode.EDITORIAL -> intArrayOf(
            Color.parseColor("#FAF8F5"),
            Color.parseColor("#FFFFFF"),
            Color.parseColor("#F3EFE8"),
            Color.parseColor("#1C1917"),
            Color.parseColor("#57534E"),
            customColor ?: Color.parseColor("#2563EB"),
            Color.parseColor("#E7E5E4")
        )
        else -> intArrayOf(
            Color.parseColor("#F8FAFC"),
            Color.parseColor("#FFFFFF"),
            Color.parseColor("#EFF6FF"),
            Color.parseColor("#0F172A"),
            Color.parseColor("#475569"),
            customColor ?: Color.parseColor("#2563EB"),
            Color.parseColor("#E2E8F0")
        )
    }
}


@SuppressLint("SetTextI18n")
internal fun MainActivity.showOfficialBsebNoticesDrawer() {
    if (isPreLoginGateActive) return
    val hostActivity = this
    val pal = resolveNoticeDrawerPalette()
    val panelBg = pal[0]
    val cardBg = pal[1]
    val unreadBg = pal[2]
    val primaryInk = pal[3]
    val secondaryInk = pal[4]
    val accentInk = pal[5]
    val borderCol = pal[6]
    val accentBtnText = if (
        (Color.red(accentInk) * 0.299 + Color.green(accentInk) * 0.587 + Color.blue(accentInk) * 0.114) > 165
    ) Color.parseColor("#0F172A") else Color.WHITE
    val dp = resources.displayMetrics.density
    val prefs = getSharedPreferences("bseb_notices_prefs", Context.MODE_PRIVATE)
    val archivedIds = HashSet<String>(prefs.getStringSet("archived_notice_ids", emptySet()) ?: emptySet())

    val locales = resources.configuration.locales
    val isEn = if (locales.size() > 0) locales.get(0).language == "en" else false
    val dialog = BottomSheetDialog(this)
    val root = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setBackgroundColor(panelBg)
        val p = (14 * dp).roundToInt()
        setPadding(p, p, p, p)
    }

    val header = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }
    val titleCol = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
    }
    val tvDrawerTitle = TextView(this).apply {
        text = if (isEn) "🔔 Official Board & Exam Notices" else "🔔 आधिकारिक बोर्ड व परीक्षा सूचनाएँ"
        setTextColor(primaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
        setTypeface(null, Typeface.BOLD)
    }
    val tvDrawerSub = TextView(this).apply {
        val clsLbl = "Class ${AppPreferences.getClassLevel(hostActivity)} · ${AppPreferences.getStudentBoard(hostActivity)}"
        text = if (isEn) "AbhyasOS · $clsLbl · Official Circulars" else "AbhyasOS · $clsLbl · आधिकारिक परिपत्र"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
    }
    titleCol.addView(tvDrawerTitle)
    titleCol.addView(tvDrawerSub)
    header.addView(titleCol)

    val btnMarkAll = MaterialButton(this, null, android.R.attr.borderlessButtonStyle).apply {
        text = if (isEn) "✓ Mark Read" else "✓ सब पढ़ा"
        setTextColor(accentInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
        minWidth = 0
        minimumWidth = 0
        setPadding((6 * dp).roundToInt(), 0, (6 * dp).roundToInt(), 0)
    }
    header.addView(btnMarkAll)

    val btnRefresh = MaterialButton(this, null, android.R.attr.borderlessButtonStyle).apply {
        text = "🔄"
        setTextColor(primaryInk)
        minWidth = 0
        minimumWidth = 0
        setPadding((6 * dp).roundToInt(), 0, (6 * dp).roundToInt(), 0)
    }
    header.addView(btnRefresh)

    header.addView(MaterialButton(this, null, android.R.attr.borderlessButtonStyle).apply {
        text = "✕"
        setTextColor(secondaryInk)
        minWidth = 0
        minimumWidth = 0
        setPadding((6 * dp).roundToInt(), 0, (4 * dp).roundToInt(), 0)
        setOnClickListener { dialog.dismiss() }
    })
    root.addView(header)

    val isEligibleAutofetch = AppPreferences.isOfficialNoticeAutofetchEligible(hostActivity)
    val isNoticeFeatureAllowed = AppPreferences.isFeatureEnabled(hostActivity, "official_notices")

    // -------- Class / track filter chips --------
    var selectedGroup = "all"
    var latestArr = if (isEligibleAutofetch && isNoticeFeatureAllowed) (cachedNoticesJson ?: JSONArray()) else JSONArray()

    fun groupKeyOf(item: JSONObject): String {
        val tracksArr = item.optJSONArray("trackIds")
        if (tracksArr != null) {
            for (j in 0 until tracksArr.length()) {
                val tk = tracksArr.optString(j).trim().lowercase(Locale.US)
                if (tk == "jee_main_adv") return "iit"
                if (tk == "neet_ug") return "neet"
            }
        }
        val classesArr = item.optJSONArray("classes")
        if (classesArr != null && classesArr.length() > 0) {
            return "class_${classesArr.optString(0)}"
        }
        return when (item.optString("scope", "").trim().lowercase(Locale.US)) {
            "cbse" -> "board_cbse"
            "bseb" -> "board_bseb"
            else -> "board_other"
        }
    }

    fun groupLabel(key: String): String = when (key) {
        "all" -> if (isEn) "All" else "सभी"
        "iit" -> if (isEn) "IIT (JEE)" else "IIT (जेईई)"
        "neet" -> if (isEn) "NEET" else "नीट"
        "board_cbse" -> if (isEn) "CBSE Board" else "CBSE बोर्ड"
        "board_bseb" -> if (isEn) "BSEB Board" else "बिहार बोर्ड"
        "board_other" -> if (isEn) "Other Boards" else "अन्य बोर्ड"
        else -> {
            val n = key.removePrefix("class_")
            if (isEn) "Class $n" else "कक्षा $n"
        }
    }

    fun countInGroup(arr: JSONArray, key: String): Int {
        var c = 0
        for (i in 0 until arr.length()) {
            val it = arr.optJSONObject(i) ?: continue
            val id = it.optString("id")
            if (id.isNotBlank() && id in archivedIds) continue
            if (key == "all" || groupKeyOf(it) == key) c++
        }
        return c
    }

    fun itemClassLabel(item: JSONObject): String {
        val classesArr = item.optJSONArray("classes")
        if (classesArr != null && classesArr.length() > 0) {
            val n = classesArr.optString(0)
            return if (isEn) "Class $n" else "कक्षा $n"
        }
        return ""
    }

    val filterScroll = HorizontalScrollView(this).apply {
        isHorizontalScrollBarEnabled = false
        visibility = if (isEligibleAutofetch && isNoticeFeatureAllowed) View.VISIBLE else View.GONE
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (8 * dp).roundToInt() }
    }
    val filterRow = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
    }
    filterScroll.addView(filterRow)
    root.addView(filterScroll)

    val scroll = ScrollView(this).apply {
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            (430 * dp).roundToInt()
        ).apply { topMargin = (8 * dp).roundToInt() }
    }
    val listLayout = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
    scroll.addView(listLayout)
    root.addView(scroll)

    // -------- Archive section (collapsible) --------
    val archiveHeader = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = (10 * dp).roundToInt() }
    }
    val tvArchiveToggle = TextView(this).apply {
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTypeface(null, Typeface.BOLD)
    }
    archiveHeader.addView(tvArchiveToggle)
    archiveHeader.addView(TextView(this).apply {
        text = if (isEn) " · tap to show/hide" else " · दिखाने/छिपाने के लिए टैप करें"
        setTextColor(secondaryInk)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
    })
    val archiveList = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
    var archiveExpanded = false
    root.addView(archiveHeader)
    root.addView(archiveList)

    fun renderList() {
        listLayout.removeAllViews()
        if (!isNoticeFeatureAllowed) {
            listLayout.addView(TextView(hostActivity).apply {
                text = if (isEn) "🔒 Official Notice alerts are currently restricted by Admin for your Class / Competition level."
                else "🔒 आधिकारिक सूचना अलर्ट अभी एडमिन द्वारा आपकी कक्षा / प्रतियोगी स्तर के लिए प्रतिबंधित हैं।"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setPadding((10 * dp).roundToInt(), (18 * dp).roundToInt(), (10 * dp).roundToInt(), (18 * dp).roundToInt())
            })
            return
        }
        if (!isEligibleAutofetch) {
            listLayout.addView(TextView(hostActivity).apply {
                text = if (isEn) "ℹ️ Official notification auto-fetch is enabled only for Class 9–12 (CBSE/BSEB/Boards) and Competition Exam tracks. Switch your profile in Profile Builder to receive live circulars."
                else "ℹ️ आधिकारिक सूचना ऑटो-फ़ेच केवल कक्षा 9–12 (CBSE/BSEB/बोर्ड) और प्रतियोगी परीक्षा ट्रैक के लिए सक्रिय है। लाइव परिपत्र पाने के लिए प्रोफ़ाइल बिल्डर से अपना लक्ष्य चुनें।"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setPadding((10 * dp).roundToInt(), (18 * dp).roundToInt(), (10 * dp).roundToInt(), (18 * dp).roundToInt())
            })
            return
        }
        val readIds = HashSet(prefs.getStringSet("read_ids", emptySet()) ?: emptySet())
        filterRow.removeAllViews()
        val chipKeys = mutableListOf("all")
        val present = LinkedHashSet<String>()
        for (i in 0 until latestArr.length()) {
            val it = latestArr.optJSONObject(i) ?: continue
            val id = it.optString("id")
            if (id.isNotBlank() && id in archivedIds) continue
            present.add(groupKeyOf(it))
        }
        chipKeys.addAll(present)
        chipKeys.forEach { key ->
            val cnt = countInGroup(latestArr, key)
            val active = selectedGroup == key
            val btn = MaterialButton(hostActivity).apply {
                text = "${groupLabel(key)} ($cnt)"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                isAllCaps = false
                cornerRadius = (8 * dp).roundToInt()
                strokeWidth = (1 * dp).roundToInt()
                strokeColor = ColorStateList.valueOf(if (active) accentInk else borderCol)
                backgroundTintList = ColorStateList.valueOf(if (active) accentInk else cardBg)
                setTextColor(if (active) accentBtnText else secondaryInk)
                minHeight = (34 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                setPadding((10 * dp).roundToInt(), (4 * dp).roundToInt(), (10 * dp).roundToInt(), (4 * dp).roundToInt())
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { marginEnd = (6 * dp).roundToInt() }
                setOnClickListener {
                    selectedGroup = key
                    renderList()
                }
            }
            filterRow.addView(btn)
        }

        var shown = 0
        for (i in 0 until latestArr.length()) {
            val item = latestArr.optJSONObject(i) ?: continue
            val noticeId = item.optString("id")
            if (noticeId.isNotBlank() && noticeId in archivedIds) continue
            if (selectedGroup != "all" && groupKeyOf(item) != selectedGroup) continue
            shown++
            val isUnread = noticeId.isNotBlank() && noticeId !in readIds

            val card = MaterialCardView(hostActivity).apply {
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (8 * dp).roundToInt() }
                radius = 12 * dp
                cardElevation = 0f
                strokeWidth = (1 * dp).roundToInt()
                strokeColor = if (isUnread) accentInk else borderCol
                setCardBackgroundColor(if (isUnread) unreadBg else cardBg)
                setOnClickListener {
                    if (noticeId.isNotBlank() && noticeId !in readIds) {
                        readIds.add(noticeId)
                        prefs.edit().putStringSet("read_ids", readIds).apply()
                        updateNoticeBadgeFromPrefs(latestArr)
                        renderList()
                    }
                }
            }
            val body = LinearLayout(hostActivity).apply {
                orientation = LinearLayout.VERTICAL
                val pad = (12 * dp).roundToInt()
                setPadding(pad, pad, pad, pad)
            }
            val dt = item.optString("issuedDate").ifBlank { item.optString("date") }
            val refNo = item.optString("circularNo")
            val cat = item.optString("category").ifBlank { item.optString("tag") }
            val classLabel = itemClassLabel(item)
            body.addView(TextView(hostActivity).apply {
                val parts = mutableListOf(refNo, cat, dt)
                if (classLabel.isNotBlank()) parts.add(classLabel)
                if (isUnread) parts.add(if (isEn) "NEW" else "नया")
                text = parts.filter { it.isNotBlank() }.joinToString(" · ")
                setTextColor(accentInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                setTypeface(null, Typeface.BOLD)
            })
            body.addView(TextView(hostActivity).apply {
                text = if (isEn) item.optString("titleEn").ifBlank { item.optString("titleHi") }
                else item.optString("titleHi").ifBlank { item.optString("titleEn") }
                setTextColor(primaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setTypeface(null, Typeface.BOLD)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (4 * dp).roundToInt() }
            })
            val summary = if (isEn) item.optString("summaryEn") else item.optString("summaryHi")
            if (summary.isNotBlank()) {
                body.addView(TextView(hostActivity).apply {
                    text = summary
                    setTextColor(secondaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply { topMargin = (4 * dp).roundToInt() }
                })
            }
            val targetUrl = item.optString("pdfUrl").ifBlank { item.optString("url") }
                .ifBlank { "https://biharboardonline.bihar.gov.in/" }
            val sourceHost = item.optString("officialSource").ifBlank { "biharboardonline.bihar.gov.in" }
            val footRow = LinearLayout(hostActivity).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { topMargin = (8 * dp).roundToInt() }
            }
            footRow.addView(TextView(hostActivity).apply {
                text = sourceHost
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            })
            footRow.addView(MaterialButton(hostActivity).apply {
                text = if (isEn) "🔗 Official Portal / PDF" else "🔗 आधिकारिक पोर्टल / PDF"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                isAllCaps = false
                cornerRadius = (8 * dp).roundToInt()
                strokeWidth = (1 * dp).roundToInt()
                strokeColor = ColorStateList.valueOf(borderCol)
                backgroundTintList = ColorStateList.valueOf(panelBg)
                setTextColor(primaryInk)
                minHeight = (32 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                setPadding((10 * dp).roundToInt(), (3 * dp).roundToInt(), (10 * dp).roundToInt(), (3 * dp).roundToInt())
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                setOnClickListener {
                    if (noticeId.isNotBlank()) {
                        readIds.add(noticeId)
                        prefs.edit().putStringSet("read_ids", readIds).apply()
                        updateNoticeBadgeFromPrefs(latestArr)
                    }
                    runCatching {
                        val safeTarget = if (isOfficialBsebDomain(targetUrl)) targetUrl else "https://biharboardonline.bihar.gov.in/"
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(safeTarget)))
                    }.onFailure {
                        Toast.makeText(hostActivity, targetUrl, Toast.LENGTH_SHORT).show()
                    }
                }
            })
            footRow.addView(MaterialButton(hostActivity).apply {
                text = if (isEn) "🗄️ Archive" else "🗄️ आर्काइव करें"
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                isAllCaps = false
                cornerRadius = (8 * dp).roundToInt()
                strokeWidth = (1 * dp).roundToInt()
                strokeColor = ColorStateList.valueOf(borderCol)
                backgroundTintList = ColorStateList.valueOf(panelBg)
                setTextColor(secondaryInk)
                minHeight = (32 * dp).roundToInt()
                insetTop = 0
                insetBottom = 0
                setPadding((8 * dp).roundToInt(), (3 * dp).roundToInt(), (8 * dp).roundToInt(), (3 * dp).roundToInt())
                layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { marginStart = (6 * dp).roundToInt() }
                setOnClickListener {
                    if (noticeId.isNotBlank()) {
                        archivedIds.add(noticeId)
                        readIds.add(noticeId)
                        prefs.edit().putStringSet("archived_notice_ids", archivedIds).putStringSet("read_ids", readIds).apply()
                        updateNoticeBadgeFromPrefs(latestArr)
                        renderList()
                    }
                }
            })
            body.addView(footRow)
            card.addView(body)
            listLayout.addView(card)
        }
        if (shown == 0) {
            listLayout.addView(TextView(hostActivity).apply {
                text = if (isEn) "No notices in this section yet." else "इस सेक्शन में अभी कोई सूचना नहीं है।"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setPadding((8 * dp).roundToInt(), (16 * dp).roundToInt(), (8 * dp).roundToInt(), (16 * dp).roundToInt())
            })
        }

        // -------- Archive section (collapsible) --------
        val archivedItems = ArrayList<JSONObject>()
        for (i in 0 until latestArr.length()) {
            val it = latestArr.optJSONObject(i) ?: continue
            val id = it.optString("id")
            if (id.isNotBlank() && id in archivedIds) archivedItems.add(it)
        }
        tvArchiveToggle.text = if (isEn) "🗄️ Archived Notices (${archivedItems.size})" else "🗄️ अभिलेखित सूचनाएँ (${archivedItems.size})"
        archiveList.visibility = if (archiveExpanded) View.VISIBLE else View.GONE
        archiveHeader.setOnClickListener {
            archiveExpanded = !archiveExpanded
            archiveList.visibility = if (archiveExpanded) View.VISIBLE else View.GONE
        }
        archiveList.removeAllViews()
        if (archivedItems.isNotEmpty()) {
            archiveList.addView(TextView(hostActivity).apply {
                text = if (isEn) "These are archived (read) notices. Tap Unarchive to restore." else "ये अभिलेखित (पढ़ी हुई) सूचनाएँ हैं। वापस लाने के लिए Unarchive टैप करें।"
                setTextColor(secondaryInk)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { bottomMargin = (8 * dp).roundToInt() }
            })
            for (it in archivedItems) {
                val arcId = it.optString("id")
                val arcRow = LinearLayout(hostActivity).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    layoutParams = LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT,
                        LinearLayout.LayoutParams.WRAP_CONTENT
                    ).apply { bottomMargin = (6 * dp).roundToInt() }
                }
                val arcInfo = LinearLayout(hostActivity).apply { orientation = LinearLayout.VERTICAL }
                val arcDt = it.optString("issuedDate").ifBlank { it.optString("date") }
                arcInfo.addView(TextView(hostActivity).apply {
                    text = if (isEn) it.optString("titleEn").ifBlank { it.optString("titleHi") }
                    else it.optString("titleHi").ifBlank { it.optString("titleEn") }
                    setTextColor(primaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTypeface(null, Typeface.BOLD)
                })
                arcInfo.addView(TextView(hostActivity).apply {
                    text = listOf(arcDt, itemClassLabel(it)).filter { it.isNotBlank() }.joinToString(" · ")
                    setTextColor(secondaryInk)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
                })
                arcRow.addView(arcInfo)
                arcRow.addView(MaterialButton(hostActivity).apply {
                    text = if (isEn) "Unarchive" else "बहाल करें"
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
                    isAllCaps = false
                    cornerRadius = (8 * dp).roundToInt()
                    strokeWidth = (1 * dp).roundToInt()
                    strokeColor = ColorStateList.valueOf(accentInk)
                    backgroundTintList = ColorStateList.valueOf(panelBg)
                    setTextColor(accentInk)
                    minHeight = (30 * dp).roundToInt()
                    insetTop = 0
                    insetBottom = 0
                    setPadding((8 * dp).roundToInt(), (2 * dp).roundToInt(), (8 * dp).roundToInt(), (2 * dp).roundToInt())
                    setOnClickListener {
                        archivedIds.remove(arcId)
                        prefs.edit().putStringSet("archived_notice_ids", archivedIds).apply()
                        renderList()
                    }
                })
                archiveList.addView(arcRow)
            }
        }
    }

    fun syncNow() {
        if (!isEligibleAutofetch || !isNoticeFeatureAllowed) {
            latestArr = JSONArray()
            renderList()
            return
        }
        btnRefresh.isEnabled = false
        btnRefresh.text = "⏳"
        lifecycleScope.launch(Dispatchers.IO) {
            val raw = fetchOrFallbackBsebNoticesJson()
            val arr = filterNoticesForProfile(filterSep2026OnwardNotices(raw))
            cachedNoticesJson = arr
            maybePostNewNoticeNotification(arr)
            withContext(Dispatchers.Main) {
                if (isFinishing || isDestroyed) return@withContext
                latestArr = arr
                btnRefresh.isEnabled = true
                btnRefresh.text = "🔄"
                updateNoticeBadgeFromPrefs(arr)
                renderList()
            }
        }
    }

    btnMarkAll.setOnClickListener {
        val readIds = HashSet(prefs.getStringSet("read_ids", emptySet()) ?: emptySet())
        for (i in 0 until latestArr.length()) {
            val id = latestArr.optJSONObject(i)?.optString("id").orEmpty()
            if (id.isNotBlank()) readIds.add(id)
        }
        prefs.edit().putStringSet("read_ids", readIds).apply()
        updateNoticeBadgeFromPrefs(latestArr)
        renderList()
    }
    btnRefresh.setOnClickListener { syncNow() }
    if (!isEligibleAutofetch || !isNoticeFeatureAllowed) {
        btnMarkAll.visibility = View.GONE
        btnRefresh.visibility = View.GONE
    }

    dialog.setContentView(root)
    renderList()
    dialog.show()
    if (isEligibleAutofetch && isNoticeFeatureAllowed) syncNow()
}

