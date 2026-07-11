package com.financeapp.ui.transactions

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
import com.financeapp.data.remote.dto.TransactionDto
import com.financeapp.data.repository.FinanceRepository
import com.financeapp.data.repository.Result
import com.financeapp.ui.dashboard.toCurrency
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

// ── ViewModel ─────────────────────────────────────────────────────────────────
data class TransactionsUiState(
    val isLoading: Boolean = false,
    val transactions: List<TransactionDto> = emptyList(),
    val page: Int = 1,
    val hasMore: Boolean = true,
    val searchText: String = "",
    val error: String? = null,
)

@HiltViewModel
class TransactionsViewModel @Inject constructor(
    private val repository: FinanceRepository,
) : ViewModel() {
    private val _uiState = MutableStateFlow(TransactionsUiState())
    val uiState: StateFlow<TransactionsUiState> = _uiState.asStateFlow()

    init { load() }

    fun load(reset: Boolean = false) {
        val currentState = _uiState.value
        if (!currentState.hasMore && !reset) return
        val page = if (reset) 1 else currentState.page

        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isLoading = true, error = null)
            if (reset) _uiState.value = _uiState.value.copy(transactions = emptyList(), page = 1, hasMore = true)

            when (val result = repository.getTransactions(page = page, search = currentState.searchText.ifBlank { null })) {
                is Result.Success -> {
                    val newTxs = result.data
                    _uiState.value = _uiState.value.copy(
                        isLoading = false,
                        transactions = if (reset) newTxs else (_uiState.value.transactions + newTxs),
                        page = page + 1,
                        hasMore = newTxs.size >= 20,
                    )
                }
                is Result.Error -> _uiState.value = _uiState.value.copy(isLoading = false, error = result.message)
                else -> Unit
            }
        }
    }

    fun updateSearch(query: String) {
        _uiState.value = _uiState.value.copy(searchText = query)
        load(reset = true)
    }

    fun flagTransaction(id: String) {
        viewModelScope.launch { repository.flagTransaction(id) }
    }
}

// ── Screen ────────────────────────────────────────────────────────────────────
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TransactionsScreen(viewModel: TransactionsViewModel = hiltViewModel()) {
    val uiState by viewModel.uiState.collectAsState()
    var searchText by remember { mutableStateOf("") }

    val grouped = uiState.transactions.groupBy { it.date.take(10) }

    Scaffold(
        topBar = {
            TopAppBar(title = { Text("Transactions") })
        },
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            SearchBar(
                query = searchText,
                onQueryChange = { searchText = it },
                onSearch = { viewModel.updateSearch(it) },
                active = false,
                onActiveChange = {},
                placeholder = { Text("Search transactions…") },
                leadingIcon = { Icon(Icons.Default.Search, null) },
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
            ) {}

            if (uiState.isLoading && uiState.transactions.isEmpty()) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    grouped.keys.sortedDescending().forEach { date ->
                        item {
                            Text(date, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(vertical = 8.dp))
                        }
                        items(grouped[date] ?: emptyList()) { tx ->
                            TransactionListItem(tx, onFlag = { viewModel.flagTransaction(tx.id) })
                        }
                    }
                    if (uiState.hasMore) {
                        item {
                            Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.Center) {
                                CircularProgressIndicator()
                            }
                            LaunchedEffect(Unit) { viewModel.load() }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TransactionListItem(tx: TransactionDto, onFlag: () -> Unit) {
    Card(modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Surface(
                shape = MaterialTheme.shapes.small,
                color = if (tx.type == "CREDIT") Color(0xFF4CAF50).copy(alpha = 0.15f) else MaterialTheme.colorScheme.errorContainer,
                modifier = Modifier.size(40.dp),
            ) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = if (tx.type == "CREDIT") Icons.Default.ArrowDownward else Icons.Default.ArrowUpward,
                        contentDescription = null,
                        tint = if (tx.type == "CREDIT") Color(0xFF4CAF50) else MaterialTheme.colorScheme.error,
                    )
                }
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(tx.name, style = MaterialTheme.typography.bodyMedium, maxLines = 1)
                Text(tx.category?.name ?: "Uncategorized", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    "${if (tx.type == "CREDIT") "+" else "-"}${tx.amount.toCurrency()}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (tx.type == "CREDIT") Color(0xFF4CAF50) else MaterialTheme.colorScheme.onSurface,
                )
                if (tx.isFlagged) Icon(Icons.Default.Flag, contentDescription = null, tint = MaterialTheme.colorScheme.tertiary, modifier = Modifier.size(12.dp))
            }
        }
    }
}
