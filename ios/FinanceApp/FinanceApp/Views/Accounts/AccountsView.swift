import SwiftUI

struct AccountsView: View {
    @StateObject private var viewModel = AccountsViewModel()
    @State private var showAddAccount = false

    var body: some View {
        NavigationStack {
            Group {
                if viewModel.isLoading && viewModel.accounts.isEmpty {
                    ProgressView("Loading accounts…")
                } else {
                    List {
                        Section {
                            NetWorthSummaryRow(assets: viewModel.assets, liabilities: viewModel.liabilities, netWorth: viewModel.netWorth)
                        }

                        Section("Accounts") {
                            ForEach(viewModel.accounts) { account in
                                NavigationLink(destination: AccountDetailView(account: account)) {
                                    AccountRow(account: account)
                                }
                            }
                            .onDelete { ids in
                                ids.forEach { idx in
                                    Task { try? await viewModel.deleteAccount(viewModel.accounts[idx].id) }
                                }
                            }
                        }
                    }
                    .listStyle(.insetGrouped)
                    .refreshable { await viewModel.load() }
                }
            }
            .navigationTitle("Accounts")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button { showAddAccount = true } label: {
                        Image(systemName: "plus")
                    }
                }
            }
            .sheet(isPresented: $showAddAccount) {
                AddAccountSheet(viewModel: viewModel)
            }
        }
        .task { await viewModel.load() }
    }
}

private struct NetWorthSummaryRow: View {
    let assets: Double
    let liabilities: Double
    let netWorth: Double

    var body: some View {
        VStack(spacing: 8) {
            HStack {
                VStack(alignment: .leading) {
                    Text("Assets").font(.caption).foregroundColor(.secondary)
                    Text(assets.currencyFormatted).font(.headline).foregroundColor(.green)
                }
                Spacer()
                VStack(alignment: .trailing) {
                    Text("Liabilities").font(.caption).foregroundColor(.secondary)
                    Text(liabilities.currencyFormatted).font(.headline).foregroundColor(.red)
                }
            }
            Divider()
            HStack {
                Text("Net Worth").font(.subheadline.bold())
                Spacer()
                Text(netWorth.currencyFormatted).font(.subheadline.bold())
            }
        }
        .padding(.vertical, 4)
    }
}

struct AccountRow: View {
    let account: Account

    var body: some View {
        HStack(spacing: 12) {
            RoundedRectangle(cornerRadius: 8)
                .fill(accountColor.opacity(0.2))
                .frame(width: 44, height: 44)
                .overlay(
                    Image(systemName: accountIcon)
                        .foregroundColor(accountColor)
                )
            VStack(alignment: .leading, spacing: 2) {
                Text(account.name).font(.subheadline.bold())
                Text(account.type.displayName).font(.caption).foregroundColor(.secondary)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
                Text(account.balance.currencyFormatted).font(.subheadline.bold())
                if let mask = account.mask {
                    Text("••\(mask)").font(.caption2).foregroundColor(.secondary)
                }
            }
        }
    }

    private var accountColor: Color {
        switch account.type {
        case .checking: return .blue
        case .savings: return .green
        case .creditCard: return .orange
        case .investment: return .purple
        case .loan, .mortgage: return .red
        default: return .gray
        }
    }

    private var accountIcon: String {
        switch account.type {
        case .checking: return "building.columns"
        case .savings: return "banknote"
        case .creditCard: return "creditcard"
        case .investment: return "chart.line.uptrend.xyaxis"
        case .loan, .mortgage: return "house"
        case .cash: return "dollarsign.circle"
        default: return "questionmark.circle"
        }
    }
}

struct AccountDetailView: View {
    let account: Account

    var body: some View {
        List {
            Section {
                LabeledContent("Balance", value: account.balance.currencyFormatted)
                LabeledContent("Type", value: account.type.displayName)
                if let institution = account.institutionName {
                    LabeledContent("Institution", value: institution)
                }
                if let rate = account.interestRate {
                    LabeledContent("Interest Rate", value: "\(rate)%")
                }
                if let limit = account.creditLimit {
                    LabeledContent("Credit Limit", value: limit.currencyFormatted)
                }
            }
        }
        .navigationTitle(account.name)
        .navigationBarTitleDisplayMode(.large)
    }
}

struct AddAccountSheet: View {
    @ObservedObject var viewModel: AccountsViewModel
    @Environment(\.dismiss) var dismiss
    @State private var name = ""
    @State private var type: Account.AccountType = .checking
    @State private var balance = ""
    @State private var currency = "USD"
    @State private var error: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("Account Details") {
                    TextField("Account Name", text: $name)
                    Picker("Type", selection: $type) {
                        ForEach(Account.AccountType.allCases, id: \.self) { t in
                            Text(t.displayName).tag(t)
                        }
                    }
                    TextField("Current Balance", text: $balance)
                        .keyboardType(.decimalPad)
                    TextField("Currency (USD)", text: $currency)
                        .autocapitalization(.allCharacters)
                }
                if let error { Section { Text(error).foregroundColor(.red) } }
            }
            .navigationTitle("Add Account")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Add") {
                        Task { await addAccount() }
                    }
                }
            }
        }
    }

    private func addAccount() async {
        guard !name.isEmpty else { error = "Name is required"; return }
        guard let bal = Double(balance) else { error = "Invalid balance"; return }
        do {
            try await viewModel.createAccount(name: name, type: type, balance: bal, currency: currency)
            dismiss()
        } catch {
            self.error = error.localizedDescription
        }
    }
}
