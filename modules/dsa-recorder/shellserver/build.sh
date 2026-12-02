#!/usr/bin/env bash
# Build the shell-side capture daemon to a classes.dex jar.
#
# Derived from the upstream project's shellserver/build.sh (see ../PROVENANCE.md) with these deviations
# (PATCHES.md #2): the JDK may be any major from 17 up (upstream insists on exactly 21 for
# F-Droid byte-for-byte reproducibility, which DSA does not need; the major used is printed and
# belongs beside the jar's SHA-256 in PROVENANCE.md), and the output path is an argument so Gradle
# can put the jar where the app bundles it.
#
# Usage: build.sh [output-jar]       (default: ./build/dsa-rec-capture.jar)
#
# ANDROID_PLATFORM is the android.jar this compiles against, not the platform a phone runs: one jar
# runs on every Android from 12 (d8 --min-api 31).
set -euo pipefail

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
[ -n "$SDK" ] || { echo "set ANDROID_HOME (or ANDROID_SDK_ROOT) to the Android SDK" >&2; exit 1; }
ANDROID_PLATFORM="${ANDROID_PLATFORM:-36}"
BUILD_TOOLS="${BUILD_TOOLS:-36.0.0}"
MIN_JDK="${DSA_REC_MIN_JDK:-17}"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && (pwd -W 2>/dev/null || pwd))"   # pwd -W: a Windows path under Git Bash, which javac needs
ANDROID_JAR="$SDK/platforms/android-$ANDROID_PLATFORM/android.jar"
if [ -x "$SDK/build-tools/$BUILD_TOOLS/d8" ]; then
    D8="$SDK/build-tools/$BUILD_TOOLS/d8"
else
    D8="$SDK/build-tools/$BUILD_TOOLS/d8.bat"   # Windows
fi
OUT="$HERE/build"
JAR="${1:-$OUT/dsa-rec-capture.jar}"

[ -f "$ANDROID_JAR" ] || { echo "missing $ANDROID_JAR (install SDK platform $ANDROID_PLATFORM)" >&2; exit 1; }
[ -e "$D8" ] || { echo "missing d8 in build-tools $BUILD_TOOLS" >&2; exit 1; }

# The javac: JAVA_HOME's, else the one on the PATH, and at least MIN_JDK.
JAVAC=""
for candidate in "${JAVA_HOME:+$JAVA_HOME/bin/javac}" "${JAVA_HOME:+$JAVA_HOME/bin/javac.exe}" "$(command -v javac || true)"; do
    [ -n "$candidate" ] && [ -x "$candidate" ] || continue
    major="$("$candidate" --version 2>/dev/null | sed -n 's/^javac \([0-9]*\).*/\1/p')"
    if [ -n "$major" ] && [ "$major" -ge "$MIN_JDK" ]; then
        JAVAC="$candidate"
        break
    fi
    echo "skipping $candidate: javac $major (need $MIN_JDK or newer)" >&2
done
[ -n "$JAVAC" ] || { echo "no javac $MIN_JDK or newer found; set JAVA_HOME" >&2; exit 1; }

rm -rf "$OUT/classes" "$OUT/gen" "$OUT/sources.txt" "$OUT/classes.txt"
mkdir -p "$OUT/classes" "$OUT/gen/com/genymobile/scrcpy" "$(dirname "$JAR")"
rm -f "$JAR"

# scrcpy's sources expect a BuildConfig, which Gradle would normally generate. util.IO is the only
# consumer: it guards one assertion with BuildConfig.DEBUG.
cat > "$OUT/gen/com/genymobile/scrcpy/BuildConfig.java" <<'EOF'
package com.genymobile.scrcpy;

public final class BuildConfig {
    public static final boolean DEBUG = false;

    private BuildConfig() {
        // not instantiable
    }
}
EOF

find "$HERE/src" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
echo "compiling $(wc -l < "$OUT/sources.txt" | tr -d ' ') files against android-$ANDROID_PLATFORM"

# -nowarn because the fork deliberately calls deprecated and hidden APIs; that is the technique.
echo "javac: $JAVAC ($("$JAVAC" --version))"
"$JAVAC" --release 17 -nowarn -cp "$ANDROID_JAR" -d "$OUT/classes" "@$OUT/sources.txt"

# d8 writes the jar itself when --output names one: it stamps the classes.dex entry with the epoch,
# so the same classes give the same bytes every time.
echo "dexing with build-tools $BUILD_TOOLS"
find "$OUT/classes" -name '*.class' > "$OUT/classes.txt"
"$D8" --lib "$ANDROID_JAR" --min-api 31 --output "$JAR" @"$OUT/classes.txt"

if command -v sha256sum >/dev/null 2>&1; then SUM="$(sha256sum "$JAR" | cut -d' ' -f1)"; else SUM="$(shasum -a 256 "$JAR" | cut -d' ' -f1)"; fi
echo "built $JAR ($(wc -c < "$JAR" | tr -d ' ') bytes, sha256 $SUM)"
