package org.neteinstein.receipt2sheet.platform

import org.neteinstein.receipt2sheet.data.local.AndroidAppContext

// Set by the release workflow from the Actions run (androidApp/build.gradle.kts), "1.0.0" locally.
actual val appVersion: String? by lazy {
    val context = AndroidAppContext.instance
    runCatching { context.packageManager.getPackageInfo(context.packageName, 0).versionName }.getOrNull()
}
