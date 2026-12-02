package expo.modules.dsarecorder.recordings

import expo.modules.dsarecorder.audio.AudioStream
import expo.modules.dsarecorder.audio.OggSink
import expo.modules.dsarecorder.audio.PacketSource
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.io.IOException
import java.nio.file.Files

/**
 * AC-14 (link to the lead, its name exactly as Telecalling had it, no number), AC-15 (atomic save, kill mid-save),
 * AC-16 (late collection), and the owner's rule: only calls placed from Telecalling are kept.
 */
class RecordingCollectorTest {
    private lateinit var dir: File
    private val t = 1_790_000_000_000L

    @Before fun setUp() { dir = Files.createTempDirectory("dsa-rec").toFile() }
    @After fun tearDown() { dir.deleteRecursively() }

    /** The recorder: its files, and what each yields when fetched. */
    private class FakeSource(var files: MutableMap<String, () -> PacketSource>) : RecordingCollector.Source {
        val deleted = mutableListOf<String>()
        override suspend fun list(): List<String>? = files.keys.toList()
        override suspend fun open(name: String): PacketSource = files.getValue(name)()
        override suspend fun delete(name: String): Boolean { deleted += name; files.remove(name); return true }
    }

    private class Packets(
        val codec: String = "opus",
        val items: List<AudioStream.Packet>,
        override val cutShort: Boolean = false,
        val failAt: Int = -1,
    ) : PacketSource {
        private var i = 0
        override val codecId get() = codec
        override fun readPacket(): AudioStream.Packet? {
            if (i == failAt) throw IOException("killed")
            return items.getOrNull(i++)
        }
        override fun close() {}
    }

    private fun cfg() = AudioStream.Packet(0, true, false, ByteArray(19))
    private fun audio(n: Int) = List(n) { AudioStream.Packet(it * 20_000L, false, false, byteArrayOf(1, 2, 3)) }
    private fun whole(n: Int = 5) = { Packets(items = listOf(cfg()) + audio(n)) as PacketSource }

    /** A sink that writes a recognisable file, as a muxer would. */
    private class FakeSink(val part: File, val finishOk: Boolean = true) : OggSink {
        override var packets = 0L
        override val durationSeconds get() = packets * 0.02
        override fun write(data: ByteArray, pts: Long) { packets++; part.appendBytes(data) }
        override fun finish() = finishOk
    }

    private val pavan = CallLinks.Note("lead-42", "Pavan Shimpi", t)

    private fun collector(src: FakeSource, notes: List<CallLinks.Note> = listOf(pavan), finishOk: Boolean = true) =
        RecordingCollector(dir, src, CallLinks(notes)) { part, _ -> FakeSink(part, finishOk) }

    private fun names() = dir.list()!!.sorted()
    private fun nameHex(s: String) = RecordingNames.hex(s)

    @Test fun aTelecallingCallIsSavedUnderItsLeadAndTheRecordersCopyIsDeleted() = runBlocking {
        val src = FakeSource(mutableMapOf("dsa_rec_${t + 3_000}_out.dat" to whole()))
        val r = collector(src).collect()
        assertEquals(1, r.saved.size)
        assertEquals(listOf("dsa_rec_${t + 3_000}_out_Llead-42_N${nameHex("Pavan Shimpi")}.ogg"), names())
        assertEquals(listOf("dsa_rec_${t + 3_000}_out.dat"), src.deleted)
    }

    @Test fun theSavedNameReadsBackExactlyAsTelecallingHadIt() {
        for (name in listOf("Pavan Shimpi", "Rahul Sharma", "नेहा जोशी", "O'Brien & Sons", "A".repeat(200))) {
            val held = RecordingNames.parseHeld("dsa_rec_${t}_out.dat")!!
            val saved = RecordingNames.parseSaved(RecordingNames.savedName(held, CallLinks.Note("lead-1", name, t)))!!
            // Long names are cut on a character boundary; every other name comes back unchanged.
            if (name.toByteArray().size <= 60) assertEquals(name, saved.leadName) else assertTrue(name.startsWith(saved.leadName!!))
        }
    }

    @Test fun onlyTelecallingCallsAreKeptEverythingElseIsDiscardedAndNeverSaved() = runBlocking {
        val src = FakeSource(mutableMapOf(
            "dsa_rec_${t + 2_000}_out.dat" to whole(), // placed from Telecalling
            "dsa_rec_${t + 900_000}_out.dat" to whole(), // another app or the phone's dialer: no note
            "dsa_rec_${t + 1_000}_in.dat" to whole(), // incoming
        ))
        val r = collector(src).collect()
        assertEquals(1, r.saved.size)
        assertEquals(2, r.discarded)
        assertEquals(1, names().size)
        assertTrue(names().single().contains("_Llead-42_"))
        assertEquals(3, src.deleted.size) // the kept call's copy after saving, and both others'
        assertTrue(src.files.isEmpty())
    }

    @Test fun recordingsSavedEarlierWithNoLeadAreRemoved() = runBlocking {
        File(dir, "dsa_rec_${t}_out.ogg").writeText("old other call")
        File(dir, "dsa_rec_${t + 5}_in.ogg").writeText("old other call")
        collector(FakeSource(mutableMapOf())).collect()
        assertTrue(names().isEmpty())
    }

    @Test fun callWaitingGivesOneEntryPerNoteAndTheSecondUnnotedCallIsNotKept() = runBlocking {
        val src = FakeSource(mutableMapOf(
            "dsa_rec_${t + 2_000}_out.dat" to whole(),
            "dsa_rec_${t + 9_000}_out.dat" to whole(),
        ))
        collector(src).collect()
        assertEquals(1, names().size)
    }

