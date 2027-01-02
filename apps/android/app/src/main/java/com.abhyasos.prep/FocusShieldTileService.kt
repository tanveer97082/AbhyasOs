package com.abhyasos.prep

import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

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

        val isEn = resources.configuration.locales.firstOrNull()?.language == "en"
        if (nextEnabled) {
            Toast.makeText(
                applicationContext,
                if (isEn) "Now turn ON your phone's native Focus Mode / DND to pause distracting apps."
                else "अब फोन का native Focus Mode / DND चालू करें ताकि भटकाव ऐप्स रुके रहें।",
                Toast.LENGTH_LONG
            ).show()
            postFocusShieldOngoingNotification(nextEnabled, isEn)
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
                if (isEn) "BSEB Focus Shield OFF" else "BSEB फोकस शील्ड बंद",
                Toast.LENGTH_SHORT
            ).show()
            postFocusShieldOngoingNotification(nextEnabled, isEn)
        }
    }

    private fun refreshTileState() {
        val tile = qsTile ?: return
        val active = AppPreferences.isFocusShieldEffectivelyActive(this)
        tile.label = getString(R.string.focus_shield_tile_label)
        tile.state = if (active) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.subtitle = if (active) "Native Focus Shield ON" else "Tap to Block"
        }
        tile.updateTile()
    }

    companion object {
        const val CHANNEL_FOCUS_SHIELD = "abhyasos_focus_shield"
        const val NOTIFICATION_ID_FOCUS_SHIELD = 4043

        fun requestTileUpdate(context: Context) {
            runCatching {
                requestListeningState(
                    context.applicationContext,
                    ComponentName(context.applicationContext, FocusShieldTileService::class.java)
                )
            }
        }
    }

    private fun postFocusShieldOngoingNotification(enabled: Boolean, isEn: Boolean) = runCatching {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                this,
                android.Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        ) return@runCatching
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return@runCatching
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(
                NotificationChannel(
                    CHANNEL_FOCUS_SHIELD,
                    getString(R.string.focus_shield_notification_channel_name),
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = getString(R.string.focus_shield_notification_channel_description)
                }
            )
        }
        if (enabled) {
            val openIntent = Intent(this, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            }
            val pi = PendingIntent.getActivity(
                this,
                NOTIFICATION_ID_FOCUS_SHIELD,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            nm.notify(
                NOTIFICATION_ID_FOCUS_SHIELD,
                NotificationCompat.Builder(this, CHANNEL_FOCUS_SHIELD)
                    .setSmallIcon(R.drawable.ic_focus_shield_tile)
                    .setContentTitle(getString(R.string.focus_shield_notification_title_active))
                    .setContentText(getString(R.string.focus_shield_notification_text_active))
                    .setContentIntent(pi)
                    .setOngoing(true)
                    .setSilent(true)
                    .build()
            )
        } else {
            nm.cancel(NOTIFICATION_ID_FOCUS_SHIELD)
        }
    }
}
