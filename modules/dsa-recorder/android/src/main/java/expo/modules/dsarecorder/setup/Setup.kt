package expo.modules.dsarecorder.setup

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import androidx.core.content.edit
import expo.modules.dsarecorder.Prefs
import expo.modules.dsarecorder.adb.AdbIdentity
import expo.modules.dsarecorder.adb.AdbTransport
import expo.modules.dsarecorder.recorder.DaemonClient
import expo.modules.dsarecorder.recorder.DaemonLauncher
import expo.modules.dsarecorder.recorder.KeepPaired
import expo.modules.dsarecorder.recorder.RecorderLifecycle
import expo.modules.dsarecorder.recorder.RecorderSwitch
import expo.modules.dsarecorder.rethrowingCancellation
import expo.modules.dsarecorder.system.DeviceSkin
import expo.modules.dsarecorder.system.GlobalSettings
import expo.modules.dsarecorder.system.ShellGrant
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext

/**
 * What still has to happen before this phone can record a call.
 *
 * Setup needs no computer, which is the point of the whole design and worth
 * saying out loud: the app pairs with the phone's own Wireless debugging, and
 * then grants ITSELF the one privileged permission it needs by running
 * `pm grant` over that session. Measured - the permission was revoked, the app
 * was asked to grant it, and it came back granted=true.
 *
 * So the user's part is small: Developer options, two switches, a six-digit
 * code. Everything after that is automatic.
 */
enum class SetupStep {
    /** Working it out. */
    CHECKING,

    /** The runtime permissions setup needs - notifications, from Android 13 -
     *  have not been granted yet. First, because without them nothing else is
     *  worth doing: a recorder whose notification cannot show is invisible. */
    NEEDS_PERMISSIONS,

    /**
     * The user has not yet been told what setup leaves switched on, or asked
     * whether to hide Android's debugging notification.
     *
     * Asked BEFORE anything is turned on, so nobody flips a switch without
     * knowing it stays flipped: USB debugging stays on for as long as DsaRec
     * is installed, and DsaRec turns it back on; Wireless debugging is on
     * while DsaRec starts its recorder (Revive.askWirelessOff). That was nowhere
     * in the app until a private security report pointed it out
     * (GHSA-hf4v-7hwh-hx7w), along with the notification being hidden without
     * asking.
     *
     * Also asked of installs set up before the question existed - they never
     * got to answer it - which is why decide() puts it ahead of every READY.
     * It does not stop anything recording: the daemon runs regardless of what
     * screen is showing.
     */
    NEEDS_DEBUGGING_CHOICE,

    /**
     * The user has not yet been asked whether DsaRec may keep its pairing:
     * Android forgets a debugging pairing 7 days after it was made, and the
     * recorder's next start is then refused until DsaRec is paired again
     * (KeepPaired). Turning that timeout off is what a switch in Developer
     * options does on phones that show it, and it keeps a computer's approval
     * too, so it is the user's to decide. Asked once, before pairing as the debugging question
     * is - the recorder carries the answer out once it is up - and of installs
     * set up before the question existed, as that one is. Skipped where the
     * timeout is off already.
     */
    NEEDS_KEEP_PAIRED_CHOICE,

    /** Developer options are off, so the Wireless debugging screen does not
     *  exist to send anyone to. Its own step, because the intent that opens
     *  Developer options silently does nothing while they are disabled - so
     *  the button that was supposed to start setup appeared broken. */
    NEEDS_DEVELOPER_OPTIONS,

    /**
     * Developer options are on but the app is not yet a trusted ADB peer, so
     * the phone cannot be reached. ONE step covers the two hand-actions that
     * get us there - turning Wireless debugging on and typing the pairing code
     * - because both happen inside the Wireless debugging screen, and splitting
     * them only sent the user back to the app in between for nothing. The
     * card's switches step covers both debugging switches at once - both must
     * be on, in any order - naming whichever is still off. USB debugging is
     * what makes Wireless debugging stay on at all on this phone (see
     * usbDebuggingOn).
     */
    NEEDS_PAIRING,

