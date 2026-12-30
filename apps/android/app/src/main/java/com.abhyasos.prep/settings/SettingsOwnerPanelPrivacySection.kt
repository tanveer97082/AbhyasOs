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
internal fun SettingsActivity.addOwnerPanelPrivacyOperationsSection(
    root: android.widget.LinearLayout,
    dp: Float
) {
    val hostActivity = this

    // 12. 🔒 Privacy Operations (Phase 9.3)
    addOwnerPanelSectionTitle(root, "12. 🔒 Privacy Operations (Phase 9.3, dp)")
    val tvP93Hint = android.widget.TextView(this).apply {
        text = "Data inventory, DSAR requests (export / correction / deletion / restrict), consent/preferences, " +
               "and sensitive-data access audit. Endpoints: /api/admin/privacy/* (PHP). Mutations require re-auth " +
               "and are server-side authorized — never trust client-supplied roles."
        textSize = 12.5f
        setPadding(0, 0, 0, (6 * dp).toInt())
    }
    root.addView(tvP93Hint)

    // ---------- 12.1 Data inventory ----------
    addOwnerPanelSectionTitle(root, "12.1 📋 Data Inventory", dp)
    val tvInvHint = android.widget.TextView(this).apply {
        text = "Lists what personal data is stored, where, and on what lawful basis (GET /api/admin/privacy/inventory)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvInvHint)
    val btnLoadInv = MaterialButton(this).apply {
        text = "↻ Load Data Inventory"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val invList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val invScroll = android.widget.ScrollView(hostActivity).apply {
        addView(invList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (200 * dp).toInt())
    }
    root.addView(btnLoadInv)
    root.addView(invScroll)
    val tvInvResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Data Inventory”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvInvResult)

    btnLoadInv.setOnClickListener {
        btnLoadInv.isEnabled = false
        tvInvResult.text = "Loading inventory…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchPrivacyInventory(hostActivity)
            btnLoadInv.isEnabled = true
            invList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    invList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No inventory entries."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvInvResult.text = "0 inventory entries."
                } else {
                    for (e in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${e.domain} · ${e.table}${e.column?.takeIf { it.isNotBlank() }?.let { ".${it}" } ?: ""} — ${e.dataCategory} ${if (e.pii) "⚠ PII" else ""}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "Retention: ${e.retentionDays} days · Lawful basis: ${e.lawfulBasis} · ID: ${e.id}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        row.addView(title)
                        row.addView(detail)
                        invList.addView(row)
                    }
                    tvInvResult.text = "${entries.size} inventory entry(ies) loaded."
                }
            } else {
                tvInvResult.text = "Inventory load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnAddInv = MaterialButton(this).apply {
        text = "➕ Add / Edit Inventory Entry"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnAddInv)
    btnAddInv.setOnClickListener {
        val etDomain = EditText(this).apply { hint = "Domain (e.g. students)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etTable = EditText(this).apply { hint = "Table (e.g. user_profiles)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etColumn = EditText(this).apply { hint = "Column (optional)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etCategory = EditText(this).apply { hint = "Data category (e.g. identity, contact, academic)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val cbPii = android.widget.CheckBox(this).apply { text = "PII / sensitive"; textSize = 15f }
        val etRetention = EditText(this).apply { hint = "Retention days (0 = indefinite)"; inputType = InputType.TYPE_CLASS_NUMBER; setText("0"); setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etBasis = EditText(this).apply { hint = "Lawful basis (consent, contract, legal_obligation, ...)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etId = EditText(this).apply { hint = "Entry ID (optional, leave blank to create)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val dlgRoot = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(etDomain, etTable, etColumn, etCategory, cbPii, etRetention, etBasis, etId).forEach { dlgRoot.addView(it) }
        val spInner = android.widget.ScrollView(this).apply { addView(dlgRoot) }
        MaterialAlertDialogBuilder(this)
            .setTitle("📋 Inventory Entry")
            .setView(spInner)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val domain = etDomain.text.toString().trim()
                val table = etTable.text.toString().trim()
                if (domain.isBlank() || table.isBlank()) {
                    Toast.makeText(hostActivity, "Domain and table are required.", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                promptReauthAndRun("save inventory entry") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.savePrivacyInventory(
                            hostActivity,
                            domain = domain,
                            table = table,
                            column = etColumn.text.toString().trim().takeIf { it.isNotBlank() },
                            dataCategory = etCategory.text.toString().trim(),
                            pii = cbPii.isChecked,
                            retentionDays = etRetention.text.toString().toIntOrNull() ?: 0,
                            lawfulBasis = etBasis.text.toString().trim(),
                            id = etId.text.toString().trim().takeIf { it.isNotBlank() },
                        )
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "Inventory entry saved.", Toast.LENGTH_SHORT).show()
                            btnLoadInv.performClick()
                        } else {
                            Toast.makeText(hostActivity, "Save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // ---------- 12.2 DSAR requests ----------
    addOwnerPanelSectionTitle(root, "12.2 📨 DSAR Requests (Export / Correction / Deletion / Restrict, dp)")
    val tvDsarHint = android.widget.TextView(this).apply {
        text = "List and resolve data-subject access requests (GET/POST /api/admin/privacy/requests, resolve via POST /api/admin/privacy/requests/{id}/resolve)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvDsarHint)
    val btnLoadDsar = MaterialButton(this).apply {
        text = "↻ Load DSAR Requests"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    val dsarList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val dsarScroll = android.widget.ScrollView(hostActivity).apply {
        addView(dsarList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (220 * dp).toInt())
    }
    root.addView(btnLoadDsar)
    root.addView(dsarScroll)
    val tvDsarResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load DSAR Requests”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvDsarResult)

    btnLoadDsar.setOnClickListener {
        btnLoadDsar.isEnabled = false
        tvDsarResult.text = "Loading requests…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchPrivacyRequests(hostActivity)
            btnLoadDsar.isEnabled = true
            dsarList.removeAllViews()
            if (res.isSuccess) {
                val requests = res.getOrNull() ?: emptyList()
                if (requests.isEmpty()) {
                    dsarList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No DSAR requests."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvDsarResult.text = "0 requests."
                } else {
                    val resolvedStates = listOf("completed", "rejected", "cancelled")
                    for (r in requests) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val subject = listOfNotNull(r.subjectEmail, r.subjectUid).joinToString(" / ")
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${r.type} · ${subject.ifBlank { "—" }} · ${r.status} · ${r.createdAt.orEmpty()}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "ID: ${r.id} · ${r.note.orEmpty()}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        val btnResolve = MaterialButton(hostActivity).apply {
                            text = "Resolve → ${if (r.status in resolvedStates) "Re-open" else "Resolve"}"
                            isAllCaps = false
                            setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
                            isEnabled = r.status !in resolvedStates
                        }
                        btnResolve.setOnClickListener {
                            val spStatus = android.widget.Spinner(hostActivity).apply {
                                adapter = android.widget.ArrayAdapter(hostActivity, android.R.layout.simple_spinner_dropdown_item, resolvedStates)
                                contentDescription = "Resolution status"
                                setSelection(resolvedStates.indexOf(r.status).coerceAtLeast(0))
                            }
                            val etResolveNote = EditText(hostActivity).apply {
                                hint = "Resolution note (optional)"
                                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                                setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16))
                            }
                            val dlg = android.widget.LinearLayout(hostActivity).apply {
                                orientation = android.widget.LinearLayout.VERTICAL
                                setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
                            }
                            dlg.addView(spStatus)
                            dlg.addView(etResolveNote)
                            MaterialAlertDialogBuilder(hostActivity)
                                .setTitle("Resolve DSAR #${r.id}")
                                .setView(dlg)
                                .setNegativeButton("Cancel", null)
                                .setPositiveButton("Resolve") { _, _ ->
                                    val status = spStatus.selectedItem.toString()
                                    btnResolve.isEnabled = false
                                    promptReauthAndRun("resolve DSAR request") {
                                        lifecycleScope.launch {
                                            val res2 = AdminPanelManager.resolvePrivacyRequest(
                                                hostActivity,
                                                requestId = r.id,
                                                status = status,
                                                note = etResolveNote.text.toString().trim().takeIf { it.isNotBlank() },
                                            )
                                            btnResolve.isEnabled = true
                                            if (res2.isSuccess) {
                                                Toast.makeText(hostActivity, "Request resolved ($status).", Toast.LENGTH_SHORT).show()
                                                btnLoadDsar.performClick()
                                            } else {
                                                Toast.makeText(hostActivity, "Resolve failed: ${res2.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                                            }
                                        }
                                    }
                                }
                                .show()
                        }
                        row.addView(title)
                        row.addView(detail)
                        row.addView(btnResolve)
                        dsarList.addView(row)
                    }
                    tvDsarResult.text = "${requests.size} request(s) loaded."
                }
            } else {
                tvDsarResult.text = "Requests load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    val btnCreateDsar = MaterialButton(this).apply {
        text = "➕ Create DSAR Request"
        isAllCaps = false
        setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt())
    }
    root.addView(btnCreateDsar)
    btnCreateDsar.setOnClickListener {
        val spType = android.widget.Spinner(this).apply {
            adapter = android.widget.ArrayAdapter<String>(hostActivity, android.R.layout.simple_spinner_dropdown_item,
                listOf("export", "correction", "deletion", "restrict"))
            contentDescription = "Request type"
        }
        val etSubjectUid = EditText(this).apply { hint = "Subject UID (optional)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etSubjectEmail = EditText(this).apply { hint = "Subject email (optional)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val etNote = EditText(this).apply { hint = "Reason / note (optional)"; setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f); setMinHeight(((48.0f * dp).toInt()).coerceAtLeast(16)) }
        val dlg = android.widget.LinearLayout(this).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding((12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt(), (12 * dp).toInt())
        }
        listOf(spType, etSubjectUid, etSubjectEmail, etNote).forEach { dlg.addView(it) }
        MaterialAlertDialogBuilder(this)
            .setTitle("➕ Create DSAR Request")
            .setView(dlg)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Create") { _, _ ->
                val type = spType.selectedItem.toString()
                promptReauthAndRun("create DSAR request") {
                    lifecycleScope.launch {
                        val res = AdminPanelManager.createPrivacyRequest(
                            hostActivity,
                            type = type,
                            subjectUid = etSubjectUid.text.toString().trim().takeIf { it.isNotBlank() },
                            subjectEmail = etSubjectEmail.text.toString().trim().takeIf { it.isNotBlank() },
                            note = etNote.text.toString().trim().takeIf { it.isNotBlank() },
                        )
                        if (res.isSuccess) {
                            Toast.makeText(hostActivity, "DSAR request created (#${res.getOrNull()?.id}).", Toast.LENGTH_SHORT).show()
                            btnLoadDsar.performClick()
                        } else {
                            Toast.makeText(hostActivity, "Create failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
            .show()
    }

    // ---------- 12.3 Consent / preferences ----------
    addOwnerPanelSectionTitle(root, "12.3 ✅ Consent / Preferences", dp)
    val tvConsentHint = android.widget.TextView(this).apply {
        text = "View and update the current user's marketing / analytics / profile_sharing / essential consent (GET/POST /api/admin/privacy/consent)."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvConsentHint)
    val cbMkt = android.widget.CheckBox(this).apply { text = "Marketing"; textSize = 15f }
    val cbAna = android.widget.CheckBox(this).apply { text = "Analytics"; textSize = 15f }
    val cbProf = android.widget.CheckBox(this).apply { text = "Profile sharing"; textSize = 15f }
    val cbEss = android.widget.CheckBox(this).apply { text = "Essential"; textSize = 15f }
    val tvConsentTs = android.widget.TextView(this).apply { text = "Updated: —"; textSize = 12.5f; setPadding(0, (4 * dp).toInt(), 0, 0) }
    val btnLoadConsent = MaterialButton(this).apply { text = "↻ Load Consent"; isAllCaps = false; setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt()) }
    val btnSaveConsent = MaterialButton(this).apply { text = "💾 Save Consent"; isAllCaps = false; setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt()) }
    root.addView(btnLoadConsent)
    root.addView(btnSaveConsent)
    root.addView(cbMkt)
    root.addView(cbAna)
    root.addView(cbProf)
    root.addView(cbEss)
    root.addView(tvConsentTs)

    btnLoadConsent.setOnClickListener {
        btnLoadConsent.isEnabled = false
        tvConsentTs.text = "Loading consent…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchPrivacyConsent(hostActivity)
            btnLoadConsent.isEnabled = true
            if (res.isSuccess) {
                val c = res.getOrNull()
                if (c != null) {
                    cbMkt.isChecked = c.marketing
                    cbAna.isChecked = c.analytics
                    cbProf.isChecked = c.profileSharing
                    cbEss.isChecked = c.essential
                    tvConsentTs.text = "Updated: ${c.updatedAt.orEmpty().ifBlank { "—" }}"
                }
            } else {
                tvConsentTs.text = "Consent load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }

    btnSaveConsent.setOnClickListener {
        btnSaveConsent.isEnabled = false
        promptReauthAndRun("save consent") {
            lifecycleScope.launch {
                val res = AdminPanelManager.savePrivacyConsent(
                    hostActivity,
                    marketing = cbMkt.isChecked,
                    analytics = cbAna.isChecked,
                    profileSharing = cbProf.isChecked,
                    essential = cbEss.isChecked,
                )
                btnSaveConsent.isEnabled = true
                if (res.isSuccess) {
                    Toast.makeText(hostActivity, "Consent saved.", Toast.LENGTH_SHORT).show()
                    tvConsentTs.text = "Updated: just now"
                } else {
                    Toast.makeText(hostActivity, "Consent save failed: ${res.exceptionOrNull()?.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    // ---------- 12.4 Sensitive-data access audit ----------
    addOwnerPanelSectionTitle(root, "12.4 🔎 Sensitive-Data Access Audit", dp)
    val tvAuditHint = android.widget.TextView(this).apply {
        text = "Audit log of accesses to sensitive data (actor, target, domain, action, record type/id, timestamp). GET /api/admin/privacy/access-audit."
        textSize = 12.5f
        setPadding(0, 0, 0, (4 * dp).toInt())
    }
    root.addView(tvAuditHint)
    val btnLoadAudit = MaterialButton(this).apply { text = "↻ Load Access Audit"; isAllCaps = false; setPadding((10 * dp).toInt(), (6 * dp).toInt(), (10 * dp).toInt(), (6 * dp).toInt()) }
    val auditList = android.widget.LinearLayout(hostActivity).apply { orientation = android.widget.LinearLayout.VERTICAL }
    val auditScroll = android.widget.ScrollView(hostActivity).apply {
        addView(auditList)
        layoutParams = android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT, (200 * dp).toInt())
    }
    root.addView(btnLoadAudit)
    root.addView(auditScroll)
    val tvAuditResult = android.widget.TextView(hostActivity).apply {
        text = "Tap “Load Access Audit”."
        textSize = 12.5f
        setPadding(0, (8 * dp).toInt(), 0, 0)
    }
    root.addView(tvAuditResult)

    btnLoadAudit.setOnClickListener {
        btnLoadAudit.isEnabled = false
        tvAuditResult.text = "Loading audit log…"
        lifecycleScope.launch {
            val res = AdminPanelManager.fetchPrivacyAccessAudit(hostActivity)
            btnLoadAudit.isEnabled = true
            auditList.removeAllViews()
            if (res.isSuccess) {
                val entries = res.getOrNull() ?: emptyList()
                if (entries.isEmpty()) {
                    auditList.addView(android.widget.TextView(hostActivity).apply {
                        text = "No audit entries."
                        textSize = 13f
                        setPadding(0, (8 * dp).toInt(), 0, (8 * dp).toInt())
                    })
                    tvAuditResult.text = "0 audit entries."
                } else {
                    for (e in entries) {
                        val row = android.widget.LinearLayout(hostActivity).apply {
                            orientation = android.widget.LinearLayout.VERTICAL
                            setPadding(0, (6 * dp).toInt(), 0, (6 * dp).toInt())
                        }
                        val title = android.widget.TextView(hostActivity).apply {
                            text = "${e.actor.orEmpty().ifBlank { "—" }} → ${e.target.orEmpty().ifBlank { "—" }} · ${e.domain.orEmpty().ifBlank { "—" }} · ${e.action.orEmpty().ifBlank { "—" }}"
                            textSize = 14f
                            setTypeface(null, android.graphics.Typeface.BOLD)
                        }
                        val detail = android.widget.TextView(hostActivity).apply {
                            text = "Record: ${e.recordType.orEmpty().ifBlank { "—" }}/${e.recordId.orEmpty().ifBlank { "—" }} · ${e.timestamp.orEmpty().ifBlank { "—" }} · ID: ${e.id}"
                            textSize = 12f
                            setPadding(0, (2 * dp).toInt(), 0, 0)
                        }
                        row.addView(title)
                        row.addView(detail)
                        auditList.addView(row)
                    }
                    tvAuditResult.text = "${entries.size} audit entry(ies) loaded."
                }
            } else {
                tvAuditResult.text = "Audit load failed: ${res.exceptionOrNull()?.message ?: "unknown error"}"
            }
        }
    }
}
