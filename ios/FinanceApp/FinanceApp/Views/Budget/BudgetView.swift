import SwiftUI

struct BudgetView: View {
    @StateObject private var viewModel = BudgetViewModel()

    var body: some View {
        NavigationStack {
            Group {
                if viewModel.isLoading {
                    ProgressView("Loading budgets…")
                } else if viewModel.budgets.isEmpty {
                    ContentUnavailableView("No Budgets", systemImage: "chart.bar", description: Text("Create a budget to start tracking your spending."))
                } else {
                    List(viewModel.budgets) { budget in
                        NavigationLink(destination: BudgetDetailView(budget: budget)) {
                            BudgetRow(budget: budget)
                        }
                    }
                    .listStyle(.insetGrouped)
                    .refreshable { await viewModel.load() }
                }
            }
            .navigationTitle("Budgets")
        }
        .task { await viewModel.load() }
    }
}

private struct BudgetRow: View {
    let budget: Budget

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(budget.name).font(.headline)
                Spacer()
                Text(budget.period.rawValue.capitalized)
                    .font(.caption)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(Color.blue.opacity(0.1))
                    .foregroundColor(.blue)
                    .cornerRadius(6)
            }

            let totalAllocated = budget.items.reduce(0.0) { $0 + $1.allocated }
            let totalSpent = budget.items.reduce(0.0) { $0 + $1.spent }
            let progress = totalAllocated > 0 ? min(totalSpent / totalAllocated, 1.0) : 0.0

            ProgressView(value: progress)
                .accentColor(progress > 0.9 ? .red : progress > 0.7 ? .orange : .blue)

            HStack {
                Text(totalSpent.currencyFormatted).font(.caption).foregroundColor(.secondary)
                Spacer()
                Text("of \(totalAllocated.currencyFormatted)").font(.caption).foregroundColor(.secondary)
            }
        }
        .padding(.vertical, 4)
    }
}

struct BudgetDetailView: View {
    let budget: Budget

    var body: some View {
        List {
            ForEach(budget.items) { item in
                BudgetItemRow(item: item)
            }
        }
        .navigationTitle(budget.name)
        .listStyle(.insetGrouped)
    }
}

private struct BudgetItemRow: View {
    let item: BudgetItem

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                if let category = item.category {
                    Text(category.name).font(.subheadline.bold())
                }
                Spacer()
                Text(item.isOverBudget ? "Over budget" : item.remaining.currencyFormatted + " left")
                    .font(.caption)
                    .foregroundColor(item.isOverBudget ? .red : .green)
            }
            ProgressView(value: item.progress)
                .accentColor(item.isOverBudget ? .red : item.progress > 0.8 ? .orange : .blue)
            HStack {
                Text(item.spent.currencyFormatted).font(.caption).foregroundColor(.secondary)
                Spacer()
                Text("/ \(item.allocated.currencyFormatted)").font(.caption).foregroundColor(.secondary)
            }
        }
        .padding(.vertical, 4)
    }
}
