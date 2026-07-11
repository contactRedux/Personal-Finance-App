package com.financeapp.data.repository

import com.financeapp.data.remote.api.FinanceApi
import com.financeapp.data.remote.dto.*
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import javax.inject.Inject
import javax.inject.Singleton

sealed class Result<out T> {
    data class Success<T>(val data: T) : Result<T>()
    data class Error(val message: String, val code: Int = 0) : Result<Nothing>()
    object Loading : Result<Nothing>()
}

@Singleton
class FinanceRepository @Inject constructor(
    private val api: FinanceApi,
) {

    // ── Auth ──────────────────────────────────────────────────────────────────
    suspend fun login(email: String, password: String): Result<AuthTokensDto> = safeApiCall {
        api.login(LoginRequest(email, password)).body()?.data!!
    }

    suspend fun register(firstName: String, lastName: String, email: String, password: String): Result<Unit> = safeApiCall {
        api.register(RegisterRequest(firstName, lastName, email, password))
        Unit
    }

    // ── User ──────────────────────────────────────────────────────────────────
    suspend fun getProfile(): Result<UserDto> = safeApiCall {
        api.getProfile().body()?.data!!
    }

    // ── Accounts ──────────────────────────────────────────────────────────────
    suspend fun getAccounts(): Result<AccountsWrapper> = safeApiCall {
        api.getAccounts().body()?.data!!
    }

    suspend fun createAccount(name: String, type: String, balance: Double, currency: String): Result<AccountDto> = safeApiCall {
        api.createAccount(CreateAccountRequest(name, type, balance, currency)).body()?.data!!["account"]!!
    }

    suspend fun deleteAccount(id: String): Result<Unit> = safeApiCall {
        api.deleteAccount(id)
        Unit
    }

    // ── Transactions ──────────────────────────────────────────────────────────
    suspend fun getTransactions(
        page: Int = 1,
        limit: Int = 20,
        accountId: String? = null,
        categoryId: String? = null,
        type: String? = null,
        startDate: String? = null,
        endDate: String? = null,
        search: String? = null,
    ): Result<List<TransactionDto>> = safeApiCall {
        api.getTransactions(page, limit, accountId, categoryId, type, startDate, endDate, search)
            .body()?.data?.transactions ?: emptyList()
    }

    suspend fun flagTransaction(id: String): Result<Boolean> = safeApiCall {
        api.flagTransaction(id).body()?.data!!["isFlagged"] ?: false
    }

    suspend fun deleteTransaction(id: String): Result<Unit> = safeApiCall {
        api.deleteTransaction(id)
        Unit
    }

    // ── Budgets ───────────────────────────────────────────────────────────────
    suspend fun getBudgets(): Result<List<BudgetDto>> = safeApiCall {
        api.getBudgets().body()?.data?.budgets ?: emptyList()
    }

    // ── Goals ─────────────────────────────────────────────────────────────────
    suspend fun getGoals(): Result<List<SavingsGoalDto>> = safeApiCall {
        api.getGoals().body()?.data?.goals ?: emptyList()
    }

    suspend fun addContribution(goalId: String, amount: Double, note: String?): Result<GoalContributionDto> = safeApiCall {
        api.addContribution(goalId, AddContributionRequest(amount, note)).body()?.data!!["contribution"]!!
    }

    // ── Analytics ─────────────────────────────────────────────────────────────
    suspend fun getDashboard(): Result<DashboardDto> = safeApiCall {
        api.getDashboard().body()?.data!!
    }

    suspend fun getSpendingByCategory(): Result<SpendingByCategoryDto> = safeApiCall {
        api.getSpendingByCategory().body()?.data!!
    }

    suspend fun getIncomeVsExpense(months: Int = 6): Result<IncomeExpenseDto> = safeApiCall {
        api.getIncomeVsExpense(months).body()?.data!!
    }

    suspend fun getCashFlow(): Result<CashFlowDto> = safeApiCall {
        api.getCashFlow().body()?.data!!
    }

    suspend fun getNotifications(): Result<List<NotificationDto>> = safeApiCall {
        api.getNotifications().body()?.data?.notifications ?: emptyList()
    }

    // ── Helper ────────────────────────────────────────────────────────────────
    private suspend fun <T> safeApiCall(call: suspend () -> T): Result<T> = try {
        Result.Success(call())
    } catch (e: Exception) {
        Result.Error(e.message ?: "Unknown error")
    }
}
