package expo.modules.dsarecorder.shell;

import com.genymobile.scrcpy.AsyncProcessor;
import com.genymobile.scrcpy.audio.AudioCapture;
import com.genymobile.scrcpy.audio.AudioCodec;
import com.genymobile.scrcpy.audio.AudioConfig;
import com.genymobile.scrcpy.audio.AudioEncoder;
import com.genymobile.scrcpy.audio.AudioSource;
import com.genymobile.scrcpy.device.Streamer;
import com.genymobile.scrcpy.util.Ln;

import android.os.SystemClock;

import java.io.File;
import java.io.FileOutputStream;
import java.util.concurrent.atomic.AtomicReference;

/**
 * One call's recording, written straight to a file by the daemon.
 *
 * This is the same capture and encoder the app used to drive over the
 * socket, pointed at a FileDescriptor instead. The framed format the
 * Streamer writes is exactly what the app's reader already understands, so
 * the file IS the stream, just complete and at rest - the app muxes it to
 * .ogg later, offline, with no chance of losing the tail to a stall.
 *
 * PATCHED (DSA R1, PATCHES.md #8): phone calls only. The messenger capture,
 * the answering machine's taps, the wakes to the app and the audio-scene
 * reports are not ported (PLAN D5, D12).
 */
final class RecordingSession {

    /**
     * Both directions of the call. This is the whole point of the project, and
     * whether it actually carries the far end is a property of the device's
     * audio HAL rather than of this code. The app's self-test checks it.
     */
    static final AudioSource AUDIO_SOURCE = AudioSource.VOICE_CALL;

    /** Opus at 48 kHz stereo, at the rate the app's Quality setting gives
     *  (Quality). */
    static final AudioCodec AUDIO_CODEC = AudioCodec.OPUS;

    /** Send the codec id, and per-packet pts and length. The app needs the pts
     *  to feed MediaMuxer. */
    static final boolean SEND_CODEC_META = true;
    static final boolean SEND_FRAME_META = true;

    /** A phone call's capture: VOICE_CALL at once, in the call's [form],
     *  switched to the messenger capture while the call plays through the
     *  mixer (PhoneCapture); with [from], where the call stood, one made
     *  anew for the same call (CallPath). */
    private static PhoneCapture phoneCapture(CallReport report, @Nullable CallPath from,
                                             AtomicReference<CallForm> form) {
        return new PhoneCapture(new PhoneCapture.Call() {
            @Override
            public AudioCapture voice() {
                return new CallCapture(form, report);
            }

            @Override
            public @Nullable AudioCapture mixer(boolean withMic) {
                // No Wi-Fi Calling mixer path in R1 (PLAN D12; PATCHES.md #8).
                return null;
            }

            @Override
            public @Nullable Boolean phoneCallInTelecom() {
                return Platform.phoneCallInTelecom();
            }

            @Override
            public boolean appInCall() {
                // No messenger calls here (PLAN D12).
                return false;
            }

            @Override
            public void lookAround() {
                // Upstream's audio-scene dump for its report is not ported (PATCHES.md #8).
            }
        }, Platform.callAudio, report, from);
    }
    final String name;
    final boolean incoming;
    /** When it started on the wall clock: the file's name, and the app's. */
    final long startedAt;
    /** When it started on SystemClock.elapsedRealtime, for its age: a wall
     *  clock set back or forward in a call (NITZ, NTP, by hand) would make
     *  a minutes-old recording look new, or a new one old. Read with
     *  startedAt. */
    final long startedElapsed;
    private final File file;
    private final FileOutputStream out;
    private final AsyncProcessor recorder;
    /** What Copy a report says about this call (CallReport). */
    final CallReport report;
    /** Where the recording stopped before stop() asked: its encoder's early
     *  end, or a stall it was never back from (Ending, RecordingLoss). */
    private final Ending ending;
    /** How much of the call the recording missed at its end, in ms - from
     *  the encoder's early end, or a stall's last read delivered, to stop() -
     *  or -1: set by stop(), and put in the file's name (Calls,
     *  Checks.earlyRecfile). */
    volatile long missedMs = -1;

