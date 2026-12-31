import java.io.File
import java.util.Properties
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import org.gradle.api.GradleException

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

if (file("google-services.json").exists() ||
    file("src/debug/google-services.json").exists() ||
    file("src/release/google-services.json").exists()
) {
    apply(plugin = "com.google.gms.google-services")
}

val keystorePropertiesFile = rootProject.file("keystore.properties")
val keystoreProperties = Properties().apply {
    if (keystorePropertiesFile.exists()) {
        keystorePropertiesFile.inputStream().use { load(it) }
    }
}
val environment = System.getenv()
fun configuredSigningValue(vararg candidates: String?): String? =
    candidates.firstOrNull { !it.isNullOrBlank() }

val keystorePath = configuredSigningValue(
    environment["KEYSTORE_FILE"],
    environment["ANDROID_KEYSTORE_PATH"],
    project.findProperty("KEYSTORE_FILE")?.toString(),
    project.findProperty("ANDROID_KEYSTORE_PATH")?.toString(),
    keystoreProperties.getProperty("KEYSTORE_FILE"),
    keystoreProperties.getProperty("storeFile")
)
val keystorePassword = configuredSigningValue(
    environment["KEYSTORE_PASSWORD"],
    environment["ANDROID_KEYSTORE_PASSWORD"],
    project.findProperty("KEYSTORE_PASSWORD")?.toString(),
    project.findProperty("ANDROID_KEYSTORE_PASSWORD")?.toString(),
    keystoreProperties.getProperty("KEYSTORE_PASSWORD"),
    keystoreProperties.getProperty("storePassword")
)
val releaseKeyAlias = configuredSigningValue(
    environment["KEY_ALIAS"],
    environment["ANDROID_KEY_ALIAS"],
    project.findProperty("KEY_ALIAS")?.toString(),
    project.findProperty("ANDROID_KEY_ALIAS")?.toString(),
    keystoreProperties.getProperty("KEY_ALIAS"),
    keystoreProperties.getProperty("keyAlias")
)
val releaseKeyPassword = configuredSigningValue(
    environment["KEY_PASSWORD"],
    environment["ANDROID_KEY_PASSWORD"],
    project.findProperty("KEY_PASSWORD")?.toString(),
    project.findProperty("ANDROID_KEY_PASSWORD")?.toString(),
    keystoreProperties.getProperty("KEY_PASSWORD"),
    keystoreProperties.getProperty("keyPassword")
)

