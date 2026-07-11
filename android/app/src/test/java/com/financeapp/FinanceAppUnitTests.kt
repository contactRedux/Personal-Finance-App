package com.financeapp

import com.financeapp.data.remote.dto.*
import com.financeapp.data.repository.FinanceRepository
import com.financeapp.data.repository.Result
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.mockito.kotlin.*

/**
 * Unit tests for DTOs, the sealed Result wrapper, and any pure business logic
 * accessible without Android framework dependencies.
 *
 * Note: ViewModel tests that require Hilt / Compose are integration tests and
 * live in androidTest/. These unit tests cover data-layer logic only and run
 * on the JVM with no emulator needed.
 */

// ── Sealed Result ─────────────────────────────────────────────────────────────
class ResultTest {

    @Test
    fun `Result_Success holds data`() {
        val result: Result<String> = Result.Success("hello")
        assertTrue(result is Result.Success)
        assertEquals("hello", (result as Result.Success).data)
    }

    @Test
    fun `Result_Error holds message and default code 0`() {
        val result: Result<Nothing> = Result.Error("not found")
        assertTrue(result is Result.Error)
        assertEquals("not found", (result as Result.Error).message)
        assertEquals(0, result.code)
    }

    @Test
    fun `Result_Error holds custom status code`() {
        val result: Result<Nothing> = Result.Error("unauthorized", 401)
        assertEquals(401, (result as Result.Error).code)
    }

    @Test
    fun `Result_Loading is a singleton object`() {
        val a = Result.Loading
        val b = Result.Loading
        assertSame(a, b)
    }
}

// ── DTO Deserialization Tests (pure Kotlin, no Android) ───────────────────────
class DtoTest {

    @Test
    fun `AuthTokensDto holds all fields`() {
        val dto = AuthTokensDto(
            accessToken = "acc.123",
            refreshToken = "ref.456",
            expiresIn = 900,
        )
        assertEquals("acc.123", dto.accessToken)
        assertEquals("ref.456", dto.refreshToken)
        assertEquals(900, dto.expiresIn)
    }

    @Test
    fun `AccountDto defaults balance to 0`() {
        val dto = AccountDto(id = "a1", name = "Checking", type = "CHECKING")
        assertEquals(0.0, dto.balance, 0.001)
    }

    @Test
    fun `AccountDto defaults currency to USD`() {
        val dto = AccountDto(id = "a1", name = "Savings", type = "SAVINGS")
        assertEquals("USD", dto.currency)
    }

    @Test
    fun `TransactionDto defaults isPending to false`() {
        val dto = TransactionDto(
            id = "tx1", accountId = "a1", amount = 50.0,
            date = "2024-06-01", name = "Coffee", type = "DEBIT", status = "CLEARED",
        )
        assertFalse(dto.isPending)
        assertFalse(dto.isHidden)
        assertFalse(dto.isFlagged)
    }

    @Test
    fun `BudgetDto defaults isActive to true`() {
        val dto = BudgetDto(id = "b1", name = "June", period = "MONTHLY", startDate = "2024-06-01")
        assertTrue(dto.isActive)
    }

    @Test
    fun `BudgetDto defaults items to empty list`() {
        val dto = BudgetDto(id = "b1", name = "June", period = "MONTHLY", startDate = "2024-06-01")
        assertTrue(dto.items.isEmpty())
    }

    @Test
    fun `SavingsGoalDto defaults currentAmount to 0`() {
        val dto = SavingsGoalDto(id = "g1", name = "Vacation", targetAmount = 2000.0)
        assertEquals(0.0, dto.currentAmount, 0.001)
    }

    @Test
    fun `SavingsGoalDto defaults status to IN_PROGRESS`() {
        val dto = SavingsGoalDto(id = "g1", name = "Goal", targetAmount = 1000.0)
        assertEquals("IN_PROGRESS", dto.status)
    }

    @Test
    fun `UserDto defaults currency to USD`() {
        val dto = UserDto(
            id = "u1", email = "a@b.com", firstName = "Alice", lastName = "Smith",
            createdAt = "2024-01-01T00:00:00Z",
        )
        assertEquals("USD", dto.currency)
        assertFalse(dto.isMfaEnabled)
        assertFalse(dto.isEmailVerified)
    }

    @Test
    fun `PaginationMeta holds all fields`() {
        val meta = PaginationMeta(page = 2, limit = 20, total = 100, totalPages = 5, hasNext = true, hasPrev = true)
        assertEquals(2, meta.page)
        assertEquals(5, meta.totalPages)
        assertTrue(meta.hasNext)
    }

    @Test
    fun `NotificationDto isRead is present`() {
        val dto = NotificationDto(
            id = "n1", type = "BUDGET_ALERT", title = "Alert",
            body = "Over 90%", isRead = false, createdAt = "2024-06-01T09:00:00Z",
        )
        assertFalse(dto.isRead)
        assertEquals("BUDGET_ALERT", dto.type)
    }

    @Test
    fun `CategoryDto defaults isSystem to false`() {
        val dto = CategoryDto(id = "cat1", name = "Food", type = "EXPENSE")
        assertFalse(dto.isSystem)
    }

    @Test
    fun `BudgetItemDto defaults spent to 0`() {
        val dto = BudgetItemDto(id = "bi1", categoryId = "cat1", allocated = 500.0)
        assertEquals(0.0, dto.spent, 0.001)
    }
}

// ── Net Worth Calculation Tests ───────────────────────────────────────────────
class NetWorthCalculationTest {

