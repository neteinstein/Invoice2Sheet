package org.neteinstein.receipt2sheet.platform

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

enum class AppLanguage { PT, EN }

/**
 * The language the app shows. Until the user picks one it follows the device: Portuguese when the
 * device (or browser) is in Portuguese, English otherwise. Phones change it in Settings; the web
 * build has a top-right toggle (App.kt). Snapshot state, so composables that call [tr] recompose
 * when it changes. Persisted by [org.neteinstein.receipt2sheet.data.repository.SettingsRepository.setLanguage]
 * and restored by `initKoin()`.
 */
var appLanguage: AppLanguage by mutableStateOf(deviceLanguage())

/** [AppLanguage.PT] when the device's (or browser's) preferred language is Portuguese, else [AppLanguage.EN]. */
expect fun deviceLanguage(): AppLanguage

/** Maps a language tag such as "pt-PT", "pt_BR" or "en-US" to the app language it should use. */
internal fun appLanguageFor(languageTag: String?): AppLanguage =
    if (languageTag?.lowercase()?.startsWith("pt") == true) AppLanguage.PT else AppLanguage.EN

/** Only the web build shows the on-screen language toggle; phones choose the language in Settings. */
val showsLanguageToggle: Boolean get() = showsThemeToggle

val isPortuguese: Boolean get() = appLanguage == AppLanguage.PT

/** Picks the English or Portuguese text for the current [appLanguage]. */
fun tr(en: String, pt: String): String = if (isPortuguese) pt else en

/** The app's display name. */
val appName: String = "Receipt2Sheet"
