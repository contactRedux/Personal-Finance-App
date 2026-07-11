import SwiftUI

// MARK: - Login
struct LoginView: View {
    @EnvironmentObject var authService: AuthService
    @State private var email = ""
    @State private var password = ""
    @State private var error: String?
    @State private var showRegister = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 24) {
                Spacer()

                // Logo
                VStack(spacing: 8) {
                    Image(systemName: "dollarsign.circle.fill")
                        .font(.system(size: 64))
                        .foregroundColor(.blue)
                    Text("FinanceApp")
                        .font(.largeTitle.bold())
                    Text("Smart money management")
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                }

                Spacer()

                // Form
                VStack(spacing: 16) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Email").font(.caption).foregroundColor(.secondary)
                        TextField("you@example.com", text: $email)
                            .keyboardType(.emailAddress)
                            .autocapitalization(.none)
                            .textContentType(.emailAddress)
                            .padding()
                            .background(Color(.systemGray6))
                            .cornerRadius(10)
                    }

                    VStack(alignment: .leading, spacing: 6) {
                        Text("Password").font(.caption).foregroundColor(.secondary)
                        SecureField("••••••••", text: $password)
                            .textContentType(.password)
                            .padding()
                            .background(Color(.systemGray6))
                            .cornerRadius(10)
                    }
                }

                if let error {
                    Text(error)
                        .foregroundColor(.red)
                        .font(.caption)
                        .padding(.horizontal)
                }

                Button {
                    Task { await login() }
                } label: {
                    if authService.isLoading {
                        ProgressView()
                            .tint(.white)
                            .frame(maxWidth: .infinity)
                            .padding()
                            .background(Color.blue)
                            .cornerRadius(12)
                    } else {
                        Text("Sign In")
                            .fontWeight(.semibold)
                            .frame(maxWidth: .infinity)
                            .padding()
                            .background(Color.blue)
                            .foregroundColor(.white)
                            .cornerRadius(12)
                    }
                }
                .disabled(authService.isLoading)

                Button("Don't have an account? Sign Up") {
                    showRegister = true
                }
                .foregroundColor(.blue)
                .font(.subheadline)

                Spacer()
            }
            .padding(.horizontal, 24)
            .sheet(isPresented: $showRegister) {
                RegisterView()
            }
        }
    }

    private func login() async {
        error = nil
        guard !email.isEmpty, !password.isEmpty else {
            error = "Please fill in all fields"
            return
        }
        do {
            try await authService.login(email: email, password: password)
        } catch {
            self.error = error.localizedDescription
        }
    }
}

// MARK: - Register
struct RegisterView: View {
    @EnvironmentObject var authService: AuthService
    @Environment(\.dismiss) var dismiss
    @State private var firstName = ""
    @State private var lastName = ""
    @State private var email = ""
    @State private var password = ""
    @State private var error: String?
    @State private var showSuccess = false

    var body: some View {
        NavigationStack {
            Form {
                Section("Personal Information") {
                    TextField("First Name", text: $firstName)
                    TextField("Last Name", text: $lastName)
                }
                Section("Account") {
                    TextField("Email", text: $email)
                        .keyboardType(.emailAddress)
                        .autocapitalization(.none)
                    SecureField("Password (min 8 chars)", text: $password)
                }
                if let error {
                    Section {
                        Text(error).foregroundColor(.red)
                    }
                }
            }
            .navigationTitle("Create Account")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button("Register") {
                        Task { await register() }
                    }
                    .disabled(authService.isLoading)
                }
            }
            .alert("Account Created!", isPresented: $showSuccess) {
                Button("Sign In") { dismiss() }
            } message: {
                Text("Please verify your email, then sign in.")
            }
        }
    }

    private func register() async {
        error = nil
        guard !firstName.isEmpty, !lastName.isEmpty, !email.isEmpty, password.count >= 8 else {
            error = "Please fill in all fields. Password must be at least 8 characters."
            return
        }
        do {
            try await authService.register(firstName: firstName, lastName: lastName, email: email, password: password)
            showSuccess = true
        } catch {
            self.error = error.localizedDescription
        }
    }
}
