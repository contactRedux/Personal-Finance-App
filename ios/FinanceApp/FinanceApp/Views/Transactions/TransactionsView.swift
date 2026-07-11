import SwiftUI

struct TransactionsView: View {
    @StateObject private var viewModel = TransactionsViewModel()
    @State private var showFilters = false
    @State private var showAddTransaction = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                // Search bar
                HStack {
                    Image(systemName: "magnifyingglass").foregroundColor(.secondary)
                    TextField("Search transactions…", text: $viewModel.searchText)
                        .onSubmit { Task { await viewModel.load(reset: true) } }
                }
                .padding(10)
                .background(Color(.systemGray6))
                .cornerRadius(10)
                .padding(.horizontal)
                .padding(.bottom, 8)

                List {
                    ForEach(groupedByDate.keys.sorted().reversed(), id: \.self) { date in
                        Section(header: Text(date).font(.subheadline.bold())) {
                            ForEach(groupedByDate[date] ?? []) { tx in
                                NavigationLink(destination: TransactionDetailView(transaction: tx, viewModel: viewModel)) {
                                    TransactionRow(transaction: tx)
                                }
                                .swipeActions(edge: .leading) {
                                    Button {
                                        Task { try? await viewModel.toggleFlag(tx) }
                                    } label: {
                                        Label("Flag", systemImage: tx.isFlagged ? "flag.slash" : "flag")
                                    }
                                    .tint(.orange)
                                }
                                .swipeActions(edge: .trailing) {
                                    Button(role: .destructive) {
                                        Task { try? await viewModel.delete(tx.id) }
                                    } label: {
                                        Label("Delete", systemImage: "trash")
                                    }
                                }
                            }
                        }
                    }

                    if viewModel.hasMore {
                        HStack { Spacer(); ProgressView(); Spacer() }
                            .onAppear { Task { await viewModel.load() } }
                    }
                }
                .listStyle(.plain)
                .refreshable { await viewModel.load(reset: true) }
            }
            .navigationTitle("Transactions")
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button { showFilters = true } label: {
                        Image(systemName: "line.3.horizontal.decrease.circle")
                    }
                }
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button { showAddTransaction = true } label: {
                        Image(systemName: "plus")
                    }
                }
            }
        }
        .task { await viewModel.load(reset: true) }
    }

    private var groupedByDate: [String: [Transaction]] {
        Dictionary(grouping: viewModel.transactions) { tx in
            String(tx.date.prefix(10))
        }
    }
}

struct TransactionDetailView: View {
    let transaction: Transaction
    @ObservedObject var viewModel: TransactionsViewModel
    @State private var note = ""

    var body: some View {
        List {
            Section("Details") {
                LabeledContent("Amount", value: transaction.amount.currencyFormatted)
                LabeledContent("Type", value: transaction.type.rawValue.capitalized)
                LabeledContent("Status", value: transaction.status.rawValue.capitalized)
                LabeledContent("Date", value: transaction.date)
                if let merchant = transaction.merchantName {
                    LabeledContent("Merchant", value: merchant)
                }
                if let category = transaction.category {
                    LabeledContent("Category", value: category.name)
                }
                if let account = transaction.account {
                    LabeledContent("Account", value: account.name)
                }
            }

            Section("Note") {
                TextField("Add a note…", text: $note, axis: .vertical)
                    .lineLimit(3...6)
            }

            if let tags = transaction.tags, !tags.isEmpty {
                Section("Tags") {
                    FlowLayout(tags.compactMap { $0.tag?.name })
                }
            }
        }
        .navigationTitle(transaction.name)
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { note = transaction.note ?? "" }
    }
}

struct FlowLayout: View {
    let items: [String]
    init(_ items: [String]) { self.items = items }

    var body: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 80))], spacing: 8) {
            ForEach(items, id: \.self) { item in
                Text(item)
                    .font(.caption)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(Color.blue.opacity(0.15))
                    .foregroundColor(.blue)
                    .cornerRadius(8)
            }
        }
    }
}
