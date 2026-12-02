package expo.modules.dsarecorder.recorder

import java.io.File

/**
 * The shared protocol fixtures (`shellserver/tests/fixtures`), read from where they live: the one copy
 * both the recorder's Java tests and these Kotlin tests are held to (PLAN D9). A Gradle unit test runs
 * with the module's `android/` folder as its working directory.
 */
internal object Fixtures {
    private val dir = File("../shellserver/tests/fixtures")

    fun text(name: String): String {
        val file = File(dir, name)
        check(file.isFile) { "fixture not found: ${file.absolutePath}" }
        return file.readText()
    }
}
