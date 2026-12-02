package expo.modules.dsarecorder.shell;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import org.junit.Test;

/**
 * Every reply in fixtures/protocol.txt, built by the recorder's own Wire: the lines the app's tests read
 * with the app's parsers. The two sides are written apart; an installed app talks to whatever recorder is
 * running, so a line reworded here breaks the phone and nothing else would say so.
 *
 * Ported from the upstream project's WireTest with the rows of the dropped commands removed (PATCHES.md #9, #10).
 */
public class WireTest {

    /** One row of the fixture: the command and an example reply. */
    private static final class Row {
        final String command;
        final String example;

        Row(String command, String example) {
            this.command = command;
            this.example = example;
        }
    }

    private static List<Row> rows() {
        List<Row> out = new ArrayList<>();
        try (InputStream in = WireTest.class.getResourceAsStream("/protocol.txt")) {
            for (String line : new String(in.readAllBytes(), StandardCharsets.UTF_8).split("\n")) {
                if (line.isBlank() || line.startsWith("#")) {
                    continue;
                }
                String[] columns = line.split("\t");
                assertEquals("not four columns: " + line, 4, columns.length);
                out.add(new Row(columns[0], columns[3]));
            }
        } catch (IOException | NullPointerException e) {
            throw new AssertionError("fixtures/protocol.txt not readable", e);
        }
        return out;
    }

    /** Each example as Wire builds it, keyed "command example". */
    private static Map<String, Supplier<String>> built() {
        Map<String, Supplier<String>> b = new HashMap<>();
        b.put("P PONG 2 1a2b3c4d fetch-length list-end", () -> Wire.pong("1a2b3c4d"));
        b.put("Q BYE", () -> Wire.BYE);
        b.put("Q BUSY", () -> Wire.BUSY);
        b.put("O OFF NOW", () -> Wire.OFF_NOW);
        b.put("O OFF AFTER CALL", () -> Wire.OFF_AFTER_CALL);
        b.put("O OFF TOO LATE", () -> Wire.OFF_TOO_LATE);
        b.put("O OFF CANCELLED", () -> Wire.OFF_CANCELLED);
        b.put("J PAIRING ok", () -> Wire.pairing(true));
        b.put("J PAIRING failed", () -> Wire.pairing(false));
        b.put("I WIRELESS off", () -> Wire.WIRELESS_SWITCHED_OFF);
        b.put("I WIRELESS already-off", () -> Wire.WIRELESS_ALREADY_OFF);
        b.put("I WIRELESS usb-off", () -> Wire.WIRELESS_USB_OFF);
        b.put("I WIRELESS refused", () -> Wire.WIRELESS_REFUSED);
        b.put("Z QUALITY 32000", () -> Wire.quality(32_000));
        b.put("W WATCH 1 since=1761990000000 watching=1 looper=ok mode=1 call=0 events=4 lastevent=1761990100000"
                + " offhooks=1 lastoffhook=1761990050000 recording=0",
                () -> Wire.watch(1761990000000L, true, true, 1, false, 4, 1761990100000L, 1, 1761990050000L, 0));
        b.put("F gone", () -> Wire.GONE);
        b.put("D OK", () -> Wire.deleted(true));
        b.put("D NO", () -> Wire.deleted(false));
        b.put("E 1", () -> Wire.mode(1));
        b.put("L end 1", () -> Checks.listEnd(1));
        return b;
    }

    /** Rows whose line is not a format of the recorder's, by command and
     *  example: a name, or free text. Per row, so a LIST's end - a format,
     *  Checks.listEnd - is built. */
    private static final Map<String, String> NOT_BUILT = new HashMap<>();

    static {
        NOT_BUILT.put("L dsa_rec_1761990000000_in.dat", "a recording's file name as it is on disk, one per line");
        NOT_BUILT.put("C Recorded by build 1a2b3c4d", "the last call's report, free text (CallReport)");
    }

    @Test
    public void wireBuildsEveryReplyInTheFixture() {
        Map<String, Supplier<String>> built = built();
        List<String> missing = new ArrayList<>();
        for (Row row : rows()) {
            if (NOT_BUILT.containsKey(row.command + " " + row.example)) {
                continue;
            }
            Supplier<String> line = built.remove(row.command + " " + row.example);
            if (line == null) {
                missing.add(row.command + " " + row.example);
                continue;
            }
            assertEquals(row.command, row.example, line.get());
        }
        assertTrue("fixture rows Wire does not build:\n" + String.join("\n", missing), missing.isEmpty());
        assertTrue("built here but not in the fixture: " + built.keySet(), built.isEmpty());
    }

    @Test
    public void aReplyIsOneLineSentAtOnce() throws IOException {
        int[] flushed = {0};
        ByteArrayOutputStream out = new ByteArrayOutputStream() {
            @Override
            public void flush() {
                flushed[0]++;
            }
        };
        Wire.reply(out, "OFF NOW");
        assertEquals("OFF NOW\n", out.toString(StandardCharsets.UTF_8));
        assertEquals(1, flushed[0]);
    }

