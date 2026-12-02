package expo.modules.dsarecorder.recordings

import androidx.core.content.FileProvider

/**
 * Hands one recording to a player or the share sheet through a temporary content address (RecordingFiles).
 * A subclass of its own, so it never clashes with another library's FileProvider in the merged manifest.
 */
class DsaRecorderFileProvider : FileProvider()
