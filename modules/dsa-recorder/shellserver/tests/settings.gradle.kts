// A standalone Gradle build for the daemon's plain-Java unit tests. It has no relation to the app's
// Gradle build: run it with the app's wrapper, e.g.
//   android\gradlew.bat -p modules\dsa-recorder\shellserver\tests test
rootProject.name = "dsa-recorder-daemon-tests"