    private fun netWorth(accounts: List<AccountDto>): Double {
        val liabilityTypes = setOf("CREDIT_CARD", "LOAN", "MORTGAGE")
        return accounts.fold(0.0) { acc, a ->
            if (a.type in liabilityTypes) acc - a.balance else acc + a.balance
        }
    }

    @Test
    fun `assets only gives positive net worth`() {
        val accounts = listOf(
            AccountDto("a1", "Checking", "CHECKING", balance = 2000.0),
            AccountDto("a2", "Savings", "SAVINGS", balance = 5000.0),
        )
        assertEquals(7000.0, netWorth(accounts), 0.001)
    }

    @Test
    fun `liabilities reduce net worth`() {
        val accounts = listOf(
            AccountDto("a1", "Checking", "CHECKING", balance = 5000.0),
            AccountDto("a2", "Credit Card", "CREDIT_CARD", balance = 1500.0),
        )
        assertEquals(3500.0, netWorth(accounts), 0.001)
    }

    @Test
    fun `loan and mortgage both reduce net worth`() {
        val accounts = listOf(
            AccountDto("a1", "Checking", "CHECKING", balance = 10000.0),
            AccountDto("a2", "Mortgage", "MORTGAGE", balance = 200000.0),
            AccountDto("a3", "Car Loan", "LOAN", balance = 8000.0),
        )
        assertEquals(-198000.0, netWorth(accounts), 0.001)
    }

    @Test
    fun `empty accounts gives zero net worth`() {
        assertEquals(0.0, netWorth(emptyList()), 0.001)
    }

    @Test
    fun `investment is treated as asset`() {
        val accounts = listOf(AccountDto("a1", "Brokerage", "INVESTMENT", balance = 15000.0))
        assertEquals(15000.0, netWorth(accounts), 0.001)
    }
}

// ── Spending Progress Calculation Tests ───────────────────────────────────────
class SpendingProgressTest {

    private fun progress(allocated: Double, spent: Double): Float =
        if (allocated > 0) (spent / allocated).toFloat().coerceIn(0f, 1f) else 0f

    @Test
    fun `progress is 50 percent when halfway`() {
        assertEquals(0.5f, progress(100.0, 50.0), 0.001f)
    }

    @Test
    fun `progress caps at 1 when over budget`() {
        assertEquals(1.0f, progress(100.0, 150.0), 0.001f)
    }

    @Test
    fun `progress is 0 for zero allocation`() {
        assertEquals(0.0f, progress(0.0, 0.0), 0.001f)
    }

    @Test
    fun `progress is 0 for zero spending`() {
        assertEquals(0.0f, progress(500.0, 0.0), 0.001f)
    }

    @Test
    fun `progress is 1 at exactly budget`() {
        assertEquals(1.0f, progress(200.0, 200.0), 0.001f)
    }
}

// ── Goal Progress Calculation Tests ───────────────────────────────────────────
class GoalProgressTest {

    private fun goalProgress(target: Double, current: Double): Float =
        if (target > 0) (current / target).toFloat().coerceIn(0f, 1f) else 0f

    @Test
    fun `goal at 25 percent`() {
        assertEquals(0.25f, goalProgress(1000.0, 250.0), 0.001f)
    }

    @Test
    fun `goal complete at 100 percent`() {
        assertEquals(1.0f, goalProgress(1000.0, 1000.0), 0.001f)
    }

    @Test
    fun `goal exceeding target clamps to 1`() {
        assertEquals(1.0f, goalProgress(1000.0, 1500.0), 0.001f)
    }

    @Test
    fun `goal with zero target gives 0`() {
        assertEquals(0.0f, goalProgress(0.0, 0.0), 0.001f)
    }
}

// ── Transaction Balance Delta Tests ──────────────────────────────────────────
class TransactionBalanceDeltaTest {

    private fun delta(type: String, amount: Double): Double =
        if (type == "CREDIT") amount else -amount

    @Test
    fun `CREDIT adds to balance`() {
        assertEquals(100.0, delta("CREDIT", 100.0), 0.001)
    }

    @Test
    fun `DEBIT subtracts from balance`() {
        assertEquals(-50.0, delta("DEBIT", 50.0), 0.001)
    }

    @Test
    fun `TRANSFER subtracts from balance`() {
        assertEquals(-200.0, delta("TRANSFER", 200.0), 0.001)
    }
}

// ── Pagination Calculation Tests ──────────────────────────────────────────────
class PaginationTest {

    data class PageMeta(val page: Int, val limit: Int, val total: Int) {
        val totalPages: Int get() = if (limit > 0) Math.ceil(total.toDouble() / limit).toInt() else 0
        val hasNext: Boolean get() = page < totalPages
        val hasPrev: Boolean get() = page > 1
    }

    @Test
    fun `first page of two has next`() {
        assertTrue(PageMeta(1, 20, 40).hasNext)
    }

    @Test
    fun `second page of two has no next`() {
        assertFalse(PageMeta(2, 20, 40).hasNext)
    }

    @Test
    fun `first page has no prev`() {
        assertFalse(PageMeta(1, 20, 40).hasPrev)
    }

    @Test
    fun `second page has prev`() {
        assertTrue(PageMeta(2, 20, 40).hasPrev)
    }

    @Test
    fun `zero total gives zero pages`() {
        assertEquals(0, PageMeta(1, 20, 0).totalPages)
    }

    @Test
    fun `total that doesnt divide evenly rounds up`() {
        assertEquals(6, PageMeta(1, 10, 55).totalPages)
    }
}
