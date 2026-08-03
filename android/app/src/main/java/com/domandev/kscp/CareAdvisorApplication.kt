package com.domandev.kscp

import android.app.Application
import com.domandev.kscp.core.app.AppContainer

class CareAdvisorApplication :
    Application() {

    val container: AppContainer by lazy {
        AppContainer(
            context =
                applicationContext,
        )
    }
}