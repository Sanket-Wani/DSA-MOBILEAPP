package expo.modules.dsarecorder.shell;

/**
 * What the recorder decides about a call, in plain Java: whether a call
 * starting is recorded, and what a quit or debugging off waits out. The call
 * state and what is done about each decision are Calls'; these are the rules
 * alone, so the daemon tests hold each to a table.
 *
 * PATCHED (DSA R1, PATCHES.md #5): upstream also decided the answering
 * machine's messages, the ask-first mode, the skip window, messenger calls
 * and the wakes sent to the app. None of those exists here (PLAN D5, D6,
 * D12): the mode is OFF or AUTOMATIC, and the app collects after the call.
 */
final class CallDecisions {

    private CallDecisions() {
    }

    /**
     * How calls are recorded: from the environment at spawn, then pushed by
     * the app whenever the user switches the recorder.
     *   OFF       - captures nothing (the recorder switch is off).
     *   AUTOMATIC - records from off-hook, every call (owner decision 2026-11-30).
     *
     * OFF UNTIL TOLD OTHERWISE. A recorder that fails must fail towards not
     * recording: a missed call gets noticed and fixed. So the mode arrives in
     * the environment with the token, and a daemon that has not been told
     * anything captures nothing.
     */
    static final int MODE_OFF = 0;
    static final int MODE_AUTOMATIC = 1;

    /** A mode this recorder knows; anything else is not taken. */
    static boolean isMode(int value) {
        return value == MODE_OFF || value == MODE_AUTOMATIC;
    }

    /** What a call starting does. */
    enum ByMode {
        /** Recorded at once. */
        RECORD,
        /** Switched off. */
        OFF,
    }

    static ByMode byMode(int mode) {
        return mode == MODE_AUTOMATIC ? ByMode.RECORD : ByMode.OFF;
    }

    /** A capture outside a call's recording - the readiness test's - opens
     *  only with no call up and none being recorded: never beside a call's
     *  own (SideCapture). */
    static boolean sideCaptureAllowed(boolean recording, boolean callUp) {
        return !recording && !callUp;
    }

    /**
     * What a quit, or debugging off, waits out: a recording, a call, or a
     * file being fetched (cut short, it would read as a complete, shorter
     * recording).
     */
    static boolean busy(boolean recording, boolean callUp, int fetches) {
        return recording || callUp || fetches > 0;
    }
}
