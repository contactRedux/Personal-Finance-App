package com.financeapp.ui.budget

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.financeapp.data.remote.dto.BudgetDto
import com.financeapp.data.repository.FinanceRepository
import com.financeapp.data.repository.Result
import com.financeapp.ui.dashboard.toCurrency
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

// ── ViewModel ─────────────────────────────────────────────────────────────────
@HiltViewModel
class BudgetViewModel @Inject constructor(
    private val repository: FinanceRepository,
) : ViewModel() {
    private val _budgets = MutableStateFlow<List<BudgetDto>>(emptyList())
    val budgets: StateFlow<List<BudgetDto>> = _budgets.asStateFlow()
    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    init { load() }

    fun load() {
        viewModelScope.launch {
            _isLoading.value = true
            if (repository.getBudgets() is Result.Success) {
                _budgets.value = (repository.getBudgets() as Result.Success).data
            }
            _isLoading.value = false
        }
    }
}

// ── Screen ────────────────────────────────────────────────────────────────────
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BudgetScreen(viewModel: BudgetViewModel = hiltViewModel()) {
    val budgets by viewModel.budgets.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()

    Scaffold(
        topBar = { TopAppBar(title = { Text("Budgets") }) },
        floatingActionButton = {
            FloatingActionButton(onClick = { /* Add budget */ }) { Icon(Icons.Default.Add, null) }
        },
    ) { padding ->
        if (isLoading) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
        } else if (budgets.isEmpty()) {
            Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                Text("No budgets yet. Create one to start tracking.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(budgets) { budget -> BudgetCard(budget) }
            }
        }
    }
}

@Composable
private fun BudgetCard(budget: BudgetDto) {
    val totalAllocated = budget.items.sumOf { it.allocated }
    val totalSpent = budget.items.sumOf { it.spent }
    val progress = if (totalAllocated > 0) (totalSpent / totalAllocated).toFloat().coerceIn(0f, 1f) else 0f

    Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(budget.name, style = MaterialTheme.typography.titleMedium)
                FilterChip(selected = true, onClick = {}, label = { Text(budget.period.lowercase().replaceFirstChar { it.uppercase() }) })
            }
            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier.fillMaxWidth().clip(MaterialTheme.shapes.small),
                color = when {
                    progress > 0.9f -> MaterialTheme.colorScheme.error
                    progress > 0.7f -> MaterialTheme.colorScheme.tertiary
                    else -> MaterialTheme.colorScheme.primary
                },
            )
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(totalSpent.toCurrency(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text("of ${totalAllocated.toCurrency()}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            HorizontalDivider()
            budget.items.forEach { item ->
                val itemProgress = if (item.allocated > 0) (item.spent / item.allocated).toFloat().coerceIn(0f, 1f) else 0f
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(item.category?.name ?: "-", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                    LinearProgressIndicator(progress = { itemProgress }, modifier = Modifier.weight(2f).clip(MaterialTheme.shapes.extraSmall))
                    Text(item.spent.toCurrency(), style = MaterialTheme.typography.labelSmall)
                }
            }
        }
    }
}
