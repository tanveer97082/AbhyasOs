package com.bseb.revisionnotes

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import android.widget.Toast

/**
 * Native Android Quick Settings Control Panel Tile ("BSEB Focus Shield")
 * Lets students toggle Instagram Reels & YouTube Shorts blocking ON/OFF in 1 tap
 * directly from their phone's notification shade from anywhere.
 */
class FocusShieldTileService : TileService() {

    override fun onStartListening() {
        super.onStartListening()
        refreshTileState()
    }

    override fun onTileAdded() {
        super.onTileAdded()
        refreshTileState()
    }

    @SuppressLint("StartActivityAndCollapseDeprecated")
    override fun onClick() {
        super.onClick()
        val currentlyEnabled = AppPreferences.isFocusShieldEnabled(this)
        val nextEnabled = !currentlyEnabled
        AppPreferences.setFocusShieldEnabled(this, nextEnabled)
        refreshTileState()

        val isEn = AppPreferences.getStudyMedium(this) == StudyMedium.ENGLISH
        if (nextEnabled) {
            Toast.makeText(
                applicationContext,
                if (isEn) "Now turn ON your phone's native Focus Mode / DND to pause distracting apps."
                else "अब फोन का native Focus Mode / DND चालू करें ताकि भटकाव ऐप्स रुके रहें।",
                Toast.LENGTH_LONG
            ).show()
            val intent = (packageManager.getLaunchIntentForPackage("com.google.android.apps.wellbeing")
                ?: Intent(Settings.ACTION_SOUND_SETTINGS)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                val pi = PendingIntent.getActivity(
                    this,
                    4041,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                startActivityAndCollapse(pi)
            } else {
                @Suppress("DEPRECATION")
                startActivityAndCollapse(intent)
            }
        } else {
            Toast.makeText(
                applicationContext,
                if (nextEnabled) {
                    if (isEn) "🛡️ BSEB Focus Shield ON · Reels & Shorts blocked"
                    else "🛡️ BSEB फोकस शील्ड चालू · Reels व Shorts ब्लॉक"
                } else {
                    if (isEn) "BSEB Focus Shield OFF" else "BSEB फोकस शील्ड बंद"
                },
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    private fun refreshTileState() {
        val tile = qsTile ?: return
        val active = AppPreferences.isFocusShieldEffectivelyActive(this)
        val serviceReady = true // Native-first Focus Shield: no Accessibility service required.
        tile.label = getString(R.string.focus_shield_tile_label)
        tile.state = if (active) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.subtitle = when {
                active && serviceReady -> "Native Focus Shield ON"
                active && !serviceReady -> "Open Phone Focus Mode"
                else -> "Tap to Block"
            }
        }
        tile.updateTile()
    }

    companion object {
        fun requestTileUpdate(context: Context) {
            runCatching {
                requestListeningState(
                    context.applicationContext,
                    ComponentName(context.applicationContext, FocusShieldTileService::class.java)
                )
            }
        }
    }
}