    /**
     * Paired once already - adbd trusts our key, and that trust survives reboots
     * (until Android's pairing timeout, KeepPaired) - but there is no live session. Almost always because Wireless debugging
     * is off (it drops on its own on some ROMs); occasionally a connect that has
     * not caught yet. Either way the fix is "get Wireless debugging on and
     * connect", NOT "pair again" - so it is its own step, with a much shorter
     * card, instead of throwing a paired user back through the pairing flow.
     */
    NEEDS_CONNECTION,

    /** Paired. Granting the permission and starting the recorder. */
    FINISHING,

    /** A call would be recorded right now. */
    READY,
}

object Setup {

    private const val TAG = "DsaRec"
    private const val KEY_COMPLETE = "setup_complete"
    private const val KEY_PAIRED = "setup_paired"
    private const val KEY_DEV_OPTIONS_CONFIRMED = "setup_dev_options_confirmed"
    private const val KEY_DEBUGGING_ACKNOWLEDGED = "setup_debugging_acknowledged"
    private const val PERMISSION = android.Manifest.permission.WRITE_SECURE_SETTINGS

    fun hasSecureSettings(context: Context): Boolean =
        context.checkSelfPermission(PERMISSION) == PackageManager.PERMISSION_GRANTED

    /**
     * Whether the Wireless debugging screen exists to send anyone to.
     *
     * Where Android 17 hides the setting (see GlobalSettings), the app cannot
     * see Developer options go on, and the step that asks for them would
     * never end. Two ways out of it: Wireless debugging is still readable and
     * cannot be on without Developer options, and the user can say they are
     * on already (see [confirmDeveloperOptions]).
     */
    fun developerOptions(context: Context): GlobalSettings.Reading {
        if (wirelessDebuggingOn(context)) return GlobalSettings.Reading.ON
        val read = GlobalSettings.read(context, GlobalSettings.DEVELOPMENT_SETTINGS_ENABLED)
        return if (read == GlobalSettings.Reading.UNKNOWN &&
            Prefs.of(context).getBoolean(KEY_DEV_OPTIONS_CONFIRMED, false)
        ) GlobalSettings.Reading.ON else read
    }

    fun developerOptionsOn(context: Context): Boolean =
        developerOptions(context) == GlobalSettings.Reading.ON

    /** The phone will not say whether Developer options are on, whatever the
     *  user has told us - so the cards keep a way back for a wrong answer. */
    fun developerOptionsHidden(context: Context): Boolean =
        !wirelessDebuggingOn(context) &&
            GlobalSettings.read(context, GlobalSettings.DEVELOPMENT_SETTINGS_ENABLED) ==
            GlobalSettings.Reading.UNKNOWN

    /** The user's word that Developer options are on, for a phone that will
     *  not say. Taken from the Developer options card; dropped by reset(). */
    fun confirmDeveloperOptions(context: Context) {
        Log.i(TAG, "setup: Developer options are on, the user says")
        Prefs.of(context).edit { putBoolean(KEY_DEV_OPTIONS_CONFIRMED, true) }
    }

    /**
     * Setup has run all the way through at least once.
     *
     * Needed because the obvious test - "do we hold WRITE_SECURE_SETTINGS" -
     * lies for the entire first session after setup. finish() takes that
     * permission with `pm grant`, and a granted permission does not reach the
     * process that asked for it until that process restarts, so
     * checkSelfPermission keeps answering DENIED with the grant already in
     * place. Gating "is this phone set up" on it therefore threw a freshly
     * paired, freshly granted phone back to the first step of the wizard,
     * which is precisely what it did.
     *
     * A flag written when finish() succeeds does not have that problem.
     *
     * NOTHING ELSE IS ACCEPTED AS PROOF, and both obvious substitutes were
     * tried and are wrong:
     *
     * Holding WRITE_SECURE_SETTINGS is not proof. It survives `pm clear` and
     * it survives the app's own Start fresh - reset() says so in as many words,
     * because an app cannot hand back a development permission. Treating it as
     * "setup happened" therefore declared a wiped phone ready.
     *
     * Owning a keypair is not proof either, though the name says otherwise.
     * AdbTransport builds one with AdbIdentity.getOrCreate() the first time it
     * so much as ATTEMPTS a connection, so the file appears on a phone that has
     * never paired with anything. Measured: cleared the app's data, opened it,
     * and found a certificate, a private key, and a setup screen claiming the
     * phone was ready to record.
     *
     * Installs that were set up before this flag existed are migrated where it
     * can be proven rather than assumed - see currentStep(), which writes the
     * flag when it finds a recorder actually running.
     */
    fun isComplete(context: Context): Boolean =
        Prefs.of(context)
            .getBoolean(KEY_COMPLETE, false)

