package com.bseb.revisionnotes

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent
import android.widget.Toast

/**
 * Uninstall-prevention guard for AbhyasOS.
 *
 * While this Device Admin is active, Android blocks normal uninstallation
 * of the app. Deactivation from Android Settings is intercepted in
 * [onDisableRequested]: the user is warned and the app is opened on the
 * Admin Approval PIN screen; the admin is only removed after a valid
 * Parent/Admin PIN or Owner approval code is entered in the app
 * (see MainActivity bridge `requestAdminUninstallApproval`).
 */
class AbhyasDeviceAdminReceiver : DeviceAdminReceiver() {

    override fun onEnabled(context: Context, intent: Intent) {
        super.onEnabled(context, intent)
        Toast.makeText(
            context,
            "AbhyasOS uninstall protection ON · Uninstall ke liye Admin Approval lagega",
            Toast.LENGTH_SHORT
        ).show()
    }

    override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
        try {
            val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
            if (launch != null) {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                launch.putExtra("abhyasos_open_uninstall_approval", true)
                context.startActivity(launch)
            }
        } catch (_: Exception) {
            // Receiver must still return the warning text below.
        }
        return "AbhyasOS uninstall protection ON hai. Pehle app ke andar Admin/Parent " +
            "Approval PIN ya Owner ka approval code dalo — tabhi Device Admin hatega " +
            "aur app uninstall hoga."
    }

    override fun onDisabled(context: Context, intent: Intent) {
        super.onDisabled(context, intent)
        Toast.makeText(
            context,
            "AbhyasOS uninstall protection OFF",
            Toast.LENGTH_SHORT
        ).show()
    }
}
