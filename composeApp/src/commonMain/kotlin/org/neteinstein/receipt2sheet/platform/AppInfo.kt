package org.neteinstein.receipt2sheet.platform

/** The installed app's version name (e.g. "1.4.0"), or null where there isn't one (the web build). */
expect val appVersion: String?

/** The author's website, linked from Settings > About. */
const val AUTHOR_URL = "https://www.pedrovicente.pt"
