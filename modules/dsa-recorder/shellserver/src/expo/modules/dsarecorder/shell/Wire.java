package expo.modules.dsarecorder.shell;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * The loopback protocol as the recorder speaks it: the command bytes, every
 * line it answers with, and the name frames it reads. Plain Java, so
 * daemon-tests holds each line to shellserver/tests/fixtures/protocol.txt -
 * the replies the app's own tests read with the app's parsers. The two sides
 * are written apart, and an app talks to whatever recorder is running, an
 * older one for days off Wi-Fi too: a line changes only on both at once.
 * What each command does is Commands'; the connection and the handshake,
 * LoopbackServer's and Handshake's.
 */
final class Wire {

    private Wire() {
    }

    /** The protocol's version, answered with every ping: see Handshake for
     *  what version 2 brought. */
    static final int PROTOCOL_VERSION = 2;
    /** The first byte of a connection that proves itself (Handshake). */
    static final int COMMAND_HELLO = 'A';

    static final int COMMAND_PING = 'P';
    static final int COMMAND_RECORD = 'R';

    /**
     * THE DAEMON RECORDS TO A FILE; THE APP COLLECTS IT AFTERWARDS.
     *
     * The app used to read the live audio over this socket and mux it as the
     * call ran. That put a backgrounded, throttleable app process on the
     * real-time path: on this phone Honor's iAware freezes DsaRec while another
     * app (the dialer) is in front, its socket reader stalls, and the tail of
     * the call is lost when the socket closes. Measured - a 57s call arrived as
     * 35s, ~620 packets discarded.
     *
     * So the daemon - shell uid, outside app management, never frozen - now
     * writes the whole call to /data/local/tmp itself, driven by its own call
     * watch, with no app in the loop. Afterwards the app FETCHes the finished
     * file over this socket at whatever pace the OS allows: a freeze there only
     * delays the copy, it cannot lose audio, because the audio is already on
     * disk complete.
     */
    static final int COMMAND_FETCH = 'F';
    static final int COMMAND_DELETE = 'D';
    static final int COMMAND_SET_ENABLED = 'E';
    static final int COMMAND_LIST = 'L';
    /**
     * Report on the call watch, for the app's self-test.
     *
     * The self-test proved that this daemon answers and that the HAL hands over
     * voice-call audio, and on that alone it said "a call would be recorded" -
     * while the daemon was deaf to every call, its watch garbage-collected (see
     * CallWatch.callWatch). Measured: PASS straight after a call it had missed. Neither
     * check touches the watch, so the app now asks after it directly: when this
     * process started, whether the watch registered, whether the main looper
     * that delivers its events still runs, the mode, whether a call is up, how
     * many events and off-hooks there have been and when the last of each came,
     * and since when the current recording has run. The app holds that against
     * the phone's call log. One line, "WATCH 1 key=value ..."; a daemon older
     * than this hangs up on the command, which the app reads as too old to say.
     */
    static final int COMMAND_WATCH = 'W';
    static final int WATCH_FORMAT = 1;

    /** Four bytes where the codec id goes: the file the app asked for is not here. */
    static final String GONE = "gone";

    /**
     * Exit.
     *
     * The app used to stop this process with `pkill` over ADB, which works
     * right up until the moment it is most needed. Starting fresh closes the
     * ADB session as part of what it does, so by the time it wanted the daemon
     * gone it had already thrown away the only way it had of asking - and the
     * daemon carried on running as an orphan until the phone was rebooted.
     *
     * Over loopback there is no such dependency. The socket is the one channel
     * that is always there, which is the entire premise of this daemon.
     */
    static final int COMMAND_QUIT = 'Q';

    /**
     * Switch Wireless and USB debugging off, and go: "Turn all debugging off"
     * in the app's When DsaRec is off, for apps that will not open while
     * debugging is on (issue #37). One byte follows: 1 to go, 0 to call off a
     * go still waiting. It waits, as QUIT does, while a call or a fetch is in
     * progress - so this process, never frozen, is the one that waits, rather
     * than an app that may be. USB debugging going off stops adbd, and adbd
     * takes this process with it (see Shield.keepShieldUp): starting it again is the
     * app's, on its On, over Wi-Fi. Replies OFF NOW, OFF AFTER CALL, OFF
     * CANCELLED, or OFF TOO LATE for a 0 that came once the switches were
     * being written: the app's On then waits for this process to be gone
     * before it puts them back, or these writes would land on its.
     */
    static final int COMMAND_DEBUGGING_OFF = 'O';

    /**
     * The last call's report, for Copy a report in the app's Diagnostics: see
     * CallReport. Kept in a file as well, from the moment its recording
     * stops, so a recorder started again since - an update, a revive -
     * still has it.
     */
    static final int COMMAND_REPORT = 'C';

    /**
     * Keep DsaRec paired - setup's question and setup's end, the switch in
     * Settings, and Start fresh's put back: one byte, 1 to turn Android's
     * pairing timeout off, 0 to put back what it was before (PairingTimeout). The app cannot keep what it was where the Custodian
     * can read it after an uninstall, and only something with shell rights
     * is sure to be allowed the write. Replies PAIRING ok, or PAIRING failed;
     * an older recorder hangs up on it, and the app asks again once a newer
     * one is up.
     */
    static final int COMMAND_KEEP_PAIRED = 'J';

