package expo.modules.dsarecorder.recorder

import android.content.Context
import expo.modules.dsarecorder.Prefs

/**
 * The one on/off switch of the recorder (REQUIREMENTS R-04, PLAN D6): on = the recorder's mode is
 * AUTOMATIC and every call is recorded; off = nothing is. Off until the owner's setup has finished
 * and the person turns it on, so a recorder that was never set up records nothing.
 *
 * Upstream's `RecorderSwitch` also drove a Quick Settings tile and a Telecom account (not ported:
 * PATCHES.md, app side #3); only the stored flag is kept.
 */
internal object RecorderSwitch {
    private const val KEY = "recorder_on"

    fun isOn(context: Context): Boolean = Prefs.of(context).getBoolean(KEY, false)

    fun set(context: Context, on: Boolean) {
        Prefs.of(context).edit().putBoolean(KEY, on).apply()
    }
}
