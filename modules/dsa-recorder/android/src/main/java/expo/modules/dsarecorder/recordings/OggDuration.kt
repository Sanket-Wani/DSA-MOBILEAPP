package expo.modules.dsarecorder.recordings

import java.io.File
import java.io.RandomAccessFile

/**
 * How long an Ogg Opus recording is, read from the file alone: the last page's granule position (samples
 * at 48 kHz) less the pre-skip in the OpusHead of the first page. Pure apart from reading the file.
 */
internal object OggDuration {
    private val OGGS = byteArrayOf('O'.code.toByte(), 'g'.code.toByte(), 'g'.code.toByte(), 'S'.code.toByte())
    private val HEAD = "OpusHead".toByteArray(Charsets.US_ASCII)
    private const val TAIL = 65_536
    private const val RATE = 48_000.0

    /** Seconds, or null when the file is not a readable Ogg Opus file. */
    fun seconds(file: File): Double? = runCatching {
        RandomAccessFile(file, "r").use { f ->
            val length = f.length()
            val head = ByteArray(minOf(length, 512L).toInt()).also { f.readFully(it) }
            val tailStart = maxOf(0L, length - TAIL)
            f.seek(tailStart)
            val tail = ByteArray((length - tailStart).toInt()).also { f.readFully(it) }
            seconds(head, tail)
        }
    }.getOrNull()

    /** [head] is the start of the file, [tail] its end. */
    fun seconds(head: ByteArray, tail: ByteArray): Double? {
        val opus = indexOf(head, HEAD, 0, forward = true)
        if (opus < 0 || opus + 12 > head.size) return null
        val preSkip = (head[opus + 10].toInt() and 0xff) or ((head[opus + 11].toInt() and 0xff) shl 8)
        val page = indexOf(tail, OGGS, tail.size - 4, forward = false)
        if (page < 0 || page + 14 > tail.size) return null
        var granule = 0L
        for (i in 7 downTo 0) granule = (granule shl 8) or (tail[page + 6 + i].toLong() and 0xff)
        if (granule <= preSkip) return null
        return (granule - preSkip) / RATE
    }

    private fun indexOf(bytes: ByteArray, what: ByteArray, from: Int, forward: Boolean): Int {
        val range = if (forward) (from..bytes.size - what.size) else (minOf(from, bytes.size - what.size) downTo 0)
        for (i in range) {
            if (what.indices.all { bytes[i + it] == what[it] }) return i
        }
        return -1
    }
}
