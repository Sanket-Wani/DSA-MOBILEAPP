package expo.modules.dsarecorder

import kotlin.coroutines.cancellation.CancellationException

/**
 * A [Result] built by `runCatching` around suspending work catches the coroutine's cancellation too;
 * this throws it on, so a cancelled caller is cancelled, not told of a failure. The one copy
 * (upstream's `Cancellation.kt`).
 */
internal fun <T> Result<T>.rethrowingCancellation(): Result<T> = onFailure { if (it is CancellationException) throw it }
