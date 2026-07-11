package com.financeapp.data.remote.api

import com.financeapp.data.remote.dto.*
import retrofit2.Response
import retrofit2.http.*

interface FinanceApi {

    // ── Auth ─────────────────────────────────────────────────────────────────
    @POST("auth/register")
    suspend fun register(@Body body: RegisterRequest): Response<ApiResponse<Map<String, UserDto>>>

    @POST("auth/login")
    suspend fun login(@Body body: LoginRequest): Response<ApiResponse<AuthTokensDto>>

    @POST("auth/refresh")
    suspend fun refresh(@Body body: RefreshRequest): Response<ApiResponse<AuthTokensDto>>

    @POST("auth/logout")
    suspend fun logout(): Response<ApiResponse<Unit>>

    @GET("auth/mfa/setup")
    suspend fun setupMfa(): Response<ApiResponse<Map<String, String>>>

    @POST("auth/mfa/enable")
    suspend fun enableMfa(@Body body: Map<String, String>): Response<ApiResponse<Unit>>

    @POST("auth/forgot-password")
    suspend fun forgotPassword(@Body body: Map<String, String>): Response<ApiResponse<Unit>>

    // ── User ──────────────────────────────────────────────────────────────────
    @GET("users/me")
    suspend fun getProfile(): Response<ApiResponse<UserDto>>

    @PATCH("users/me")
    suspend fun updateProfile(@Body body: Map<String, String>): Response<ApiResponse<UserDto>>

    @POST("users/me/change-password")
    suspend fun changePassword(@Body body: Map<String, String>): Response<ApiResponse<Unit>>

    @GET("users/me/notifications")
    suspend fun getNotifications(): Response<ApiResponse<NotificationsWrapper>>

    @PATCH("users/me/notifications/{id}/read")
    suspend fun markNotificationRead(@Path("id") id: String): Response<ApiResponse<Unit>>

    @POST("users/me/notifications/read-all")
    suspend fun markAllNotificationsRead(): Response<ApiResponse<Unit>>

    // ── Accounts ──────────────────────────────────────────────────────────────
    @GET("accounts")
    suspend fun getAccounts(): Response<ApiResponse<AccountsWrapper>>

    @POST("accounts")
    suspend fun createAccount(@Body body: CreateAccountRequest): Response<ApiResponse<Map<String, AccountDto>>>

    @GET("accounts/{id}")
    suspend fun getAccount(@Path("id") id: String): Response<ApiResponse<Map<String, AccountDto>>>

    @PATCH("accounts/{id}")
    suspend fun updateAccount(@Path("id") id: String, @Body body: Map<String, String>): Response<ApiResponse<Map<String, AccountDto>>>

    @DELETE("accounts/{id}")
    suspend fun deleteAccount(@Path("id") id: String): Response<ApiResponse<Unit>>

    @POST("accounts/plaid/link-token")
    suspend fun createPlaidLinkToken(): Response<ApiResponse<Map<String, String>>>

    @POST("accounts/plaid/exchange")
    suspend fun exchangePlaidToken(@Body body: Map<String, String>): Response<ApiResponse<List<AccountDto>>>

    // ── Transactions ──────────────────────────────────────────────────────────
    @GET("transactions")
    suspend fun getTransactions(
        @Query("page") page: Int = 1,
        @Query("limit") limit: Int = 20,
        @Query("accountId") accountId: String? = null,
        @Query("categoryId") categoryId: String? = null,
        @Query("type") type: String? = null,
        @Query("startDate") startDate: String? = null,
        @Query("endDate") endDate: String? = null,
        @Query("search") search: String? = null,
        @Query("minAmount") minAmount: Double? = null,
        @Query("maxAmount") maxAmount: Double? = null,
    ): Response<ApiResponse<TransactionsWrapper>>

    @POST("transactions")
    suspend fun createTransaction(@Body body: CreateTransactionRequest): Response<ApiResponse<Map<String, TransactionDto>>>

    @GET("transactions/{id}")
    suspend fun getTransaction(@Path("id") id: String): Response<ApiResponse<Map<String, TransactionDto>>>

    @PATCH("transactions/{id}")
    suspend fun updateTransaction(@Path("id") id: String, @Body body: Map<String, Any>): Response<ApiResponse<Map<String, TransactionDto>>>

    @DELETE("transactions/{id}")
    suspend fun deleteTransaction(@Path("id") id: String): Response<ApiResponse<Unit>>

