import Foundation
import Combine

// MARK: - Dashboard ViewModel
@MainActor
final class DashboardViewModel: ObservableObject {
    @Published var summary: DashboardSummary?
    @Published var isLoading = false
    @Published var error: String?

    func load() async {
        isLoading = true
        error = nil
        defer { isLoading = false }

        do {
            struct Wrapper: Codable { let summary: DashboardSummary }
            // Note: API returns flat object, adjust per actual response shape
            summary = try await APIClient.shared.request(
                Endpoint(path: "/analytics/dashboard", method: .get),
                responseType: DashboardSummary.self
            )
        } catch {
            self.error = error.localizedDescription
        }
    }
}

// MARK: - Accounts ViewModel
@MainActor
final class AccountsViewModel: ObservableObject {
    @Published var accounts: [Account] = []
    @Published var assets: Double = 0
    @Published var liabilities: Double = 0
    @Published var netWorth: Double = 0
    @Published var isLoading = false
    @Published var error: String?

    struct AccountsResponse: Codable {
        var accounts: [Account]
        var summary: AccountSummaryTotals
    }
    struct AccountSummaryTotals: Codable {
        var assets: Double
        var liabilities: Double
        var netWorth: Double
    }

    func load() async {
        isLoading = true
        error = nil
        defer { isLoading = false }

        do {
            let response = try await APIClient.shared.request(
                Endpoint(path: "/accounts", method: .get),
                responseType: AccountsResponse.self
            )
            accounts = response.accounts
            assets = response.summary.assets
            liabilities = response.summary.liabilities
            netWorth = response.summary.netWorth
        } catch {
            self.error = error.localizedDescription
        }
    }

    func createAccount(name: String, type: Account.AccountType, balance: Double, currency: String) async throws {
        struct Body: Encodable { let name: String; let type: String; let balance: Double; let currency: String }
        struct Wrapper: Codable { let account: Account }

        let response = try await APIClient.shared.request(
            Endpoint(path: "/accounts", method: .post, body: Body(name: name, type: type.rawValue, balance: balance, currency: currency)),
            responseType: Wrapper.self
        )
        accounts.append(response.account)
    }

    func deleteAccount(_ id: String) async throws {
        try await APIClient.shared.requestNoContent(
            Endpoint(path: "/accounts/\(id)", method: .delete)
        )
        accounts.removeAll { $0.id == id }
    }
}

// MARK: - Transactions ViewModel
@MainActor
final class TransactionsViewModel: ObservableObject {
    @Published var transactions: [Transaction] = []
    @Published var isLoading = false
    @Published var error: String?
    @Published var page = 1
    @Published var hasMore = true

    var searchText = ""
    var selectedAccountId: String?
    var selectedCategoryId: String?
    var startDate: Date?
    var endDate: Date?

    func load(reset: Bool = false) async {
        if reset { page = 1; transactions = []; hasMore = true }
        guard hasMore else { return }

        isLoading = true
        error = nil
        defer { isLoading = false }

        var queryItems = [
            URLQueryItem(name: "page", value: "\(page)"),
            URLQueryItem(name: "limit", value: "20"),
        ]
        if !searchText.isEmpty { queryItems.append(URLQueryItem(name: "search", value: searchText)) }
        if let id = selectedAccountId { queryItems.append(URLQueryItem(name: "accountId", value: id)) }
        if let id = selectedCategoryId { queryItems.append(URLQueryItem(name: "categoryId", value: id)) }

        do {
            let response = try await APIClient.shared.request(
                Endpoint(path: "/transactions", method: .get, queryItems: queryItems),
                responseType: TransactionListResponse.self
            )
            if reset { transactions = response.transactions } else { transactions.append(contentsOf: response.transactions) }
            hasMore = response.transactions.count == 20
            page += 1
        } catch {
            self.error = error.localizedDescription
        }
    }

    func delete(_ id: String) async throws {
        try await APIClient.shared.requestNoContent(
            Endpoint(path: "/transactions/\(id)", method: .delete)
        )
        transactions.removeAll { $0.id == id }
    }

    func toggleFlag(_ transaction: Transaction) async throws {
        struct Wrapper: Codable { let isFlagged: Bool }
        let result = try await APIClient.shared.request(
            Endpoint(path: "/transactions/\(transaction.id)/flag", method: .post),
            responseType: Wrapper.self
        )
        if let idx = transactions.firstIndex(where: { $0.id == transaction.id }) {
            transactions[idx].isFlagged = result.isFlagged
        }
    }
}

// MARK: - Budget ViewModel
@MainActor
final class BudgetViewModel: ObservableObject {
    @Published var budgets: [Budget] = []
    @Published var isLoading = false
    @Published var error: String?

    struct BudgetsWrapper: Codable { var budgets: [Budget] }

    func load() async {
        isLoading = true; defer { isLoading = false }
        do {
            let response = try await APIClient.shared.request(
                Endpoint(path: "/budgets", method: .get),
                responseType: BudgetsWrapper.self
            )
            budgets = response.budgets
        } catch { self.error = error.localizedDescription }
    }
}

// MARK: - Goals ViewModel
@MainActor
final class GoalsViewModel: ObservableObject {
    @Published var goals: [SavingsGoal] = []
    @Published var isLoading = false
    @Published var error: String?

    struct GoalsWrapper: Codable { var goals: [SavingsGoal] }

    func load() async {
        isLoading = true; defer { isLoading = false }
        do {
            let response = try await APIClient.shared.request(
                Endpoint(path: "/goals", method: .get),
                responseType: GoalsWrapper.self
            )
            goals = response.goals
        } catch { self.error = error.localizedDescription }
    }

    func addContribution(goalId: String, amount: Double, note: String?) async throws {
        struct Body: Encodable { let amount: Double; let note: String? }
        struct ContributionWrapper: Codable { let contribution: GoalContribution }
        let _ = try await APIClient.shared.request(
            Endpoint(path: "/goals/\(goalId)/contributions", method: .post, body: Body(amount: amount, note: note)),
            responseType: ContributionWrapper.self
        )
        await load()
    }
}

// MARK: - Analytics ViewModel
@MainActor
final class AnalyticsViewModel: ObservableObject {
    @Published var spendingByCategory: SpendingByCategoryResult?
    @Published var incomeVsExpense: IncomeExpenseData?
    @Published var cashFlow: CashFlowResult?
    @Published var isLoading = false
    @Published var error: String?

    func loadAll() async {
        isLoading = true; defer { isLoading = false }
        async let spending = try? APIClient.shared.request(Endpoint(path: "/analytics/spending-by-category", method: .get), responseType: SpendingByCategoryResult.self)
        async let ie = try? APIClient.shared.request(Endpoint(path: "/analytics/income-vs-expense", method: .get), responseType: IncomeExpenseData.self)
        async let cf = try? APIClient.shared.request(Endpoint(path: "/analytics/cash-flow", method: .get), responseType: CashFlowResult.self)
        let (s, i, c) = await (spending, ie, cf)
        spendingByCategory = s
        incomeVsExpense = i
        cashFlow = c
    }
}
