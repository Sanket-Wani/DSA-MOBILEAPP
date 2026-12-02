package expo.modules.dsarecorder.shell;

import com.genymobile.scrcpy.FakeContext;
import com.genymobile.scrcpy.util.Ln;

import android.content.Context;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.telecom.TelecomManager;
import android.telephony.TelephonyCallback;
import android.telephony.TelephonyManager;

import java.util.concurrent.atomic.AtomicInteger;

/**
 * The phone's call state as this process hears it, fed to CallStates.
 *
 * PATCHED (DSA R1, PATCHES.md #7): the messenger watch and the answering
 * machine's hooks are removed (PLAN D12).
 */
final class CallWatch extends TelephonyCallback
        implements TelephonyCallback.CallStateListener {

    /**
     * Watch call state from HERE, so the app does not have to stay alive to.
     *
     * WHY THE APP CANNOT SIMPLY BE WOKEN BY A BROADCAST
     *
     * The obvious design is a manifest receiver for PHONE_STATE. On this phone
     * it does not work: Honor's iAware drops that broadcast to any app whose
     * process is not already running, measured twice, and "not already
     * running" is precisely the state a dormant app is in when a call arrives.
     * The first answer to that was a permanent foreground service in the app -
     * alive at all times so the broadcast has somewhere to land - with the
     * permanent notification Android requires for one.
     *
     * That was the heaviest tool reached for first. This process already runs
     * permanently, is invisible, and runs as shell - which holds
     * READ_PRIVILEGED_PHONE_STATE and can register for call state directly. So
     * the daemon watches the phone, and when a call starts it wakes the app's
     * recording service with `am start-foreground-service`: something shell is
     * allowed to do from anywhere, and not a broadcast, so nothing filters it.
     * (DSA does not wake the app: PLAN D5; it collects after the call.)
     *
     * THE TOKEN
     *
     * The app generates a random token and hands it to this process in its
     * environment at launch; every command over the loopback port proves it
     * knows it (Handshake). The environment of a shell-uid process is readable
     * only by shell and root. A daemon with no token watches nothing.
     */
    static void startCallWatcher(String token) {
        if (token == null || token.isEmpty()) {
            Ln.w("callwatch: no token in the environment, not watching calls");
            return;
        }
        try {
            Platform.bindTelephonyService();
            Context context = FakeContext.get();
            TelephonyManager telephony =
                    (TelephonyManager) context.getSystemService(Context.TELEPHONY_SERVICE);
            Platform.rebindTelephony(telephony, context);
            AudioManager audio = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
            Platform.rebindAudio(audio, context);
            Handler handler = new Handler(Looper.getMainLooper());
            Platform.mainHandler = handler;
            Platform.callAudio = audio;
            Platform.phone = telephony;
            TelecomManager telecomManager = (TelecomManager) context.getSystemService(Context.TELECOM_SERVICE);
            Platform.rebindTelecom(telecomManager, context);
            Platform.telecom = telecomManager;
            // Into a field, never inline: the framework only holds it weakly.
            // See callWatch.
            callWatch = new CallWatch(audio, handler);
            telephony.registerTelephonyCallback(handler::post, callWatch);
            watching = true;
            Ln.i("callwatch: watching call state as uid " + android.os.Process.myUid());
        } catch (Throwable t) {
            Ln.e("callwatch: could not register for call state", t);
        }
    }

    /**
     * THE CALL WATCH, HELD FOR THE LIFE OF THE PROCESS.
     *
     * The framework does not keep a TelephonyCallback alive. The binder stub it
     * registers refers to the callback through a WeakReference
     * (TelephonyCallback.IPhoneStateListenerStub), and once that is cleared
     * every call state change is dropped inside the stub - silently, before any
     * code here runs. This used to be registered inline with nothing else
     * referring to it, so the first garbage collection that found it unpinned
     * took it, and the daemon went deaf: answering pings, passing the
     * self-test, logging heartbeats, and never seeing another call. The
     * telephony registry still lists the listener, so nothing on the system
     * side shows it either.
     *
     * Reported as "only the first call is recorded" (Honor 90, MagicOS 9), and
     * measured on 2026-10-09. On an Android 15 emulator the daemon's first GC
     * came nine minutes after spawn, unprompted, and the next call was missed.
     * Forcing one with `kill -USR1` (ART answers it with a full GC) did the same
     * on an Honor running Android 17, with real calls. Held here, the watch
     * survived every forced GC and heard every call.
     */
    static @Nullable CallWatch callWatch;

    /**
     * WHAT THE CALL WATCH HAS HEARD, FOR THE APP'S SELF-TEST. See Wire.COMMAND_WATCH.
     *
     * A deaf watch is otherwise invisible: the daemon answers pings and the
     * self-test's live capture works, because neither involves the watch. These
     * let the app ask whether a call the phone logged ever reached it.
     */
    static volatile boolean watching;
    static final AtomicInteger callEvents = new AtomicInteger();
    static final AtomicInteger offHooks = new AtomicInteger();
    static volatile long lastCallEventAt;
    static volatile long lastOffHookAt;

    private final AudioManager audio;
    /** What the events mean - see CallStates; this class only feeds it. */
    private final CallStates states;

    boolean phoneCallUp() {
        return states.inCall();
    }

    boolean phoneCallRang() {
        return states.rang();
    }

    private final Runnable endCheck;

    CallWatch(AudioManager audio, Handler handler) {
        this.audio = audio;
        this.states = new CallStates(new CallStates.Effects() {
            @Override
            public void callStarted(boolean incoming, boolean joined) {
                Calls.onCallStart(incoming, joined);
            }

            @Override
            public void callEnded() {
                Calls.onCallEnd();
            }

            @Override
            public void scheduleEndCheck(long delayMs) {
                handler.postDelayed(endCheck, delayMs);
            }

            @Override
            public void cancelEndCheck() {
                handler.removeCallbacks(endCheck);
            }

            @Override
            public boolean audioInCall() {
                return CallWatch.this.audioInCall();
            }

            @Override
            public boolean audioNormal() {
                try {
                    return audio.getMode() == AudioManager.MODE_NORMAL;
                } catch (Throwable t) {
                    // Unread, it ends nothing: an end is never begun on a guess.
                    return false;
                }
            }

            @Override
            public @Nullable Boolean phoneCallInTelecom() {
                return Platform.phoneCallInTelecom();
            }

            @Override
            public void callGoesOn() {
                // Nothing listens at that idle here (upstream's answering machine did).
            }

            @Override
            public void log(String message) {
                Ln.i(message);
            }
        });
        this.endCheck = states::endCheck;
        // A phone call that ends into another app's call never gets its
        // idle; the audio mode changing says (CallStates.audioModeChanged).
        // AudioManager holds its listeners itself, unlike telephony.
        try {
            audio.addOnModeChangedListener(handler::post, mode -> states.audioModeChanged());
        } catch (Throwable t) {
            Ln.w("callwatch: no audio mode callback, so a phone call that ends into an app's call "
                    + "records on until that one ends: " + t);
        }
    }

    @Override
    public void onCallStateChanged(int state) {
        // Before anything else, so the self-test sees every event that
        // arrived, whatever came of it.
        callEvents.incrementAndGet();
        lastCallEventAt = System.currentTimeMillis();
        switch (state) {
            case TelephonyManager.CALL_STATE_RINGING:
                if (states.appsRinging()) {
                    break;
                }
                states.ringing();
                break;
            case TelephonyManager.CALL_STATE_OFFHOOK:
                offHooks.incrementAndGet();
                lastOffHookAt = System.currentTimeMillis();
                if (states.appsOffHook()) {
                    break;
                }
                states.offHook();
                break;
            case TelephonyManager.CALL_STATE_IDLE:
                states.idle();
                break;
            default:
                break;
        }
    }

    /**
     * Whether telecom still holds the call's audio mode. This is the
     * reliable "is a call up" signal on this device; getCallState() is not.
     * Logged at each poll so a premature or late stop can be read straight
     * from the daemon log.
     */
    private boolean audioInCall() {
        int mode;
        try {
            mode = audio.getMode();
        } catch (Throwable t) {
            Ln.w("callwatch: could not read the audio mode; treating the call as over");
            return false;
        }
        boolean up = mode == AudioManager.MODE_IN_CALL
                || mode == AudioManager.MODE_IN_COMMUNICATION;
        // Asked at an idle, at a first ring and at a change of mode: the
        // line says only what the mode is (review round 12).
        Ln.i("callwatch: audio mode=" + mode + (up ? " (in a call)" : " (no call)"));
        return up;
    }
}
