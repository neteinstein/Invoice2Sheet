package org.neteinstein.receipt2sheet.platform

import platform.Foundation.NSBundle

actual val appVersion: String? by lazy {
    NSBundle.mainBundle.objectForInfoDictionaryKey("CFBundleShortVersionString") as? String
}
