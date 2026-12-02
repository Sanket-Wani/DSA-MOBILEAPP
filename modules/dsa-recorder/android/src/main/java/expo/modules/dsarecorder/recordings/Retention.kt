package expo.modules.dsarecorder.recordings

import java.io.File

/**
 * How long saved recordings are kept. The server decides: it sends the cutoff (the moment before which a call is
 * expired) and the phone only compares times; no month arithmetic and no default period live here. Pure.
 */
internal object Retention {
    /**
     * The cutoff to use: the later of the last one read and a new one. A cutoff only ever moves forward, so a stale
     * stored value deletes less, never more. Null while no cutoff has ever been read - then nothing is deleted.
     */
    fun effective(stored: Long?, given: Long?): Long? = when {
        stored == null -> given
        given == null -> stored
        else -> maxOf(stored, given)
    }

    /** The saved recordings whose call started before [cutoffMs]. Files that are not recordings are never returned. */
    fun expired(files: List<File>, cutoffMs: Long): List<File> =
        files.filter { f -> RecordingNames.parseSaved(f.name)?.let { it.startedAtMs < cutoffMs } == true }
}
