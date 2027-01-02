package com.abhyasos.prep

import android.annotation.SuppressLint
import android.content.Intent
import android.widget.Toast
import androidx.lifecycle.lifecycleScope
import com.abhyasos.prep.theme.NativeThemePaletteResolver
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.launch

/**
 * Profile & Account section for SettingsActivity.
 *
 * Rows:
 *   1. Student Name  -> shows AppPreferences.getStudentName, opens StudentProfileActivity
 *   2. Class & Board -> shows class + board label, opens StudentProfileActivity
 *   3. Google Account -> shows sign-in status chip, toggles Google sign-in
 *   4. Sign Out      -> confirmation dialog, then GoogleSignInManager.signOut + finish
 */
@SuppressLint("SetTextI18n")
internal fun SettingsActivity.setupProfileAndAccountSection() {
    val lang = appLanguage()
    val isEn = lang == "en"

    // --- Populate static labels ---
    binding.cardProfile.tvProfileTitle.text = getString(R.string.settings_row_student_name)
    binding.cardProfile.tvClassBoardTitle.text = getString(R.string.settings_row_class_board)
    binding.cardProfile.tvGoogleAccountTitle.text = getString(R.string.settings_row_google_account)
    binding.cardProfile.tvSignOutTitle.text = getString(R.string.settings_row_sign_out)
    binding.cardProfile.tvSignOutSub.text = getString(R.string.settings_sign_out_message)

    refreshProfileUi()

    // --- Click handlers ---
    binding.cardProfile.rowStudentName.setOnClickListener {
        runUiSafely("Open Student Profile") {
            profileLauncher.launch(
                Intent(this, StudentProfileActivity::class.java).apply {
                    putExtra(StudentProfileActivity.EXTRA_PROFILE_MODE, StudentProfileActivity.MODE_STUDENT)
                }
            )
        }
    }

    binding.cardProfile.rowClassBoard.setOnClickListener {
        runUiSafely("Open Class & Board") {
            profileLauncher.launch(
                Intent(this, StudentProfileActivity::class.java).apply {
                    putExtra(StudentProfileActivity.EXTRA_PROFILE_MODE, StudentProfileActivity.MODE_STUDENT)
                }
            )
        }
    }

    binding.cardProfile.rowGoogleAccount.setOnClickListener {
        runUiSafely("Google account toggle") { runGoogleAuthToggle() }
    }

    binding.cardProfile.rowSignOut.setOnClickListener {
        runUiSafely("Sign out") {
            val host = this // SettingsActivity, captured before nested lambdas shadow 'this'
            MaterialAlertDialogBuilder(host)
                .setTitle(getString(R.string.settings_sign_out_title))
                .setMessage(getString(R.string.settings_sign_out_message))
                .setNegativeButton(android.R.string.cancel, null)
                .setPositiveButton(getString(R.string.settings_row_sign_out)) { _, _ ->
                    lifecycleScope.launch {
                        GoogleSignInManager.signOut(host)
                        AppPreferences.setPortalGuestModeActive(host, false)
                        if (!host.isFinishing && !host.isDestroyed) {
                            Toast.makeText(
                                host,
                                getString(R.string.settings_signed_out),
                                Toast.LENGTH_SHORT
                            ).show()
                            host.finish()
                        }
                    }
                }
                .show()
        }
    }
}

/** Refreshes profile row subtitles and Google account chip from current prefs / auth state. */
@SuppressLint("SetTextI18n")
internal fun SettingsActivity.refreshProfileUi() {
    val lang = appLanguage()
    val isEn = lang == "en"
    val isUr = lang == "ur"
    val pal = NativeThemePaletteResolver.resolve(this)

    // Student name (empty state)
    val studentName = AppPreferences.getStudentName(this)
    binding.cardProfile.tvProfileSub.text = if (studentName.isBlank()) {
        if (isUr) "مقررہ نہیں" else if (isEn) "Not set" else "सेट नहीं है"
    } else {
        studentName
    }

    // Class & Board
    val classLevel = AppPreferences.getClassLevel(this)
    val board = AppPreferences.getStudentBoard(this)
    val classBoardLabel = when {
        classLevel.isNotBlank() && board.isNotBlank() -> "Class $classLevel · $board"
        classLevel.isNotBlank() -> "Class $classLevel"
        board.isNotBlank() -> board
        else -> if (isUr) "مقررہ نہیں" else if (isEn) "Not set" else "सेट नहीं है"
    }
    binding.cardProfile.tvClassBoardSub.text = classBoardLabel

    // Google account status chip (theme-aware contrast)
    val user = GoogleSignInManager.currentUser(this)
    if (user != null) {
        binding.cardProfile.tvGoogleAccountStatus.text =
            user.email.ifBlank { user.displayName.ifBlank { "Account linked" } }
        binding.cardProfile.tvGoogleAccountChip.text = if (isUr) "سائن ان کیا گیا" else if (isEn) "SIGNED IN" else "साइन-इन किया गया"
        binding.cardProfile.tvGoogleAccountChip.setTextColor(pal.accentColor)
    } else {
        binding.cardProfile.tvGoogleAccountStatus.text =
            if (GoogleSignInManager.isConfigured()) {
                if (isUr) "سائن ان نہیں کیا گیا" else if (isEn) "Not signed in" else "साइन इन नहीं किया गया"
            } else {
                "Google sign-in is not configured in this build"
            }
        binding.cardProfile.tvGoogleAccountChip.text = if (isUr) "سائن آؤٹ" else if (isEn) "SIGNED OUT" else "साइन आउट"
        binding.cardProfile.tvGoogleAccountChip.setTextColor(pal.secondaryInk)
    }
}
