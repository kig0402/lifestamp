plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.lifestamp.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.lifestamp.app"
        minSdk = 26
        targetSdk = 35
        // 빌드마다 versionCode가 증가해 기존 앱 삭제 없이 덮어쓰기 업데이트 가능
        val runNumber = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 0
        versionCode = 1 + runNumber
        versionName = "1.0.${runNumber}"
    }

    signingConfigs {
        create("lifestampFixed") {
            storeFile = file("lifestamp-signing.p12")
            storeType = "PKCS12"
            storePassword = "lifestamp2026"
            keyAlias = "lifestamp"
            keyPassword = "lifestamp2026"
        }
    }

    buildTypes {
        getByName("debug") {
            signingConfig = signingConfigs.getByName("lifestampFixed")
        }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("lifestampFixed")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
}
