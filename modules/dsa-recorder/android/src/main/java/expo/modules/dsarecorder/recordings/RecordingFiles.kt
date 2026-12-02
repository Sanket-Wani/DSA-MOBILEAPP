package expo.modules.dsarecorder.recordings

import android.content.Context
import android.content.Intent
import androidx.core.content.FileProvider
import java.io.File

/** The saved recordings as the app shows them: listed, played, shared, deleted. Android-only glue; names are checked first. */
internal object RecordingFiles {
    const val MIME = "audio/ogg"

    /** Newest first. Only files whose name is a recording's: nothing else in the folder is touched or shown. */
    fun list(context: Context): List<Map<String, Any?>> =
        (Collecting.folder(context).listFiles() ?: emptyArray()).mapNotNull { file ->
            val saved = RecordingNames.parseSaved(file.name) ?: return@mapNotNull null
            // Only a Telecalling call (it carries its lead) is shown; nothing else is ever listed.
            if (saved.leadId == null) return@mapNotNull null
            mapOf(
                "name" to saved.name,
                "startedAtMs" to saved.startedAtMs.toDouble(),
                "incoming" to saved.incoming,
                "joined" to saved.joined,
                "leadId" to saved.leadId,
                "leadName" to saved.leadName,
                "sizeBytes" to file.length().toDouble(),
                "durationSec" to OggDuration.seconds(file),
                // Where the upload reads the file from, and whether the server already has it.
                "uri" to android.net.Uri.fromFile(file).toString(),
                "uploaded" to Collecting.isUploaded(context, saved.name),
            )
        }.sortedByDescending { it["startedAtMs"] as Double }

    /** The server now has this recording: remembered so it is not sent again. Only names this app made are accepted. */
    fun markUploaded(context: Context, name: String): Boolean {
        if (fileFor(context, name) == null) return false
        Collecting.markUploaded(context, name)
        return true
    }

    /** Deletes one recording the server refused as past its retention period; only names this app made are accepted. */
    fun discardExpired(context: Context, name: String): Boolean {
        val gone = fileFor(context, name)?.delete() == true
        Collecting.pruneUploaded(context)
        return gone
    }

    /** The file for a name the app made, or null for any other name (no path can be smuggled in). */
    private fun fileFor(context: Context, name: String): File? {
        if (RecordingNames.parseSaved(name) == null) return null
        return File(Collecting.folder(context), name).takeIf { it.isFile }
    }

    /** Opens the recording in the phone's own player, or in whichever audio app the person picks. */
    fun open(context: Context, name: String): Boolean =
        fileFor(context, name)?.let { launch(context, it, Intent.ACTION_VIEW) } == true

    /** Opens the share sheet for the recording. */
    fun share(context: Context, name: String): Boolean =
        fileFor(context, name)?.let { launch(context, it, Intent.ACTION_SEND) } == true

    private val DOWNLOADED_NAME = Regex("^[A-Za-z0-9-]{1,80}\\.ogg$")

    /** Plays a recording the app has fetched from the server (by file name only; no path is accepted). */
    fun openDownloaded(context: Context, fileName: String): Boolean {
        if (!DOWNLOADED_NAME.matches(fileName)) return false
        val file = File(File(context.cacheDir, Collecting.DOWNLOADS), fileName).takeIf { it.isFile } ?: return false
        return launch(context, file, Intent.ACTION_VIEW)
    }

    private fun launch(context: Context, file: File, action: String): Boolean {
        val uri = FileProvider.getUriForFile(context, context.packageName + ".dsarecorder.fileprovider", file)
        val intent = Intent(action).apply {
            if (action == Intent.ACTION_VIEW) setDataAndType(uri, MIME) else {
                type = MIME
                putExtra(Intent.EXTRA_STREAM, uri)
            }
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        val chooser = Intent.createChooser(intent, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return runCatching { context.startActivity(chooser) }.isSuccess
    }
}
