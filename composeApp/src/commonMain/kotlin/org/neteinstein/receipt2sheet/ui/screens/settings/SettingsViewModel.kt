package org.neteinstein.receipt2sheet.ui.screens.settings

import org.neteinstein.receipt2sheet.platform.tr

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import org.neteinstein.receipt2sheet.data.repository.AccountRepository
import org.neteinstein.receipt2sheet.data.repository.FolderRepository
import org.neteinstein.receipt2sheet.data.repository.InvoiceRepository
import org.neteinstein.receipt2sheet.data.repository.SettingsRepository
import org.neteinstein.receipt2sheet.data.repository.SpreadsheetRepository
import org.neteinstein.receipt2sheet.domain.model.AppendRules
import org.neteinstein.receipt2sheet.domain.model.GoogleAccount
import org.neteinstein.receipt2sheet.platform.AppLanguage
import org.neteinstein.receipt2sheet.ui.MessageCenter
import org.neteinstein.receipt2sheet.ui.screens.common.SignOutAction

data class SettingsUiState(
    val account: GoogleAccount? = null,
    val defaultSpreadsheetName: String? = null,
    val defaultFolderName: String? = null,
    val appendRules: AppendRules = AppendRules(),
    val notifyWhenSaveFinishes: Boolean = true,
    val isReconnecting: Boolean = false,
    val language: AppLanguage = AppLanguage.EN,
)

class SettingsViewModel(
    private val accountRepository: AccountRepository,
    private val settingsRepository: SettingsRepository,
    private val spreadsheetRepository: SpreadsheetRepository,
    private val folderRepository: FolderRepository,
    private val invoiceRepository: InvoiceRepository,
    private val messages: MessageCenter,
) : ViewModel() {

    private val isReconnecting = MutableStateFlow(false)

    private val base = combine(
        accountRepository.account,
        spreadsheetRepository.selected,
        folderRepository.selected,
        settingsRepository.appendRules,
        settingsRepository.notifyWhenSaveFinishes,
    ) { account, sheet, folder, rules, notify ->
        SettingsUiState(
            account = account,
            defaultSpreadsheetName = sheet?.name,
            defaultFolderName = folder?.name,
            appendRules = rules,
            notifyWhenSaveFinishes = notify,
        )
    }

    val state: StateFlow<SettingsUiState> = combine(base, isReconnecting, settingsRepository.language) { state, reconnecting, language ->
        state.copy(isReconnecting = reconnecting, language = language)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), SettingsUiState(language = settingsRepository.language.value))

    private val signOutAction = SignOutAction(accountRepository, invoiceRepository, spreadsheetRepository, folderRepository)

    /** Signs out and forgets everything tied to the account: history, photos, Drive lists, defaults. */
    fun signOut() {
        viewModelScope.launch { signOutAction() }
    }

    /** Re-runs Google sign-in without clearing anything — for an expired or revoked session. */
    fun reconnect() {
        if (isReconnecting.value) return
        isReconnecting.value = true
        viewModelScope.launch {
            try {
                val account = accountRepository.signInWithGoogle()
                messages.show(tr("Reconnected as ${account.email}.", "Reconectado como ${account.email}."))
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                messages.show(e.message ?: tr("Couldn't reconnect to Google.", "Não foi possível reconectar ao Google."))
            } finally {
                isReconnecting.value = false
            }
        }
    }

    fun setMatchColumnsByHeader(value: Boolean) {
        settingsRepository.setAppendRules(settingsRepository.appendRules.value.copy(matchColumnsByHeader = value))
    }

    fun setSkipDuplicates(value: Boolean) {
        settingsRepository.setAppendRules(settingsRepository.appendRules.value.copy(skipDuplicateInvoices = value))
    }

    fun setNewSheetTabEachMonth(value: Boolean) {
        settingsRepository.setAppendRules(settingsRepository.appendRules.value.copy(newSheetTabEachMonth = value))
    }

    fun setNotifyWhenSaveFinishes(value: Boolean) = settingsRepository.setNotifyWhenSaveFinishes(value)

    fun setLanguage(language: AppLanguage) = settingsRepository.setLanguage(language)
}
