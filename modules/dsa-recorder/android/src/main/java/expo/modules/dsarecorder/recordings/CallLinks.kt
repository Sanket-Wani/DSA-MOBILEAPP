package expo.modules.dsarecorder.recordings

/**
 * The link rule (D4): which Telecalling call a recording belongs to, by `{lead id, lead name, time}` alone. Pure.
 *
 * Telecalling tells the module "I am placing a call for this lead now" ([Note]); a recording is that call's when
 * its start falls shortly after the note. A recording with no note is not a Telecalling call (another app, the
 * phone's own dialer, an incoming call): it has no link, and the collector neither saves nor keeps it. Each note
 * links one recording at most, so a second call to the same lead is its own entry. No phone number is read or
 * kept: a note holds only the lead's id and name and a time.
 */
internal class CallLinks(private val notes: List<Note> = emptyList()) {

    data class Note(val leadId: String, val leadName: String, val placedAtMs: Long)

    /** The recording's start may be this much before the note (clock jitter) ... */
    private val before = 5_000L

    /** ... or this much after it (a SIM to pick, dialling, a slow network). */
    private val after = 180_000L

    /** The note each recording belongs to, by recording name; null for a recording that is not a Telecalling call. */
    fun resolve(held: List<RecordingNames.Held>): Map<String, Note?> {
        val free = notes.toMutableList()
        val out = LinkedHashMap<String, Note?>()
        for (h in held.sortedBy { it.startedAtMs }) {
            val hit = if (h.incoming) {
                null
            } else {
                free
                    .filter { h.startedAtMs - it.placedAtMs in -before..after }
                    .minByOrNull { kotlin.math.abs(h.startedAtMs - it.placedAtMs) }
            }
            if (hit != null) free.remove(hit)
            out[h.name] = hit
        }
        return out
    }

    companion object {
        /** Notes older than this can no longer match anything. */
        const val KEEP_MS = 24 * 60 * 60 * 1000L
    }
}
