-keepattributes *Annotation*,JavascriptInterface,Signature,InnerClasses,EnclosingMethod

# Keep all @JavascriptInterface methods (and their parameter/return types)
# exposed to WebViews on MainActivity's bridge classes.
-keepclassmembers,includedescriptorclasses class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Manifest-registered components (MainActivity, SettingsActivity, CrashReportActivity,
# FloatingAiTutorService, FocusShieldTileService, ExamCountdownWidgetProvider,
# BsebNotesApplication) receive entry-point <init>() keeps automatically via AAPT2.

# Native JNI libraries: MediaPipe Tasks GenAI & Tesseract4Android.
# Native .so layers resolve Java wrapper classes/fields/callbacks via JNI FindClass/GetMethodID.
-keep class com.google.mediapipe.tasks.genai.** { *; }
-keep class com.google.mediapipe.framework.** { *; }
-dontwarn com.google.mediapipe.**

-keep class com.googlecode.tesseract.android.** { *; }
-keep class com.googlecode.leptonica.android.** { *; }
-dontwarn com.googlecode.tesseract.**
-dontwarn com.googlecode.leptonica.**

# Unbundled Play Services ML Kit ships its own consumer ProGuard rules in its AARs.
-dontwarn com.google.mlkit.**

# Minimal keeps for core app components (replace blanket keeps with entry-point keeps)
-keepclassmembers,includedescriptorclasses class com.bseb.revisionnotes.OfflineAiTutorEngine {
    public *;
}
-keepclassmembers,includedescriptorclasses class com.bseb.revisionnotes.MlKitOcrHelper {
    public *;
}
-keepclassmembers,includedescriptorclasses class com.bseb.revisionnotes.UrduOcrHelper {
    public *;
}
-keepclassmembers,includedescriptorclasses class com.bseb.revisionnotes.PdfExportHelper {
    public *;
}
-keepclassmembers,includedescriptorclasses class com.bseb.revisionnotes.FloatingAiTutorService {
    public *;
}
-keepclassmembers,includedescriptorclasses class com.bseb.revisionnotes.FirebaseCommunityStore {
    public *;
}

# AutoValue / JavaPoet shaded annotation-processor classes are compile-time only
# (javax.lang.model.* is part of the JDK, not the Android runtime) and must not fail R8.
-dontwarn javax.lang.model.**
-dontwarn autovalue.shaded.**
-dontwarn com.google.auto.value.**

# Strip verbose, debug, and info log calls in release R8 builds (keep w/e intact)
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
    public static int i(...);
}
