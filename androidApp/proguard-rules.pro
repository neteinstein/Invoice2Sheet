# Keep line numbers for readable stack traces.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# WorkManager creates its Room database (WorkDatabase_Impl) by reflection through the no-arg
# constructor. Room 2.6.x's consumer rule keeps only the class, and R8 full mode then strips the
# constructor, so the release build crashed at startup in androidx.startup.InitializationProvider.
-keep class * extends androidx.room.RoomDatabase { <init>(); }

# ML Kit registers its components (e.g. the barcode scanner) through Firebase component discovery,
# which instantiates each ComponentRegistrar by reflection. firebase-components' consumer rule keeps
# only the class, so R8 full mode removed the constructor, the registrar was silently skipped and
# BarcodeScanning.getClient() crashed with a NullPointerException when the QR scanner opened.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }

# Ktor finds its HTTP engine (used for the Sheets/Drive uploads) through ServiceLoader; keep the
# constructor for the same reason.
-keep class io.ktor.client.engine.** implements io.ktor.client.HttpClientEngineContainer { <init>(); }
