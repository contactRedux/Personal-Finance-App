import XCTest
@testable import FinanceApp

// MARK: - AppError / Response Utility Tests

/// Tests for the Double.currencyFormatted extension defined in DashboardView.swift
final class CurrencyFormattingTests: XCTestCase {

    func test_positiveCurrencyFormatting() {
        let result = (1234.56).currencyFormatted
        // Must contain digits and a currency symbol
        XCTAssertFalse(result.isEmpty)
        XCTAssertTrue(result.contains("1,234") || result.contains("1234"),
                      "Expected formatted currency to contain the numeric value, got: \(result)")
    }

    func test_zeroCurrencyFormatting() {
        let result = (0.0).currencyFormatted
        XCTAssertFalse(result.isEmpty)
    }

    func test_negativeCurrencyFormatting() {
        let result = (-99.99).currencyFormatted
        XCTAssertTrue(result.contains("99"), "Expected negative formatting to include value")
    }
}

// MARK: - Model Tests

final class UserModelTests: XCTestCase {

    private func makeUser(firstName: String = "Alice", lastName: String = "Smith") -> User {
        User(
            id: "u1", email: "alice@example.com",
            firstName: firstName, lastName: lastName,
            currency: "USD", locale: "en-US", timezone: "UTC",
            isEmailVerified: true, isMfaEnabled: false, role: "USER",
            createdAt: "2024-01-01T00:00:00Z"
        )
    }

    func test_fullName_concatenatesFirstAndLast() {
        let user = makeUser(firstName: "Alice", lastName: "Smith")
        XCTAssertEqual(user.fullName, "Alice Smith")
    }

    func test_fullName_singleWordFirstAndLast() {
        let user = makeUser(firstName: "Bob", lastName: "X")
        XCTAssertEqual(user.fullName, "Bob X")
    }
}

// MARK: - Account Model Tests

final class AccountModelTests: XCTestCase {

    private func makeAccount(type: Account.AccountType, balance: Double = 1000) -> Account {
        Account(
            id: "a1", name: "Test Account", type: type,
            balance: balance, currency: "USD",
            isManual: true, isHidden: false
        )
    }

    func test_checkingIsNotLiability() {
        XCTAssertFalse(makeAccount(type: .checking).type.isLiability)
    }

    func test_savingsIsNotLiability() {
        XCTAssertFalse(makeAccount(type: .savings).type.isLiability)
    }

    func test_creditCardIsLiability() {
        XCTAssertTrue(makeAccount(type: .creditCard).type.isLiability)
    }

    func test_loanIsLiability() {
        XCTAssertTrue(makeAccount(type: .loan).type.isLiability)
    }

    func test_mortgageIsLiability() {
        XCTAssertTrue(makeAccount(type: .mortgage).type.isLiability)
    }

    func test_investmentIsNotLiability() {
        XCTAssertFalse(makeAccount(type: .investment).type.isLiability)
    }

    func test_accountTypeDisplayNames() {
        XCTAssertEqual(Account.AccountType.checking.displayName, "Checking")
        XCTAssertEqual(Account.AccountType.savings.displayName, "Savings")
        XCTAssertEqual(Account.AccountType.creditCard.displayName, "Credit Card")
        XCTAssertEqual(Account.AccountType.investment.displayName, "Investment")
        XCTAssertEqual(Account.AccountType.loan.displayName, "Loan")
        XCTAssertEqual(Account.AccountType.mortgage.displayName, "Mortgage")
        XCTAssertEqual(Account.AccountType.cash.displayName, "Cash")
        XCTAssertEqual(Account.AccountType.other.displayName, "Other")
    }
}

// MARK: - BudgetItem Model Tests

final class BudgetItemModelTests: XCTestCase {

    private func makeItem(allocated: Double, spent: Double) -> BudgetItem {
        BudgetItem(
            id: "bi1", categoryId: "cat1",
            allocated: allocated, spent: spent, rollover: false
        )
    }

    func test_progress_isProportional() {
        let item = makeItem(allocated: 100, spent: 50)
        XCTAssertEqual(item.progress, 0.5, accuracy: 0.001)
    }

    func test_progress_capsAt1ForOverBudget() {
        let item = makeItem(allocated: 100, spent: 150)
        XCTAssertEqual(item.progress, 1.0)
    }

    func test_progress_isZeroForZeroAllocated() {
        let item = makeItem(allocated: 0, spent: 0)
        XCTAssertEqual(item.progress, 0.0)
    }

    func test_remaining_isPositiveWhenUnderBudget() {
        let item = makeItem(allocated: 100, spent: 30)
        XCTAssertEqual(item.remaining, 70, accuracy: 0.001)
    }

    func test_remaining_isZeroWhenOverBudget() {
        let item = makeItem(allocated: 100, spent: 200)
        XCTAssertEqual(item.remaining, 0)
    }

    func test_isOverBudget_trueWhenSpentExceedsAllocated() {
        XCTAssertTrue(makeItem(allocated: 100, spent: 101).isOverBudget)
    }

    func test_isOverBudget_falseWhenUnder() {
        XCTAssertFalse(makeItem(allocated: 100, spent: 99).isOverBudget)
    }

