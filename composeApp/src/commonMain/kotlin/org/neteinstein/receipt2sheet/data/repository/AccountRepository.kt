package org.neteinstein.receipt2sheet.data.repository

import org.neteinstein.receipt2sheet.platform.tr

import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.bearerAuth
import io.ktor.client.request.forms.submitForm
import io.ktor.client.request.get
import io.ktor.http.isSuccess
import io.ktor.http.parameters
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.neteinstein.receipt2sheet.data.auth.AccessTokenProvider
import org.neteinstein.receipt2sheet.data.auth.GoogleAuthProvider
import org.neteinstein.receipt2sheet.data.auth.GoogleScopes
import org.neteinstein.receipt2sheet.data.auth.MissingPermissionsException
import org.neteinstein.receipt2sheet.data.auth.NotSignedInException
import org.neteinstein.receipt2sheet.data.auth.OAuthClientSetup
import org.neteinstein.receipt2sheet.data.local.KeyValueStore
import org.neteinstein.receipt2sheet.domain.model.GoogleAccount

private const val KEY_ACCOUNT = "account"
private const val USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"
private const val TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"

/**
 * The signed-in Google account persisted across launches. Also the
 * app's [AccessTokenProvider]: the sheets gateway asks it for tokens, it asks the platform's
 * [GoogleAuthProvider].
 */
interface AccountRepository : AccessTokenProvider {
    val account: StateFlow<GoogleAccount?>

    /** False while there's no Google OAuth client ID for the platform. */
    val isGoogleSignInAvailable: Boolean

    /** Entering the OAuth client ID in the app, on platforms that need one (iOS, web); null on Android. */
    val oauthClientSetup: OAuthClientSetup?

    /**
     * Runs Google sign-in and fetches the account's email/name. Throws with a user-facing message on
     * failure, and [MissingPermissionsException] when a scope in [GoogleScopes.REQUIRED] wasn't
     * granted; the account isn't stored then.
     */
    suspend fun signInWithGoogle(): GoogleAccount

    suspend fun signOut()
}

class DefaultAccountRepository(
    private val store: KeyValueStore,
    private val auth: GoogleAuthProvider,
    private val http: HttpClient,
    private val json: Json,
) : AccountRepository {

    private val _account = MutableStateFlow(loadStoredAccount())
    override val account: StateFlow<GoogleAccount?> = _account.asStateFlow()

    override val isGoogleSignInAvailable: Boolean get() = auth.isConfigured

    override val oauthClientSetup: OAuthClientSetup? get() = auth.clientSetup

    override suspend fun signInWithGoogle(): GoogleAccount {
        val token = auth.signIn()
        val missing = GoogleScopes.REQUIRED - grantedScopes(token)
        if (missing.isNotEmpty()) throw MissingPermissionsException(missing)
        val response = http.get(USERINFO_URL) { bearerAuth(token) }
        if (!response.status.isSuccess()) error(tr("Signed in, but Google didn't return your profile (${response.status.value}).", "Sessão iniciada, mas o Google não devolveu o seu perfil (${response.status.value})."))
        val info: UserInfo = response.body()
        val email = info.email ?: error(tr("Google didn't share your email address.", "O Google não partilhou o seu endereço de email."))
        return GoogleAccount(email = email, initials = GoogleAccount.initialsFrom(info.name, email)).also(::setAccount)
    }

    override suspend fun signOut() {
        val wasSignedIn = _account.value != null
        setAccount(null)
        if (wasSignedIn) runCatching { auth.signOut() }
    }

    override suspend fun accessToken(forceRefresh: Boolean): String {
        if (_account.value == null) throw NotSignedInException(tr("Sign in to Google first.", "Inicie primeiro sessão no Google."))
        return auth.accessToken(forceRefresh)
    }

    /**
     * The scopes [token] was actually granted, per Google's tokeninfo endpoint. Asked of Google
     * rather than each platform's sign-in SDK so Android, iOS and the web are checked the same way.
     * The token goes in the POST body, not the URL.
     */
    private suspend fun grantedScopes(token: String): Set<String> {
        val response = http.submitForm(TOKENINFO_URL, parameters { append("access_token", token) })
        if (!response.status.isSuccess()) error(tr("Couldn't check the permissions you gave Google (${response.status.value}). Try again.", "Não foi possível verificar as permissões dadas ao Google (${response.status.value}). Tente novamente."))
        return response.body<TokenInfo>().scope.orEmpty().split(' ').filter { it.isNotBlank() }.toSet()
    }

    /** Restores the persisted account; a leftover demo account from older builds is dropped so the user lands on sign-in. */
    private fun loadStoredAccount(): GoogleAccount? {
        val raw = store.getString(KEY_ACCOUNT) ?: return null
        val isLegacyDemo = runCatching {
            json.parseToJsonElement(raw).jsonObject["isDemo"]?.jsonPrimitive?.booleanOrNull == true
        }.getOrDefault(false)
        if (isLegacyDemo) {
            store.remove(KEY_ACCOUNT)
            return null
        }
        return runCatching { json.decodeFromString<GoogleAccount>(raw) }.getOrNull()
    }

    private fun setAccount(account: GoogleAccount?) {
        _account.value = account
        if (account == null) store.remove(KEY_ACCOUNT) else store.putString(KEY_ACCOUNT, json.encodeToString(account))
    }

    @Serializable
    private data class UserInfo(val email: String? = null, val name: String? = null)

    @Serializable
    private data class TokenInfo(val scope: String? = null)
}