android {
    namespace = "com.abhyasos.prep"
    compileSdk = 35

    val githubRunNumber = (System.getenv("ANDROID_BUILD_NUMBER") ?: System.getenv("GITHUB_RUN_NUMBER"))
        ?.toIntOrNull()
        ?.takeIf { it > 0 }
        ?: 1

    defaultConfig {
        applicationId = "com.abhyasos.prep"
        minSdk = 24
        targetSdk = 35
        versionCode = 100_000 + githubRunNumber
        versionName = environment["ANDROID_VERSION_NAME"]
            ?.takeIf { it.matches(Regex("\\d{4}\\.\\d{2}\\.\\d{2}\\.\\d{6}")) }
            ?: ZonedDateTime.now(ZoneId.of("Asia/Kolkata"))
                .format(DateTimeFormatter.ofPattern("yyyy.MM.dd.HHmmss"))

        val masterOwnerPinHash = configuredSigningValue(
            environment["MASTER_OWNER_PIN_HASH"],
            project.findProperty("MASTER_OWNER_PIN_HASH")?.toString(),
            keystoreProperties.getProperty("MASTER_OWNER_PIN_HASH")
        ).orEmpty().replace("\"", "\\\"")

        buildConfigField("String", "MASTER_OWNER_PIN_HASH", "\"$masterOwnerPinHash\"")

        // Firebase/Google config is read from the committed web applet config so the
        // native Google sign-in (GoogleSignInManager) always uses the same project
        // and web OAuth client as the web view. No google-services.json required.
        val firebaseAppletConfigFile = listOf(
            rootProject.file("../../firebase-applet-config.json"),
            rootProject.file("../firebase-applet-config.json")
        ).firstOrNull { it.isFile } ?: rootProject.file("../../firebase-applet-config.json")
        val firebaseAppletConfigText =
            if (firebaseAppletConfigFile.isFile) firebaseAppletConfigFile.readText() else ""
        fun appletConfigValue(key: String): String =
            Regex("\"$key\"\\s*:\\s*\"([^\"]*)\"").find(firebaseAppletConfigText)
                ?.groupValues?.getOrNull(1).orEmpty()
        fun resolvedFirebaseValue(envKey: String, jsonKey: String): String =
            environment[envKey]?.takeIf { it.isNotBlank() } ?: appletConfigValue(jsonKey)
        buildConfigField("String", "GOOGLE_OAUTH_CLIENT_ID", "\"${resolvedFirebaseValue("VITE_GOOGLE_OAUTH_CLIENT_ID", "oAuthClientId")}\"")
        buildConfigField("String", "FIREBASE_API_KEY", "\"${resolvedFirebaseValue("VITE_FIREBASE_API_KEY", "apiKey")}\"")
        buildConfigField("String", "FIREBASE_PROJECT_ID", "\"${resolvedFirebaseValue("VITE_FIREBASE_PROJECT_ID", "projectId")}\"")
        buildConfigField("String", "FIREBASE_APP_ID", "\"${resolvedFirebaseValue("VITE_FIREBASE_APP_ID", "appId")}\"")
        // Owner/admin emails (comma-separated, same list as web VITE_ADMIN_EMAIL secret).
        // Empty at build time falls back to GOOGLE sign-in manager's built-in defaults.
        buildConfigField(
            "String",
            "ADMIN_EMAILS",
            "\"${(environment["ADMIN_EMAILS"] ?: "").replace("\\", "\\\\").replace("\"", "\\\"")}\""
        )

        vectorDrawables {
            useSupportLibrary = true
        }

        // Real phones only: arm64-v8a + armeabi-v7a split APKs plus universal fallback
        // (configured in splits.abi below; x86/x86_64 emulator payloads are excluded).
    }

    androidResources {
        // Strip 80+ unused locales pulled in by transitive dependencies (keep only app languages).
        localeFilters += listOf("en", "hi", "ur")
    }

    splits {
        abi {
            isEnable = project.findProperty("disableAbiSplits") != "true"
            reset()
            include("arm64-v8a", "armeabi-v7a")
            isUniversalApk = true
        }
    }

    val hasAllSigning = keystorePath != null &&
        keystorePassword != null &&
        releaseKeyAlias != null &&
        releaseKeyPassword != null
    val hasAnySigning = keystorePath != null ||
        keystorePassword != null ||
        releaseKeyAlias != null ||
        releaseKeyPassword != null

    if (hasAnySigning && !hasAllSigning) {
        throw GradleException(
            "Incomplete release signing configuration. Set KEYSTORE_FILE, KEYSTORE_PASSWORD, KEY_ALIAS, and KEY_PASSWORD (or ANDROID_* equivalents)."
        )
    }
    if (keystorePath != null && !file(keystorePath).isFile) {
        throw GradleException("Configured release keystore file does not exist: $keystorePath")
    }

    signingConfigs {
        create("release") {
            if (keystorePath != null) storeFile = file(keystorePath)
            if (keystorePassword != null) storePassword = keystorePassword
            if (releaseKeyAlias != null) keyAlias = releaseKeyAlias
            if (releaseKeyPassword != null) keyPassword = releaseKeyPassword
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (hasAllSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
        debug {
            isMinifyEnabled = false
            applicationIdSuffix = ".debug"
        }
    }

    lint {
        abortOnError = true
        checkReleaseBuilds = true
        warningsAsErrors = false
        error += listOf(
            "TrustAllX509TrustManager",
            "BadHostnameVerifier",
            "WebViewClientOnReceivedSslError",
            "AllowBackup",
            "WorldReadableFiles",
            "WorldWriteableFiles",
            "UnsafeProtectedBroadcastReceiver"
        )
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        viewBinding = true
        buildConfig = true
    }

    // Core-only notes_data (~1.3 MB) ships inside the APK for instant offline launch;
    // full chapter files are fetched on open directly from the PHP server (no in-app packs).
    testOptions {
        unitTests {
            isIncludeAndroidResources = true
        }
    }

    packaging {
        jniLibs {
            pickFirsts += listOf("**/libc++_shared.so")
            excludes += listOf("**/x86/**", "**/x86_64/**")
        }
        resources {
            excludes += listOf(
                "/META-INF/{AL2.0,LGPL2.1}",
                "META-INF/*.kotlin_module",
                "META-INF/DEPENDENCIES",
                "META-INF/LICENSE*",
                "META-INF/NOTICE*"
            )
        }
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.profileinstaller:profileinstaller:1.4.1")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")

    // Native Google Sign-In (Credential Manager) for Personal Cloud Vault identity,
    // synced with the web view Firebase login. The Google ID token is exchanged via
    // Firebase Identity Toolkit REST — no google-services.json / Firebase SDK needed.
    implementation("androidx.credentials:credentials:1.3.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.3.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.0")

    // Keystore-backed encrypted storage for Google / email-password auth tokens (SEC-02).
    // AES256_GCM MasterKey.Builder in Android Keystore; minSdk 24 >= API 23 requirement.
    // NOTE: security-crypto 1.0.0 only exposes MasterKeys (no MasterKey.Builder); use 1.1.0.
    implementation("androidx.security:security-crypto:1.1.0")

    // Firebase Auth SDK (google-services.json) — Phone OTP (Play Integrity) and
    // Email Link sign-in, plus SDK session for phone/email-link users. The
    // existing Google/Email-Password REST flow remains untouched.
    implementation(platform("com.google.firebase:firebase-bom:33.1.2"))
    implementation("com.google.firebase:firebase-auth")
    implementation("com.google.firebase:firebase-firestore")
    // Firebase App Check providers (versions managed by firebase-bom above).
    // Play Integrity is the production Android provider; the debug provider
    // ships ONLY in debug builds via src/debug/.../AppCheckInstaller.kt.
    implementation("com.google.firebase:firebase-appcheck-playintegrity")
    debugImplementation("com.google.firebase:firebase-appcheck-debug-testing")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.8.1")

    // On-device OCR (Unbundled Google Play Services ML Kit: Latin + Hindi Devanagari, zero base APK bloat)
    implementation("com.google.android.gms:play-services-mlkit-text-recognition:19.0.1")
    implementation("com.google.android.gms:play-services-mlkit-text-recognition-devanagari:16.0.1")

    // On-demand Urdu (Nastaliq/Arabic) OCR runtime (urd.traineddata ~4.5 MB downloaded to filesDir/tessdata/ on first Urdu scan)
    implementation("cz.adaptech.tesseract4android:tesseract4android:4.7.0")

    // Optional on-device Small AI Tutor runtime (weights downloaded on demand to filesDir/ai_models/)
    implementation("com.google.mediapipe:tasks-genai:0.10.22")

    // Automated JVM + Robolectric launch, XML, and UI regression tests (runs in GitHub CI, zero emulator)
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
    testImplementation("androidx.test:core-ktx:1.6.1")
    testImplementation("androidx.test.espresso:espresso-core:3.6.1")
}

val bundledAssetsRootDir = layout.projectDirectory.dir("src/main/assets").asFile

val verifyBundledWebAssets by tasks.registering {
    group = "verification"
    description = "Verifies that exam_portal.html, portal assets, notes_data, and fonts exist before building APK."
    val assetsRoot = bundledAssetsRootDir
    doLast {
        val requiredFiles = listOf(
            "exam_portal.html",
            "portal/exam_portal.css",
            "portal/portal_loader.js",
            "portal/portal_core.js",
            "portal/portal_comm_admin.js",
            "portal/portal_mode_dashboard.js",
            "portal/portal_mode_revision.js",
            "portal/portal_mode_tests.js",
            "portal/data/pyq/navodaya_jnvst.json",
            "portal/data/pyq/nmms_scholarship.json",
            "fonts/NotoNastaliqUrdu.woff2",
            "notes_data/subjects_index.json"
        )
        requiredFiles.forEach { rel ->
            val f = File(assetsRoot, rel)
            if (!f.isFile || f.length() == 0L) {
                throw GradleException("Missing or empty bundled Android asset: src/main/assets/$rel")
            }
        }
    }
}

tasks.named("preBuild").configure {
    dependsOn(verifyBundledWebAssets)
}