    func test_isOverBudget_falseWhenEqual() {
        XCTAssertFalse(makeItem(allocated: 100, spent: 100).isOverBudget)
    }
}

// MARK: - SavingsGoal Model Tests

final class SavingsGoalModelTests: XCTestCase {

    private func makeGoal(target: Double, current: Double) -> SavingsGoal {
        SavingsGoal(
            id: "g1", name: "Emergency Fund",
            targetAmount: target, currentAmount: current,
            status: .inProgress
        )
    }

    func test_progress_whenHalfway() {
        let goal = makeGoal(target: 1000, current: 500)
        XCTAssertEqual(goal.progress, 0.5, accuracy: 0.001)
    }

    func test_progress_capsAt1WhenExceedsTarget() {
        let goal = makeGoal(target: 1000, current: 1200)
        XCTAssertEqual(goal.progress, 1.0)
    }

    func test_progress_isZeroForZeroTarget() {
        let goal = makeGoal(target: 0, current: 0)
        XCTAssertEqual(goal.progress, 0.0)
    }

    func test_remaining_isCorrect() {
        let goal = makeGoal(target: 1000, current: 600)
        XCTAssertEqual(goal.remaining, 400, accuracy: 0.001)
    }

    func test_remaining_isZeroWhenReached() {
        let goal = makeGoal(target: 1000, current: 1000)
        XCTAssertEqual(goal.remaining, 0)
    }

    func test_remaining_isZeroWhenExceeded() {
        let goal = makeGoal(target: 1000, current: 1500)
        XCTAssertEqual(goal.remaining, 0)
    }
}

// MARK: - Codable / JSON Round-Trip Tests

final class CodableRoundTripTests: XCTestCase {

    func test_authTokens_decodesFromJSON() throws {
        let json = """
        {"accessToken":"acc.tok.en","refreshToken":"ref.tok.en","expiresIn":900}
        """.data(using: .utf8)!
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        let tokens = try decoder.decode(AuthTokens.self, from: json)
        XCTAssertEqual(tokens.accessToken, "acc.tok.en")
        XCTAssertEqual(tokens.refreshToken, "ref.tok.en")
        XCTAssertEqual(tokens.expiresIn, 900)
    }

    func test_paginationMeta_decodesFromJSON() throws {
        let json = """
        {"page":2,"limit":20,"total":100,"totalPages":5,"hasNext":true,"hasPrev":true}
        """.data(using: .utf8)!
        let meta = try JSONDecoder().decode(PaginationMeta.self, from: json)
        XCTAssertEqual(meta.page, 2)
        XCTAssertEqual(meta.totalPages, 5)
        XCTAssertTrue(meta.hasNext)
        XCTAssertTrue(meta.hasPrev)
    }

    func test_notification_decodesFromJSON() throws {
        let json = """
        {"id":"n1","type":"BUDGET_ALERT","title":"Alert","body":"You hit 90%","isRead":false,"createdAt":"2024-06-01T09:00:00Z"}
        """.data(using: .utf8)!
        let note = try JSONDecoder().decode(Notification.self, from: json)
        XCTAssertEqual(note.id, "n1")
        XCTAssertFalse(note.isRead)
    }

    func test_category_decodesFromJSON() throws {
        let json = """
        {"id":"cat1","name":"Food","type":"EXPENSE","isSystem":true}
        """.data(using: .utf8)!
        let cat = try JSONDecoder().decode(Category.self, from: json)
        XCTAssertEqual(cat.type, .expense)
        XCTAssertTrue(cat.isSystem)
    }
}

// MARK: - Paginate Helper Tests (mirrors backend logic)

final class PaginateHelperTests: XCTestCase {

    struct PaginationResult {
        let page: Int
        let limit: Int
        let total: Int
        var totalPages: Int { guard limit > 0 else { return 0 }; return Int(ceil(Double(total) / Double(limit))) }
        var hasNext: Bool { page < totalPages }
        var hasPrev: Bool { page > 1 }
    }

    func test_hasNextWhenMorePagesExist() {
        let p = PaginationResult(page: 1, limit: 20, total: 40)
        XCTAssertTrue(p.hasNext)
    }

    func test_noNextOnLastPage() {
        let p = PaginationResult(page: 2, limit: 20, total: 40)
        XCTAssertFalse(p.hasNext)
    }

    func test_hasPrevOnPageTwo() {
        let p = PaginationResult(page: 2, limit: 20, total: 40)
        XCTAssertTrue(p.hasPrev)
    }

    func test_noPrevOnFirstPage() {
        let p = PaginationResult(page: 1, limit: 20, total: 40)
        XCTAssertFalse(p.hasPrev)
    }

    func test_totalPagesForExactMultiple() {
        let p = PaginationResult(page: 1, limit: 10, total: 100)
        XCTAssertEqual(p.totalPages, 10)
    }

    func test_totalPagesRoundsUp() {
        let p = PaginationResult(page: 1, limit: 10, total: 101)
        XCTAssertEqual(p.totalPages, 11)
    }

    func test_zeroTotalGivesZeroPages() {
        let p = PaginationResult(page: 1, limit: 20, total: 0)
        XCTAssertEqual(p.totalPages, 0)
    }
}
