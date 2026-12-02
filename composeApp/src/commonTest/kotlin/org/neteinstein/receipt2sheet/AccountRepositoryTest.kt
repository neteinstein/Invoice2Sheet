package org.neteinstein.receipt2sheet

import io.ktor.client.HttpClient
import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.request.HttpRequestData
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.headersOf
import io.ktor.serialization.kotlinx.json.json
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import org.neteinstein.receipt2sheet.data.auth.GoogleAuthProvider
import org.neteinstein.receipt2sheet.data.auth.GoogleScopes
import org.neteinstein.receipt2sheet.data.auth.MissingPermissionsException
import org.neteinstein.receipt2sheet.data.repository.DefaultAccountRepository
import org.neteinstein.receipt2sheet.testing.InMemoryKeyValueStore
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertNull

class AccountRepositoryTest {

    private val json = Json { ignoreUnknownKeys = true }
    private val requests = mutableListOf<HttpRequestData>()

    private fun repository(grantedScopes: String, tokenInfoStatus: HttpStatusCode = HttpStatusCode.OK): DefaultAccountRepository {
        val http = HttpClient(MockEngine { request ->
            requests += request
            val headers = headersOf(HttpHeaders.ContentType, "application/json")
            when {
                request.url.toString().startsWith("https://oauth2.googleapis.com/tokeninfo") ->
                    respond("""{"scope":"$grantedScopes"}""", tokenInfoStatus, headers)
                request.url.toString().startsWith("https://www.googleapis.com/oauth2/v3/userinfo") ->
                    respond("""{"email":"test@example.com","name":"Test User"}""", HttpStatusCode.OK, headers)
                else -> error("Unexpected request: ${request.url}")
            }
        }) {
            expectSuccess = false
            install(ContentNegotiation) { json(json) }
        }
        return DefaultAccountRepository(InMemoryKeyValueStore(), FakeAuthProvider(), http, json)
    }

    @Test
    fun signIn_withEveryRequiredScope_storesTheAccount() = runTest {
        val repository = repository(grantedScopes = "${GoogleScopes.SPREADSHEETS} ${GoogleScopes.DRIVE} openid")

        val account = repository.signInWithGoogle()

        assertEquals("test@example.com", account.email)
        assertEquals(account, repository.account.value)
    }

    @Test
    fun signIn_withoutDrive_failsWithTheMissingScope_andStoresNothing() = runTest {
        val repository = repository(grantedScopes = "${GoogleScopes.SPREADSHEETS} openid")

        val e = assertFailsWith<MissingPermissionsException> { repository.signInWithGoogle() }

        assertEquals(listOf(GoogleScopes.DRIVE), e.missing)
        assertNull(repository.account.value)
        assertFalse(requests.any { it.url.toString().contains("userinfo") })
    }

    @Test
    fun signIn_withOnlyProfileScopes_reportsBothRequiredScopes() = runTest {
        val repository = repository(grantedScopes = "openid https://www.googleapis.com/auth/userinfo.email")

        val e = assertFailsWith<MissingPermissionsException> { repository.signInWithGoogle() }

        assertEquals(GoogleScopes.REQUIRED, e.missing)
        assertNull(repository.account.value)
    }

    @Test
    fun signIn_whenTheGrantCantBeChecked_failsWithoutStoringTheAccount() = runTest {
        val repository = repository(grantedScopes = "", tokenInfoStatus = HttpStatusCode.ServiceUnavailable)

        assertFailsWith<IllegalStateException> { repository.signInWithGoogle() }

        assertNull(repository.account.value)
    }

    @Test
    fun signIn_sendsTheTokenInTheBody_notTheUrl() = runTest {
        repository(grantedScopes = "${GoogleScopes.SPREADSHEETS} ${GoogleScopes.DRIVE}").signInWithGoogle()

        val tokenInfo = requests.first { it.url.toString().contains("tokeninfo") }
        assertFalse(tokenInfo.url.toString().contains("token-123"))
    }

    private class FakeAuthProvider : GoogleAuthProvider {
        override val isConfigured = true
        override suspend fun signIn() = "token-123"
        override suspend fun accessToken(forceRefresh: Boolean) = "token-123"
        override suspend fun signOut() = Unit
    }
}
