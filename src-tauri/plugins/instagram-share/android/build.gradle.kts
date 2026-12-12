plugins {
    id("com.android.library")
}

android {
    namespace = "com.shelly.instagramshare"
    compileSdk = 36
    defaultConfig { minSdk = 24 }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
}

dependencies {
    implementation(project(":tauri-android"))
    // FileProvider. tauri-android declares androidx.core as "implementation", so
    // it is not on this module's compile classpath; ask for it explicitly (same
    // version as tauri-android to keep the merged runtime classpath unchanged).
    implementation("androidx.core:core-ktx:1.7.0")
    testImplementation("junit:junit:4.13.2")
}
