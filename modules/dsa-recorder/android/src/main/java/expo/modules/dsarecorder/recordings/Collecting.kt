package expo.modules.dsarecorder.recordings

import android.content.Context
import expo.modules.dsarecorder.Prefs
import expo.modules.dsarecorder.audio.AudioStream
import expo.modules.dsarecorder.audio.OggSink
import expo.modules.dsarecorder.audio.OpusOggWriter
import expo.modules.dsarecorder.audio.PacketSource
import expo.modules.dsarecorder.recorder.DaemonClient
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.File
import java.io.RandomAccessFile

/**
 * The real pieces under [RecordingCollector]: the daemon as the source, the app-private folder as the one
 * save target (D7), and the notes Telecalling leaves of the calls it places (D4). Android-only glue; the logic
 * is in [RecordingCollector], [CallLinks] and [RecordingNames], which the JVM tests cover.
 */
internal object Collecting {
    private const val FOLDER = "recordings"
    private const val NOTES_KEY = "call_notes"

    fun folder(context: Context): File = File(context.filesDir, FOLDER)

    /**
     * Telecalling is about to dial [leadName] (lead [leadId]). Only the lead's id and name and the time are kept,
     * never a number. An id that is not a plain id is not noted, so that call is not recorded into the app.
     */
    @Synchronized
    fun note(context: Context, leadId: String, leadName: String, placedAtMs: Long) {
        if (!LEAD_ID.matches(leadId)) return
        val keep = notes(context).filter { placedAtMs - it.placedAtMs < CallLinks.KEEP_MS } +
            CallLinks.Note(leadId, leadName.trim(), placedAtMs)
        Prefs.of(context).edit()
            .putStringSet(NOTES_KEY, keep.map { "${it.placedAtMs}|${it.leadId}|${RecordingNames.hex(it.leadName)}" }.toSet())
            .apply()
    }

    private val LEAD_ID = Regex("^[A-Za-z0-9-]{1,64}$")

    private const val UPLOADED_KEY = "uploaded_recordings"
    private const val CUTOFF_KEY = "retention_cutoff_ms"
    /** Where recordings fetched from the server are kept to be played; inside the cache, so the system clears it. */
    const val DOWNLOADS = "dsa-audio"

    /**
     * Applies the server's retention cutoff ([cutoffMs], or the last one read when null): deletes every saved recording
     * whose call started before it, uploaded or not, with its "uploaded" mark, and the copies fetched from the server
     * for playing. Until a cutoff has been read once, nothing is deleted. Returns how many recordings were deleted.
     */
    @Synchronized
    fun applyRetention(context: Context, cutoffMs: Long?): Int {
        val prefs = Prefs.of(context)
        val stored = if (prefs.contains(CUTOFF_KEY)) prefs.getLong(CUTOFF_KEY, 0L) else null
        val cutoff = Retention.effective(stored, cutoffMs) ?: return 0
        if (cutoff != stored) prefs.edit().putLong(CUTOFF_KEY, cutoff).apply()
        val gone = Retention.expired(folder(context).listFiles()?.toList().orEmpty(), cutoff).count { it.delete() }
        File(context.cacheDir, DOWNLOADS).deleteRecursively()
        pruneUploaded(context)
        return gone
    }

    /** Drops the "uploaded" mark of every recording whose file is gone, so the list cannot grow for ever. */
    @Synchronized
    fun pruneUploaded(context: Context) {
        val now = Prefs.of(context).getStringSet(UPLOADED_KEY, emptySet()).orEmpty()
        val present = folder(context).list()?.toSet().orEmpty()
        Prefs.of(context).edit().putStringSet(UPLOADED_KEY, now.filter { it in present }.toSet()).apply()
    }

    /** Whether the server is known to hold this recording (by its saved file name). */
    fun isUploaded(context: Context, name: String): Boolean =
        Prefs.of(context).getStringSet(UPLOADED_KEY, emptySet()).orEmpty().contains(name)

    @Synchronized
    fun markUploaded(context: Context, name: String) {
        val now = Prefs.of(context).getStringSet(UPLOADED_KEY, emptySet()).orEmpty()
        Prefs.of(context).edit().putStringSet(UPLOADED_KEY, now + name).apply()
        pruneUploaded(context)
    }

    private fun notes(context: Context): List<CallLinks.Note> =
        Prefs.of(context).getStringSet(NOTES_KEY, emptySet()).orEmpty().mapNotNull {
            val parts = it.split('|')
            val at = parts.getOrNull(0)?.toLongOrNull()
            val id = parts.getOrNull(1).orEmpty()
            val name = RecordingNames.unhex(parts.getOrNull(2).orEmpty()).orEmpty()
            if (at == null || id.isEmpty()) null else CallLinks.Note(id, name, at)
        }

    /** Saves what the recorder holds. Safe to call at any time; one run at a time. */
    suspend fun collect(context: Context): RecordingCollector.Result = runs.withLock {
        RecordingCollector(folder(context), DaemonSource(context), CallLinks(notes(context)), ::AndroidSink).collect()
    }

    private val runs = Mutex()

    private class DaemonSource(private val context: Context) : RecordingCollector.Source {
        override suspend fun list(): List<String>? = DaemonClient.listPendingOrNull(context)

        override suspend fun open(name: String): PacketSource {
            val fetched = DaemonClient.fetch(context, name)
            return try {
                AudioStream(fetched.socket, fetched.lengthFirst)
            } catch (t: Throwable) {
                runCatching { fetched.socket.close() }
                throw t
            }
        }

        override suspend fun delete(name: String): Boolean = DaemonClient.deleteRecording(context, name)
    }

    /** [OpusOggWriter] over a file MediaMuxer may seek in; the file is closed when the recording is finished. */
    private class AndroidSink(part: File, opusHead: ByteArray) : OggSink {
        private val file = RandomAccessFile(part, "rw")
        private val writer: OpusOggWriter = try {
            OpusOggWriter(file.fd, opusHead)
        } catch (t: Throwable) {
            runCatching { file.close() }
            throw t
        }
        override val packets: Long get() = writer.packets
        override val durationSeconds: Double get() = writer.durationSeconds
        override fun write(data: ByteArray, pts: Long) = writer.write(data, pts)
        override fun finish(): Boolean = try {
            writer.finish()
        } finally {
            runCatching { file.close() }
        }
    }
}
