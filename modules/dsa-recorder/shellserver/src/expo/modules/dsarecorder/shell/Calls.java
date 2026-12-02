package expo.modules.dsarecorder.shell;

import com.genymobile.scrcpy.util.Ln;

import java.io.File;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * The call and recording state, and what is done about a call as it starts
 * and ends - the rules being CallDecisions'. One lock for all of it (LOCK).
 *
 * PATCHED (DSA R1, PATCHES.md #6): phone calls only, in OFF or AUTOMATIC
 * mode. Upstream's answering machine, ask-first prompts, skip window,
 * messenger calls, side captures and the wakes sent to the app are gone
 * (PLAN D5, D6, D12): the app collects a finished recording itself.
 */
final class Calls {

    private Calls() {
    }

    /**
     * The one lock of the call and recording state. Its holders: a call's
     * start and end, a recording begun and stopped, 'S' and LIST, and a
     * quit's and debugging off's look at busy.
     */
    static final Object LOCK = new Object();

    /**
     * Mid-call, or a file being fetched: what a QUIT, or debugging off, waits
     * out. A fetch cut short by the exit reads as a complete, shorter
     * recording. Call with LOCK held.
     */
    static boolean busyLocked() {
        return CallDecisions.busy(activeRecording != null, callActive, fetches.get());
    }

    /** The mode in force: one of CallDecisions.MODE_*, OFF until told
     *  otherwise (see there). */
    static volatile int recordingMode = CallDecisions.MODE_OFF;

    /** The call being recorded right now, or null between calls. */
    static volatile @Nullable RecordingSession activeRecording;

    /** Whether a call is up, and its direction. */
    static volatile boolean callActive;
    static volatile boolean callIncoming;

    /** The phone call in progress was up already when this recorder began
     *  to watch (CallStates: its first state was off-hook, a ring over a
     *  call already up, or an idle with a phone call in Telecom and the
     *  audio in a call): which way it went is not known, and the app matches
     *  its recording to the call up at its start (the "_joined" tag,
     *  Checks.recfileTag). */
    static volatile boolean callJoined;

    /** Captures open outside a call's recording (SideCapture): the readiness
     *  test's. Under LOCK. */
    private static final java.util.List<SideCapture> sideCaptures = new java.util.ArrayList<>();

    /** Whether [side] may open its capture: not while a call is up or being
     *  recorded (CallDecisions.sideCaptureAllowed). Claimed, a call's
     *  recording that begins ends it first. */
    static boolean claimSideCapture(SideCapture side) {
        synchronized (LOCK) {
            if (!CallDecisions.sideCaptureAllowed(activeRecording != null, callActive)) {
                return false;
            }
            sideCaptures.add(side);
            return true;
        }
    }

    /** [side]'s capture is over, by itself or ended. */
    static void releaseSideCapture(SideCapture side) {
        synchronized (LOCK) {
            sideCaptures.remove(side);
        }
    }

    /** Each capture open outside a call's recording ended, its capture
     *  released, as a call comes up and before a call's capture opens beside
     *  it: a second capture there can cost the call a side (SideCapture). All
     *  are stopped first, then waited for, SideCapture.END_WAIT_MS at most
     *  for them all. Call with LOCK held. */
    private static void endSideCapturesLocked() {
        if (sideCaptures.isEmpty()) {
            return;
        }
        java.util.List<SideCapture> held = SideCapture.endAll(sideCaptures, SideCapture.END_WAIT_MS);
        for (SideCapture side : sideCaptures) {
            Ln.i("recording: " + side.what + " ended - a call began"
                    + (held.contains(side) ? "; it did not let go within " + SideCapture.END_WAIT_MS + " ms" : ""));
        }
        sideCaptures.clear();
    }

    /** Start capturing the current call to a file. Returns its name, or null if
     *  it could not start. If one is already running, that one's name. */
    static @Nullable String beginRecording(boolean incoming) {
        synchronized (LOCK) {
            if (activeRecording != null) {
                Ln.w("recording: a call is already being recorded");
                return activeRecording.name;
            }
            endSideCapturesLocked();
            try {
                activeRecording = RecordingSession.start(incoming, callJoined);
            } catch (Throwable t) {
                Ln.e("recording: could not start", t);
                activeRecording = null;
                return null;
            }
            return activeRecording.name;
        }
    }

    /**
     * A call starting. A second off-hook inside the same call (call waiting)
     * leaves the first one's recording running: one file per call.
     */
    static void onCallStart(boolean incoming, boolean joined) {
        synchronized (LOCK) {
            callActive = true;
            callIncoming = incoming;
            callJoined = joined;
            // A call up ends every capture of the recorder's own, recorded or
            // not: a recording asked for later finds none (beginRecording).
            endSideCapturesLocked();
        }
        switch (CallDecisions.byMode(recordingMode)) {
            case RECORD:
                beginRecording(incoming);
                break;
            default:
                Ln.i("recording: switched off, not recording this call");
                break;
        }
    }

    /** Call end handling: a recording that ran is finished, at rest, and left
     *  for the app to collect. */
    static void onCallEnd() {
        // Under the same lock as a start, so a start landing as the call ends
        // either begins before the end - and is stopped here - or finds the
        // call over. Between the two, a recording would start with nothing
        // left to ever stop it.
        synchronized (LOCK) {
            callActive = false;
            RecordingSession rec = activeRecording;
            if (rec == null) {
                return;
            }
            rec.stop();
            String name = rec.name;
            // Ended before the call did: said in the name, which every
            // collector reads, for the app to say it stopped early.
            if (rec.missedMs > 0) {
                String early = Checks.earlyRecfile(name, rec.missedMs);
                if (new File(Paths.REC_DIR, name).renameTo(new File(Paths.REC_DIR, early))) {
                    Ln.i("recording: stopped early -> " + early);
                } else {
                    Ln.w("recording: could not name " + name + " as stopped early");
                }
            }
            // ONLY NOW. LIST hides the active recording so the app never collects
            // a file that is still being written - and until stop() has returned,
            // it still is. Clearing this first would open a window in which a
            // list from the app would offer it a truncated file, and a
            // truncated file reads as a complete one.
            activeRecording = null;
        }
    }

    /** Fetches under way, which QUIT waits out. */
    static final AtomicInteger fetches = new AtomicInteger();

    /** The name of the file being recorded into, or null. */
    static @Nullable String activeName() {
        RecordingSession active = activeRecording;
        return active == null ? null : active.name;
    }
}
