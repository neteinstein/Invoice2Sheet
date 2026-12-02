package org.neteinstein.receipt2sheet

import org.neteinstein.receipt2sheet.data.local.KeyValueStore
import org.neteinstein.receipt2sheet.data.repository.DefaultSettingsRepository
import org.neteinstein.receipt2sheet.domain.model.AppTheme
import org.neteinstein.receipt2sheet.platform.AppLanguage
import org.neteinstein.receipt2sheet.platform.appLanguageFor
import org.neteinstein.receipt2sheet.platform.appLanguage
import org.neteinstein.receipt2sheet.testing.InMemoryKeyValueStore
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse

class SettingsRepositoryTest {

    @Test
    fun setTheme_persistsAcrossRepositoryInstances() {
        val store = InMemoryKeyValueStore()
        val repository = DefaultSettingsRepository(store)

        repository.setTheme(AppTheme.DARK)

        val reloaded = DefaultSettingsRepository(store)
        assertEquals(AppTheme.DARK, reloaded.theme.value)
    }

    @Test
    fun setAppendRules_persistsIndividualFlags() {
        val store = InMemoryKeyValueStore()
        val repository = DefaultSettingsRepository(store)

        repository.setAppendRules(repository.appendRules.value.copy(newSheetTabEachMonth = true))

        val reloaded = DefaultSettingsRepository(store)
        assertEquals(true, reloaded.appendRules.value.newSheetTabEachMonth)
        assertEquals(true, reloaded.appendRules.value.matchColumnsByHeader)
    }

    @Test
    fun defaultNotifyWhenSaveFinishes_isEnabled() {
        val repository = DefaultSettingsRepository(InMemoryKeyValueStore())

        assertEquals(true, repository.notifyWhenSaveFinishes.value)
        assertFalse(repository.appendRules.value.newSheetTabEachMonth)
    }

    @Test
    fun language_followsDevice_untilChosen() {
        val store = InMemoryKeyValueStore()
        assertEquals(AppLanguage.EN, DefaultSettingsRepository(store) { AppLanguage.EN }.language.value)
        assertEquals(AppLanguage.PT, DefaultSettingsRepository(store) { AppLanguage.PT }.language.value)

        DefaultSettingsRepository(store) { AppLanguage.PT }.setLanguage(AppLanguage.EN)

        assertEquals(AppLanguage.EN, appLanguage)
        // A chosen language wins over the device's.
        assertEquals(AppLanguage.EN, DefaultSettingsRepository(store) { AppLanguage.PT }.language.value)
        appLanguage = AppLanguage.PT
    }

    @Test
    fun appLanguageFor_mapsPortugueseTagsOnly() {
        assertEquals(AppLanguage.PT, appLanguageFor("pt"))
        assertEquals(AppLanguage.PT, appLanguageFor("pt-PT"))
        assertEquals(AppLanguage.PT, appLanguageFor("pt_BR"))
        assertEquals(AppLanguage.EN, appLanguageFor("en-US"))
        assertEquals(AppLanguage.EN, appLanguageFor("es"))
        assertEquals(AppLanguage.EN, appLanguageFor(""))
        assertEquals(AppLanguage.EN, appLanguageFor(null))
    }
}
