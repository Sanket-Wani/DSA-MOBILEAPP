package expo.modules.dsarecorder

/**
 * Every identifier shared with the on-phone recorder, defined ONCE on the app side (REQUIREMENTS N-02).
 * The recorder's side is `shellserver/.../Constants.java`; `shellserver/tests/fixtures/constants.txt` is
 * the single list both are tested against, so a change to one without the other fails a test.
 *
 * The package name is never written here: it comes from `context.packageName`, because DSA has three
 * package ids (development, staging, production).
 */
internal object RecorderConstants {
  /** Loopback port the recorder listens on. Not the upstream project's 28472, so the two never collide on one phone. */
  const val PORT = 28483

  /** Protocol version the recorder answers PONG with. A different number means "replace the recorder". */
  const val PROTOCOL_VERSION = 2

  const val DAEMON_LABEL = "dsa-rec-daemon"
  const val CLIENT_LABEL = "dsa-rec-client"

  /** Prefix of the recorder's files in /data/local/tmp. */
  const val REC_PREFIX = "dsa_rec_"
  const val JAR_NAME = "dsa-rec-capture.jar"

  /** Where the app stages the jar and the recorder logs, on the phone (the recorder's `Paths`). */
  const val DEVICE_JAR_PATH = "/data/local/tmp/dsa-rec-capture.jar"
  const val LOG_PATH = "/data/local/tmp/dsa-rec-capture.out"

  /** The recorder's entry class, started with `app_process`. */
  const val MAIN_CLASS = "expo.modules.dsarecorder.shell.Main"

  const val NONCE_BYTES = 16
  const val MAC_BYTES = 32

  /** Recorder modes, as the recorder numbers them. D6: AUTOMATIC for as long as the recorder is on. */
  const val MODE_OFF = 0
  const val MODE_AUTOMATIC = 1

  /** Android 12: where the shell-side capture used here is available. */
  const val MIN_SDK = 31
}
