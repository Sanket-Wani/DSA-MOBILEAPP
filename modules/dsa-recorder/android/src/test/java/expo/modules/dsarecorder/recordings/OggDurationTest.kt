package expo.modules.dsarecorder.recordings

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class OggDurationTest {
    private fun head(preSkip: Int): ByteArray {
        val page = ByteArray(27 + 1 + 19)
        "OggS".toByteArray().copyInto(page)
        "OpusHead".toByteArray().copyInto(page, 28)
        page[28 + 10] = (preSkip and 0xff).toByte()
        page[28 + 11] = (preSkip shr 8).toByte()
        return page
    }

    private fun lastPage(granule: Long): ByteArray {
        val page = ByteArray(27 + 4)
        "OggS".toByteArray().copyInto(page)
        for (i in 0 until 8) page[6 + i] = ((granule shr (8 * i)) and 0xff).toByte()
        return page
    }

    @Test fun lengthIsTheLastGranuleLessThePreSkipAt48k() {
        // 10 s of audio: 480,000 samples after a pre-skip of 312.
        assertEquals(10.0, OggDuration.seconds(head(312), lastPage(480_312))!!, 0.0001)
    }

    @Test fun theLastPageWinsOverEarlierOnes() {
        val tail = lastPage(1_000) + ByteArray(40) + lastPage(96_312)
        assertEquals(2.0, OggDuration.seconds(head(312), tail)!!, 0.0001)
    }

    @Test fun aFileThatIsNotOggOpusHasNoLength() {
        assertNull(OggDuration.seconds(ByteArray(100), ByteArray(100)))
        assertNull(OggDuration.seconds(head(312), ByteArray(10)))
    }
}
