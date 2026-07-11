package com.financeapp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// ── API Wrapper ───────────────────────────────────────────────────────────────
@Serializable
data class ApiResponse<T>(
    val success: Boolean,
    val data: T? = null,
    val message: String? = null,
    val meta: PaginationMeta? = null,
)

@Serializable
data class PaginationMeta(
    val page: Int,
    val limit: Int,
    val total: Int,
    @SerialName("totalPages") val totalPages: Int,
    @SerialName("hasNext") val hasNext: Boolean,
    @SerialName("hasPrev") val hasPrev: Boolean,
)

// ── Auth ──────────────────────────────────────────────────────────────────────
@Serializable
data class LoginRequest(val email: String, val password: String)

@Serializable
data class RegisterRequest(
    @SerialName("first_name") val firstName: String,
    @SerialName("last_name") val lastName: String,
    val email: String,
    val password: String,
)

@Serializable
data class AuthTokensDto(
    @SerialName("access_token") val accessToken: String,
    @SerialName("refresh_token") val refreshToken: String,
    @SerialName("expires_in") val expiresIn: Int,
)

@Serializable
data class RefreshRequest(@SerialName("refresh_token") val refreshToken: String)

// ── User ──────────────────────────────────────────────────────────────────────
@Serializable
data class UserDto(
    val id: String,
    val email: String,
    @SerialName("first_name") val firstName: String,
    @SerialName("last_name") val lastName: String,
    @SerialName("avatar_url") val avatarUrl: String? = null,
    @SerialName("phone_number") val phoneNumber: String? = null,
    val currency: String = "USD",
    val locale: String = "en-US",
    val timezone: String = "UTC",
    @SerialName("is_email_verified") val isEmailVerified: Boolean = false,
    @SerialName("is_mfa_enabled") val isMfaEnabled: Boolean = false,
    val role: String = "USER",
    @SerialName("created_at") val createdAt: String,
    @SerialName("last_login_at") val lastLoginAt: String? = null,
)

// ── Account ───────────────────────────────────────────────────────────────────
@Serializable
data class AccountDto(
    val id: String,
    val name: String,
    @SerialName("official_name") val officialName: String? = null,
    val type: String,
    val subtype: String? = null,
    val mask: String? = null,
    @SerialName("institution_name") val institutionName: String? = null,
    @SerialName("institution_logo") val institutionLogo: String? = null,
    val balance: Double = 0.0,
    @SerialName("available_balance") val availableBalance: Double? = null,
    val currency: String = "USD",
    @SerialName("is_manual") val isManual: Boolean = false,
    @SerialName("is_hidden") val isHidden: Boolean = false,
    val color: String? = null,
    val icon: String? = null,
    @SerialName("interest_rate") val interestRate: Double? = null,
    @SerialName("credit_limit") val creditLimit: Double? = null,
)

@Serializable
data class AccountsWrapper(
    val accounts: List<AccountDto>,
    val summary: AccountSummaryDto,
)

@Serializable
data class AccountSummaryDto(
    val assets: Double,
    val liabilities: Double,
    @SerialName("net_worth") val netWorth: Double,
)

@Serializable
data class CreateAccountRequest(
    val name: String,
    val type: String,
    val balance: Double = 0.0,
    val currency: String = "USD",
)

// ── Transaction ───────────────────────────────────────────────────────────────
@Serializable
data class TransactionDto(
    val id: String,
    @SerialName("account_id") val accountId: String,
    @SerialName("category_id") val categoryId: String? = null,
    val amount: Double,
    val currency: String = "USD",
    val date: String,
    val name: String,
    @SerialName("merchant_name") val merchantName: String? = null,
    @SerialName("merchant_logo_url") val merchantLogoUrl: String? = null,
    val note: String? = null,
    val type: String,
    val status: String,
    @SerialName("is_recurring") val isRecurring: Boolean = false,
    @SerialName("is_pending") val isPending: Boolean = false,
    @SerialName("is_hidden") val isHidden: Boolean = false,
    @SerialName("is_flagged") val isFlagged: Boolean = false,
    val category: CategoryDto? = null,
    val account: AccountSummaryItemDto? = null,
    val tags: List<TransactionTagDto>? = null,
)

@Serializable
data class AccountSummaryItemDto(
    val id: String,
    val name: String,
    val type: String,
)

@Serializable
data class TransactionTagDto(
    @SerialName("tag_id") val tagId: String,
    val tag: TagDto? = null,
)

