package expo.modules.dsarecorder.audio

/**
 * What the collector reads a recording from: the daemon's framed stream ([AudioStream]) or a test's own.
 * One interface, so the save logic is tested without a socket (PLAN 1f).
 */
interface PacketSource : AutoCloseable {
    /** Sent once, before any packet: "opus" for the audio this app saves. */
    val codecId: String

    /** The recorder said how long the file is and fewer bytes came: fetch again. Read once [readPacket] gave null. */
    val cutShort: Boolean

    /** Next packet, or null once the stream ends. */
    fun readPacket(): AudioStream.Packet?
}
