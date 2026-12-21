package com.bseb.revisionnotes

import android.content.Context
import android.os.Build

internal data class InstalledAppVersion(
    val name: String,
    val code: Long
) {
    companion object {
        fun versionName(context: Context): String = context.getInstalledAppVersion().name
    }
}

internal fun Context.getInstalledAppVersion(): InstalledAppVersion {
    val packageInfo = packageManager.getPackageInfo(packageName, 0)
    val versionCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        packageInfo.longVersionCode
    } else {
        @Suppress("DEPRECATION")
        packageInfo.versionCode.toLong()
    }
    return InstalledAppVersion(
        name = packageInfo.versionName.orEmpty(),
        code = versionCode
    )
}
