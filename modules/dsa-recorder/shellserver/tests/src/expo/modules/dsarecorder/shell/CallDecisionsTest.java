package expo.modules.dsarecorder.shell;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/**
 * The recording core of CallDecisions (PATCHES.md #5). Upstream's table for the answering machine, the
 * ask-first mode, the skip window and messenger calls is not ported: none of that exists here.
 */
public class CallDecisionsTest {

    @Test
    public void modesAreOffAndAutomaticOnly() {
        assertEquals(0, CallDecisions.MODE_OFF);
        assertEquals(1, CallDecisions.MODE_AUTOMATIC);
        assertTrue(CallDecisions.isMode(CallDecisions.MODE_OFF));
        assertTrue(CallDecisions.isMode(CallDecisions.MODE_AUTOMATIC));
    }

    @Test
    public void anythingElseIsNotAMode() {
        // 2 was upstream's ask-first mode: it must not be taken as one here.
        assertFalse(CallDecisions.isMode(2));
        assertFalse(CallDecisions.isMode(-1));
        assertFalse(CallDecisions.isMode(3));
        assertFalse(CallDecisions.isMode(255));
    }

    @Test
    public void automaticRecordsAndOffDoesNot() {
        assertEquals(CallDecisions.ByMode.RECORD, CallDecisions.byMode(CallDecisions.MODE_AUTOMATIC));
        assertEquals(CallDecisions.ByMode.OFF, CallDecisions.byMode(CallDecisions.MODE_OFF));
    }

    @Test
    public void anUnknownModeRecordsNothing() {
        // Fail towards not recording: a missed call is noticed, an unwanted recording is not.
        assertEquals(CallDecisions.ByMode.OFF, CallDecisions.byMode(2));
        assertEquals(CallDecisions.ByMode.OFF, CallDecisions.byMode(-1));
    }

    @Test
    public void aSideCaptureOpensOnlyWithNoCallAndNoRecording() {
        assertTrue(CallDecisions.sideCaptureAllowed(false, false));
        assertFalse(CallDecisions.sideCaptureAllowed(true, false));
        assertFalse(CallDecisions.sideCaptureAllowed(false, true));
        assertFalse(CallDecisions.sideCaptureAllowed(true, true));
    }

    @Test
    public void aQuitWaitsOutARecordingACallOrAFetch() {
        assertFalse(CallDecisions.busy(false, false, 0));
        assertTrue(CallDecisions.busy(true, false, 0));
        assertTrue(CallDecisions.busy(false, true, 0));
        assertTrue(CallDecisions.busy(false, false, 1));
        assertTrue(CallDecisions.busy(false, false, 3));
    }
}
