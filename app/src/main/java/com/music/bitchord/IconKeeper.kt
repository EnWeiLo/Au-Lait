package com.music.bitchord

import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager

/**
 * Puts Au Lait's icon back on the home screen after an update. An icon chosen
 * in an older version had this one switched off, and the phone remembers that
 * long after the choice itself is gone.
 */
class IconKeeper : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) keep(context)
    }

    companion object {
        fun keep(context: Context) {
            val icon = ComponentName(context.packageName, "com.music.bitchord.LauncherDefault")
            val pm = context.packageManager
            runCatching {
                if (pm.getComponentEnabledSetting(icon) != PackageManager.COMPONENT_ENABLED_STATE_DEFAULT) {
                    pm.setComponentEnabledSetting(icon, PackageManager.COMPONENT_ENABLED_STATE_DEFAULT, PackageManager.DONT_KILL_APP)
                }
            }
        }
    }
}
