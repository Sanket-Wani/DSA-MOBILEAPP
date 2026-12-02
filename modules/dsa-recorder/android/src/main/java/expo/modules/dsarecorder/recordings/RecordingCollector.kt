package expo.modules.dsarecorder.recordings

import expo.modules.dsarecorder.audio.OggSink
import expo.modules.dsarecorder.audio.PacketSource
import java.io.File

/**
 * Collects the recordings the on-phone recorder holds into the app's own folder (PLAN 1f, D7).
 *
 * One save target, written as `name.ogg.part` and renamed once whole, then the recorder's copy is deleted:
 *
 *   killed before the rename  -> the recorder still has its copy, no half file is left (the `.part` is removed at
 *                                the next run), the next run collects it again;
 *   killed after the rename   -> a finished file and the recorder's copy; the next run sees the file is saved and
 *                                only deletes the copy. Never both kept, never a half file, never a duplicate.
 *
 * Nothing is deleted from the recorder before the saved file is whole, and a recording that could not be read
 * stays on the recorder to be tried again.
 */
internal class RecordingCollector(
    private val folder: File,
    private val source: Source,
    private val links: CallLinks,
    private val newSink: (part: File, opusHead: ByteArray) -> OggSink,
) {
    /** The recorder, as the collector needs it. [DaemonClient] is the real one. */
    interface Source {
        /** Every recording the recorder holds, or null when it could not be asked (nothing is then assumed). */
        suspend fun list(): List<String>?
        suspend fun open(name: String): PacketSource
        suspend fun delete(name: String): Boolean
    }

    data class Result(val saved: List<String>, val kept: Int, val failed: Int, val discarded: Int = 0)

    /**
     * Only a call placed from Telecalling is kept (it has a note, [CallLinks]). Every other recording the
     * recorder holds - another calling app, the phone's own dialer, an incoming call - is not saved, shown or
     * kept: it is deleted from the recorder's scratch folder, and any such file saved earlier is removed here.
     */
    suspend fun collect(): Result {
        folder.mkdirs()
        // A `.part` is only ever left by a kill; it is never a recording.
        folder.listFiles()?.filter { RecordingNames.isPart(it.name) }?.forEach { it.delete() }
        // Saved by an earlier version, before only Telecalling calls were kept: no lead, so not this app's.
        folder.listFiles()?.filter { RecordingNames.parseSaved(it.name)?.leadId == null && !RecordingNames.isPart(it.name) }
            ?.filter { it.name.startsWith(expo.modules.dsarecorder.RecorderConstants.REC_PREFIX) }
            ?.forEach { it.delete() }

        val names = source.list() ?: return Result(emptyList(), 0, 0)
        val held = names.mapNotNull { RecordingNames.parseHeld(it) }
        val linkOf = links.resolve(held)
        val saved = mutableListOf<String>()
        var kept = 0
        var failed = 0
        var discarded = 0

        for (h in held.sortedBy { it.startedAtMs }) {
            val note = linkOf[h.name]
            if (note == null) {
                source.delete(h.name)
                discarded++
                continue
            }
            val present = folder.list()?.toList() ?: emptyList()
            if (RecordingNames.alreadySaved(h, present)) {
                // Saved already (a kill between the rename and the delete): only the recorder's copy is left.
                source.delete(h.name)
                continue
            }
            when (val got = save(h, note)) {
                is Saved -> {
                    saved += got.name
                    source.delete(h.name)
                }
                Empty -> source.delete(h.name)
                Kept -> kept++
                Failed -> failed++
            }
        }
        return Result(saved, kept, failed, discarded)
    }

    private sealed interface Outcome
    private class Saved(val name: String) : Outcome
    private data object Empty : Outcome
    private data object Kept : Outcome
    private data object Failed : Outcome

    private suspend fun save(h: RecordingNames.Held, note: CallLinks.Note): Outcome {
        val name = RecordingNames.savedName(h, note)
        val part = File(folder, RecordingNames.partName(name))
        val stream = try {
            source.open(h.name)
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (_: java.io.EOFException) {
            // An empty file: a call that recorded nothing (the recorder says so with no codec id).
            return Empty
        } catch (_: Exception) {
            return Failed
        }
        var sink: OggSink? = null
        try {
            stream.use { s ->
                if (s.codecId != "opus") return Failed // other audio is not saved; the recorder keeps it
                var head: ByteArray? = null
                while (true) {
                    val p = s.readPacket() ?: break
                    if (p.isConfig) {
                        head = p.data
                        continue
                    }
                    val h0 = head ?: return Failed
                    val w = sink ?: newSink(part, h0).also { sink = it }
                    w.write(p.data, p.pts)
                }
                if (s.cutShort) {
                    // The transfer was cut: nothing of it is kept, and the recorder's copy is fetched again later.
                    runCatching { sink?.finish() }
                    part.delete()
                    return Kept
                }
            }
            val w = sink ?: return Empty // no audio packets at all
            if (w.packets == 0L) {
                w.finish()
                part.delete()
                return Empty
            }
            if (!w.finish()) {
                part.delete()
                return Kept
            }
            val target = File(folder, name)
            if (!part.renameTo(target)) {
                part.delete()
                return Failed
            }
            return Saved(name)
        } catch (_: Exception) {
            runCatching { sink?.finish() }
            part.delete()
            return Failed
        }
    }
}