    internal fun markComplete(context: Context) {
        Prefs.of(context)
            .edit { putBoolean(KEY_COMPLETE, true) }
    }

    /**
     * Whether the person has been told, once, what setup leaves switched on - USB debugging for as long as
     * the app is installed, Wireless debugging while the recorder starts - and said yes (REQUIREMENTS Q3,
     * R-12). Upstream asked here whether to hide Android's debugging notification; DSA does not hide it
     * (PATCHES.md, app side #5), so the question is only the acknowledgement.
     */
    fun debuggingAcknowledged(context: Context): Boolean =
        Prefs.of(context).getBoolean(KEY_DEBUGGING_ACKNOWLEDGED, false)

    fun acknowledgeDebugging(context: Context) {
        Prefs.of(context).edit { putBoolean(KEY_DEBUGGING_ACKNOWLEDGED, true) }
    }

    /**
     * Pairing has succeeded at least once, so adbd trusts our key.
     *
     * Recorded the instant pair() returns - BEFORE the connect that may fail -
     * so that a connect which does not catch (Wireless debugging dropped, mDNS
     * late) is treated as "come back and finish", never "pair again". The trust
     * itself lives in adbd and outlives this flag; the flag only exists so the
     * wizard can tell a paired phone that merely needs a session from one that
     * has never paired at all, and show the right, shorter card.
     *
     * Distinct from isComplete: pairing is the halfway point, finish() is the
     * end. A phone can be paired and not complete - which is exactly the state
     * this was added to rescue.
     */
    fun hasPaired(context: Context): Boolean =
        Prefs.of(context)
            .getBoolean(KEY_PAIRED, false)

    internal fun markPaired(context: Context) {
        Prefs.of(context)
            .edit { putBoolean(KEY_PAIRED, true) }
    }

    /**
     * Pair again, from the recorder-down alert: the phone advertises Wireless
     * debugging and turns this app away, which is what a forgotten pairing
     * looks like (see RecorderHealth).
     *
     * Only the two flags that make decide() call the phone set up and paired.
     * Nothing is revoked or switched off, unlike reset(): if the guess was
     * wrong and the pairing is fine, decide() connects on the next look, lands
     * on FINISHING and puts both flags back without the user typing a code.
     * If it was right, the wizard opens on the pairing step.
     */
    fun forgetPairing(context: Context) {
        Log.i(TAG, "setup: pairing again at the user's request")
        Prefs.of(context).edit {
            remove(KEY_COMPLETE)
            remove(KEY_PAIRED)
        }
    }

