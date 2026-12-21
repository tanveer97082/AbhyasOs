package com.bseb.revisionnotes

import android.app.Application

class BsebNotesApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        CrashLog.install(this)
    }
}
