import SwiftUI

struct MoreView: View {
    @EnvironmentObject var authService: AuthService

    var body: some View {
        NavigationStack {
            List {
                Section("Features") {
                    NavigationLink(destination: GoalsView()) {
                        Label("Savings Goals", systemImage: "target")
                    }
                    NavigationLink(destination: AnalyticsView()) {
                        Label("Analytics", systemImage: "chart.pie")
                    }
                    NavigationLink(destination: NotificationsView()) {
                        Label("Notifications", systemImage: "bell")
                    }
                }

                Section("Account") {
                    NavigationLink(destination: SettingsView()) {
                        Label("Settings", systemImage: "gear")
                    }
                    NavigationLink(destination: SecurityView()) {
                        Label("Security", systemImage: "lock.shield")
                    }
                }

                Section {
                    Button(role: .destructive) {
                        Task { await authService.logout() }
                    } label: {
                        Label("Sign Out", systemImage: "rectangle.portrait.and.arrow.right")
                    }
                }
            }
            .listStyle(.insetGrouped)
            .navigationTitle("More")
        }
    }
}

// MARK: - Goals View
struct GoalsView: View {
    @StateObject private var viewModel = GoalsViewModel()
    @State private var showAddGoal = false

    var body: some View {
        Group {
            if viewModel.goals.isEmpty && !viewModel.isLoading {
                ContentUnavailableView("No Goals", systemImage: "target", description: Text("Set a savings goal to track your progress."))
            } else {
                List(viewModel.goals) { goal in
                    NavigationLink(destination: GoalDetailView(goal: goal, viewModel: viewModel)) {
                        GoalRow(goal: goal)
                    }
                }
                .refreshable { await viewModel.load() }
            }
        }
        .navigationTitle("Savings Goals")
        .toolbar {
            ToolbarItem(placement: .navigationBarTrailing) {
                Button { showAddGoal = true } label: { Image(systemName: "plus") }
            }
        }
        .sheet(isPresented: $showAddGoal) { AddGoalSheet(viewModel: viewModel) }
        .task { await viewModel.load() }
    }
}

struct GoalRow: View {
    let goal: SavingsGoal

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(goal.name).font(.headline)
                Spacer()
                if goal.status == .completed {
                    Text("✅ Complete").font(.caption).foregroundColor(.green)
                }
            }
            ProgressView(value: goal.progress)
                .accentColor(goal.status == .completed ? .green : .blue)
            HStack {
                Text("\(Int(goal.progress * 100))% — \(goal.currentAmount.currencyFormatted)")
                    .font(.caption).foregroundColor(.secondary)
                Spacer()
                Text(goal.targetAmount.currencyFormatted).font(.caption).foregroundColor(.secondary)
            }
        }
        .padding(.vertical, 4)
    }
}

struct GoalDetailView: View {
    let goal: SavingsGoal
    @ObservedObject var viewModel: GoalsViewModel
    @State private var contributionAmount = ""
    @State private var contributionNote = ""
    @State private var showContribute = false

    var body: some View {
        List {
            Section("Progress") {
                VStack(alignment: .leading, spacing: 8) {
                    ProgressView(value: goal.progress).accentColor(.blue)
                    HStack {
                        Text(goal.currentAmount.currencyFormatted)
                        Spacer()
                        Text(goal.targetAmount.currencyFormatted).foregroundColor(.secondary)
                    }
                    .font(.subheadline)
                }
            }
            Section {
                Button("Add Contribution") { showContribute = true }
                    .foregroundColor(.blue)
            }
            if let contributions = goal.contributions, !contributions.isEmpty {
                Section("Contributions") {
                    ForEach(contributions) { c in
                        HStack {
                            Text(c.date.prefix(10))
                                .font(.caption).foregroundColor(.secondary)
                            Spacer()
                            Text("+ " + c.amount.currencyFormatted)
                                .font(.subheadline).foregroundColor(.green)
                        }
                    }
                }
            }
        }
        .navigationTitle(goal.name)
        .sheet(isPresented: $showContribute) {
            NavigationStack {
                Form {
                    Section("Amount") {
                        TextField("Amount", text: $contributionAmount).keyboardType(.decimalPad)
                    }
                    Section("Note (optional)") {
                        TextField("Note…", text: $contributionNote)
                    }
                }
                .navigationTitle("Add Contribution")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel") { showContribute = false } }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Save") {
                            guard let amount = Double(contributionAmount) else { return }
                            Task {
                                try? await viewModel.addContribution(goalId: goal.id, amount: amount, note: contributionNote.isEmpty ? nil : contributionNote)
                                showContribute = false
                            }
                        }
                    }
                }
            }
        }
    }
}

struct AddGoalSheet: View {
    @ObservedObject var viewModel: GoalsViewModel
    @Environment(\.dismiss) var dismiss
    @State private var name = ""
    @State private var target = ""
    @State private var targetDate = Date()
    @State private var useTargetDate = false

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Goal Name (e.g. Emergency Fund)", text: $name)
                    TextField("Target Amount", text: $target).keyboardType(.decimalPad)
                }
                Section {
                    Toggle("Set Target Date", isOn: $useTargetDate)
                    if useTargetDate {
                        DatePicker("Target Date", selection: $targetDate, displayedComponents: .date)
                    }
                }
            }
            .navigationTitle("New Goal")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Create") {
                        guard !name.isEmpty, let _ = Double(target) else { return }
                        dismiss()
                    }
                }
            }
        }
    }
}