    /**
     * The permissions setup cannot proceed without, which the user taps
     * "Allow" for.
     *
     * POST_NOTIFICATIONS, from Android 13: it is what lets the per-call
     * notification, the start-of-call prompt and the pairing code box show at
     * all - and a call recorder whose notification is silently hidden is
     * worse than useless. Only where it exists: below Android 13 the platform
     * does not define it, checkSelfPermission answers DENIED for a permission
     * it has never heard of, and the wizard would sit on its first step for
     * ever on a minSdk phone - Android 12 - with nothing there to grant.
     *
     * READ_PHONE_STATE WAS HERE, AND WAS NEVER USED. It was for the app's own
     * TelephonyCallback, from when the app watched calls itself. The daemon
     * has watched them as shell for a while now and no code in the app read
     * the phone state - yet every user was still asked to allow it, under a
     * sentence saying it let DsaRec notice calls. Asking for a permission is
     * a claim about what the app does, and this one was false.
     *
     * Not requested anywhere else, which is exactly the bug a genuine fresh
     * install turned up: every earlier test had them granted over adb.
     */
    val RUNTIME_PERMISSIONS: Array<String> = buildList {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            add(android.Manifest.permission.POST_NOTIFICATIONS)
        }
    }.toTypedArray()

    /** Everything worth asking for, asked in one breath at the start: only notifications (no audio access: recordings are in app-private storage). */
    val ASK_PERMISSIONS = RUNTIME_PERMISSIONS

    fun missingRuntimePermissions(context: Context): List<String> =
        RUNTIME_PERMISSIONS.filter {
            context.checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED
        }

    fun wirelessDebuggingOn(context: Context): Boolean =
        GlobalSettings.isOn(context, GlobalSettings.ADB_WIFI_ENABLED)

    /**
     * USB debugging - and on this phone it is NOT optional for first setup.
     *
     * Wireless debugging's Settings toggle only STICKS when USB debugging is
     * already on. AdbService keeps adbd alive only while USB or Wireless
     * debugging is enabled; with USB off, the first transient Wireless-off tears
     * adbd - and its TLS connect server - down. What that looked like from the
     * outside: Wireless debugging came on just long enough for the pairing
     * dialog, pair() succeeded every single time (three DsaRec keys ended up
     * under Paired devices from three attempts), and then the setting was 0 by
     * the time the connect ran, so there was never anything to reach. Setup was
     * stuck in a loop.
     *
     * Proven on the device: with USB debugging on, Honor's real toggle logged
     * `setAdbEnabled(true), mIsAdbUsbEnabled=true`, adbd started its wireless
     * server immediately, and the setting held at 1 under sampling. Writing the
     * setting directly over adb had always "stuck" for the same reason - USB
     * debugging was on whenever adb was in use - which is what hid this.
     *
     * The app already depends on adb_enabled=1 as its off-Wi-Fi shield, but
     * finish() set it AFTER the first connect that itself needs it. So step 2
     * has the user turn it on first - it is the row right above Wireless
     * debugging - and this is what lets the card show that line only while it
     * is still off. With no cable plugged in it does nothing, and "Always
     * prompt when connecting to USB" stays on, so a computer would still have
     * to be authorised.
     *
     * ONE MORE TWIST, from the first real fresh-install run: switched on from
     * the toggle with no cable attached, USB debugging turned ITSELF off again
     * shortly after - and the connect failed exactly as before, twice. Enabling
     * it a SECOND time, with Wireless debugging already on, held, and the
     * connect landed - and the steps prescribed that order for a while. A
     * later run needed several attempts in that order too: the toggles simply
     * do not hold reliably on this phone, in either order. So the steps no
     * longer prescribe one - both on, any order - and the real fix is
     * PairingService: after the code it watches both switches, says which is
     * off, and connects the moment both are on. The reason for the auto-off
     * was found on 2026-10-26 with the log enlarged: the Honor's own Settings
     * app writes adb_enabled=0 each time the Developer options screen is
     * shown without a cable - opened, come back to, or unlocked onto (see
     * UsbDebuggingWatch).
     *
     * UNKNOWN where Android 17 hides it (see GlobalSettings). Nothing may wait
     * on it then: it would wait for ever.
     */
    fun usbDebugging(context: Context): GlobalSettings.Reading =
        GlobalSettings.read(context, GlobalSettings.ADB_ENABLED)

    /**
     * About phone, where Build number is, for turning Developer options on.
     *
     * A different destination from the plain-Settings openSettings() on purpose:
     * this jumps straight to About phone, where Build number is tapped to enable
     * Developer options. ACTION_DEVICE_INFO_SETTINGS is not blocked the way the
     * Developer-options deep-link is, so it opens for a new, unplugged user.
     */
    fun openAboutPhone(context: Context) {
        runCatching {
            context.startActivity(
                Intent(Settings.ACTION_DEVICE_INFO_SETTINGS)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }.onFailure {
            runCatching {
                context.startActivity(
                    Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            }
        }
    }

    /**
     * Open plain Settings - NOT a direct link to Developer options.
     *
     * ACTION_APPLICATION_DEVELOPMENT_SETTINGS, the intent that jumps straight to
     * Developer options, is silently swallowed on this Honor ROM for an app that
     * is not adb-connected: it neither opens a screen nor throws, so even the
     * runCatching fallback never fired and the button just did nothing - exactly
     * when a new user, unplugged, needs it. Ordinary Settings opens fine (About
     * phone above is proof), so this lands there and the steps walk the user to
     * Wireless debugging from Settings' own search.
     */
    fun openSettings(context: Context) {
        runCatching {
            context.startActivity(
                Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }
    }

    /**
     * Everything currentStep() asks the world, behind one interface.
     *
     * The decision below has had more regressions than any other function in
     * the app - each block of it is a comment about one, and every one of
     * them was found on a phone. With the questions behind this interface
     * the decision itself runs on the JVM against a fake, and each of those
     * regressions is a test (SetupStepTest) against decide(). The live answers are in
     * LiveProbe; the decision does not know which it is talking to.
     */
    internal interface Probe {
        fun missingPermissions(): Boolean
        fun debuggingChoiceMade(): Boolean
        fun keepPairedChoiceNeeded(): Boolean
        fun recorderOn(): Boolean
        fun isComplete(): Boolean
        fun markComplete()
        fun hasIdentity(): Boolean
        suspend fun daemonRunning(): Boolean
        suspend fun retireDaemon()
        fun adbConnected(): Boolean
        suspend fun connect()
        fun wirelessDebuggingOn(): Boolean
        fun developerOptionsOn(): Boolean
        fun hasPaired(): Boolean
    }

    private class LiveProbe(private val context: Context) : Probe {
        override fun missingPermissions() = missingRuntimePermissions(context).isNotEmpty()
        override fun debuggingChoiceMade() = debuggingAcknowledged(context)
        override fun keepPairedChoiceNeeded() = KeepPaired.needsChoice(context)
        override fun recorderOn() = RecorderSwitch.isOn(context)
        override fun isComplete() = Setup.isComplete(context)
        override fun markComplete() = Setup.markComplete(context)
        override fun hasIdentity() = AdbIdentity.exists(context)
        override suspend fun daemonRunning() = DaemonLauncher.isRunningConfirmed(context)
        override suspend fun retireDaemon() {
            DaemonClient.quit(context)
        }
        override fun adbConnected() = AdbTransport.isConnected
        override suspend fun connect() {
            AdbTransport.autoConnect(context, timeoutMs = 4_000)
        }
        override fun wirelessDebuggingOn() = Setup.wirelessDebuggingOn(context)
        override fun developerOptionsOn() = Setup.developerOptionsOn(context)
        override fun hasPaired() = Setup.hasPaired(context)
    }

    /**
     * Where setup currently stands.
     *
     * Tries to connect first, because a previous pairing is remembered by adbd
     * and needs no code - so "already set up" must not be mistaken for "needs
     * pairing" just because this process is new.
     */
    /** Off the main thread: the probes read settings, ping the recorder,
     *  and ask the ADB library, whose lock a connect can hold for seconds. */
    suspend fun currentStep(context: Context): SetupStep =
        withContext(Dispatchers.IO) { decide(LiveProbe(context)) }

    internal suspend fun decide(world: Probe): SetupStep {
        // Asked first. The rest of setup is pointless without these, and
        // finding out at the end would mean pairing before discovering the app
        // cannot see calls. Only until setup is done: refused after it - in
        // Android's settings, or taken back by Android from an app left
        // unused - they put DsaRec back here until 1.2, recordings, Settings
        // and Off out of reach while the recorder went on recording. Now home
        // says what is off and how to turn it back on (NotificationHealth),
        // as Android's guide asks: "gracefully degrade your app".
        if (world.missingPermissions() && !world.isComplete()) {
            return SetupStep.NEEDS_PERMISSIONS
        }

        // Before every READY below, so an install from before the question
        // existed is asked too. See NEEDS_DEBUGGING_CHOICE.
        if (!world.debuggingChoiceMade()) {
            return SetupStep.NEEDS_DEBUGGING_CHOICE
        }

        // The same, for keeping the pairing. See NEEDS_KEEP_PAIRED_CHOICE.
        if (world.keepPairedChoiceNeeded()) {
            return SetupStep.NEEDS_KEEP_PAIRED_CHOICE
        }

        // SWITCHED OFF IS NOT "NOT SET UP".
        //
        // With the recorder stopped on purpose, every check below would fail in
        // turn and land the user in the pairing wizard - for a phone they had
        // set up perfectly well and then chosen to switch off. The completion
        // flag is what says setup has happened; the switch says whether it is
        // running. It was the keypair here, and a keypair is not proof - see
        // isComplete - so a phone that had never finished setup, with the
        // switch off, was called ready.
        if (!world.recorderOn() && world.isComplete()) {
            return SetupStep.READY
        }

        // THE RECORDER RUNNING IS WHAT "SET UP" MEANS. Asked before anything
        // about ADB, and that order is the whole point of the architecture.
        //
        // ADB is a bootstrap, not a runtime dependency: once the daemon is up
        // it serves loopback and needs no adbd, no mDNS and no Wi-Fi. So a
        // phone with the recorder running is READY even with no ADB session at
        // all - which is the normal state away from Wi-Fi.
        //
        // Getting this backwards showed a fully working app the setup wizard,
        // asking the user to turn on Wireless debugging while it was quietly
        // recording calls perfectly well. Alarming, and wrong.
        if (world.daemonRunning()) {
            // ...AND IT IS OURS, because the check is an authenticated ping:
            // only a daemon started with this install's token answers it.
            //
            // The daemon runs as shell in its own session, so it survives the
            // app being uninstalled. Install DsaRec again within a few minutes
            // and there it is on the port, from the version that was removed.
            // That one does not know the new token, so it fails this check and
            // ensureRunning() retires it over ADB when setup gets that far -
            // rather than the wizard calling the phone set up and handing the
            // user an app recording through code they thought they had
            // deleted.
            //
            // What CAN answer without a keypair is our own daemon after a
            // Start fresh that failed to stop it: the token outlives the
            // identity. That one is ours to retire, and this is the place.
            if (world.hasIdentity()) {
                // A recorder that is up and answering is the proof the flag
                // wants, so installs from before it existed get it here rather
                // than being sent back through a wizard they finished long ago.
                world.markComplete()
                return SetupStep.READY
            }
            Log.i(TAG, "setup: found our recorder with no identity to go with it, retiring it")
            world.retireDaemon()
        }

        // A RECORDER THAT IS MERELY DOWN IS NOT AN UNCONFIGURED PHONE.
        //
        // The same rule as the switch above, for the same reason. Every check
        // past this point is about ADB, and ADB is deliberately turned off
        // between calls - so a phone whose daemon happened to be down answered
        // "needs Wireless debugging" and was shown step 2 of the setup wizard,
        // days after setup finished. Reported as the app starting "very
        // inconsistently": the home screen, a stopped recorder, or the wizard,
        // decided by nothing but whether the daemon was up at that instant.
        //
        // Both facts are required. A keypair says pairing happened; the granted
        // permission says setup FINISHED, since finish() is the only thing that
        // grants it - and it is also exactly what revive() needs to re-arm
        // Wireless debugging on its own. Being able to repair this without the
        // user is what makes it not their problem. Bringing the daemon back is
        // the keep-alive job's business, which recheckSetup() has already
        // kicked, and the home screen says whether the recorder is running.
        if (world.hasIdentity() && world.isComplete()) {
            Log.i(TAG, "setup: set up, recorder down - leaving it to the keep-alive")
            return SetupStep.READY
        }

        // Only worth attempting once Wireless debugging is on: adb over the
        // network has nothing to connect to otherwise, so trying just burns the
        // whole timeout. On the Developer-options step - Wireless debugging still
        // off - that was a four-second dead wait on every return from Settings,
        // during which the screen sat on the old step with its button greyed and
        // then jumped. With it gone, the auto-advance to the next step is instant.
        if (!world.adbConnected() && world.wirelessDebuggingOn()) {
            world.connect()
        }

        if (!world.adbConnected()) {
            // Developer options is the one gate that keeps its own step: enabling
            // it is a distinct ritual (Build number, seven taps) in a different
            // corner of Settings. Everything after it - turning Wireless
            // debugging on, then pairing - is one screen and one step. The
            // pairing card shows the "turn it on" lines while Wireless debugging
            // is still off, and drops them the moment it is on.
            return if (!world.developerOptionsOn()) {
                SetupStep.NEEDS_DEVELOPER_OPTIONS
            } else if (world.hasPaired()) {
                // Trust already exists in adbd's keystore and survives reboots
                // (a lost one comes back as refusals, and RecorderHealth sends
                // home to the pairing step), so there is nothing to pair again - only a session to open,
                // which needs Wireless debugging on. Routing a paired phone back
                // through the pairing card is exactly what left setup going in
                // circles when Wireless debugging dropped after a good pairing.
                SetupStep.NEEDS_CONNECTION
            } else {
                SetupStep.NEEDS_PAIRING
            }
        }

        // Connected but no recorder yet: finish the job.
        return SetupStep.FINISHING
    }

    /**
     * The automatic half: take the permission, then start the recorder.
     *
     * Granting requires the app to be restarted before the permission takes
     * effect in this process, which is why the UI reports it as something that
     * happened rather than pretending it is instantly usable.
     *
     * A cancellation is thrown on, not given back as a failure: the pairing
     * notification's service, stopped at Android's cap for it in this step,
     * said "Paired, but the recorder did not start" over its own timed-out
     * words (read from the code, 2026-11-14).
     */
    suspend fun finish(context: Context): Result<Unit> = runCatching {
        if (!hasSecureSettings(context)) {
            // Without it, nothing turns Wireless debugging back on after a
            // restart, and the recorder never comes back - so setup is not
            // done. OPPO, OnePlus, realme and Xiaomi phones refuse it until
            // a switch of their own is on (ShellGrant). Read back, as the
            // grant can say nothing and give nothing.
            val pkg = context.packageName
            val (grant, readBack) = if (ShellGrant.actAsRefused) {
                ShellGrant.REFUSAL to null
            } else {
                // Not run at all - the session gone - is said as that, not
                // blamed on a switch.
                val ran = AdbTransport.exec(ShellGrant.grantCommand(pkg, PERMISSION)).getOrElse {
                    val why = it.message ?: it.javaClass.simpleName
                    error(
                        "DsaRec lost its connection to this phone ($why). Check that Wireless " +
                            "debugging is still on, then tap Try again.",
                    )
                }
                ran to AdbTransport.exec(ShellGrant.readBackCommand(pkg, PERMISSION)).getOrNull()
            }
            val outcome = ShellGrant.outcome(pkg, PERMISSION, grant, readBack)
            // Two lines: a refusal's stack trace runs to twenty.
            Log.i(TAG, "setup: grant -> $outcome (${grant.lines().take(2).joinToString(" | ")})")
            if (outcome != ShellGrant.Outcome.GRANTED) {
                val property = if (ShellGrant.actAsRefused) "true"
                else AdbTransport.exec("getprop ${ShellGrant.MONITORING_PROPERTY}").getOrNull()
                Log.i(TAG, "setup: ${ShellGrant.MONITORING_PROPERTY}=[${property?.trim()}]")
                error(ShellGrant.advice(outcome, DeviceSkin.current(), ShellGrant.monitoring(property)))
            }
        }

        // Re-assert the off-Wi-Fi shield, over the same ADB session (the app's
        // own WRITE_SECURE_SETTINGS is not live until this process restarts, so
        // it cannot set it directly yet). With USB debugging enabled, losing
        // Wi-Fi stops the Wireless server but no longer restarts adbd - so the
        // daemon keeps recording in the field, away from any network. See
        // CaptureDaemon.revive for the mechanism and the on-device proof.
        //
        // "Re-assert", because the user now turns this on in step 2, before
        // pairing: on this phone the FIRST connect needs it too (see
        // usbDebuggingOn), so it could not wait until here. Idempotent.
        val shield = RecorderLifecycle.shieldOverAdb()
        Log.i(TAG, "setup: off-Wi-Fi shield -> $shield")

        RecorderLifecycle.ensureRunning(context).getOrThrow()
        // Keep DsaRec paired, asked before pairing, to the recorder just
        // started: nothing else sends it until the app is next opened, and a
        // user who never opens it again would lose the pairing it was meant
        // to keep (the 1.1 review).
        KeepPaired.carryOut(context)
        // Recorded before standing down, because from here on this phone IS
        // set up - and the permission that would otherwise say so is not
        // readable in this process until it restarts.
        markComplete(context)
        // Through the door; put it back.
        DaemonLauncher.standDown(context)
        // And Wireless debugging, switched on for setup, noted as DsaRec's, to
        // go off once the recorder is up in a process that can switch it on
        // again - not this one, whose WRITE_SECURE_SETTINGS is not live yet
        // (RecorderLifecycle.afterSetup).
        RecorderLifecycle.afterSetup(context)
    }.rethrowingCancellation()
}
