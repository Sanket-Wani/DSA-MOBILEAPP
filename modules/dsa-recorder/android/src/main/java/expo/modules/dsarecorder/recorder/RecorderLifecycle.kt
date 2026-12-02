package expo.modules.dsarecorder.recorder

import android.content.Context
import android.util.Log
import expo.modules.dsarecorder.adb.AdbIdentity
import expo.modules.dsarecorder.adb.AdbTransport
import expo.modules.dsarecorder.setup.Setup
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

/**
 * The one lock that every start of the recorder is made under, and the few operations that need it.
 *
 * PORTED SMALL (PATCHES.md, app side #2): upstream's `RecorderLifecycle` (360 lines) also decided when
 * to revive - on boot, on Wi-Fi coming back, on a USB cable, on a timer - and arranged the keep-alive
 * jobs, together with `Revive`, `ReviveWorld`, `Triggers`, `NetworkRevive`, `StartWithoutWifi`,
 * `PortChange`, `DebugSwitchesOff` and `RecorderHealth`. Those are R3 (PLAN D11): in R1 the recorder is
 * started by setup, by the person's "start recorder" tap, and before a Telecalling call
 * (REQUIREMENTS R-05), and never behind their back.
 */
internal object RecorderLifecycle {
    private const val TAG = "DsaRec"

    /** One start at a time: a start cut between retiring an old recorder and starting the new one leaves none. */
    val lifecycle = Mutex()

    /**
     * Make sure the recorder is running, starting it over ADB if not. The one operation that needs a
     * working ADB session, so the one that needs Wi-Fi: called at setup and before a call, not when a
     * call starts, by which time it may be too late. Run to its end once it has the lock.
     */
    suspend fun ensureRunning(context: Context): Result<Unit> = withContext(Dispatchers.IO) {
        lifecycle.withLock { withContext(NonCancellable) { DaemonLauncher.ensureRunningLocked(context) } }
    }

    /**
     * Setup's off-Wi-Fi shield (USB debugging kept on), written over the session setup opened, as the
     * shell: the app's own WRITE_SECURE_SETTINGS is not live in this process until it restarts after
     * setup granted it (Setup.finish).
     */
    suspend fun shieldOverAdb(): String =
        AdbTransport.exec("settings put global adb_enabled 1 && echo shielded").getOrElse { "failed: ${it.message}" }

    /**
     * Setup's end, with the recorder up: Wireless debugging, which the person switched on to pair, is
     * asked off, by the recorder - over loopback, since this process cannot switch it yet. Failure is
     * logged and not fatal: a recorder that is up records whatever the switch says.
     */
    suspend fun afterSetup(context: Context) = withContext(Dispatchers.IO + NonCancellable) {
        lifecycle.withLock {
            val reply = DaemonClient.wirelessOff(context)
            Log.i(TAG, "setup: Wireless debugging asked off -> $reply")
            ReviveLog.note(context, "setup: done; Wireless debugging asked off -> $reply")
        }
    }

    /** Whether a recorder should exist on this phone at all: setup finished, and an ADB identity to start it with. */
    fun isSetUp(context: Context): Boolean = Setup.isComplete(context) && AdbIdentity.exists(context)
}
