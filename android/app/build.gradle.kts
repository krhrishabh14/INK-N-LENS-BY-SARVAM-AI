plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.inknlens.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.inknlens.app"
        minSdk = 29
        targetSdk = 36 // Google Play has required 36 for new apps and updates since 31 August 2026
        versionCode = 4 // raise for every upload to Google Play
        versionName = "1.3"
    }

    // The upload key never lives in this repository. See android/PLAY_STORE.md.
    val keystore = System.getenv("ANDROID_KEYSTORE_PATH")
    if (!keystore.isNullOrBlank()) {
        signingConfigs.create("upload") {
            storeFile = file(keystore)
            storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("ANDROID_KEY_ALIAS")
            keyPassword = System.getenv("ANDROID_KEY_PASSWORD")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // Without the key the release builds unsigned, and Google Play refuses it.
            signingConfig = signingConfigs.findByName("upload")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
