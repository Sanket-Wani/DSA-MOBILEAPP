// Unit tests for the shell-side daemon - the parts of it that are plain Java.
//
// Derived from the upstream project's shellserver/tests/build.gradle.kts (see ../../PROVENANCE.md).
// The daemon is built by ../build.sh; nothing here goes into it or into the APK. This build compiles
// only the daemon classes listed below - the ones that use nothing of Android - straight from
// ../src, so the code under test is the code that ships.
//
// Not ported (PATCHES.md): Error Prone / NullAway analysis, JaCoCo and PIT mutation reports.
plugins {
    java
}

sourceSets {
    main {
        java {
            setSrcDirs(listOf("../src"))
            include("expo/modules/dsarecorder/shell/CallDecisions.java")
            include("expo/modules/dsarecorder/shell/CallForm.java")
            include("expo/modules/dsarecorder/shell/CallPath.java")
            include("expo/modules/dsarecorder/shell/CallReport.java")
            include("expo/modules/dsarecorder/shell/CallStates.java")
            include("expo/modules/dsarecorder/shell/Checks.java")
            include("expo/modules/dsarecorder/shell/Closing.java")
            include("expo/modules/dsarecorder/shell/Handshake.java")
            include("expo/modules/dsarecorder/shell/Pcm.java")
            include("expo/modules/dsarecorder/shell/Quality.java")
            include("expo/modules/dsarecorder/shell/RecordingLoss.java")
            include("expo/modules/dsarecorder/shell/RestartLoop.java")
            include("expo/modules/dsarecorder/shell/RestartPolicy.java")
            include("expo/modules/dsarecorder/shell/SideCapture.java")
            include("expo/modules/dsarecorder/shell/StallWatch.java")
            include("expo/modules/dsarecorder/shell/Wire.java")
            include("expo/modules/dsarecorder/shell/WirelessOff.java")
            // The daemon's own @Nullable, which these classes use.
            include("expo/modules/dsarecorder/shell/Nullable.java")
            // scrcpy's chunk stamps (ChunkStampsTest).
            include("com/genymobile/scrcpy/audio/ChunkStamps.java")
        }
    }
    test {
        java { setSrcDirs(listOf("src")) }
        // The shared protocol fixtures and the records real phones printed.
        resources { setSrcDirs(listOf("fixtures")) }
    }
}

tasks.withType<JavaCompile>().configureEach {
    options.release.set(17)
}

repositories {
    mavenCentral()
}

dependencies {
    testImplementation("junit:junit:4.13.2")
}

tasks.test {
    testLogging {
        events("failed")
        exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
    }
}
