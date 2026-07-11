package com.financeapp.ui.accounts

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.financeapp.data.remote.dto.AccountDto
import com.financeapp.data.repository.FinanceRepository
import com.financeapp.data.repository.Result
import com.financeapp.ui.dashboard.toCurrency
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

// ── ViewModel ─────────────────────────────────────────────────────────────────
data class AccountsUiState(
    val isLoading: Boolean = false,
    val accounts: List<AccountDto> = emptyList(),
    val assets: Double = 0.0,
    val liabilities: Double = 0.0,
    val netWorth: Double = 0.0,
    val error: String? = null,
)

@HiltViewModel
class AccountsViewModel @Inject constructor(
    private val repository: FinanceRepository,
) : ViewModel() {
    private val _uiState = MutableStateFlow(AccountsUiState())
    val uiState: StateFlow<AccountsUiState> = _uiState.asStateFlow()

    init { load() }

    fun load() {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isLoading = true, error = null)
            when (val result = repository.getAccounts()) {
                is Result.Success -> _uiState.value = AccountsUiState(
                    accounts = result.data.accounts,
                    assets = result.data.summary.assets,
                    liabilities = result.data.summary.liabilities,
                    netWorth = result.data.summary.netWorth,
                )
                is Result.Error -> _uiState.value = AccountsUiState(error = result.message)
                else -> Unit
            }
        }
    }
}

// ── Screen ────────────────────────────────────────────────────────────────────
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AccountsScreen(viewModel: AccountsViewModel = hiltViewModel()) {
    val uiState by viewModel.uiState.collectAsState()
    var showAddSheet by remember { mutableStateOf(false) }

    Scaffold(
        topBar = { TopAppBar(title = { Text("Accounts") }) },
        floatingActionButton = {
            FloatingActionButton(onClick = { showAddSheet = true }) {
                Icon(Icons.Default.Add, contentDescription = "Add Account")
            }
        },
    ) { padding ->
        if (uiState.isLoading) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                item {
                    NetWorthSummary(uiState.assets, uiState.liabilities, uiState.netWorth)
                }
                items(uiState.accounts) { account ->
                    AccountCard(account)
                }
            }
        }
    }
}

@Composable
private fun NetWorthSummary(assets: Double, liabilities: Double, netWorth: Double) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Net Worth", style = MaterialTheme.typography.titleMedium)
            Text(netWorth.toCurrency(), style = MaterialTheme.typography.headlineMedium)
            HorizontalDivider()
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    Text("Assets", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(assets.toCurrency(), style = MaterialTheme.typography.bodyLarge, color = Color(0xFF4CAF50))
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text("Liabilities", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(liabilities.toCurrency(), style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.error)
                }
            }
        }
    }
}

@Composable
private fun AccountCard(account: AccountDto) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Icon(
                imageVector = when (account.type) {
                    "CHECKING" -> Icons.Default.AccountBalance
                    "SAVINGS" -> Icons.Default.Savings
                    "CREDIT_CARD" -> Icons.Default.CreditCard
                    "INVESTMENT" -> Icons.Default.TrendingUp
                    else -> Icons.Default.AccountBalanceWallet
                },
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(32.dp),
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(account.name, style = MaterialTheme.typography.bodyLarge)
                Text(account.type.replace("_", " "), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                account.institutionName?.let {
                    Text(it, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(account.balance.toCurrency(), style = MaterialTheme.typography.titleMedium)
                account.mask?.let {
                    Text("••$it", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}