    @POST("transactions/{id}/flag")
    suspend fun flagTransaction(@Path("id") id: String): Response<ApiResponse<Map<String, Boolean>>>

    @POST("transactions/bulk/categorize")
    suspend fun bulkCategorize(@Body body: Map<String, Any>): Response<ApiResponse<Map<String, Int>>>

    // ── Categories ────────────────────────────────────────────────────────────
    @GET("users/categories")
    suspend fun getCategories(): Response<ApiResponse<CategoriesWrapper>>

    @POST("users/categories")
    suspend fun createCategory(@Body body: Map<String, String>): Response<ApiResponse<Map<String, CategoryDto>>>

    @DELETE("users/categories/{id}")
    suspend fun deleteCategory(@Path("id") id: String): Response<ApiResponse<Unit>>

    // ── Budgets ───────────────────────────────────────────────────────────────
    @GET("budgets")
    suspend fun getBudgets(): Response<ApiResponse<BudgetsWrapper>>

    @POST("budgets")
    suspend fun createBudget(@Body body: Map<String, Any>): Response<ApiResponse<Map<String, BudgetDto>>>

    @GET("budgets/{id}")
    suspend fun getBudget(@Path("id") id: String): Response<ApiResponse<Map<String, BudgetDto>>>

    @PATCH("budgets/{id}")
    suspend fun updateBudget(@Path("id") id: String, @Body body: Map<String, Any>): Response<ApiResponse<Map<String, BudgetDto>>>

    @DELETE("budgets/{id}")
    suspend fun deleteBudget(@Path("id") id: String): Response<ApiResponse<Unit>>

    @GET("budgets/{id}/progress")
    suspend fun getBudgetProgress(@Path("id") id: String): Response<ApiResponse<Map<String, Any>>>

    // ── Goals ─────────────────────────────────────────────────────────────────
    @GET("goals")
    suspend fun getGoals(): Response<ApiResponse<GoalsWrapper>>

    @POST("goals")
    suspend fun createGoal(@Body body: Map<String, Any>): Response<ApiResponse<Map<String, SavingsGoalDto>>>

    @GET("goals/{id}")
    suspend fun getGoal(@Path("id") id: String): Response<ApiResponse<Map<String, SavingsGoalDto>>>

    @PATCH("goals/{id}")
    suspend fun updateGoal(@Path("id") id: String, @Body body: Map<String, Any>): Response<ApiResponse<Map<String, SavingsGoalDto>>>

    @DELETE("goals/{id}")
    suspend fun deleteGoal(@Path("id") id: String): Response<ApiResponse<Unit>>

    @POST("goals/{id}/contributions")
    suspend fun addContribution(
        @Path("id") id: String,
        @Body body: AddContributionRequest,
    ): Response<ApiResponse<Map<String, GoalContributionDto>>>

    // ── Analytics ─────────────────────────────────────────────────────────────
    @GET("analytics/dashboard")
    suspend fun getDashboard(): Response<ApiResponse<DashboardDto>>

    @GET("analytics/spending-by-category")
    suspend fun getSpendingByCategory(
        @Query("startDate") startDate: String? = null,
        @Query("endDate") endDate: String? = null,
    ): Response<ApiResponse<SpendingByCategoryDto>>

    @GET("analytics/income-vs-expense")
    suspend fun getIncomeVsExpense(@Query("months") months: Int = 6): Response<ApiResponse<IncomeExpenseDto>>

    @GET("analytics/net-worth-trend")
    suspend fun getNetWorthTrend(@Query("months") months: Int = 12): Response<ApiResponse<Map<String, Any>>>

    @GET("analytics/cash-flow")
    suspend fun getCashFlow(
        @Query("startDate") startDate: String? = null,
        @Query("endDate") endDate: String? = null,
    ): Response<ApiResponse<CashFlowDto>>

    @GET("analytics/top-merchants")
    suspend fun getTopMerchants(
        @Query("startDate") startDate: String? = null,
        @Query("endDate") endDate: String? = null,
        @Query("limit") limit: Int = 10,
    ): Response<ApiResponse<Map<String, Any>>>

    @GET("analytics/spending-trend")
    suspend fun getSpendingTrend(
        @Query("categoryId") categoryId: String? = null,
        @Query("months") months: Int = 6,
    ): Response<ApiResponse<Map<String, Any>>>
}