    /**
     * The encoder's end, early or asked for. It ends early when the codec or
     * the file fails - a capture that fails more often than it may be made
     * anew is tried again slowly instead (RestartPolicy), a stall the
     * recording may never come back from (RecordingLoss); either way the call
     * goes on unrecorded. The app could
     * tell that only from Telecom's end of a phone call, so a messenger call,
     * or one recorded with call tracking off, was never told its recording
     * stopped early (review, 2026-11-18): the name carries it now.
     */
    static final class Ending {
        private final Runnable early;
        private volatile boolean stopping;
        /** The encoder ended, whichever way: nothing more is read. */
        private volatile boolean ended;
        /** The stall watch and its thread, ended with the recording. */
        volatile @Nullable Thread watching;
        volatile @Nullable StallWatch stalls;
        /** What the recording misses to its end: an early end of the
         *  encoder's, or a stall never back from (RecordingLoss). */
        final RecordingLoss loss = new RecordingLoss();

        /** [early]: told as it ends before it is stopped. */
        Ending(Runnable early) {
            this.early = early;
        }

        void terminated() {
            // Under the watch's lock, as stop() sets stopping: no look is
            // half way past its check as it ends, to say a stop or back after
            // the end's for-good stop (review round 12).
            StallWatch watch = stalls;
            if (watch != null) {
                synchronized (watch) {
                    ended = true;
                }
            } else {
                ended = true;
            }
            if (!stopping) {
                loss.endedEarly(SystemClock.elapsedRealtime());
                early.run();
            }
        }
    }

    /** The last call's report (CallReport), for the app's 'C' command. */
    static volatile @Nullable CallReport lastReport;

    private RecordingSession(String name, boolean incoming, long startedAt, long startedElapsed,
                             File file, FileOutputStream out, AsyncProcessor recorder, CallReport report,
                             Ending ending) {
        this.name = name;
        this.incoming = incoming;
        this.startedAt = startedAt;
        this.startedElapsed = startedElapsed;
        this.file = file;
        this.out = out;
        this.recorder = recorder;
        this.report = report;
        this.ending = ending;
    }

