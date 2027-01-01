package com.abhyasos.prep

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.text.Editable
import android.text.TextWatcher
import android.view.View
import android.widget.AdapterView
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.Locale
import kotlin.math.roundToInt

@SuppressLint("SetTextI18n")
internal fun StudentProfileActivity.setupAdminProfileSection() {
    val adminBinding = binding.adminProfileSection
    adminBinding.etAdminName.setText(AppPreferences.getAdminDisplayName(this))
    adminBinding.etAdminDesignation.setText(AppPreferences.getAdminDesignation(this))
    adminBinding.etAdminSupportContact.setText(AppPreferences.getAdminSupportContact(this))

    adminBinding.etAdminName.addTextChangedListener(object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
        override fun afterTextChanged(s: Editable?) {
            if (isAdminProfileMode()) refreshIdentityHeader()
        }
    })

    setupAdminDepartmentSpinner()
    buildPillRow(
        adminBinding.adminHubRow,
        listOf("home" to "Home", "users" to "Users", "content" to "Content", "system" to "System"),
        adminHubButtons,
        minHeightDp = 36
    ) { hub ->
        selectedAdminHub = hub
        stylePillGroup(adminHubButtons, selectedAdminHub)
    }

    adminBinding.btnOpenAdminSettings.setOnClickListener {
        startActivity(
            Intent(this, SettingsActivity::class.java).apply {
                putExtra(SettingsActivity.EXTRA_ADMIN_MODE, true)
            }
        )
    }

    adminBinding.tvAdminPinStatus.setOnClickListener {
        startActivity(
            Intent(this, SettingsActivity::class.java).apply {
                putExtra(SettingsActivity.EXTRA_ADMIN_MODE, true)
            }
        )
    }
}

internal fun StudentProfileActivity.setupAdminDepartmentSpinner() {
    val departments = AppPreferences.ADMIN_DEPARTMENTS
    val spinner = binding.adminProfileSection.spAdminDepartment
    spinner.onItemSelectedListener = null
    spinner.adapter = makeThemedSpinnerAdapter(departments)
    val idx = departments.indexOfFirst { it.equals(selectedAdminDepartment, ignoreCase = true) }.coerceAtLeast(0)
    spinner.setSelection(idx, false)
    spinner.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
        override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
            selectedAdminDepartment = departments.getOrElse(position) { selectedAdminDepartment }
        }

        override fun onNothingSelected(parent: AdapterView<*>?) = Unit
    }
}

@SuppressLint("SetTextI18n")
internal fun StudentProfileActivity.applyAdminProfileThemeAndData() {
    val adminBinding = binding.adminProfileSection
    val dp = resources.displayMetrics.density
    val inputDrawable = {
        GradientDrawable().apply {
            cornerRadius = 10 * dp
            setColor(palette.inputBg)
            setStroke((1 * dp).roundToInt().coerceAtLeast(1), palette.borderColor)
        }
    }

    listOf(
        adminBinding.cardAdminStats,
        adminBinding.cardAdminIdentity,
        adminBinding.cardAdminPermissions
    ).forEach { card ->
        card.setCardBackgroundColor(palette.panelBg)
        card.strokeColor = palette.borderColor
    }

    listOf(
        adminBinding.viewAdminStatDiv1,
        adminBinding.viewAdminStatDiv2
    ).forEach { it.setBackgroundColor(palette.borderColor) }

    listOf(
        adminBinding.tvAdminStatUsersVal,
        adminBinding.tvAdminStatPendingVal,
        adminBinding.tvAdminStatCrashesVal,
        adminBinding.tvAdminIdentityHeading,
        adminBinding.tvAdminPermsHeading
    ).forEach { it.setTextColor(palette.primaryInk) }

    listOf(
        adminBinding.tvAdminStatUsersLbl,
        adminBinding.tvAdminStatPendingLbl,
        adminBinding.tvAdminStatCrashesLbl,
        adminBinding.tvAdminNameLbl,
        adminBinding.tvAdminDesignationLbl,
        adminBinding.tvAdminDepartmentLbl,
        adminBinding.tvAdminSupportContactLbl,
        adminBinding.tvAdminDefaultHubLbl,
        adminBinding.tvAdminCapabilitiesLbl
    ).forEach { it.setTextColor(palette.secondaryInk) }

    listOf(
        adminBinding.etAdminName,
        adminBinding.etAdminDesignation,
        adminBinding.etAdminSupportContact
    ).forEach { et ->
        et.background = inputDrawable()
        et.setTextColor(palette.primaryInk)
        et.setHintTextColor(palette.secondaryInk)
    }

    adminBinding.adminDeptSpinnerBox.background = inputDrawable()
    setupAdminDepartmentSpinner()
    stylePillGroup(adminHubButtons, selectedAdminHub)

    val resolvedRole = GoogleSignInManager.getResolvedUserRole(this).trim().lowercase(Locale.ENGLISH)
    val isOwner = resolvedRole == "super_admin" || resolvedRole == "owner"
    adminBinding.tvAdminCapabilitiesBody.text = when {
        isOwner -> "Owner / Super Admin · Users, Role Architect, Question Bank & CMS, Live Tests, Broadcast, Server Backup & Security Audit"
        resolvedRole == "admin" || GoogleSignInManager.isAdmin(this) ->
            "Admin · Users, Question Bank, Notes & CMS, Live Tests, Moderation & Broadcast"
        resolvedRole == "tutor" -> "Tutor · Content Hub, Chapters, Question Bank & Study Support"
        resolvedRole == "mentor" -> "Mentor · Student Progress, Community Moderation & Support"
        else -> "Staff · Content QA, Diagnostics & Crash Verification"
    }
    adminBinding.tvAdminCapabilitiesBody.setTextColor(palette.primaryInk)
    adminBinding.tvAdminCapabilitiesBody.background = inputDrawable()

    val hasPin = FirebaseCommunityStore.hasOwnerPinConfigured(this)
    adminBinding.tvAdminPinStatus.text = if (hasPin) {
        "🔐 Master Owner PIN: Configured · Tap for Admin Settings ›"
    } else {
        "⚠️ Master Owner PIN: Not Set · Tap to configure in Admin Settings ›"
    }
    adminBinding.tvAdminPinStatus.setTextColor(
        if (hasPin) palette.accentColor else Color.parseColor("#D97706")
    )
    adminBinding.tvAdminPinStatus.background = GradientDrawable().apply {
        cornerRadius = 9 * dp
        setColor(palette.inputBg)
        setStroke(
            (1 * dp).roundToInt().coerceAtLeast(1),
            if (hasPin) palette.accentColor else Color.parseColor("#D97706")
        )
    }

    adminBinding.btnOpenAdminSettings.setTextColor(palette.accentColor)
    adminBinding.btnOpenAdminSettings.strokeColor = ColorStateList.valueOf(palette.borderColor)
    adminBinding.btnOpenAdminSettings.backgroundTintList = ColorStateList.valueOf(palette.panelBg)

    refreshAdminSummaryCounts()
}