    @Test fun twoCallsToTwoLeadsAreEachKeptUnderTheirOwnName() = runBlocking {
        val rahul = CallLinks.Note("lead-7", "Rahul Sharma", t + 60_000)
        val src = FakeSource(mutableMapOf(
            "dsa_rec_${t + 2_000}_out.dat" to whole(),
            "dsa_rec_${t + 62_000}_out.dat" to whole(),
        ))
        collector(src, listOf(pavan, rahul)).collect()
        val saved = names().mapNotNull { RecordingNames.parseSaved(it) }
        assertEquals(setOf("Pavan Shimpi", "Rahul Sharma"), saved.map { it.leadName }.toSet())
    }

    @Test fun noPhoneNumberCanReachAFileName() {
        val held = RecordingNames.parseHeld("dsa_rec_${t}_from8120_out.dat")!!
        val name = RecordingNames.savedName(held, pavan)
        assertFalse(name.contains("8120"))
    }

    @Test fun killedBeforeTheRenameLeavesNoHalfFileAndTheRecordersCopyForNextTime() = runBlocking {
        val src = FakeSource(mutableMapOf("dsa_rec_${t + 2_000}_out.dat" to { Packets(items = listOf(cfg()) + audio(5), failAt = 3) as PacketSource }))
        val r = collector(src).collect()
        assertEquals(1, r.failed)
        assertTrue(names().isEmpty())
        assertTrue(src.deleted.isEmpty())
        // Next time it works: collected, no duplicate.
        src.files["dsa_rec_${t + 2_000}_out.dat"] = whole()
        collector(src).collect()
        assertEquals(1, names().size)
    }

    @Test fun aLeftoverPartFileIsRemovedAtStart() = runBlocking {
        File(dir, "dsa_rec_${t}_out.ogg.part").writeText("half")
        collector(FakeSource(mutableMapOf())).collect()
        assertTrue(names().isEmpty())
    }

    @Test fun killedAfterTheRenameIsNotCollectedTwice() = runBlocking {
        val held = RecordingNames.parseHeld("dsa_rec_${t + 2_000}_out.dat")!!
        File(dir, RecordingNames.savedName(held, pavan)).writeText("whole")
        val src = FakeSource(mutableMapOf("dsa_rec_${t + 2_000}_out.dat" to whole()))
        val r = collector(src).collect()
        assertTrue(r.saved.isEmpty())
        assertEquals(1, names().size)
        assertEquals(listOf("dsa_rec_${t + 2_000}_out.dat"), src.deleted)
    }

    @Test fun repeatedRunsNeverDuplicate() = runBlocking {
        val src = FakeSource(mutableMapOf("dsa_rec_${t + 2_000}_out.dat" to whole()))
        repeat(3) { collector(src).collect() }
        assertEquals(1, names().size)
    }

    @Test fun aCutTransferOrAFailedFinishKeepsTheRecordersCopy() = runBlocking {
        val cut = FakeSource(mutableMapOf("dsa_rec_${t + 2_000}_out.dat" to { Packets(items = listOf(cfg()) + audio(4), cutShort = true) as PacketSource }))
        assertEquals(1, collector(cut).collect().kept)
        assertTrue(names().isEmpty() && cut.deleted.isEmpty())

        val full = FakeSource(mutableMapOf("dsa_rec_${t + 2_000}_out.dat" to whole()))
        assertEquals(1, collector(full, finishOk = false).collect().kept)
        assertTrue(names().isEmpty() && full.deleted.isEmpty())
    }

    @Test fun aRecorderThatCannotBeAskedMeansNothingIsAssumedOrDeleted() = runBlocking {
        val src = FakeSource(mutableMapOf("dsa_rec_${t + 2_000}_out.dat" to whole()))
        val unreachable = object : RecordingCollector.Source by src { override suspend fun list(): List<String>? = null }
        val r = RecordingCollector(dir, unreachable, CallLinks(listOf(pavan))) { p, _ -> FakeSink(p) }.collect()
        assertEquals(0, r.saved.size + r.kept + r.failed + r.discarded)
        assertTrue(src.deleted.isEmpty())
    }

    @Test fun anEmptyTelecallingRecordingAndAnUnknownNameAreHandledWithoutAFile() = runBlocking {
        val src = FakeSource(mutableMapOf(
            "dsa_rec_${t + 2_000}_out.dat" to { Packets(items = listOf(cfg())) as PacketSource },
            "something_else.dat" to whole(),
        ))
        collector(src).collect()
        assertTrue(names().isEmpty())
        assertEquals(listOf("dsa_rec_${t + 2_000}_out.dat"), src.deleted) // the empty one goes; the unknown one is left alone
    }

    @Test fun otherAudioIsKeptOnTheRecorderNotSaved() = runBlocking {
        val src = FakeSource(mutableMapOf("dsa_rec_${t + 2_000}_out.dat" to { Packets(codec = "raw ", items = audio(2)) as PacketSource }))
        assertEquals(1, collector(src).collect().failed)
        assertTrue(names().isEmpty() && src.deleted.isEmpty())
    }

    @Test fun anUnlinkedNameIsNotAnEntry() {
        assertNull(RecordingNames.parseHeld("dsa_rec_1_in.dat"))
        assertFalse(RecordingNames.isPart("dsa_rec_${t}_out.ogg"))
        assertNull(RecordingNames.parseSaved("dsa_rec_${t}_out.ogg")?.leadId)
    }
}
