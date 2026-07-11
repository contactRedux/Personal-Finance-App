import Foundation

// MARK: - Base Models

struct User: Codable, Identifiable {
    let id: String
    let email: String
    let firstName: String
    let lastName: String
    var avatarUrl: String?
    var phoneNumber: String?
    var currency: String
    var locale: String
    var timezone: String
    let isEmailVerified: Bool
    let isMfaEnabled: Bool
    let role: String
    let createdAt: String
    var lastLoginAt: String?

    var fullName: String { "\(firstName) \(lastName)" }
}

struct Account: Codable, Identifiable {
    let id: String
    var name: String
    var officialName: String?
    var type: AccountType
    var subtype: String?
    var mask: String?
    var institutionName: String?
    var institutionLogo: String?
    var balance: Double
    var availableBalance: Double?
    var currency: String
    var isManual: Bool
    var isHidden: Bool
    var color: String?
    var icon: String?
    var interestRate: Double?
    var creditLimit: Double?

    enum AccountType: String, Codable, CaseIterable {
        case checking = "CHECKING"
        case savings = "SAVINGS"
        case creditCard = "CREDIT_CARD"
        case investment = "INVESTMENT"
        case loan = "LOAN"
        case mortgage = "MORTGAGE"
        case cash = "CASH"
        case other = "OTHER"

        var displayName: String {
            switch self {
            case .checking: return "Checking"
            case .savings: return "Savings"
            case .creditCard: return "Credit Card"
            case .investment: return "Investment"
            case .loan: return "Loan"
            case .mortgage: return "Mortgage"
            case .cash: return "Cash"
            case .other: return "Other"
            }
        }

        var isLiability: Bool {
            [.creditCard, .loan, .mortgage].contains(self)
        }
    }
}

struct Transaction: Codable, Identifiable {
    let id: String
    let accountId: String
    var categoryId: String?
    var amount: Double
    var currency: String
    var date: String
    var name: String
    var merchantName: String?
    var merchantLogoUrl: String?
    var note: String?
    var type: TransactionType
    var status: TransactionStatus
    var isRecurring: Bool
    var isPending: Bool
    var isHidden: Bool
    var isFlagged: Bool
    var category: Category?
    var account: AccountSummary?
    var tags: [TransactionTag]?
    var attachments: [Attachment]?

    enum TransactionType: String, Codable {
        case debit = "DEBIT"
        case credit = "CREDIT"
        case transfer = "TRANSFER"
    }

    enum TransactionStatus: String, Codable {
        case pending = "PENDING"
        case cleared = "CLEARED"
        case reconciled = "RECONCILED"
        case void = "VOID"
    }
}

struct Category: Codable, Identifiable {
    let id: String
    var name: String
    var icon: String?
    var color: String?
    var type: CategoryType
    var parentId: String?
    var isSystem: Bool

    enum CategoryType: String, Codable {
        case income = "INCOME"
        case expense = "EXPENSE"
        case transfer = "TRANSFER"
    }
}

struct Budget: Codable, Identifiable {
    let id: String
    var name: String
    var period: BudgetPeriod
    var startDate: String
    var endDate: String?
    var isActive: Bool
    var items: [BudgetItem]

    enum BudgetPeriod: String, Codable {
        case weekly = "WEEKLY"
        case monthly = "MONTHLY"
        case quarterly = "QUARTERLY"
        case yearly = "YEARLY"
        case custom = "CUSTOM"
    }
}

struct BudgetItem: Codable, Identifiable {
    let id: String
    let categoryId: String
    var allocated: Double
    var spent: Double
    var rollover: Bool
    var category: Category?

    var progress: Double { allocated > 0 ? min(spent / allocated, 1.0) : 0 }
    var remaining: Double { max(allocated - spent, 0) }
    var isOverBudget: Bool { spent > allocated }
}

struct SavingsGoal: Codable, Identifiable {
    let id: String
    var name: String
    var targetAmount: Double
    var currentAmount: Double
    var targetDate: String?
    var icon: String?
    var color: String?
    var status: GoalStatus
    var note: String?
    var contributions: [GoalContribution]?

    var progress: Double { targetAmount > 0 ? min(currentAmount / targetAmount, 1.0) : 0 }
    var remaining: Double { max(targetAmount - currentAmount, 0) }

    enum GoalStatus: String, Codable {
        case inProgress = "IN_PROGRESS"
        case completed = "COMPLETED"
        case paused = "PAUSED"
        case cancelled = "CANCELLED"
    }
}

struct GoalContribution: Codable, Identifiable {
    let id: String
    let goalId: String
    var amount: Double
    var date: String
    var note: String?
}

struct Notification: Codable, Identifiable {
    let id: String
    var type: String
    var title: String
    var body: String
    var isRead: Bool
    var createdAt: String
}

// MARK: - Summary Models
struct AccountSummary: Codable {
    let id: String
    let name: String
    let type: Account.AccountType
}

struct TransactionTag: Codable {
    let tagId: String
    let tag: Tag?
}

struct Tag: Codable, Identifiable {
    let id: String
    var name: String
    var color: String?
}

struct Attachment: Codable, Identifiable {
    let id: String
    var filename: String
    var mimeType: String
    var size: Int
    var url: String
}

// MARK: - Analytics Models
struct DashboardSummary: Codable {
    var netWorth: Double
    var accounts: [AccountSummary]
    var monthlyExpense: Double
    var monthlyIncome: Double
    var pendingBills: Int
    var activeGoals: [GoalSummary]
    var recentTransactions: [Transaction]
}

struct GoalSummary: Codable, Identifiable {
    let id: String
    var name: String
    var targetAmount: Double
    var currentAmount: Double
}

struct SpendingByCategoryResult: Codable {
    var categories: [CategorySpending]
    var totalSpend: Double
}

struct CategorySpending: Codable, Identifiable {
    let id: String
    var name: String
    var icon: String?
    var color: String?
    var total: Double
    var count: Int
    var percentage: Double
}

struct IncomeExpenseData: Codable {
    var data: [MonthlyIE]
}

struct MonthlyIE: Codable {
    var month: String
    var income: Double
    var expense: Double
    var net: Double
}

struct CashFlowResult: Codable {
    var inflow: Double
    var outflow: Double
    var net: Double
    var transactionCount: Int
}

// MARK: - API Wrappers
struct APIResponse<T: Codable>: Codable {
    var success: Bool
    var data: T?
    var message: String?
    var meta: PaginationMeta?
}

struct PaginationMeta: Codable {
    var page: Int
    var limit: Int
    var total: Int
    var totalPages: Int
    var hasNext: Bool
    var hasPrev: Bool
}

struct AuthTokens: Codable {
    var accessToken: String
    var refreshToken: String
    var expiresIn: Int
}

struct TransactionListResponse: Codable {
    var transactions: [Transaction]
}
