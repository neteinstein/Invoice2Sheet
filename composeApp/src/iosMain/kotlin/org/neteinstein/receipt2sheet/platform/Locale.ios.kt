package org.neteinstein.receipt2sheet.platform

import platform.Foundation.NSLocale
import platform.Foundation.preferredLanguages

actual fun deviceLanguage(): AppLanguage = appLanguageFor(NSLocale.preferredLanguages.firstOrNull() as? String)
