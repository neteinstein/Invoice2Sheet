package org.neteinstein.receipt2sheet.platform

import java.util.Locale

actual fun deviceLanguage(): AppLanguage = appLanguageFor(Locale.getDefault().language)
