package com.financeapp.ui.analytics

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.financeapp.data.remote.dto.CashFlowDto
import com.financeapp.data.remote.dto.IncomeExpenseDto
import com.financeapp.data.remote.dto.SpendingByCategoryDto
import com.financeapp.data.repository.FinanceRepository
import com.financeapp.data.repository.Result
import com.financeapp.ui.dashboard.toCurrency
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

// ── ViewModel ─────────────────────────────────────────────────────────────────
data class AnalyticsUiState(
    val isLoading: Boolean = false,
    val cashFlow: CashFlowDto? = null,
    val spendingByCategory: SpendingByCategoryDto? = null,
    val incomeVsExpense: IncomeExpenseDto? = null,
    val error: String? = null,
)

@HiltViewModel
class AnalyticsViewModel @Inject constructor(
    private val repository: FinanceRepository,
) : ViewModel() {
    private val _uiState = MutableStateFlow(AnalyticsUiState())
    val uiState: StateFlow<AnalyticsUiState> = _uiState.asStateFlow()

    init { load() }

    fun load() {
        viewModelScope.launch {
            _uiState.value = AnalyticsUiState(isLoading = true)
            val cashFlow = async { repository.getCashFlow() }
            val spending = async { repository.getSpendingByCategory() }
            val ie = async { repository.getIncomeVsExpense() }
            _uiState.value = AnalyticsUiState(
                cashFlow = (cashFlow.await() as? Result.Success)?.data,
                spendingByCategory = (spending.await() as? Result.Success)?.data,
                incomeVsExpense = (ie.await() as? Result.Success)?.data,
            )
        }
    }
}

// ── Screen ────────────────────────────────────────────────────────────────────
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AnalyticsScreen(viewModel: AnalyticsViewModel = hiltViewModel()) {
    val uiState by viewModel.uiState.collectAsState()

    Scaffold(topBar = { TopAppBar(title = { Text("Analytics") }) }) { padding ->
        if (uiState.isLoading) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                uiState.cashFlow?.let { cf ->
                    item { CashFlowCard(cf) }
                }
                uiState.spendingByCategory?.let { sc ->
                    item { SpendingByCategoryCard(sc) }
                }
                uiState.incomeVsExpense?.let { ie ->
                    item { IncomeVsExpenseCard(ie) }
                }
            }
        }
    }
}

@Composable
private fun CashFlowCard(cashFlow: CashFlowDto) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Cash Flow", style = MaterialTheme.typography.titleMedium)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("In", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(cashFlow.inflow.toCurrency(), style = MaterialTheme.typography.titleMedium, color = Color(0xFF4CAF50))
                }
                VerticalDivider(modifier = Modifier.height(40.dp))
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("Out", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(cashFlow.outflow.toCurrency(), style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.error)
                }
                VerticalDivider(modifier = Modifier.height(40.dp))
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("Net", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(cashFlow.net.toCurrency(), style = MaterialTheme.typography.titleMedium,
                        color = if (cashFlow.net >= 0) Color(0xFF4CAF50) else MaterialTheme.colorScheme.error)
                }
            }
        }
    }
}

@Composable
private fun SpendingByCategoryCard(data: SpendingByCategoryDto) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Spending by Category", style = MaterialTheme.typography.titleMedium)
            Text("Total: ${data.totalSpend.toCurrency()}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            HorizontalDivider()
            data.categories.take(8).forEach { cat ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(cat.name, style = MaterialTheme.typography.bodySmall, modifier = Modifier.width(100.dp))
                    LinearProgressIndicator(progress = { (cat.percentage / 100f).toFloat() }, modifier = Modifier.weight(1f))
                    Text(cat.total.toCurrency(), style = MaterialTheme.typography.labelSmall)
                }
            }
        }
    }
}

@Composable
private fun IncomeVsExpenseCard(data: IncomeExpenseDto) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Income vs Expenses (6 months)", style = MaterialTheme.typography.titleMedium)
            data.data.takeLast(6).forEach { month ->
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(month.month, style = MaterialTheme.typography.bodySmall, modifier = Modifier.width(64.dp))
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        LinearProgressIndicator(progress = { 1f }, modifier = Modifier.fillMaxWidth(), color = Color(0xFF4CAF50))
                        LinearProgressIndicator(
                            progress = { if (month.income > 0) (month.expense / month.income).toFloat().coerceIn(0f, 1f) else 0f },
                            modifier = Modifier.fillMaxWidth(),
                            color = MaterialTheme.colorScheme.error,
                        )
                    }
                    Text(month.net.toCurrency(), style = MaterialTheme.typography.labelSmall,
                        color = if (month.net >= 0) Color(0xFF4CAF50) else MaterialTheme.colorScheme.error)
                }
            }
        }
    }
}
