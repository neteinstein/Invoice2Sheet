# Keep line numbers for readable stack traces.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# WorkManager creates its Room database (WorkDatabase_Impl) by reflection through the no-arg
# constructor. Room 2.6.x's consumer rule keeps only the class, and R8 full mode then strips the
# constructor, so the release build crashed at startup in androidx.startup.InitializationProvider.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
