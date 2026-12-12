package com.shelly.instagramshare;

/** Pure helpers, kept free of Android classes so they run in plain JVM tests. */
final class Stories {
    private Stories() {}

    static final String INSTAGRAM_PACKAGE = "com.instagram.android";

    /** The only file name we ever write: never derived from user input. */
    static final String FILE_NAME = "shelly-story.png";

    /** True for a plausible, non-empty base64 payload (no data: prefix). */
    static boolean isValidPayload(String base64) {
        return base64 != null && !base64.isEmpty() && !base64.startsWith("data:");
    }
}
