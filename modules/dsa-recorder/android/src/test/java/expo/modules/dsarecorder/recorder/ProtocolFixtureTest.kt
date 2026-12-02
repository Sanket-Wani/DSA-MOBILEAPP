package expo.modules.dsarecorder.recorder

import expo.modules.dsarecorder.RecorderConstants
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The app's side of the shared protocol fixtures (PLAN D9): the handshake worked by hand in
 * `handshake.txt` and every reply of the kept commands in `protocol.txt`, read by the app's own parsers.
 * The recorder's side is `WireTest`/`HandshakeTest` in shellserver/tests; the Jest test recomputes the
 * handshake independently. New for DSA: upstream's version of this check covered the commands DSA dropped.
 */
class ProtocolFixtureTest {

    private fun keyed(name: String): Map<String, String> =
        Fixtures.text(name).lines()
            .filter { it.isNotBlank() && !it.startsWith("#") }
            .map { it.split('\t') }
            .associate { it[0] to it[1] }

    private fun hexBytes(hex: String): ByteArray = ByteArray(hex.length / 2) { hex.substring(it * 2, it * 2 + 2).toInt(16).toByte() }

    private fun examples(command: String): List<String> =
        Fixtures.text("protocol.txt").lines()
            .filter { it.isNotBlank() && !it.startsWith("#") }
            .map { it.split('\t') }
            .filter { it[0] == command }
            .map { it[3] }

    @Test fun theHandshakeProofsAreThoseOfTheFixture() {
        val h = keyed("handshake.txt")
        val key = h.getValue("token").toByteArray()
        val clientNonce = hexBytes(h.getValue("client_nonce"))
        val daemonNonce = hexBytes(h.getValue("daemon_nonce"))
        // "ours" is the app's nonce, "theirs" the recorder's, as in DaemonClient's handshake.
        assertEquals(h.getValue("daemon_proof"), DaemonClient.daemonProof(key, clientNonce, daemonNonce).joinToString("") { "%02x".format(it) })
        assertEquals(h.getValue("client_proof"), DaemonClient.clientProof(key, clientNonce, daemonNonce).joinToString("") { "%02x".format(it) })
    }

    @Test fun theConstantsAreThoseOfTheFixture() {
        val c = keyed("constants.txt")
        assertEquals(c.getValue("port").toInt(), DaemonClient.PORT)
        assertEquals(c.getValue("protocol_version").toInt(), DaemonClient.PROTOCOL_VERSION)
        assertEquals(c.getValue("daemon_label"), RecorderConstants.DAEMON_LABEL)
        assertEquals(c.getValue("client_label"), RecorderConstants.CLIENT_LABEL)
        assertEquals(c.getValue("rec_prefix"), RecorderConstants.REC_PREFIX)
        assertEquals(c.getValue("mode_off").toInt(), DaemonClient.MODE_OFF)
        assertEquals(c.getValue("mode_automatic").toInt(), DaemonClient.MODE_AUTOMATIC)
    }

    @Test fun thePongSaysTheVersionTheBuildAndWhatItCan() {
        val answer = DaemonClient.parsePong(examples("P").single())
        assertEquals(DaemonClient.Answer(version = 2, build = "1a2b3c4d", fetchLength = true, listEnd = true), answer)
    }

    @Test fun theKeepPairedRepliesAreYesAndNo() {
        assertEquals(listOf(true, false), examples("J").map { DaemonClient.parsePairingReply(it) })
    }

    @Test fun everyWirelessOffReplyHasItsKind() {
        assertEquals(
            listOf(
                DaemonClient.WirelessOff.SWITCHED_OFF,
                DaemonClient.WirelessOff.ALREADY_OFF,
                DaemonClient.WirelessOff.USB_OFF,
                DaemonClient.WirelessOff.REFUSED,
            ),
            examples("I").map { DaemonClient.parseWirelessOffReply(it) },
        )
    }

    @Test fun theQuitRepliesAreByeAndBusy() {
        assertEquals(
            listOf(DaemonClient.QuitReply.BYE, DaemonClient.QuitReply.BUSY),
            examples("Q").map { DaemonClient.parseQuitReply(it) },
        )
    }

    @Test fun aListEndsWithHowManyItSent() {
        val names = examples("L").filter { it.endsWith(".dat") }
        val end = examples("L").single { it.startsWith("end ") }
        val listing = DaemonClient.listingFrom(names + end)
        assertNotNull(listing)
        assertEquals(names, listing!!.names)
        assertTrue(listing.whole)
        assertTrue(names.all { it.startsWith(RecorderConstants.REC_PREFIX) })
    }

    @Test fun theWatchLineIsRead() {
        val watch = DaemonClient.parseWatch(examples("W").single())
        assertNotNull(watch)
        assertEquals(RecorderConstants.MODE_AUTOMATIC, watch!!.mode)
        assertTrue(watch.watching)
        assertTrue(watch.looperOk)
    }
}
