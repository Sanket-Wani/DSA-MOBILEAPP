package expo.modules.dsarecorder

import android.content.Context
import android.os.Build
import expo.modules.dsarecorder.recorder.DaemonClient
import expo.modules.dsarecorder.recorder.DaemonLauncher
import expo.modules.dsarecorder.recorder.KeepPaired
import expo.modules.dsarecorder.recorder.RecorderLifecycle
import expo.modules.dsarecorder.recorder.RecorderSwitch
import expo.modules.dsarecorder.recordings.Collecting
import expo.modules.dsarecorder.recordings.RecordingFiles
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import expo.modules.dsarecorder.setup.PairingNotification
import expo.modules.dsarecorder.setup.Setup
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The bridge between JavaScript and the call recorder (MOD-REC): setup, starting the recorder and
 * asking how it is. Everything else (the screens, the state, what to say to the person) stays in
 * TypeScript (`src/features/telecalling/recording`). Nothing here touches a call, the call log or a
 * phone number.
 *
 * Every result is a plain value or a small map: `ok` and, when not ok, a `message` the person may read
 * (a setup refusal's advice, never a stack trace).
 */
class DsaRecorderModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("ERR_NO_CONTEXT", "No React context", null)

  override fun definition() = ModuleDefinition {
    Name("DsaRecorder")

    /** "supported" or "unsupported:<reason>". Pure function of the OS version; no side effects. */
    Function("support") {
      if (Build.VERSION.SDK_INT < RecorderConstants.MIN_SDK) {
        "unsupported:android-version"
      } else {
        "supported"
      }
    }

    /**
     * Where setup stands (a `SetupStep` name). The pairing notification, whose reply box is where the
     * six-digit code is typed, is up exactly while pairing is the next thing to do: once Android's
     * pairing dialog is open, coming back to the app would close it, so the box has to be there first.
     */
    AsyncFunction("setupStep") Coroutine { ->
      val step = Setup.currentStep(context)
      if (step == expo.modules.dsarecorder.setup.SetupStep.NEEDS_PAIRING) {
        PairingNotification.show(context)
      } else {
        PairingNotification.dismiss(context)
      }
      step.name
    }

    /** The person has been told what setup leaves switched on and agreed (REQUIREMENTS Q3, R-12). */
    Function("acknowledgeDebugging") { Setup.acknowledgeDebugging(context) }

    /** The person's answer to "keep this phone paired"; the recorder carries it out if one answers. */
    AsyncFunction("chooseKeepPaired") Coroutine { keep: Boolean -> KeepPaired.choose(context, keep).name }

    Function("openAboutPhone") { Setup.openAboutPhone(context) }
    Function("openSettings") { Setup.openSettings(context) }

    /** The automatic half of setup: take the permission over ADB, start the recorder. */
    AsyncFunction("finishSetup") Coroutine { -> result(Setup.finish(context)) }

    /** Make sure the recorder is running (needs Wi-Fi when it has to be started), then send it the mode. */
    AsyncFunction("startRecorder") Coroutine { ->
      val started = RecorderLifecycle.ensureRunning(context)
      if (started.isSuccess) DaemonClient.pushMode(context)
      result(started)
    }

    /** Switch recording on or off (PLAN D6: on = every call). `sent` says whether a running recorder heard it. */
    AsyncFunction("setRecorderOn") Coroutine { on: Boolean ->
      RecorderSwitch.set(context, on)
      val sent = DaemonClient.sendMode(context)
      mapOf("on" to on, "sent" to sent)
    }

    /** Telecalling is about to dial for this lead: the next recording that starts is linked to it (D4). */
    Function("noteCall") { leadId: String, leadName: String ->
      Collecting.note(context, leadId, leadName, System.currentTimeMillis())
    }

    /** Saves the recordings the recorder holds into the app's folder (D7); counts only, never names. */
    AsyncFunction("collectRecordings") Coroutine { ->
      val r = Collecting.collect(context)
      mapOf("saved" to r.saved.size, "kept" to r.kept, "failed" to r.failed, "discarded" to r.discarded)
    }

    /** The saved recordings, newest first: name, start, direction, lead id, size and length. Never a phone number. */
    AsyncFunction("listRecordings") Coroutine { -> withContext(Dispatchers.IO) { RecordingFiles.list(context) } }

    /** Opens a recording in the phone's player / shares it. Only names this app made are accepted. */
    Function("openRecording") { name: String -> RecordingFiles.open(context, name) }
    Function("shareRecording") { name: String -> RecordingFiles.share(context, name) }

    /** Applies the server's retention cutoff (epoch ms; null = the last one read): deletes expired recordings. */
    Function("applyRetention") { cutoffMs: Double? -> Collecting.applyRetention(context, cutoffMs?.toLong()) }

    /** The server refused this recording as past its retention period: delete it. */
    Function("discardExpiredRecording") { name: String -> RecordingFiles.discardExpired(context, name) }

    /** Plays a recording the app fetched from the server into the cache (by file name only). */
    Function("openDownloadedRecording") { fileName: String -> RecordingFiles.openDownloaded(context, fileName) }

    /** The server holds this recording now (see src/features/telecalling/recording/upload.ts). */
    Function("markRecordingUploaded") { name: String -> RecordingFiles.markUploaded(context, name) }

    /** What the recorder says of itself: answering, hearing calls, its loop alive, its mode. */
    AsyncFunction("recorderStatus") Coroutine { ->
      val running = DaemonLauncher.isRunningConfirmed(context)
      val watch = if (running) DaemonClient.watch(context) else null
      mapOf(
        "running" to running,
        "on" to RecorderSwitch.isOn(context),
        "watching" to (watch?.watching ?: false),
        "looperOk" to (watch?.looperOk ?: false),
        "mode" to (watch?.mode ?: -1),
        "inCall" to (watch?.inCall ?: false),
      )
    }
  }

  private fun result(r: Result<Unit>): Map<String, Any?> =
    r.fold(
      onSuccess = { mapOf("ok" to true, "message" to null) },
      onFailure = { mapOf("ok" to false, "message" to (it.message ?: it.javaClass.simpleName)) },
    )
}