    static RecordingSession start(boolean incoming, boolean joined) throws Exception {
        // in/out is baked into the name so an orphan collected after a
        // reboot - when the daemon no longer remembers the call - still
        // knows which it was (Checks.recfileTag).
        long startedAt = System.currentTimeMillis();
        long startedElapsed = SystemClock.elapsedRealtime();
        String name = Paths.REC_PREFIX + startedAt + Checks.recfileTag(incoming, null, null, joined) + Paths.REC_SUFFIX;
        // Every call through the level tap, for its report's levels. It looks
        // at what is recorded, never changes it.
        // Read once: a change while this call records is the next one's.
        int bitRate = Quality.bitRate;
        // One for all of the call's captures: mono refused once is stereo
        // for the rest of the call (CallCapture).
        CallForm asked = CallForm.current;
        AtomicReference<CallForm> form = new AtomicReference<>(asked);
        CallReport report = new CallReport(Checks.callInWords(incoming, null, null, false),
                Quality.words(bitRate), SystemClock::elapsedRealtime);
        // The recording stopped mid-call, or back: logged, and held for the
        // file's name (RecordingLoss). The app is not told (PLAN D5): it reads
        // the name when it collects.
        Ending[] ends = new Ending[1];
        Restarting.Told told = new Restarting.Told() {
            @Override
            public void stopped(boolean forGood, long sinceMs) {
                if (!forGood && ends[0] != null) {
                    ends[0].loss.stalled(sinceMs >= 0 ? sinceMs : startedElapsed);
                }
                // Whole, as the release check waits for them (LogLinesTest).
                Ln.w(forGood ? "recording: ended mid-call"
                        : "recording: stopped mid-call");
            }

            @Override
            public void delivered(long atMs) {
                if (ends[0] != null) {
                    ends[0].loss.delivered(atMs);
                }
            }

            @Override
            public void back() {
                if (ends[0] != null) {
                    ends[0].loss.back();
                }
                Ln.i("recording: back mid-call");
            }
        };
        AudioCapture first = phoneCapture(report, null, form);
        // Made anew if a read fails, a few times a minute (RestartPolicy), where
        // the failed one left the call (CallPath).
        Restarting inner = new Restarting(first,
                failed -> phoneCapture(report, failed instanceof PhoneCapture ? ((PhoneCapture) failed).path() : null,
                        form),
                report, told);
        AudioCapture capture = new LevelTap(inner, (pcm, frames, atMs) ->
                report.chunk(pcm, frames, AudioConfig.CHANNELS));
        File file = new File(Paths.REC_DIR, name);
        FileOutputStream out = new FileOutputStream(file);
        Ending ending = new Ending(() -> told.stopped(true, SystemClock.elapsedRealtime()));
        ends[0] = ending;
        // Until the encoder has it, the file is this method's to close: a
        // start that failed here - a thread the phone cannot make - left its
        // descriptor to the garbage collector, if that ever came (the file
        // stays, empty, as before).
        AsyncProcessor recorder = Closing.orClose(out, () -> {
            // Fails fast and loudly on a device whose HAL will not give us this
            // source, rather than writing a silent or one-sided file.
            capture.checkCompatibility();
            Streamer streamer = new Streamer(out.getFD(), AUDIO_CODEC, SEND_CODEC_META, SEND_FRAME_META);
            AsyncProcessor encoder = new AudioEncoder(capture, streamer, bitRate, null, null);
            encoder.start(fatalError -> {
                if (fatalError) {
                    Ln.e("recording: encoder terminated with an error");
                }
                ending.terminated();
            });
            return encoder;
        });
        // A stall no read fails in - a read that only blocks - said as any
        // stop (StallWatch), looked at each second until the recording ends.
        StallWatch stalls = new StallWatch(inner::lastDeliveredAt, inner::slow,
                () -> ending.stopping || ending.ended,
                SystemClock::elapsedRealtime, new StallWatch.Saying() {
                    @Override
                    public void stopped(long sinceMs) {
                        report.note("nothing reached the recording for " + StallWatch.STALL_MS / 1000
                                + " s, no read failing: stopped there");
                        told.stopped(false, sinceMs);
                    }

                    @Override
                    public void back() {
                        report.note("a read reached the recording again: it went on from there");
                        told.back();
                    }

                    @Override
                    public void lastRead(long atMs) {
                        told.delivered(atMs);
                    }
                });
        Thread watching = new Thread(() -> {
            try {
                while (!ending.stopping && !ending.ended) {
                    Thread.sleep(1_000L);
                    stalls.look();
                }
            } catch (InterruptedException ignored) {
                // The recording stopped.
            }
        }, "dsa-rec-stall-watch");
        watching.setDaemon(true);
        watching.start();
        ending.watching = watching;
        ending.stalls = stalls;
        Ln.i("recording: started at " + Quality.words(bitRate) + ", the call capture in " + asked.wire
                + " -> " + name);
        lastReport = report;
        return new RecordingSession(name, incoming, startedAt, startedElapsed, file, out, recorder, report,
                ending);
    }

    void stop() {
        long stoppedAt = SystemClock.elapsedRealtime();
        StallWatch stalls = ending.stalls;
        if (stalls != null) {
            // Under the watch's own lock: no look is half way past its check
            // of the stop as it is set - a stop said after a stop that leaves
            // the call going (an Ask first takeover) put "Trying again" on a
            // call whose prompt was up (review round 11). And a stall whose
            // reads came back is no loss to the end.
            synchronized (stalls) {
                ending.stopping = true;
            }
            stalls.closeOut();
        } else {
            ending.stopping = true;
        }
        Thread watching = ending.watching;
        if (watching != null) {
            watching.interrupt();
        }
        try {
            recorder.stop();
            recorder.join();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Throwable t) {
            Ln.w("recording: error while stopping the encoder: " + t.getMessage());
        }
        Shell.closeQuietly(out);
        long early = ending.loss.since();
        if (early >= 0) {
            missedMs = Math.max(0, stoppedAt - early);
            report.note("the recording had stopped " + missedMs + " ms before it was stopped (ended, or nothing reached it)");
        }
        Ln.i("recording: stopped -> " + name + " (" + file.length() + " bytes)"
                + (early >= 0 ? "; it had stopped " + missedMs + " ms before" : ""));
        report.ended();
    }
}
