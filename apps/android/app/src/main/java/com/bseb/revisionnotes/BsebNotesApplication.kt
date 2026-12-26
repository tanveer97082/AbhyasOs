package com.bseb.revisionnotes

import android.app.Application
import android.content.ComponentCallbacks2

class BsebNotesApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        CrashLog.install(this)
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        handleApplicationMemoryTrim(level)
    }

    override fun onLowMemory() {
        super.onLowMemory()
        handleApplicationMemoryTrim(ComponentCallbacks2.TRIM_MEMORY_COMPLETE)
    }

    @Suppress("DEPRECATION")
    private fun handleApplicationMemoryTrim(level: Int) {
        val underPressure = level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW ||
            level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL ||
            level == ComponentCallbacks2.TRIM_MEMORY_MODERATE ||
            level == ComponentCallbacks2.TRIM_MEMORY_COMPLETE ||
            level == ComponentCallbacks2.TRIM_MEMORY_BACKGROUND ||
            level == ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN
        if (!underPressure) return

        OfflineAiTutorEngine.releaseEngineCacheIfIdle()
        UrduOcrHelper.clearCacheIfIdle(this)
        MlKitOcrHelper.clearCacheIfIdle()

        if (level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL ||
            level == ComponentCallbacks2.TRIM_MEMORY_COMPLETE ||
            level == ComponentCallbacks2.TRIM_MEMORY_BACKGROUND
        ) {
            OfflineTtsManager.stop()
        }
    }
}
