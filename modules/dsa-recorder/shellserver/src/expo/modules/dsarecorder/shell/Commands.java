package expo.modules.dsarecorder.shell;

import com.genymobile.scrcpy.AsyncProcessor;
import com.genymobile.scrcpy.FakeContext;
import com.genymobile.scrcpy.audio.AudioCapture;
import com.genymobile.scrcpy.audio.AudioCodec;
import com.genymobile.scrcpy.audio.AudioEncoder;
import com.genymobile.scrcpy.device.Streamer;
import com.genymobile.scrcpy.util.Ln;

import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.telecom.TelecomManager;
import android.telephony.TelephonyManager;

import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * The commands the app sends once the handshake has proved it, and the
 * reply to each (see LoopbackServer for the connection itself).
 */
final class Commands {

    private Commands() {
    }

    /** How long the main looper gets to run a posted no-op before it counts as stuck. */
    private static final long LOOPER_CHECK_MS = 1000L;

    static void run(Socket client) throws Exception {
        int command = client.getInputStream().read();
        if (command == Wire.COMMAND_PING) {
            pong(client);
            return;
        }
        if (command == Wire.COMMAND_QUIT) {
            boolean busy;
            synchronized (Calls.LOCK) {
                // The app asks this to replace an older build, and will ask
                // again; the call is worth more than a prompt update.
                busy = Calls.busyLocked();
            }
            if (busy) {
                Wire.reply(client.getOutputStream(), Wire.BUSY);
                Ln.w("session: quit requested during a call or a fetch, refused");
                return;
            }
            Wire.reply(client.getOutputStream(), Wire.BYE);
            Ln.i("session: quit requested, exiting");
            // Flushed and acknowledged first, so the app learns it worked
            // rather than seeing a dropped connection and having to guess.
            System.exit(0);
        }
        if (command == Wire.COMMAND_DEBUGGING_OFF) {
            int go = client.getInputStream().read();
            if (go != 0 && go != 1) {
                // Only an explicit 1 switches debugging off: a byte that
                // never came reads as -1, and must not count as a go.
                LoopbackServer.refuse(client, "debugging off without a 0 or 1 (" + go + ")");
                return;
            }
            String reply;
            synchronized (Calls.LOCK) {
                if (go == 0 && DebuggingOff.switchingOff) {
                    reply = Wire.OFF_TOO_LATE;
                } else if (go == 0) {
                    DebuggingOff.goingOff = false;
                    reply = Wire.OFF_CANCELLED;
                } else {
                    DebuggingOff.goingOff = true;
                    reply = Calls.busyLocked() ? Wire.OFF_AFTER_CALL : Wire.OFF_NOW;
                }
            }
            Wire.reply(client.getOutputStream(), reply);
            Ln.i("session: debugging off - " + reply);
            if (go == 1) {
                DebuggingOff.goOffWhenFree();
            }
            return;
        }
        if (command == Wire.COMMAND_RECORD) {
            // Live capture straight to the socket. Calls do not use this - the
            // daemon writes them to a file (see Calls.beginRecording) - but the
            // readiness test (REQUIREMENTS R-15) records a short clip this way to
            // prove the HAL will hand over voice-call audio at all.
            // Never beside a call's recording: on a OnePlus 12 a second voice
            // capture open beside one made the recording lose its owner's
            // side, with no error anywhere (CallVault, A/B on real calls,
            // 2026-08-23). Nor while a phone call is up unrecorded: Ask
            // first's Record, tapped during the test, would start the call's
            // capture beside it. Hung up on, the app reads nothing and says
            // a call keeps the capture (SelfTest). And a call that begins
            // while it runs ends it, its capture released, before the call's
            // own opens (SideCapture, Calls.beginRecording, 1.13.1): the app,
            // its stream cut short, says the same.
            SideCapture side = new SideCapture("the self-test's capture");
            if (!Calls.claimSideCapture(side)) {
                Ln.i("session: live capture refused: a call is being recorded or is up");
                return;
            }
            ParcelFileDescriptor pfd = null;
            AsyncProcessor recorder = null;
            try {
                // In the form phone calls are recorded in, as "the same path a
                // call takes" says (README, the Self-test).
                AudioCodec codec = RecordingSession.AUDIO_CODEC;
                CallForm form = CallForm.current;
                Ln.i("session: live capture, source=" + RecordingSession.AUDIO_SOURCE + " in " + form.wire
                        + " codec=" + codec);
                AudioCapture capture = new CallCapture(new java.util.concurrent.atomic.AtomicReference<>(form), null);
                capture.checkCompatibility();
                pfd = ParcelFileDescriptor.fromSocket(client);
                if (side.ended()) {
                    return;
                }
                Streamer streamer = new Streamer(pfd.getFileDescriptor(), codec, RecordingSession.SEND_CODEC_META, RecordingSession.SEND_FRAME_META);
                recorder = new AudioEncoder(capture, streamer, Quality.bitRate, null, null);
                CountDownLatch finished = new CountDownLatch(1);
                recorder.start(fatalError -> finished.countDown());
                side.stopWith(recorder::stop);
                finished.await();
            } finally {
                // The encoder ended - interrupted or not - and with it its
                // capture released, before the side says so: a call's
                // recording waits on that.
                if (recorder != null) {
                    stopAndJoin(recorder);
                }
                side.released();
                Calls.releaseSideCapture(side);
                if (pfd != null) {
                    Shell.closeQuietly(pfd);
                }
            }
            return;
        }
        if (command == Wire.COMMAND_LIST) {
            // Every recording still on disk, newest-relevant or not, one name per
            // line. The app fetches these on startup to collect anything a crash
            // or a reboot left behind before it could be saved.
            File dir = new File(Paths.REC_DIR);
            java.util.List<String> names = new java.util.ArrayList<>();
            boolean listed;
            // Under the lock a recording starts under: its file is created
            // before it is the active one, and in between it looked finished.
            synchronized (Calls.LOCK) {
                File[] files = dir.listFiles((d, n) -> n.startsWith(Paths.REC_PREFIX) && n.endsWith(Paths.REC_SUFFIX));
                listed = files != null;
                if (files != null) {
                    // Skip the one being written right now: it is not finished.
                    String activeName = Calls.activeName();
                    for (File f : files) {
                        if (!f.getName().equals(activeName)) {
                            names.add(f.getName());
                        }
                    }
                }
            }
            OutputStream os = client.getOutputStream();
            int count = 0;
            for (String name : names) {
                os.write((name + "\n").getBytes(StandardCharsets.UTF_8));
                count++;
            }
            // The end, and how many were sent: a reply cut off - this
            // process ended mid-way - or a folder that could not be listed,
            // which sends none, is then no "nothing pending" (review round 10).
            if (listed) {
                os.write((Checks.listEnd(count) + "\n").getBytes(StandardCharsets.UTF_8));
            }
            os.flush();
            Ln.i("session: listed " + count + " pending recording(s)");
            return;
        }
        if (command == Wire.COMMAND_SET_ENABLED) {
            int value = client.getInputStream().read();
            if (CallDecisions.isMode(value)) {
                Calls.recordingMode = value;
                Ln.i("session: recording mode = " + Calls.recordingMode);
            } else {
                // Not a mode. Keep the one in force rather than guess - and
                // never guess AUTOMATIC, which is what this used to do.
                Ln.w("session: ignoring unusable recording mode " + value + ", still " + Calls.recordingMode);
            }
            Wire.reply(client.getOutputStream(), Wire.mode(Calls.recordingMode));
            return;
        }
        if (command == Wire.COMMAND_KEEP_PAIRED) {
            int value = client.getInputStream().read();
            boolean ok = value == 1 ? PairingTimeout.keep() : value == 0 && PairingTimeout.giveBack();
            Wire.reply(client.getOutputStream(), Wire.pairing(ok));
            return;
        }
        if (command == Wire.COMMAND_WIRELESS_OFF) {
            String answer = WirelessOff.off(new WirelessOff.Globals() {
                @Override
                public @Nullable String read(String name) {
                    return Shield.readGlobal(name);
                }

                @Override
                public boolean put(String name, String value) {
                    return Shield.putGlobal(name, value);
                }
            });
            Ln.i("session: Wireless debugging off after a start - " + answer);
            Wire.reply(client.getOutputStream(), answer);
            return;
        }
        if (command == Wire.COMMAND_SET_QUALITY) {
            Quality.bitRate = Quality.from(Wire.readName(client.getInputStream()), Quality.bitRate);
            Ln.i("recording: quality " + Quality.words(Quality.bitRate) + " from the app");
            Wire.reply(client.getOutputStream(), Wire.quality(Quality.bitRate));
            return;
        }
        if (command == Wire.COMMAND_WATCH) {
            Wire.reply(client.getOutputStream(), watchReport());
            return;
        }
        if (command == Wire.COMMAND_REPORT) {
            CallReport last = RecordingSession.lastReport;
            Wire.reply(client.getOutputStream(), last == null ? "no call recorded yet" : last.text());
            return;
        }
        if (command == Wire.COMMAND_FETCH) {
            // Counted from the moment it is asked, not once the file is
            // found: a QUIT answered BUSY only while a fetch is counted, and
            // one arriving while this read the name or looked at the file
            // ended the recorder mid-fetch (review, 2026-11-18).
            Calls.fetches.incrementAndGet();
            try {
                fetch(client);
            } finally {
                Calls.fetches.decrementAndGet();
            }
            return;
        }
        if (command == Wire.COMMAND_DELETE) {
            String name = Wire.readName(client.getInputStream());
            File file = Paths.recFileFor(name);
            boolean ok = !name.equals(Calls.activeName()) && file != null && file.delete();
            Ln.i("session: delete " + name + " -> " + ok);
            Wire.reply(client.getOutputStream(), Wire.deleted(ok));
            return;
        }
        Ln.w("session: unknown command " + command + ", closing");
    }