@Serializable
data class TagDto(val id: String, val name: String, val color: String? = null)

@Serializable
data class TransactionsWrapper(val transactions: List<TransactionDto>)

@Serializable
data class CreateTransactionRequest(
    @SerialName("account_id") val accountId: String,
    @SerialName("category_id") val categoryId: String? = null,
    val amount: Double,
    val date: String,
    val name: String,
    val type: String,
    val note: String? = null,
)

// ── Category ──────────────────────────────────────────────────────────────────
@Serializable
data class CategoryDto(
    val id: String,
    val name: String,
    val icon: String? = null,
    val color: String? = null,
    val type: String,
    @SerialName("parent_id") val parentId: String? = null,
    @SerialName("is_system") val isSystem: Boolean = false,
)

@Serializable
data class CategoriesWrapper(val categories: List<CategoryDto>)

// ── Budget ────────────────────────────────────────────────────────────────────
@Serializable
data class BudgetDto(
    val id: String,
    val name: String,
    val period: String,
    @SerialName("start_date") val startDate: String,
    @SerialName("end_date") val endDate: String? = null,
    @SerialName("is_active") val isActive: Boolean = true,
    val items: List<BudgetItemDto> = emptyList(),
)

@Serializable
data class BudgetItemDto(
    val id: String,
    @SerialName("category_id") val categoryId: String,
    val allocated: Double,
    val spent: Double = 0.0,
    val rollover: Boolean = false,
    val category: CategoryDto? = null,
)

@Serializable
data class BudgetsWrapper(val budgets: List<BudgetDto>)

// ── Goal ──────────────────────────────────────────────────────────────────────
@Serializable
data class SavingsGoalDto(
    val id: String,
    val name: String,
    @SerialName("target_amount") val targetAmount: Double,
    @SerialName("current_amount") val currentAmount: Double = 0.0,
    @SerialName("target_date") val targetDate: String? = null,
    val icon: String? = null,
    val color: String? = null,
    val status: String = "IN_PROGRESS",
    val note: String? = null,
    val contributions: List<GoalContributionDto>? = null,
)

@Serializable
data class GoalContributionDto(
    val id: String,
    @SerialName("goal_id") val goalId: String,
    val amount: Double,
    val date: String,
    val note: String? = null,
)

@Serializable
data class GoalsWrapper(val goals: List<SavingsGoalDto>)

@Serializable
data class AddContributionRequest(val amount: Double, val note: String? = null)

// ── Analytics ─────────────────────────────────────────────────────────────────
@Serializable
data class DashboardDto(
    @SerialName("net_worth") val netWorth: Double,
    val accounts: List<AccountSummaryItemDto>,
    @SerialName("monthly_expense") val monthlyExpense: Double,
    @SerialName("monthly_income") val monthlyIncome: Double,
    @SerialName("pending_bills") val pendingBills: Int,
    @SerialName("active_goals") val activeGoals: List<GoalSummaryDto>,
    @SerialName("recent_transactions") val recentTransactions: List<TransactionDto>,
)

@Serializable
data class GoalSummaryDto(
    val id: String,
    val name: String,
    @SerialName("target_amount") val targetAmount: Double,
    @SerialName("current_amount") val currentAmount: Double,
)

@Serializable
data class SpendingByCategoryDto(
    val categories: List<CategorySpendingDto>,
    @SerialName("total_spend") val totalSpend: Double,
)

@Serializable
data class CategorySpendingDto(
    val id: String,
    val name: String,
    val icon: String? = null,
    val color: String? = null,
    val total: Double,
    val count: Int,
    val percentage: Double,
)

@Serializable
data class IncomeExpenseDto(val data: List<MonthlyIEDto>)

@Serializable
data class MonthlyIEDto(
    val month: String,
    val income: Double,
    val expense: Double,
    val net: Double,
)

@Serializable
data class CashFlowDto(
    val inflow: Double,
    val outflow: Double,
    val net: Double,
    @SerialName("transaction_count") val transactionCount: Int,
)

// ── Notification ──────────────────────────────────────────────────────────────
@Serializable
data class NotificationDto(
    val id: String,
    val type: String,
    val title: String,
    val body: String,
    @SerialName("is_read") val isRead: Boolean,
    @SerialName("created_at") val createdAt: String,
)

@Serializable
data class NotificationsWrapper(val notifications: List<NotificationDto>)