// MARK: - Analytics View
struct AnalyticsView: View {
    @StateObject private var viewModel = AnalyticsViewModel()

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                if let cashFlow = viewModel.cashFlow {
                    CashFlowCard(cashFlow: cashFlow)
                }
                if let spendingData = viewModel.spendingByCategory {
                    SpendingCategoryList(data: spendingData)
                }
            }
            .padding()
        }
        .navigationTitle("Analytics")
        .task { await viewModel.loadAll() }
    }
}

private struct CashFlowCard: View {
    let cashFlow: CashFlowResult

    var body: some View {
        VStack(spacing: 12) {
            Text("This Month's Cash Flow").font(.headline)
            HStack(spacing: 24) {
                VStack {
                    Text("In").font(.caption).foregroundColor(.secondary)
                    Text(cashFlow.inflow.currencyFormatted).font(.title3.bold()).foregroundColor(.green)
                }
                Divider()
                VStack {
                    Text("Out").font(.caption).foregroundColor(.secondary)
                    Text(cashFlow.outflow.currencyFormatted).font(.title3.bold()).foregroundColor(.red)
                }
                Divider()
                VStack {
                    Text("Net").font(.caption).foregroundColor(.secondary)
                    Text(cashFlow.net.currencyFormatted).font(.title3.bold())
                        .foregroundColor(cashFlow.net >= 0 ? .green : .red)
                }
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.06), radius: 4)
    }
}

private struct SpendingCategoryList: View {
    let data: SpendingByCategoryResult

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Spending by Category").font(.headline)
            ForEach(data.categories) { cat in
                HStack {
                    RoundedRectangle(cornerRadius: 6)
                        .fill(Color.blue.opacity(0.2))
                        .frame(width: 36, height: 36)
                        .overlay(Text(cat.icon ?? "💰").font(.title3))
                    VStack(alignment: .leading) {
                        Text(cat.name).font(.subheadline)
                        ProgressView(value: cat.percentage / 100).accentColor(.blue)
                    }
                    Spacer()
                    Text(cat.total.currencyFormatted).font(.subheadline.bold())
                }
                .padding(.vertical, 4)
            }
        }
        .padding()
        .background(Color(.systemBackground))
        .cornerRadius(16)
        .shadow(color: .black.opacity(0.06), radius: 4)
    }
}

// MARK: - Notifications View
struct NotificationsView: View {
    @State private var notifications: [Notification] = []

    var body: some View {
        List(notifications) { note in
            VStack(alignment: .leading, spacing: 4) {
                Text(note.title).font(.subheadline.bold())
                    .foregroundColor(note.isRead ? .secondary : .primary)
                Text(note.body).font(.caption).foregroundColor(.secondary)
            }
            .padding(.vertical, 4)
        }
        .navigationTitle("Notifications")
        .overlay {
            if notifications.isEmpty {
                ContentUnavailableView("No Notifications", systemImage: "bell.slash")
            }
        }
    }
}

// MARK: - Settings View
struct SettingsView: View {
    @EnvironmentObject var authService: AuthService
    @State private var currency = "USD"
    @State private var showProfileEdit = false

    var body: some View {
        Form {
            Section("Profile") {
                if let user = authService.currentUser {
                    LabeledContent("Name", value: user.fullName)
                    LabeledContent("Email", value: user.email)
                }
                Button("Edit Profile") { showProfileEdit = true }
            }
            Section("Preferences") {
                Picker("Currency", selection: $currency) {
                    Text("USD").tag("USD")
                    Text("EUR").tag("EUR")
                    Text("GBP").tag("GBP")
                }
            }
        }
        .navigationTitle("Settings")
    }
}

// MARK: - Security View
struct SecurityView: View {
    @State private var isMfaEnabled = false
    @State private var showMfaSetup = false

    var body: some View {
        Form {
            Section("Two-Factor Authentication") {
                Toggle("Enable MFA", isOn: $isMfaEnabled)
                if !isMfaEnabled {
                    Button("Set Up Authenticator App") { showMfaSetup = true }
                        .foregroundColor(.blue)
                }
            }
            Section("Password") {
                NavigationLink("Change Password", destination: ChangePasswordView())
            }
        }
        .navigationTitle("Security")
    }
}

struct ChangePasswordView: View {
    @State private var current = ""
    @State private var newPass = ""
    @State private var confirm = ""
    @State private var error: String?
    @State private var success = false

    var body: some View {
        Form {
            Section {
                SecureField("Current Password", text: $current)
                SecureField("New Password", text: $newPass)
                SecureField("Confirm New Password", text: $confirm)
            }
            if let error { Section { Text(error).foregroundColor(.red) } }
            Section {
                Button("Update Password") {
                    guard newPass == confirm else { error = "Passwords do not match"; return }
                    guard newPass.count >= 8 else { error = "Password must be at least 8 characters"; return }
                    // TODO: call API
                    success = true
                }
            }
        }
        .navigationTitle("Change Password")
        .alert("Password Updated", isPresented: $success) {
            Button("OK") { }
        }
    }
}
