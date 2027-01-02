package com.abhyasos.prep

import android.annotation.SuppressLint
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import kotlinx.coroutines.launch

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.addOwnerPanelStaffAccountProtectionSection(
    root: android.widget.LinearLayout,
    dp: Float
) {
    val hostActivity = this

    // 10. 🔐 Staff Account Protection (Phase 9.1) — MFA, sessions, login alerts, idle timeout
    addOwnerPanelSectionTitle(root, "10. 🔐 Staff Account Protection (Phase 9.1)", dp)
    val tvSecHint = android.widget.TextView(this).apply {
        text = "Manage your own staff account security: two-factor (TOTP), active sessions/devices, " +
               "login alerts, idle timeout, and re-authentication before high-impact actions."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvSecHint)

    // MFA toggle
    val secMfaRow = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.HORIZONTAL
        setPadding(0, (8 * dp).toInt(), 0, (4 * dp).toInt())
    }
    val secMfaCb = android.widget.CheckBox(this).apply {
        text = "Enable two-factor (TOTP) for my account"
        textSize = 15f
        setPadding((6 * dp).toInt(), 0, 0, 0)
    }
    val secMfaStatus = android.widget.TextView(this).apply {
        text = "Loading MFA status…"
        textSize = 12.5f
        setPadding((6 * dp).toInt(), 0, 0, 0)
    }
    secMfaRow.addView(secMfaCb)
    secMfaRow.addView(secMfaStatus)
    root.addView(secMfaRow)

    val secMfaSave = MaterialButton(this).apply {
        text = "Save MFA Setting"
        isAllCaps = false
        setPadding((12 * dp).toInt(), (8 * dp).toInt(), (12 * dp).toInt(), (8 * dp).toInt())
    }
    root.addView(secMfaSave)

    // Idle timeout
    val secIdleRow = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.HORIZONTAL
        setPadding(0, (12 * dp).toInt(), 0, (4 * dp).toInt())
    }
    val secIdleLabel = android.widget.TextView(this).apply {
        text = "Idle session timeout (minutes):"
        textSize = 15f
        setPadding((6 * dp).toInt(), 0, (6 * dp).toInt(), 0)
    }
    val secIdleInput = android.widget.EditText(this).apply {
        inputType = android.text.InputType.TYPE_CLASS_NUMBER
        hint = "Idle minutes (e.g. 30)"
        setText("30")
        setWidth((80 * dp).toInt())
        setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 15f)
        setMinHeight((48 * dp).toInt())
    }
    val secIdleSave = MaterialButton(this).apply {
        text = "Save Timeout"
        isAllCaps = false
        setPadding((12 * dp).toInt(), (8 * dp).toInt(), (12 * dp).toInt(), (8 * dp).toInt())
    }
    secIdleRow.addView(secIdleLabel)
    secIdleRow.addView(secIdleInput)
    secIdleRow.addView(secIdleSave)
    root.addView(secIdleRow)

    // Sessions list
    addOwnerPanelSectionTitle(root, "Active Sessions & Devices", dp)
    val secSessionsList = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.VERTICAL
    }
    val secSessionsScroll = android.widget.ScrollView(this).apply {
        addView(secSessionsList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
            (220 * dp).toInt()
        )
    }
    root.addView(secSessionsScroll)
    val secReviveOthers = MaterialButton(this).apply {
        text = "Revoke All Other Sessions"
        isAllCaps = false
    }
    root.addView(secReviveOthers)

    // Login alerts
    addOwnerPanelSectionTitle(root, "Login Alerts", dp)
    val secAlertsList = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.VERTICAL
    }
    val secAlertsScroll = android.widget.ScrollView(this).apply {
        addView(secAlertsList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
            (160 * dp).toInt()
        )
    }
    root.addView(secAlertsScroll)

    // Load data
    lifecycleScope.launch {
        AdminPanelManager.recordAdminActivity(hostActivity)
        // MFA
        val mfaRes = AdminPanelManager.fetchStaffMfa(hostActivity)
        if (mfaRes.isSuccess) {
            val enabled = mfaRes.getOrNull() == true
            secMfaCb.isChecked = enabled
            secMfaStatus.text = if (enabled) "TOTP enabled — code required on next sign-in." else "TOTP not enrolled."
        } else {
            secMfaStatus.text = "Could not load MFA status."
        }

        // Idle timeout
        val idleRes = AdminPanelManager.fetchStaffIdleTimeout(hostActivity)
        if (idleRes.isSuccess) {
            val mins = idleRes.getOrNull() ?: 30
            secIdleInput.setText(mins.toString())
            // Cache for local idle-timeout enforcement
            val prefs = AppPreferences.prefs(hostActivity)
            val existing = runCatching { org.json.JSONObject(prefs.getString(AdminPanelManager.PREF_AUTH_SETTINGS, "{}").orEmpty()) }.getOrDefault(org.json.JSONObject())
            existing.put("admin_idle_timeout_minutes", mins)
            prefs.edit().putString(AdminPanelManager.PREF_AUTH_SETTINGS, existing.toString()).apply()
        }

        // Sessions
        val sessRes = AdminPanelManager.fetchStaffSessions(hostActivity)
        if (sessRes.isSuccess) {
            secSessionsList.removeAllViews()
            val sessions = sessRes.getOrNull() ?: emptyList()
            if (sessions.isEmpty()) {
                secSessionsList.addView(android.widget.TextView(hostActivity).apply {
                    text = "No active sessions."
                    textSize = 13f
                    setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                })
            } else {
                for (s in sessions) {
                    val row = android.widget.LinearLayout(hostActivity).apply {
                        orientation = android.widget.LinearLayout.VERTICAL
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    }
                    val title = android.widget.TextView(hostActivity).apply {
                        text = "${s.deviceName} ${if (s.isCurrent) " (current)" else ""}"
                        textSize = 14f
                        setTypeface(null, android.graphics.Typeface.BOLD)
                    }
                    val detail = android.widget.TextView(hostActivity).apply {
                        text = "UA: ${s.userAgent.take(60)} · IP: ${s.ipHash.take(12)} · Last seen: ${s.lastSeenAt.orEmpty()}"
                        textSize = 12f
                        setPadding(0, (2 * dp).toInt(), 0, 0)
                    }
                    val revokeBtn = MaterialButton(hostActivity).apply {
                        text = "Revoke"
                        isAllCaps = false
                        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
                    }
                    if (s.isCurrent) revokeBtn.isEnabled = false
                    revokeBtn.setOnClickListener {
                        revokeBtn.isEnabled = false
                        promptReauthAndRun("revoke this session") {
                            lifecycleScope.launch {
                                val res = AdminPanelManager.revokeStaffSession(hostActivity, sessionId = s.id)
                                if (res.isSuccess) {
                                    Toast.makeText(hostActivity, "Session revoked.", Toast.LENGTH_SHORT).show()
                                } else {
                                    Toast.makeText(hostActivity, "Revoke failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                                }
                                revokeBtn.isEnabled = true
                            }
                        }
                    }
                    row.addView(title)
                    row.addView(detail)
                    row.addView(revokeBtn)
                    secSessionsList.addView(row)
                }
            }
        }

        // Alerts
        val alertRes = AdminPanelManager.fetchStaffLoginAlerts(hostActivity)
        if (alertRes.isSuccess) {
            secAlertsList.removeAllViews()
            val alerts = alertRes.getOrNull() ?: emptyList()
            if (alerts.isEmpty()) {
                secAlertsList.addView(android.widget.TextView(hostActivity).apply {
                    text = "No login alerts."
                    textSize = 13f
                    setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                })
            } else {
                for (a in alerts) {
                    val row = android.widget.LinearLayout(hostActivity).apply {
                        orientation = android.widget.LinearLayout.VERTICAL
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    }
                    val title = android.widget.TextView(hostActivity).apply {
                        text = "${a.event} · ${a.deviceName.orEmpty()}"
                        textSize = 14f
                    }
                    val detail = android.widget.TextView(hostActivity).apply {
                        text = "IP: ${a.ipHash.orEmpty().take(12)} · ${a.occurredAt.orEmpty()}"
                        textSize = 12f
                        setPadding(0, (2 * dp).toInt(), 0, 0)
                    }
                    val ackBtn = MaterialButton(hostActivity).apply {
                        text = "Acknowledge"
                        isAllCaps = false
                        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
                    }
                    if (a.acknowledged) ackBtn.isEnabled = false
                    ackBtn.setOnClickListener {
                        ackBtn.isEnabled = false
                        val aid = a.id.toIntOrNull()
                        if (aid != null) {
                            lifecycleScope.launch {
                                val res = AdminPanelManager.ackStaffLoginAlert(hostActivity, aid)
                                if (res.isSuccess) {
                                    Toast.makeText(hostActivity, "Alert acknowledged.", Toast.LENGTH_SHORT).show()
                                } else {
                                    Toast.makeText(hostActivity, "Ack failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                                }
                                ackBtn.isEnabled = true
                            }
                        }
                    }
                    row.addView(title)
                    row.addView(detail)
                    row.addView(ackBtn)
                    secAlertsList.addView(row)
                }
            }
        }
    }

    secMfaSave.setOnClickListener {
        secMfaSave.isEnabled = false
        promptReauthAndRun("change MFA setting") {
            lifecycleScope.launch {
                val res = AdminPanelManager.toggleStaffMfa(hostActivity, secMfaCb.isChecked)
                if (res.isSuccess) {
                    secMfaStatus.text = if (secMfaCb.isChecked) "TOTP enabled — code required on next sign-in." else "TOTP disabled."
                    Toast.makeText(hostActivity, "MFA saved.", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(hostActivity, "MFA save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                }
                secMfaSave.isEnabled = true
            }
        }
    }

    secIdleSave.setOnClickListener {
        secIdleSave.isEnabled = false
        promptReauthAndRun("save idle timeout") {
            val mins = secIdleInput.text.toString().toIntOrNull() ?: 30
            val body = org.json.JSONObject().put("admin_idle_timeout_minutes", mins)
            lifecycleScope.launch {
                val fsRes = AdminPanelManager.upsertDoc(hostActivity, "app_config/auth_settings", body.toString())
                val phpRes = AdminPanelManager.phpPostJson(hostActivity, "/api/admin/settings", body)
                if (phpRes.isSuccess || fsRes.isSuccess) {
                    Toast.makeText(hostActivity, "Idle timeout saved ($mins min).", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(hostActivity, "Timeout save failed.", Toast.LENGTH_SHORT).show()
                }
                secIdleSave.isEnabled = true
            }
        }
    }

    secReviveOthers.setOnClickListener {
        promptReauthAndRun("revoke all other sessions") {
            val confirm = androidx.appcompat.app.AlertDialog.Builder(hostActivity)
                .setTitle("Revoke All Other Sessions?")
                .setMessage("This will sign out your account from all other devices. You will remain signed in on this device.")
                .setPositiveButton("Revoke") { _, _ ->
                    secReviveOthers.isEnabled = false
                    lifecycleScope.launch {
                        val res = AdminPanelManager.revokeStaffSession(hostActivity, revokeAllOthers = true)
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "All other sessions revoked.", Toast.LENGTH_SHORT).show()
                        } else {
                            Toast.makeText(hostActivity, "Revoke failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                        secReviveOthers.isEnabled = true
                    }
                }
                .setNegativeButton("Cancel", null)
                .create()
            confirm.show()
        }
    }
}

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.addOwnerPanelAccessReviewsSection(
    root: android.widget.LinearLayout,
    dp: Float
) {
    val hostActivity = this

    // 11. Access Reviews (Phase 9.2)
    addOwnerPanelSectionTitle(root, "11. 🔐 Access Reviews (Phase 9.2)", dp)
    val acc92Hint = android.widget.TextView(this).apply {
        text = "Least-privilege presets, temporary access expiry, and periodic access review cycles (PHP admin backend)."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(acc92Hint)

    val acc92Row = android.widget.LinearLayout(this).apply {
        orientation = android.widget.LinearLayout.HORIZONTAL
        setPadding(0, (8 * dp).toInt(), 0, (4 * dp).toInt())
    }
    val btnAccPresets = MaterialButton(this).apply {
        text = "List Presets"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val btnAccGrants = MaterialButton(this).apply {
        text = "Grants & Expiry"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val btnAccReview = MaterialButton(this).apply {
        text = "Start Access Review"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val acc92Result = android.widget.TextView(this).apply {
        text = "Tap an action below."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    acc92Row.addView(btnAccPresets)
    acc92Row.addView(btnAccGrants)
    acc92Row.addView(btnAccReview)
    root.addView(acc92Row)
    root.addView(acc92Result)

    btnAccPresets.setOnClickListener {
        btnAccPresets.isEnabled = false
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchAccessPresets(hostActivity)
            btnAccPresets.isEnabled = true
            if (res.isSuccess) {
                val list = res.getOrNull() ?: emptyList()
                val sb = StringBuilder("Presets:\n")
                for (p in list) {
                    sb.append("• ").append(p.displayName).append(" (").append(p.roleKey).append("): ")
                    sb.append(p.capabilities.joinToString(",")).append("\n")
                }
                acc92Result.text = sb.toString().ifBlank { "No presets." }
            } else {
                acc92Result.text = "Presets failed: ${res.exceptionOrNull()?.message}"
            }
        }
    }

    btnAccGrants.setOnClickListener {
        btnAccGrants.isEnabled = false
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchAccessGrants(hostActivity)
            btnAccGrants.isEnabled = true
            if (res.isSuccess) {
                val list = res.getOrNull() ?: emptyList()
                val sb = StringBuilder("Staff grants:\n")
                for (g in list) {
                    sb.append("• ").append(g.name.orEmpty()).append(" (").append(g.email.orEmpty()).append(") role=")
                    sb.append(g.role).append(" staff=").append(g.isStaff)
                    if (g.grantExpired) sb.append(" [EXPIRED]")
                    else if (g.grantExpiresAt != null) sb.append(" exp=").append(g.grantExpiresAt)
                    sb.append("\n")
                }
                acc92Result.text = sb.toString().ifBlank { "No grants." }
            } else {
                acc92Result.text = "Grants failed: ${res.exceptionOrNull()?.message}"
            }
        }
    }

    btnAccReview.setOnClickListener {
        btnAccReview.isEnabled = false
        val input = android.widget.EditText(hostActivity).apply {
            hint = "Review title (e.g. Quarterly access review)"
            setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        androidx.appcompat.app.AlertDialog.Builder(hostActivity)
            .setTitle("Start Access Review")
            .setView(input)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Start") { _, _ ->
                val title = input.text.toString().trim()
                if (title.isBlank()) {
                    Toast.makeText(hostActivity, "Title required.", Toast.LENGTH_SHORT).show()
                    btnAccReview.isEnabled = true
                    return@setPositiveButton
                }
                btnAccReview.isEnabled = false
                lifecycleScope.launch {
                    val res = AdminPanelManager.createAccessReview(hostActivity, title, "all_staff")
                    btnAccReview.isEnabled = true
                    if (res.isSuccess) {
                        Toast.makeText(hostActivity, "Review started (#${res.getOrNull()}).", Toast.LENGTH_SHORT).show()
                        acc92Result.text = "Review started (#${res.getOrNull()})."
                    } else {
                        Toast.makeText(hostActivity, "Review failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                    }
                }
            }
            .show()
    }
}

/**
 * Phase 9.1 — Prompt the admin for their password, call re-auth on the PHP
 * backend, and only then run `action`. Shows a short-lived password dialog.
 */
internal fun SettingsActivity.promptReauthAndRun(
    actionLabel: String,
    onSuccess: () -> Unit
) {
    val hostActivity = this
    val dp = resources.displayMetrics.density
    val pad = (16 * dp).toInt()
    val input = android.widget.EditText(this).apply {
        inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD
        hint = "Enter your password to $actionLabel"
        setPadding(pad, pad, pad, pad)
        setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(pad))
    }
    androidx.appcompat.app.AlertDialog.Builder(this)
        .setTitle("🔐 Re-authenticate")
        .setMessage("This is a high-impact action. Please confirm your password.")
        .setView(input)
        .setNegativeButton("Cancel", null)
        .setPositiveButton("Confirm") { _, _ ->
            val password = input.text?.toString().orEmpty().trim()
            if (password.isBlank()) {
                Toast.makeText(hostActivity, "Password is required.", Toast.LENGTH_SHORT).show()
                return@setPositiveButton
            }
            val btn = (androidx.appcompat.app.AlertDialog.Builder(this) as androidx.appcompat.app.AlertDialog.Builder)
            // proceed via coroutine
            lifecycleScope.launch {
                try {
                    val res = AdminPanelManager.reauthStaff(hostActivity, password, actionLabel)
                    if (res.isSuccess) {
                        AdminPanelManager.markAdminReauth(hostActivity)
                        onSuccess()
                    } else {
                        Toast.makeText(
                            hostActivity,
                            "Re-auth failed: ${res.exceptionOrNull()?.message ?: "unknown error"}",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                } catch (e: Exception) {
                    Toast.makeText(hostActivity, "Re-auth error: ${e.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }
        .create()
        .show()
}
