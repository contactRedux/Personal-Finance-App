package com.financeapp.ui.settings

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.financeapp.ui.auth.AuthViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(authViewModel: AuthViewModel = hiltViewModel()) {
    val uiState by authViewModel.uiState.collectAsState()

    Scaffold(topBar = { TopAppBar(title = { Text("Settings") }) }) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item {
                SettingsSection("Account") {
                    SettingsItem("Edit Profile", Icons.Default.Person, onClick = {})
                    SettingsItem("Change Password", Icons.Default.Lock, onClick = {})
                    SettingsItem("Two-Factor Auth", Icons.Default.Security, onClick = {})
                }
            }
            item {
                SettingsSection("Notifications") {
                    SettingsItem("Budget Alerts", Icons.Default.Notifications, onClick = {})
                    SettingsItem("Transaction Alerts", Icons.Default.NotificationsActive, onClick = {})
                    SettingsItem("Goal Milestones", Icons.Default.EmojiEvents, onClick = {})
                }
            }
            item {
                SettingsSection("Connections") {
                    SettingsItem("Link Bank Account (Plaid)", Icons.Default.AccountBalance, onClick = {})
                }
            }
            item {
                SettingsSection("Data") {
                    SettingsItem("Export Data (CSV)", Icons.Default.FileDownload, onClick = {})
                    SettingsItem("Export Data (PDF)", Icons.Default.PictureAsPdf, onClick = {})
                }
            }
            item {
                SettingsSection("Privacy & Legal") {
                    SettingsItem("Privacy Policy", Icons.Default.PrivacyTip, onClick = {})
                    SettingsItem("Terms of Service", Icons.Default.Gavel, onClick = {})
                    SettingsItem("Delete Account", Icons.Default.DeleteForever, onClick = {})
                }
            }
            item {
                Spacer(Modifier.height(8.dp))
                OutlinedButton(
                    onClick = { authViewModel.logout() },
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
                ) {
                    Icon(Icons.Default.Logout, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("Sign Out")
                }
            }
        }
    }
}

@Composable
private fun SettingsSection(title: String, content: @Composable () -> Unit) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column {
            Text(
                title,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
            )
            HorizontalDivider()
            content()
        }
    }
}

@Composable
private fun SettingsItem(
    title: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit,
) {
    ListItem(
        headlineContent = { Text(title) },
        leadingContent = { Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary) },
        trailingContent = { Icon(Icons.Default.ChevronRight, contentDescription = null) },
        modifier = Modifier.fillMaxWidth(),
    )
}