@SuppressLint("SetTextI18n")
internal fun StudentProfileActivity.refreshAdminSummaryCounts() {
    val adminBinding = binding.adminProfileSection
    lifecycleScope.launch {
        val res = AdminPanelManager.fetchDashboardData(this@refreshAdminSummaryCounts)
        if (isFinishing || isDestroyed) return@launch
        if (res.isSuccess) {
            val data = runCatching { JSONObject(res.getOrElse { "{}" }) }.getOrElse { JSONObject() }
            adminBinding.tvAdminStatUsersVal.text = "👥 ${data.optInt("usersCount", 0)}"
            adminBinding.tvAdminStatPendingVal.text = "⏳ ${data.optInt("pendingRequestsCount", 0)}"
            adminBinding.tvAdminStatCrashesVal.text = "🐞 ${data.optInt("crashReportsCount", 0)}"
        } else {
            adminBinding.tvAdminStatUsersVal.text = "👥 —"
            adminBinding.tvAdminStatPendingVal.text = "⏳ —"
            adminBinding.tvAdminStatCrashesVal.text = "🐞 —"
        }
    }
}

internal fun StudentProfileActivity.saveAdminProfileAndFinish() {
    val adminBinding = binding.adminProfileSection
    val cleanName = adminBinding.etAdminName.text?.toString()?.trim().orEmpty().take(48)
    if (cleanName.isBlank() || cleanName.equals("Student", ignoreCase = true)) {
        adminBinding.etAdminName.error = "Admin display name is required"
        adminBinding.etAdminName.requestFocus()
        Toast.makeText(this, "Enter a valid Admin display name.", Toast.LENGTH_SHORT).show()
        return
    }
    val cleanDesignation = adminBinding.etAdminDesignation.text?.toString()?.trim().orEmpty().take(64)
    if (cleanDesignation.isBlank()) {
        adminBinding.etAdminDesignation.error = "Designation is required"
        adminBinding.etAdminDesignation.requestFocus()
        Toast.makeText(this, "Enter your admin designation / title.", Toast.LENGTH_SHORT).show()
        return
    }
    val cleanDept = AppPreferences.ADMIN_DEPARTMENTS
        .getOrElse(adminBinding.spAdminDepartment.selectedItemPosition) { selectedAdminDepartment }
    val cleanContact = adminBinding.etAdminSupportContact.text?.toString()?.trim().orEmpty().take(96)

    AppPreferences.setAdminDisplayName(this, cleanName)
    AppPreferences.setAdminDesignation(this, cleanDesignation)
    AppPreferences.setAdminDepartment(this, cleanDept)
    AppPreferences.setAdminSupportContact(this, cleanContact)
    AppPreferences.setAdminDefaultHub(this, selectedAdminHub)

    Toast.makeText(this, "✓ Admin profile saved ($cleanDesignation)", Toast.LENGTH_SHORT).show()
    setResult(
        Activity.RESULT_OK,
        Intent()
            .putExtra(StudentProfileActivity.EXTRA_ACTION, StudentProfileActivity.ACTION_SAVED)
            .putExtra(StudentProfileActivity.EXTRA_PROFILE_MODE, StudentProfileActivity.MODE_ADMIN)
    )
    finish()
}
