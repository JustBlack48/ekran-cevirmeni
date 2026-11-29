plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.ceviri.ekran"
    compileSdk = 34
    defaultConfig {
        applicationId = "com.ceviri.ekran"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }
    buildTypes { release { isMinifyEnabled = false } }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    // Çince yazı tanıma (telefonda, internetsiz)
    implementation("com.google.mlkit:text-recognition-chinese:16.0.1")
    // Çince -> Türkçe çeviri (paket ilk seferde indirilir, sonra internetsiz)
    implementation("com.google.mlkit:translate:17.0.3")
}
