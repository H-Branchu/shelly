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
    testImplementation("junit:junit:4.13.2")
}
