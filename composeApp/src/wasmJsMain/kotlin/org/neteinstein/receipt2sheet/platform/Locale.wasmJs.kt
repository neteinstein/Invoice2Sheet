package org.neteinstein.receipt2sheet.platform

private fun browserLanguage(): String = js("navigator.language || ''")

actual fun deviceLanguage(): AppLanguage = appLanguageFor(browserLanguage())