    /** The other word of each yes-or-no, which the fixture's examples do not
     *  show: the app reads "looper=ok", "watching=1" and the rest as they
     *  are, and anything else as no. */
    @Test
    public void eachNoIsItsOwnWord() {
        assertEquals("WATCH 1 since=0 watching=0 looper=stuck mode=0 call=1 events=0 lastevent=0 offhooks=0"
                        + " lastoffhook=0 recording=5",
                Wire.watch(0, false, false, 0, true, 0, 0, 0, 0, 5));
    }

    private static byte[] frame(int length, byte[] body) {
        byte[] out = new byte[2 + body.length];
        out[0] = (byte) (length >> 8);
        out[1] = (byte) length;
        System.arraycopy(body, 0, out, 2, body.length);
        return out;
    }

    @Test
    public void aNameFrameIsTwoBytesOfLengthThenUtf8() throws IOException {
        byte[] name = "dsa_rec_1_in.dat".getBytes(StandardCharsets.UTF_8);
        assertEquals("dsa_rec_1_in.dat", Wire.readName(new ByteArrayInputStream(frame(name.length, name))));
        byte[] cyrillic = "Олена".getBytes(StandardCharsets.UTF_8);
        assertEquals("Олена", Wire.readName(new ByteArrayInputStream(frame(cyrillic.length, cyrillic))));
        assertEquals("", Wire.readName(new ByteArrayInputStream(frame(0, new byte[0]))));
        byte[] longest = new byte[512];
        assertEquals(512, Wire.readName(new ByteArrayInputStream(frame(512, longest))).length());
    }

    @Test
    public void aNameOverFiveHundredAndTwelveBytesIsRefusedUnread() {
        try {
            Wire.readName(new ByteArrayInputStream(frame(513, new byte[513])));
            fail("a 513-byte name was read");
        } catch (IOException e) {
            assertEquals("implausible name length 513", e.getMessage());
        }
    }

    @Test
    public void aFrameCutShortIsAnError() {
        try {
            Wire.readName(new ByteArrayInputStream(frame(10, new byte[4])));
            fail("a frame cut short was read");
        } catch (IOException expected) {
            // EOFException: the session ends, nothing is acted on.
        }
    }

    @Test
    public void theCommandBytesAreTheApps() {
        // The app's client constants: one byte each, the same on both sides. The dropped commands'
        // bytes (S, V, T, K, N, Y, H, G, X, B, U, M, f) are not defined here any more.
        assertEquals('A', Wire.COMMAND_HELLO);
        assertEquals('P', Wire.COMMAND_PING);
        assertEquals('R', Wire.COMMAND_RECORD);
        assertEquals('F', Wire.COMMAND_FETCH);
        assertEquals('D', Wire.COMMAND_DELETE);
        assertEquals('E', Wire.COMMAND_SET_ENABLED);
        assertEquals('L', Wire.COMMAND_LIST);
        assertEquals('W', Wire.COMMAND_WATCH);
        assertEquals('Q', Wire.COMMAND_QUIT);
        assertEquals('O', Wire.COMMAND_DEBUGGING_OFF);
        assertEquals('C', Wire.COMMAND_REPORT);
        assertEquals('J', Wire.COMMAND_KEEP_PAIRED);
        assertEquals('I', Wire.COMMAND_WIRELESS_OFF);
        assertEquals('Z', Wire.COMMAND_SET_QUALITY);
        assertEquals(2, Wire.PROTOCOL_VERSION);
    }

    /**
     * A fetch's length (Wire.fetchLength): eight bytes, big-endian - the bytes the recorder wrote through
     * DataOutputStream.writeLong until 1.3, so an app of any version reads them as before - and the first
     * four 0 for a file under 4 GiB, which is how the app tells a length from an older recorder's reply
     * (AudioStream).
     */
    @Test
    public void aFetchLengthIsEightBytesBigEndianAsBefore() throws IOException {
        assertArrayEquals(new byte[8], Wire.fetchLength(0));
        assertArrayEquals(new byte[] {0, 0, 0, 0, 0, 0, 0, 1}, Wire.fetchLength(1));
        assertArrayEquals(new byte[] {0, 0, 0, 1, 0, 0, 0, 5}, Wire.fetchLength((1L << 32) + 5));
        assertArrayEquals(new byte[] {0x7f, -1, -1, -1, -1, -1, -1, -1}, Wire.fetchLength(Long.MAX_VALUE));
        for (long length : new long[] {0, 1, 255, 256, 65_536, 1_234_567_890L, (1L << 32) - 1, 1L << 32, Long.MAX_VALUE}) {
            ByteArrayOutputStream before = new ByteArrayOutputStream();
            new DataOutputStream(before).writeLong(length);
            assertArrayEquals("length " + length, before.toByteArray(), Wire.fetchLength(length));
        }
        byte[] under4GiB = Wire.fetchLength((1L << 32) - 1);
        assertArrayEquals(new byte[4], java.util.Arrays.copyOf(under4GiB, 4));
    }
}
