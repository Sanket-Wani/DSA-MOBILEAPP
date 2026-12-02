package expo.modules.dsarecorder.recordings

import expo.modules.dsarecorder.RecorderConstants

/**
 * The names of recordings, on the recorder and in the app's folder. Pure.
 *
 * The recorder names a file `dsa_rec_<startMs>[_tags]_(in|out).dat`. A saved file, which is only ever a call
 * placed from Telecalling, is `dsa_rec_<startMs>_(in|out)[_joined]_L<leadId>_N<hex of the lead's name>.ogg`.
 * The lead's name is kept as Telecalling had it when the call was placed (UTF-8, in hex so any character is
 * safe in a file name), so the list shows exactly that name even after the queue changes. No phone number is
 * read or written anywhere (D4, AC-14).
 */
internal object RecordingNames {
    const val SAVED_SUFFIX = ".ogg"
    const val PART_SUFFIX = ".part"
    private const val LEAD_MARK = "_L"
    private const val NAME_MARK = "_N"

    /** What the app knows of a recording the recorder holds. */
    data class Held(val name: String, val startedAtMs: Long, val incoming: Boolean, val joined: Boolean)

    private val HELD = Regex("^" + Regex.escape(RecorderConstants.REC_PREFIX) + "(\\d{10,16})(_[A-Za-z0-9-]+)*_(in|out)\\.dat$")

    /** The recorder's file name read, or null for a name that is not a recording (it is then left alone). */
    fun parseHeld(name: String): Held? {
        val m = HELD.matchEntire(name) ?: return null
        return Held(
            name = name,
            startedAtMs = m.groupValues[1].toLongOrNull() ?: return null,
            incoming = m.groupValues[3] == "in",
            // A call joined mid-way: the recorder's own tag (AC-14).
            joined = name.contains("_joined"),
        )
    }

    /** Longest lead name kept in a file name, in UTF-8 bytes (a file name is limited; the name is shown as typed). */
    private const val NAME_BYTES = 60

    internal fun hex(s: String): String {
        var bytes = s.trim().toByteArray(Charsets.UTF_8)
        if (bytes.size > NAME_BYTES) {
            // Cut on a character boundary: a UTF-8 continuation byte starts with the bits 10.
            var end = NAME_BYTES
            while (end > 0 && (bytes[end].toInt() and 0xC0) == 0x80) end--
            bytes = bytes.copyOf(end)
        }
        return bytes.joinToString("") { "%02x".format(it) }
    }

    internal fun unhex(h: String): String? = runCatching {
        String(ByteArray(h.length / 2) { h.substring(it * 2, it * 2 + 2).toInt(16).toByte() }, Charsets.UTF_8)
    }.getOrNull()

    /** The name a Telecalling call is saved under. */
    fun savedName(held: Held, note: CallLinks.Note): String =
        RecorderConstants.REC_PREFIX + held.startedAtMs + (if (held.incoming) "_in" else "_out") +
            (if (held.joined) "_joined" else "") + LEAD_MARK + note.leadId + NAME_MARK + hex(note.leadName) + SAVED_SUFFIX

    /** A saved file's name read back. [leadId] and [leadName] are null for a file with no link, which is never saved now. */
    data class Saved(
        val name: String,
        val startedAtMs: Long,
        val incoming: Boolean,
        val joined: Boolean,
        val leadId: String?,
        val leadName: String?,
    )

    private val SAVED = Regex(
        "^" + Regex.escape(RecorderConstants.REC_PREFIX) + "(\\d{10,16})_(in|out)(_joined)?" +
            "(?:" + LEAD_MARK + "([A-Za-z0-9-]{1,64})(?:" + NAME_MARK + "([0-9a-f]{0,120}))?)?" +
            Regex.escape(SAVED_SUFFIX) + "$",
    )

    fun parseSaved(name: String): Saved? {
        val m = SAVED.matchEntire(name) ?: return null
        return Saved(
            name = name,
            startedAtMs = m.groupValues[1].toLongOrNull() ?: return null,
            incoming = m.groupValues[2] == "in",
            joined = m.groupValues[3].isNotEmpty(),
            leadId = m.groupValues[4].ifEmpty { null },
            leadName = m.groupValues[5].ifEmpty { null }?.let { unhex(it) },
        )
    }

    /** The name a recording is written under until it is whole. */
    fun partName(saved: String): String = saved + PART_SUFFIX

    fun isPart(name: String): Boolean = name.startsWith(RecorderConstants.REC_PREFIX) && name.endsWith(SAVED_SUFFIX + PART_SUFFIX)

    /** Whether a saved file for this recording is already in [names]: it is then only the recorder's copy that is left. */
    fun alreadySaved(held: Held, names: Collection<String>): Boolean =
        names.any { n -> parseSaved(n)?.let { it.startedAtMs == held.startedAtMs && it.incoming == held.incoming } == true }
}