    /** FETCH: the finished recording a name asks for, length first, or GONE
     *  (counted in Calls.fetches by the caller, for QUIT's BUSY). */
    private static void fetch(Socket client) throws IOException {
        String name = Wire.readName(client.getInputStream());
        File file = Paths.recFileFor(name);
        if (name.equals(Calls.activeName())) {
            // Still being written: not to be collected - nor, by a
            // collector that then finds it empty, deleted. Its hang-up
            // brings it.
            Ln.w("session: fetch of the recording in progress, answering gone");
            client.getOutputStream().write(Wire.GONE.getBytes(StandardCharsets.US_ASCII));
            client.getOutputStream().flush();
            return;
        }
        if (file == null || !file.isFile()) {
            // Say so, in the slot the codec id would take. The app tells
            // "collected by another path already" from "the file was
            // empty" by it, and only the second is news for the user.
            Ln.w("session: fetch of unknown file '" + name + "', answering gone");
            client.getOutputStream().write(Wire.GONE.getBytes(StandardCharsets.US_ASCII));
            client.getOutputStream().flush();
            return;
        }
        long length = file.length();
        Ln.i("session: fetching " + name + " (" + length + " bytes)");
        try (FileInputStream in = new FileInputStream(file)) {
            OutputStream os = client.getOutputStream();
            // Its length first (Wire.fetchLength). The file is finished - not
            // the one being written (above) - so it no longer grows.
            os.write(Wire.fetchLength(length));
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) {
                os.write(buf, 0, n);
            }
            os.flush();
        }
    }

    /** [processor] stopped and its threads ended, an interrupt meanwhile
     *  kept for the caller rather than leaving them running. */
    private static void stopAndJoin(AsyncProcessor processor) {
        processor.stop();
        boolean interrupted = false;
        while (true) {
            try {
                processor.join();
                break;
            } catch (InterruptedException e) {
                interrupted = true;
            }
        }
        if (interrupted) {
            Thread.currentThread().interrupt();
        }
    }

    static void pong(Socket client) throws IOException {
        LoopbackServer.pings.incrementAndGet();
        Wire.reply(client.getOutputStream(), Wire.pong(Main.BUILD));
    }

    /** The answer to Wire.COMMAND_WATCH. Times are wall-clock millis, 0 for never. */
    private static String watchReport() {
        RecordingSession rec = Calls.activeRecording;
        return Wire.watch(Main.STARTED_AT, CallWatch.watching, looperResponds(), Calls.recordingMode,
                Calls.callActive, CallWatch.callEvents.get(), CallWatch.lastCallEventAt, CallWatch.offHooks.get(),
                CallWatch.lastOffHookAt, rec == null ? 0 : rec.startedAt);
    }

    /**
     * Whether the main looper still runs what is posted to it. Call events and
     * the end-of-call handling all run there, so a looper that does not is a
     * daemon that has stopped handling calls, however well it answers pings -
     * those are served on other threads.
     */
    private static boolean looperResponds() {
        CountDownLatch ran = new CountDownLatch(1);
        new Handler(Looper.getMainLooper()).post(ran::countDown);
        try {
            return ran.await(LOOPER_CHECK_MS, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

}
