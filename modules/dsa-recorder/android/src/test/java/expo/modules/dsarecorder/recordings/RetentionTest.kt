package expo.modules.dsarecorder.recordings

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.io.File

class RetentionTest {
    private val cutoff = 1_790_000_000_000L
    private fun f(startedAt: Long) = File("dsa_rec_${startedAt}_out_Llead-1_N41.ogg")

    @Test fun onlyRecordingsThatStartedBeforeTheCutoffExpire() {
        val files = listOf(f(cutoff - 1), f(cutoff), f(cutoff + 1), f(cutoff - 90L * 86_400_000))
        assertEquals(listOf(files[0], files[3]), Retention.expired(files, cutoff))
    }

    @Test fun nothingThatIsNotARecordingIsEverReturned() {
        val files = listOf(File("notes.txt"), File("dsa_rec_${cutoff - 5}_out.ogg.part"), File("x.ogg"))
        assertEquals(emptyList<File>(), Retention.expired(files, cutoff))
    }

    @Test fun theCutoffOnlyMovesForwardAndIsNullUntilOneIsRead() {
        assertNull(Retention.effective(null, null))
        assertEquals(5L, Retention.effective(null, 5L))
        assertEquals(5L, Retention.effective(5L, null))
        assertEquals(9L, Retention.effective(5L, 9L))
        assertEquals(9L, Retention.effective(9L, 5L)) // an older value never brings deleted time back
    }
}
