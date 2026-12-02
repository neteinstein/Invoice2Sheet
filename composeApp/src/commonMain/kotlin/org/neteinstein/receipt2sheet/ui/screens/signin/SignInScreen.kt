package org.neteinstein.receipt2sheet.ui.screens.signin

import org.neteinstein.receipt2sheet.data.auth.GoogleScopes
import org.neteinstein.receipt2sheet.platform.tr
import org.neteinstein.receipt2sheet.ui.components.CopyrightFooter
import org.neteinstein.receipt2sheet.ui.components.LegalNotice

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import org.koin.compose.viewmodel.koinViewModel
import org.neteinstein.receipt2sheet.ui.components.FaturaGhostButton
import org.neteinstein.receipt2sheet.ui.components.FaturaIcons
import org.neteinstein.receipt2sheet.ui.components.Notice
import org.neteinstein.receipt2sheet.ui.components.FaturaPrimaryButton
import org.neteinstein.receipt2sheet.ui.components.FaturaTopBar
import org.neteinstein.receipt2sheet.ui.components.TextInputDialog
import org.neteinstein.receipt2sheet.ui.theme.FaturaColors

@Composable
fun SignInScreen(
    onBack: (() -> Unit)?,
    onSignedIn: () -> Unit,
    viewModel: SignInViewModel = koinViewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val clientIdSetup = state.clientIdSetup
    LaunchedEffect(state.signedIn) { if (state.signedIn) onSignedIn() }

    Column(modifier = Modifier.fillMaxSize().background(FaturaColors.Surface)) {
        FaturaTopBar(title = "", onBack = onBack)

        if (state.missingPermissions.isNotEmpty()) {
            MissingPermissionsBlocker(
                missing = state.missingPermissions,
                error = state.error,
                isSigningIn = state.isSigningIn,
                onGrant = viewModel::signInWithGoogle,
                modifier = Modifier.weight(1f),
            )
        } else Column(
            modifier = Modifier.weight(1f).padding(horizontal = 24.dp),
            verticalArrangement = Arrangement.Center,
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                FaturaIcons.AppLogo(size = 64.dp)
                Spacer(Modifier.height(16.dp))
                Text(
                    tr("Connect your Google Account", "Ligue a sua conta Google"),
                    style = MaterialTheme.typography.headlineSmall,
                    color = FaturaColors.Ink,
                    textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    tr("Scanned invoices are saved straight to a Google Sheet you choose, with a photo in your Drive.", "Os recibos digitalizados são guardados diretamente numa Google Sheet à sua escolha, com a foto no seu Drive."),
                    style = MaterialTheme.typography.bodyMedium,
                    color = FaturaColors.Muted,
                    textAlign = TextAlign.Center,
                )
            }

            Spacer(Modifier.height(24.dp))

            org.neteinstein.receipt2sheet.ui.components.FaturaCard(containerColor = FaturaColors.SurfaceMuted, contentPadding = 4.dp) {
                PermissionRow(scopeLabel(GoogleScopes.SPREADSHEETS))
                PermissionRow(scopeLabel(GoogleScopes.DRIVE))
                PermissionRow(tr("See your name and email address", "Ver o seu nome e endereço de email"))
            }

            Spacer(Modifier.height(24.dp))

            state.error?.let {
                Notice(text = it, color = FaturaColors.Danger, background = FaturaColors.DangerSoft)
                Spacer(Modifier.height(12.dp))
            }

            if (state.isGoogleSignInAvailable) {
                FaturaPrimaryButton(
                    text = if (state.isSigningIn) tr("Connecting…", "A ligar…") else tr("Continue with Google", "Continuar com o Google"),
                    onClick = viewModel::signInWithGoogle,
                    enabled = !state.isSigningIn,
                ) {
                    GoogleGlyph()
                }
                if (clientIdSetup?.isEnteredInApp == true) {
                    FaturaGhostButton(text = tr("Change OAuth client ID", "Alterar ID de cliente OAuth"), onClick = viewModel::editClientId)
                }
            } else if (clientIdSetup != null) {
                Text(
                    tr("To connect Google, paste the ID of your own OAuth client (Google Cloud Console, ", "Para ligar ao Google, cole o ID do seu próprio cliente OAuth (Google Cloud Console, ") +
                        tr("APIs & Services, Credentials). Type: ${clientIdSetup.clientType}. ", "APIs e serviços, Credenciais). Tipo: ${clientIdSetup.clientType}. ") +
                        "${clientIdSetup.registration}.",
                    style = MaterialTheme.typography.bodySmall,
                    color = FaturaColors.Muted,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(12.dp))
                FaturaPrimaryButton(text = tr("Enter OAuth client ID", "Introduzir ID de cliente OAuth"), onClick = viewModel::editClientId) {
                    GoogleGlyph()
                }
            } else {
                Text(
                    tr("Google sign-in isn't set up in this build.", "O início de sessão Google não está configurado nesta versão."),
                    style = MaterialTheme.typography.bodySmall,
                    color = FaturaColors.Muted,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }

        if (state.isEditingClientId && clientIdSetup != null) {
            TextInputDialog(
                title = tr("Google OAuth client ID", "ID de cliente OAuth do Google"),
                label = tr("Client ID", "ID de cliente"),
                confirmText = tr("Save", "Guardar"),
                onConfirm = viewModel::saveClientId,
                onDismiss = viewModel::dismissClientIdEditor,
                initialValue = if (clientIdSetup.isEnteredInApp) clientIdSetup.clientId else "",
                placeholder = "1234-abc.apps.googleusercontent.com",
                supportingText = state.clientIdError
                    ?: tr("A \"${clientIdSetup.clientType}\" client. ${clientIdSetup.registration}.", "Um cliente \"${clientIdSetup.clientType}\". ${clientIdSetup.registration}."),
                extraAction = if (clientIdSetup.isEnteredInApp) (tr("Remove", "Remover") to viewModel::resetClientId) else null,
            )
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .windowInsetsPadding(WindowInsets.navigationBars)
                .padding(horizontal = 32.dp, vertical = 18.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            LegalNotice()
            Spacer(Modifier.height(10.dp))
            CopyrightFooter()
        }
    }
}

/** What a required Google scope lets the app do, as listed on this screen and on the blocker. */
private fun scopeLabel(scope: String): String = when (scope) {
    GoogleScopes.SPREADSHEETS -> tr("View and manage your Google Sheets", "Ver e gerir as suas Google Sheets")
    GoogleScopes.DRIVE -> tr("Upload invoice photos to your Google Drive", "Carregar fotos de faturas para o seu Google Drive")
    else -> scope
}

/**
 * Shown instead of the sign-in screen when the user left a required permission unticked on
 * Google's consent screen. There's no way past it but granting the permissions: the app can't
 * save anything without them.
 */
@Composable
private fun MissingPermissionsBlocker(
    missing: List<String>,
    error: String?,
    isSigningIn: Boolean,
    onGrant: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.padding(horizontal = 24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        FaturaIcons.AppLogo(size = 64.dp)
        Spacer(Modifier.height(16.dp))
        Text(
            tr("More permissions needed", "São necessárias mais permissões"),
            style = MaterialTheme.typography.headlineSmall,
            color = FaturaColors.Ink,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(8.dp))
        Text(
            tr(
                "Receipt2Sheet can't save invoices without these. Sign in again and, when Google asks, tick every box.",
                "O Receipt2Sheet não consegue guardar faturas sem estas permissões. Inicie sessão novamente e, quando o Google perguntar, marque todas as opções.",
            ),
            style = MaterialTheme.typography.bodyMedium,
            color = FaturaColors.Muted,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(24.dp))
        org.neteinstein.receipt2sheet.ui.components.FaturaCard(
            containerColor = FaturaColors.DangerSoft,
            contentPadding = 4.dp,
            modifier = Modifier.fillMaxWidth(),
        ) {
            missing.forEach { MissingPermissionRow(scopeLabel(it)) }
        }
        Spacer(Modifier.height(24.dp))
        error?.let {
            Notice(text = it, color = FaturaColors.Danger, background = FaturaColors.DangerSoft)
            Spacer(Modifier.height(12.dp))
        }
        FaturaPrimaryButton(
            text = if (isSigningIn) tr("Connecting…", "A ligar…") else tr("Grant permissions", "Conceder permissões"),
            onClick = onGrant,
            enabled = !isSigningIn,
        ) {
            GoogleGlyph()
        }
    }
}

@Composable
private fun MissingPermissionRow(text: String) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val danger = FaturaColors.Danger
        androidx.compose.foundation.Canvas(Modifier.size(18.dp)) {
            val w = size.width
            val strokeWidth = w * 0.11f
            drawCircle(color = danger, radius = size.minDimension / 2, style = androidx.compose.ui.graphics.drawscope.Stroke(width = strokeWidth))
            val stroke = androidx.compose.ui.graphics.drawscope.Stroke(width = strokeWidth, cap = androidx.compose.ui.graphics.StrokeCap.Round)
            val a = w * 0.33f
            val b = w * 0.67f
            drawLine(danger, androidx.compose.ui.geometry.Offset(a, a), androidx.compose.ui.geometry.Offset(b, b), strokeWidth = stroke.width, cap = stroke.cap)
            drawLine(danger, androidx.compose.ui.geometry.Offset(b, a), androidx.compose.ui.geometry.Offset(a, b), strokeWidth = stroke.width, cap = stroke.cap)
        }
        Text(text, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold, color = FaturaColors.Ink)
    }
}

