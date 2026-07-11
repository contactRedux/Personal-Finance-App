import SwiftUI

struct DashboardView: View {
    @StateObject private var viewModel = DashboardViewModel()

    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVStack(spacing: 16) {
                    // Net Worth Card
                    if let summary = viewModel.summary {
                        NetWorthCard(summary: summary)
                        MonthlyOverviewCard(summary: summary)
                        if !summary.activeGoals.isEmpty {
                            GoalsPreviewSection(goals: summary.activeGoals)
                        }
                        RecentTransactionsSection(transactions: summary.recentTransactions)
                    } else if viewModel.isLoading {
                        ProgressView("Loading…")
                            .padding(.top, 80)
                    }
                }
                .padding()
            }
            .navigationTitle("Dashboard")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    NavigationLink(destination: NotificationsView()) {
                        Image(systemName: "bell")
                    }
                }
            }
            .refreshable {
                await viewModel.load()
            }
        }
        .task { await viewModel.load() }
    }
}

// MARK: - Sub-components
private struct NetWorthCard: View {
    let summary: DashboardSummary

    var body: some View {
        VStack(spacing: 12) {
            Text("Net Worth")
                .font(.subheadline)
                .foregroundColor(.white.opacity(0.8))
            Text(summary.netWorth.currencyFormatted)
                .font(.system(size: 38, weight: .bold))
                .foregroundColor(.white)
            HStack(spacing: 32) {
                VStack {
                    Text("Income").font(.caption).foregroundColor(.white.opacity(0.7))
                    Text(summary.monthlyIncome.currencyFormatted).font(.headline).foregroundColor(.white)
                }
                Divider().background(Color.white.opacity(0.3))
                VStack {
                    Text("Expenses").font(.caption).foregroundColor(.white.opacity(0.7))
                    Text(summary.monthlyExpense.currencyFormatted).font(.headline).foregroundColor(.white)
                }
            }
        }
        .padding(24)
        .frame(maxWidth: .infinity)
        .background(LinearGradient(colors: [.blue, .indigo], startPoint: .topLeading, endPoint: .bottomTrailing))
        .cornerRadius(20)
    }
}

private struct MonthlyOverviewCard: View {
    let summary: DashboardSummary

    var body: some View {
        HStack(spacing: 12) {
            StatCard(title: "Pending Bills", value: "\(summary.pendingBills)", systemImage: "doc.text", tint: .orange)
            StatCard(title: "Active Goals", value: "\(summary.activeGoals.count)", systemImage: "target", tint: .green)
        }
    }
}

private struct StatCard: View {
    let title: String
    let value: String
    let systemImage: String
    let tint: Color

    var body: some View {
        HStack {
            Image(systemName: systemImage)
                .font(.title2)
                .foregroundColor(tint)
                .frame(width: 40, height: 40)
                .background(tint.opacity(0.15))
                .cornerRadius(8)
            VStack(alignment: .leading) {
                Text(value).font(.title3.bold())
                Text(title).font(.caption).foregroundColor(.secondary)
            }
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(.systemBackground))
        .cornerRadius(12)
        .shadow(color: .black.opacity(0.06), radius: 4, x: 0, y: 2)
    }
}

private struct GoalsPreviewSection: View {
    let goals: [GoalSummary]

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Savings Goals")
                .font(.headline)
            ForEach(goals) { goal in
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text(goal.name).font(.subheadline)
                        Spacer()
                        Text("\(Int((goal.currentAmount / goal.targetAmount) * 100))%")
                            .font(.caption)
                            .foregroundColor(.secondary)
                    }
                    ProgressView(value: goal.currentAmount, total: goal.targetAmount)
                        .accentColor(.blue)
                    HStack {
                        Text(goal.currentAmount.currencyFormatted).font(.caption)
                        Spacer()
                        Text(goal.targetAmount.currencyFormatted).font(.caption).foregroundColor(.secondary)
                    }
                }
                .padding()
                .background(Color(.systemBackground))
                .cornerRadius(12)
                .shadow(color: .black.opacity(0.04), radius: 4)
            }
        }
    }
}

private struct RecentTransactionsSection: View {
    let transactions: [Transaction]

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("Recent Transactions").font(.headline)
                Spacer()
                NavigationLink("See All", destination: TransactionsView())
                    .font(.subheadline)
            }
            ForEach(transactions) { tx in
                TransactionRow(transaction: tx)
            }
        }
    }
}

struct TransactionRow: View {
    let transaction: Transaction

    var body: some View {
        HStack(spacing: 12) {
            Circle()
                .fill(Color.blue.opacity(0.15))
                .frame(width: 44, height: 44)
                .overlay(
                    Image(systemName: transaction.type == .credit ? "arrow.down" : "arrow.up")
                        .foregroundColor(transaction.type == .credit ? .green : .red)
                )

            VStack(alignment: .leading, spacing: 2) {
                Text(transaction.name)
                    .font(.subheadline)
                    .lineLimit(1)
                Text(transaction.category?.name ?? "Uncategorized")
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
                Text("\(transaction.type == .credit ? "+" : "-")\(transaction.amount.currencyFormatted)")
                    .font(.subheadline.bold())
                    .foregroundColor(transaction.type == .credit ? .green : .primary)
                if transaction.isPending {
                    Text("Pending").font(.caption2).foregroundColor(.orange)
                }
            }
        }
        .padding(.vertical, 8)
        .padding(.horizontal, 12)
        .background(Color(.systemBackground))
        .cornerRadius(12)
    }
}

// MARK: - Currency formatting
extension Double {
    var currencyFormatted: String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .currency
        formatter.locale = .current
        return formatter.string(from: NSNumber(value: self)) ?? "$\(self)"
    }
}
