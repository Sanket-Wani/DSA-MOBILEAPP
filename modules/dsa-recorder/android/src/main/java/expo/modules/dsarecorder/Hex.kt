package expo.modules.dsarecorder

/** Bytes as lower-case hex: the one copy (upstream's `Formats.hex`, taken without the rest of that file). */
internal fun hex(bytes: Iterable<Byte>): String = bytes.joinToString("") { "%02x".format(it) }

internal fun hex(bytes: ByteArray): String = hex(bytes.asIterable())