    /**
     * Wireless debugging off, after a start (WirelessOff): the app asks once
     * its ADB session is closed and this process is up, and only for a
     * Wireless debugging DsaRec switched on. Written off only while USB
     * debugging reads on, as this process reads both. Replies WIRELESS off,
     * WIRELESS already-off, WIRELESS usb-off (nothing written) or WIRELESS
     * refused (written, and it did not read back off); a recorder before 1.5
     * hangs up on it, and the app leaves the switch as it is until a newer
     * one is up.
     */
    static final int COMMAND_WIRELESS_OFF = 'I';

    /**
     * THE QUALITY - Settings' choice of how many bits a second a recording is
     * given (Quality): a name frame holding the rate in bits a second, "32000".
     * It arrives in the environment at spawn too, and an unusable one keeps
     * the rate there was. Replies QUALITY and the rate the next recording
     * starts with; a recording under way keeps its own. An older recorder
     * hangs up on it, records at 128 kbps, and is replaced at the next revive.
     */
    static final int COMMAND_SET_QUALITY = 'Z';

    /**
     * What this recorder does that an older one does not, said after its
     * build in the answer to a ping - words an older app skips. Two so far:
     * a LIST ends with how many it sent (LIST_END, Checks.listEnd); and
     * a fetch's reply starts with the file's length (COMMAND_FETCH), so a
     * transfer cut short - the recorder ended in the middle of it, as an
     * Honor's unplug or Android's memory reaper does - is told from a
     * finished one. Without it the app took the bytes it got for the whole
     * recording, saved that, and at the next collection dropped the
     * recorder's whole copy as one saved already. The protocol's version
     * stays 2: an app speaks to an older recorder for days after an update,
     * off Wi-Fi, and reads its fetches as before.
     */
    static final String FETCH_LENGTH = "fetch-length";

    /**
     * A fetch's length, the one FETCH_LENGTH announces: eight bytes,
     * big-endian, before the file - so the first four are 0 for any file
     * under 4 GiB, which is how the app tells a length from an older reply
     * (AudioStream). Bytes the session writes itself, with no stream around
     * the socket's: one there could not be closed - closing it closes the
     * socket's - and CodeQL counted it a leak (alert 132, 2026-11-19).
     */
    static byte[] fetchLength(long length) {
        return java.nio.ByteBuffer.allocate(Long.BYTES).putLong(length).array();
    }

    /** Its LIST ends with how many it sent (Checks.listEnd): said, as
     *  FETCH_LENGTH is, so an app reads a reply without it from an older
     *  recorder as before - one it speaks to for days after an update, off
     *  Wi-Fi - and takes one cut short from this one for no answer (review
     *  round 11: an older recorder's every list was no answer). */
    static final String LIST_END = "list-end";

    /** The answer to a ping, bare or proved: the protocol, this jar's
     *  build, and what it does besides (FETCH_LENGTH, LIST_END). */
    static String pong(String build) {
        return "PONG " + PROTOCOL_VERSION + " " + build + " " + FETCH_LENGTH + " " + LIST_END;
    }

    /** QUIT: going, or not while a call or a fetch is in progress. */
    static final String BYE = "BYE";
    static final String BUSY = "BUSY";

    /** DEBUGGING_OFF's answers. */
    static final String OFF_NOW = "OFF NOW";
    static final String OFF_AFTER_CALL = "OFF AFTER CALL";
    static final String OFF_CANCELLED = "OFF CANCELLED";
    static final String OFF_TOO_LATE = "OFF TOO LATE";

    /** SET_ENABLED: the mode in force after it. */
    static String mode(int mode) {
        return String.valueOf(mode);
    }

    /** COMMAND_KEEP_PAIRED's answer: whether the timeout reads as asked. */
    static String pairing(boolean ok) {
        return "PAIRING " + (ok ? "ok" : "failed");
    }

    /** COMMAND_WIRELESS_OFF's answers (WirelessOff.off). */
    static final String WIRELESS_SWITCHED_OFF = "WIRELESS off";
    static final String WIRELESS_ALREADY_OFF = "WIRELESS already-off";
    static final String WIRELESS_USB_OFF = "WIRELESS usb-off";
    static final String WIRELESS_REFUSED = "WIRELESS refused";

    /** COMMAND_SET_QUALITY's answer: the rate the next recording starts with. */
    static String quality(int bps) {
        return "QUALITY " + bps;
    }

    /** The answer to COMMAND_WATCH. Times are wall-clock millis, 0 for never. */
    static String watch(long since, boolean watching, boolean looperOk, int mode, boolean call, int events,
            long lastEvent, int offHooks, long lastOffHook, long recording) {
        return "WATCH " + WATCH_FORMAT
                + " since=" + since
                + " watching=" + (watching ? 1 : 0)
                + " looper=" + (looperOk ? "ok" : "stuck")
                + " mode=" + mode
                + " call=" + (call ? 1 : 0)
                + " events=" + events
                + " lastevent=" + lastEvent
                + " offhooks=" + offHooks
                + " lastoffhook=" + lastOffHook
                + " recording=" + recording;
    }

    /** DELETE: gone, or not. */
    static String deleted(boolean ok) {
        return ok ? "OK" : "NO";
    }

    /** One reply line, sent at once. */
    static void reply(OutputStream out, String line) throws IOException {
        out.write((line + "\n").getBytes(StandardCharsets.UTF_8));
        out.flush();
    }

    /** A length-prefixed UTF-8 name: two big-endian bytes, then that many bytes. */
    static String readName(InputStream stream) throws IOException {
        DataInputStream in = new DataInputStream(stream);
        int len = in.readUnsignedShort();
        if (len > 512) {
            throw new IOException("implausible name length " + len);
        }
        byte[] b = new byte[len];
        in.readFully(b);
        return new String(b, StandardCharsets.UTF_8);
    }
}