@Composable
private fun PermissionRow(text: String) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val success = FaturaColors.Success
        androidx.compose.foundation.Canvas(Modifier.size(18.dp)) {
            val w = size.width
            val h = size.height
            val strokeWidth = w * 0.11f
            drawCircle(
                color = success,
                radius = size.minDimension / 2,
                style = androidx.compose.ui.graphics.drawscope.Stroke(width = strokeWidth),
            )
            val path = androidx.compose.ui.graphics.Path().apply {
                moveTo(w * 0.28f, h * 0.52f)
                lineTo(w * 0.44f, h * 0.68f)
                lineTo(w * 0.74f, h * 0.34f)
            }
            drawPath(
                path,
                color = success,
                style = androidx.compose.ui.graphics.drawscope.Stroke(
                    width = strokeWidth,
                    cap = androidx.compose.ui.graphics.StrokeCap.Round,
                    join = androidx.compose.ui.graphics.StrokeJoin.Round,
                ),
            )
        }
        Text(text, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold, color = FaturaColors.Ink)
    }
}

@Composable
private fun GoogleGlyph() {
    // A simplified four-color dot stands in for the Google "G" mark.
    Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
        listOf(Color(0xFF4285F4), Color(0xFFEA4335), Color(0xFFFBBC05), Color(0xFF34A853)).forEach { c ->
            androidx.compose.foundation.layout.Box(modifier = Modifier.size(6.dp).clip(CircleShape).background(c))
        }
    }
}
