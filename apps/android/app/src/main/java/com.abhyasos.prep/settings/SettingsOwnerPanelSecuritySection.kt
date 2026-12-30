package com.abhyasos.prep

import android.annotation.SuppressLint
import android.text.InputType
import android.util.TypedValue
import android.widget.EditText
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.launch

@SuppressLint("SetTextI18n")
internal fun SettingsActivity.addOwnerPanelSecurityReadinessSection(
    root: android.widget.LinearLayout,
    dp: Float
) {
    val hostActivity = this

    // 13. 🔐 Security & Incident Readiness (Phase 9.4)
    addOwnerPanelSectionTitle(root, "13. 🔐 Security & Incident Readiness (Phase 9.4)", dp)
    val tvP94Hint = android.widget.TextView(this).apply {
        text = "Secret rotation, secure headers / cookie settings, incident checklist, credential revocation, " +
               "and evidence-preserving audit retention — PHP backend (/api/admin/security/*). Mutations require " +
               "re-auth and are server-side authorized (super_admin where marked) — never trust client-supplied roles."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvP94Hint)

    // ---------- 13.1 Secret rotation ----------
    addOwnerPanelSectionTitle(root, "13.1 🔑 Secret Rotation", dp)
    val tvRotHint = android.widget.TextView(this).apply {
        text = "View the secret rotation registry and rotate / register a secret (super_admin only)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvRotHint)
    val btnLoadSecrets = MaterialButton(this).apply {
        text = "↻ Load Secret Registry"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val secretsList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val secretsScroll = android.widget.ScrollView(hostActivity).apply {
        addView(secretsList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (160 * dp).toInt())
    }
    root.addView(btnLoadSecrets)
    root.addView(secretsScroll)
    val tvRotResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Secret Registry”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvRotResult)

    btnLoadSecrets.setOnClickListener {
        btnLoadSecrets.isEnabled = false
        tvRotResult.text = "Loading secrets…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchSecuritySecrets(hostActivity)
            btnLoadSecrets.isEnabled = true
            secretsList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    secretsList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No secrets registered."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvRotResult.text = "0 secrets."
                } else {
                    for (s in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${s.name} ${s.secretType?.takeIf { it.isNotBlank() }?.let { "($it)" } ?: ""} · ${s.status.orEmpty().ifBlank { "—" }}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "ID: ${s.id} · Rotated: ${s.rotatedAt.orEmpty().ifBlank { "—" }} · Next: ${s.nextRotationAt.orEmpty().ifBlank { "—" }} · By: ${s.rotatedBy.orEmpty().ifBlank { "—" }}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        row.addView(title)
                        row.addView(detail)
                        s.note?.takeIf { it.isNotBlank() }?.let { note ->
                            row.addView(android.widget.TextView(hostActivity).apply {
                                text = "Note: $note"
                                textSize = 12f
                                setPadding(0, (2 * dp).toInt(), 0, 0)
                            })
                        }
                        secretsList.addView(row)
                    }
                    tvRotResult.text = "${entries.size} secret(s) loaded."
                }
            } else {
                tvRotResult.text = "Secret load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnRotateSecret = MaterialButton(this).apply {
        text = "🔄 Rotate / Register Secret"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnRotateSecret)
    btnRotateSecret.setOnClickListener {
        val etSecretName = EditText(this).apply {
            hint = "Secret name (e.g. signing_key_v2)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val etSecretType = EditText(this).apply {
            hint = "Secret type (api_key / signing_key / db_password / jwt_signing / other)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val etSecretNote = EditText(this).apply {
            hint = "Note (optional)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val dlgRoot = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(etSecretName, etSecretType, etSecretNote).forEach { dlgRoot.addView(it) }
        val spInner = android.widget.ScrollView(this).apply { addView(dlgRoot) }
        MaterialAlertDialogBuilder(this)
            .setTitle("🔄 Rotate / Register Secret")
            .setView(spInner)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Rotate") { _, _ ->
                val name = etSecretName.text.toString().trim()
                if (name.isBlank()) {
                    Toast.makeText(hostActivity, "Secret name is required.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                promptReauthAndRun("rotate secret $name") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.rotateSecuritySecret(
                            hostActivity,
                            name = name,
                            secretType = etSecretType.text.toString().trim().takeIf { it.isNotBlank() },
                            note = etSecretNote.text.toString().trim().takeIf { it.isNotBlank() },
                        )
                        if (res.isSuccess) {
                            Toast.makeText(
                                hostActivity,
                                "Secret rotated: ${res.getOrNull()?.name}",
                                Toast.LENGTH_SHORT
                            ).show()
                            btnLoadSecrets.performClick()
                        } else {
                            Toast.makeText(hostActivity, "Rotate failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // ---------- 13.2 Secure headers / cookies ----------
    addOwnerPanelSectionTitle(root, "13.2 🛡️ Secure Headers / Cookies", dp)
    val tvHeadHint = android.widget.TextView(this).apply {
        text = "View and upsert security header / cookie settings (HSTS, CSP, SameSite, secure, etc.)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvHeadHint)
    val btnLoadHeaders = MaterialButton(this).apply {
        text = "↻ Load Headers / Cookies"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val headersList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val headersScroll = android.widget.ScrollView(hostActivity).apply {
        addView(headersList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (160 * dp).toInt())
    }
    root.addView(btnLoadHeaders)
    root.addView(headersScroll)
    val tvHeadResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Headers / Cookies”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvHeadResult)

    btnLoadHeaders.setOnClickListener {
        btnLoadHeaders.isEnabled = false
        tvHeadResult.text = "Loading headers…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchSecurityHeaders(hostActivity)
            btnLoadHeaders.isEnabled = true
            headersList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    headersList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No header / cookie settings."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvHeadResult.text = "0 settings."
                } else {
                    for (h in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${h.name} [${h.appliesTo.orEmpty().ifBlank { "header" }}]"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "Value: ${h.value.take(120)}${if (h.value.length > 120) "…" else ""} · ID: ${h.id.orEmpty().ifBlank { "—" }}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        row.addView(title)
                        row.addView(detail)
                        headersList.addView(row)
                    }
                    tvHeadResult.text = "${entries.size} setting(s) loaded."
                }
            } else {
                tvHeadResult.text = "Headers load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnSaveHeader = MaterialButton(this).apply {
        text = "💾 Save Header / Cookie Setting"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnSaveHeader)
    btnSaveHeader.setOnClickListener {
        val etHeaderName = EditText(this).apply {
            hint = "Name (e.g. Strict-Transport-Security or session cookie)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val etHeaderValue = EditText(this).apply {
            hint = "Value (e.g. max-age=31536000; includeSubDomains)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val spAppliesTo = android.widget.Spinner(this).apply {
            adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, listOf("header", "cookie"))
            contentDescription = "Applies to"
        }
        val dlgRoot = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(etHeaderName, etHeaderValue, spAppliesTo).forEach { dlgRoot.addView(it) }
        val spInner = android.widget.ScrollView(this).apply { addView(dlgRoot) }
        MaterialAlertDialogBuilder(this)
            .setTitle("💾 Header / Cookie Setting")
            .setView(spInner)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val name = etHeaderName.text.toString().trim()
                if (name.isBlank()) {
                    Toast.makeText(hostActivity, "Name is required.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                promptReauthAndRun("save header $name") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.saveSecurityHeader(
                            hostActivity,
                            name = name,
                            value = etHeaderValue.text.toString().trim(),
                            appliesTo = spAppliesTo.selectedItem.toString(),
                        )
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "Header saved.", Toast.LENGTH_SHORT).show()
                            btnLoadHeaders.performClick()
                        } else {
                            Toast.makeText(hostActivity, "Save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // ---------- 13.3 Incident records ----------
    addOwnerPanelSectionTitle(root, "13.3 🚨 Incident Records", dp)
    val tvIncHint = android.widget.TextView(this).apply {
        text = "View the incident list and create / update incidents (title, severity, status, description, resolution note)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvIncHint)
    val btnLoadIncidents = MaterialButton(this).apply {
        text = "↻ Load Incidents"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val incidentsList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val incidentsScroll = android.widget.ScrollView(hostActivity).apply {
        addView(incidentsList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (180 * dp).toInt())
    }
    root.addView(btnLoadIncidents)
    root.addView(incidentsScroll)
    val tvIncResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Incidents”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvIncResult)

    btnLoadIncidents.setOnClickListener {
        btnLoadIncidents.isEnabled = false
        tvIncResult.text = "Loading incidents…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchSecurityIncidents(hostActivity)
            btnLoadIncidents.isEnabled = true
            incidentsList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    incidentsList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No incidents recorded."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvIncResult.text = "0 incidents."
                } else {
                    for (inc in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${inc.title} · ${inc.severity.orEmpty().ifBlank { "—" }} · ${inc.status.orEmpty().ifBlank { "—" }}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "ID: ${inc.id.orEmpty().ifBlank { "—" }} · Reported: ${inc.reportedAt.orEmpty().ifBlank { "—" }} · By: ${inc.reportedBy.orEmpty().ifBlank { "—" }}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        val btnEditInc = MaterialButton(hostActivity).apply {
                            text = "Edit"
                            isAllCaps = false
                            setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
                        }
                        btnEditInc.setOnClickListener {
                            openIncidentDialog(inc, hostActivity, btnLoadIncidents)
                            btnLoadIncidents.performClick()
                        }
                        row.addView(title)
                        row.addView(detail)
                        row.addView(btnEditInc)
                        incidentsList.addView(row)
                    }
                    tvIncResult.text = "${entries.size} incident(s) loaded."
                }
            } else {
                tvIncResult.text = "Incidents load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnCreateIncident = MaterialButton(this).apply {
        text = "➕ Create Incident"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnCreateIncident)
    btnCreateIncident.setOnClickListener {
        openIncidentDialog(null, hostActivity, btnLoadIncidents)
    }

    // ---------- 13.4 Credential revocation ----------
    addOwnerPanelSectionTitle(root, "13.4 🔐 Credential Revocation", dp)
    val tvCredHint = android.widget.TextView(this).apply {
        text = "Revoke credentials for a user (userId, credential type, reason, scope) — super_admin only."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvCredHint)
    val btnRevokeCred = MaterialButton(this).apply {
        text = "🔐 Revoke Credentials"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnRevokeCred)
    btnRevokeCred.setOnClickListener {
        val etCredUserId = EditText(this).apply {
            hint = "User ID (uid) whose credentials to revoke"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val spCredType = android.widget.Spinner(this).apply {
            adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item,
                listOf("password", "session", "api_key", "totp", "oauth_token", "other"))
            contentDescription = "Credential type"
        }
        val etCredReason = EditText(this).apply {
            hint = "Reason (optional)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val spCredScope = android.widget.Spinner(this).apply {
            adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item,
                listOf("all", "sessions", "api_keys", "tokens", "other"))
            contentDescription = "Scope"
        }
        val dlgRoot = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(etCredUserId, spCredType, etCredReason, spCredScope).forEach { dlgRoot.addView(it) }
        val spInner = android.widget.ScrollView(this).apply { addView(dlgRoot) }
        MaterialAlertDialogBuilder(this)
            .setTitle("🔐 Revoke Credentials")
            .setView(spInner)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Revoke") { _, _ ->
                val userId = etCredUserId.text.toString().trim()
                if (userId.isBlank()) {
                    Toast.makeText(hostActivity, "User ID is required.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                promptReauthAndRun("revoke credentials for $userId") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.revokeCredential(
                            hostActivity,
                            userId = userId,
                            credentialType = spCredType.selectedItem.toString(),
                            reason = etCredReason.text.toString().trim().takeIf { it.isNotBlank() },
                            scope = spCredScope.selectedItem.toString().takeIf { it != "all" },
                        )
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "Credentials revoked.", Toast.LENGTH_SHORT).show()
                        } else {
                            Toast.makeText(hostActivity, "Revoke failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // ---------- 13.5 Audit retention ----------
    addOwnerPanelSectionTitle(root, "13.5 📋 Audit Retention Policies", dp)
    val tvRetHint = android.widget.TextView(this).apply {
        text = "View and upsert audit log retention policies (log type, retention days, archive before delete)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvRetHint)
    val btnLoadRet = MaterialButton(this).apply {
        text = "↻ Load Retention Policies"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val retList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val retScroll = android.widget.ScrollView(hostActivity).apply {
        addView(retList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (160 * dp).toInt())
    }
    root.addView(btnLoadRet)
    root.addView(retScroll)
    val tvRetResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Retention Policies”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvRetResult)

    btnLoadRet.setOnClickListener {
        btnLoadRet.isEnabled = false
        tvRetResult.text = "Loading policies…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchAuditRetention(hostActivity)
            btnLoadRet.isEnabled = true
            retList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    retList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No retention policies."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvRetResult.text = "0 policies."
                } else {
                    for (p in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${p.logType} · ${p.retentionDays} days · ${if (p.archiveBeforeDelete) "archive before delete" else "delete"}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "ID: ${p.id.orEmpty().ifBlank { "—" }} · Updated: ${p.updatedAt.orEmpty().ifBlank { "—" }}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        row.addView(title)
                        row.addView(detail)
                        retList.addView(row)
                    }
                    tvRetResult.text = "${entries.size} policy(ies) loaded."
                }
            } else {
                tvRetResult.text = "Policies load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnSaveRet = MaterialButton(this).apply {
        text = "💾 Save Retention Policy"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnSaveRet)
    btnSaveRet.setOnClickListener {
        val etRetType = EditText(this).apply {
            hint = "Log type (e.g. admin_audit, security_events, privacy_access)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val etRetDays = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_NUMBER
            hint = "Retention days (0 = indefinite)"
            setText("90")
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
        }
        val cbRetArchive = android.widget.CheckBox(this).apply { text = "Archive before delete"; textSize = 15f }
        val dlgRoot = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(etRetType, etRetDays, cbRetArchive).forEach { dlgRoot.addView(it) }
        val spInner = android.widget.ScrollView(this).apply { addView(dlgRoot) }
        MaterialAlertDialogBuilder(this)
            .setTitle("💾 Retention Policy")
            .setView(spInner)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val logType = etRetType.text.toString().trim()
                if (logType.isBlank()) {
                    Toast.makeText(hostActivity, "Log type is required.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                promptReauthAndRun("save retention policy $logType") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.saveAuditRetention(
                            hostActivity,
                            logType = logType,
                            retentionDays = etRetDays.text.toString().toIntOrNull() ?: 90,
                            archiveBeforeDelete = cbRetArchive.isChecked,
                        )
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "Retention policy saved.", Toast.LENGTH_SHORT).show()
                            btnLoadRet.performClick()
                        } else {
                            Toast.makeText(hostActivity, "Save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }
}

internal fun SettingsActivity.openIncidentDialog(
    prefill: AdminPanelManager.SecurityIncident?,
    hostActivity: SettingsActivity,
    btnLoadIncidents: android.widget.Button
) {
    val dp = hostActivity.resources.displayMetrics.density
    val etIncTitle = EditText(hostActivity).apply {
        hint = "Incident title (required)"
        setText(prefill?.title)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
    }
    val spIncSeverity = android.widget.Spinner(hostActivity).apply {
        adapter = android.widget.ArrayAdapter<String>(hostActivity, android.R.layout.simple_spinner_dropdown_item,
            arrayOf("low", "medium", "high", "critical"))
        contentDescription = "Severity"
        prefill?.severity?.let { sev ->
            setSelection(arrayOf("low", "medium", "high", "critical").indexOf(sev).coerceAtLeast(0))
        }
    }
    val spIncStatus = android.widget.Spinner(hostActivity).apply {
        adapter = android.widget.ArrayAdapter<String>(hostActivity, android.R.layout.simple_spinner_dropdown_item,
            arrayOf("open", "investigating", "resolved", "closed"))
        contentDescription = "Status"
        prefill?.status?.let { st ->
            setSelection(arrayOf("open", "investigating", "resolved", "closed").indexOf(st).coerceAtLeast(0))
        }
    }
    val etIncDesc = EditText(hostActivity).apply {
        hint = "Description"
        setText(prefill?.description)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight(((96.0f * dp).toInt()).coerceAtLeast(48))
        setMaxLines(6)
    }
    val etIncRes = EditText(hostActivity).apply {
        hint = "Resolution note (optional)"
        setText(prefill?.resolutionNote)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
    }
    val dlgRoot = android.widget.LinearLayout(hostActivity).apply {
        orientation = android.widget.LinearLayout.VERTICAL
        setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
    }
    listOf(etIncTitle, spIncSeverity, spIncStatus, etIncDesc, etIncRes).forEach { dlgRoot.addView(it) }
    val spInner = android.widget.ScrollView(hostActivity).apply { addView(dlgRoot) }
    MaterialAlertDialogBuilder(hostActivity)
        .setTitle(if (prefill == null) "➕ Create Incident" else "✏️ Edit Incident #${prefill.id ?: "?"}")
        .setView(spInner)
        .setNegativeButton("Cancel", null)
        .setPositiveButton("Save") { _, _ ->
            val title = etIncTitle.text.toString().trim()
            if (title.isBlank()) {
                Toast.makeText(hostActivity, "Title is required.", Toast.LENGTH_SHORT).show()
                return@setPositiveButton
            }
            promptReauthAndRun("save incident $title") {
                hostActivity.lifecycleScope.launch {
                    val res = AdminPanelManager.saveSecurityIncident(
                        hostActivity,
                        title = title,
                        severity = spIncSeverity.selectedItem.toString(),
                        status = spIncStatus.selectedItem.toString(),
                        description = etIncDesc.text.toString().trim().takeIf { it.isNotBlank() },
                        resolutionNote = etIncRes.text.toString().trim().takeIf { it.isNotBlank() },
                        id = prefill?.id,
                    )
                    if (res.isSuccess) {
                        Toast.makeText(hostActivity, "Incident saved.", Toast.LENGTH_SHORT).show()
                        btnLoadIncidents.performClick()
                    } else {
                        Toast.makeText(hostActivity, "Save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
        .show()
}
