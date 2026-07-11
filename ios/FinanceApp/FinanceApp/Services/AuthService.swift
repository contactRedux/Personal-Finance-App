import Foundation
import Combine

// MARK: - Auth Service
final class AuthService: ObservableObject {
    @Published var isAuthenticated = false
    @Published var currentUser: User?
    @Published var isLoading = false

    static let shared = AuthService()
    private init() {
        // Check if we have a stored token on init
        Task {
            await checkStoredSession()
        }
    }

    @MainActor
    func checkStoredSession() async {
        guard TokenManager.shared.accessToken != nil else { return }
        do {
            let user = try await APIClient.shared.request(
                Endpoint(path: "/users/me", method: .get),
                responseType: User.self
            )
            self.currentUser = user
            self.isAuthenticated = true
        } catch {
            await TokenManager.shared.clearTokens()
        }
    }

    @MainActor
    func login(email: String, password: String) async throws {
        isLoading = true
        defer { isLoading = false }

        struct Body: Encodable { let email: String; let password: String }
        struct LoginResponse: Codable {
            var accessToken: String?
            var refreshToken: String?
            var expiresIn: Int?
            var requiresMfa: Bool?
            var userId: String?
        }

        let response = try await APIClient.shared.request(
            Endpoint(path: "/auth/login", method: .post, body: Body(email: email, password: password)),
            responseType: LoginResponse.self
        )

        if let access = response.accessToken, let refresh = response.refreshToken {
            await TokenManager.shared.storeTokens(access: access, refresh: refresh)
            await checkStoredSession()
        }
    }

    @MainActor
    func register(firstName: String, lastName: String, email: String, password: String) async throws {
        isLoading = true
        defer { isLoading = false }

        struct Body: Encodable {
            let firstName: String; let lastName: String
            let email: String; let password: String
        }

        struct UserWrapper: Codable { let user: User }
        let _ = try await APIClient.shared.request(
            Endpoint(path: "/auth/register", method: .post, body: Body(firstName: firstName, lastName: lastName, email: email, password: password)),
            responseType: UserWrapper.self
        )
    }

    @MainActor
    func logout() async {
        try? await APIClient.shared.requestNoContent(
            Endpoint(path: "/auth/logout", method: .post)
        )
        await TokenManager.shared.clearTokens()
        isAuthenticated = false
        currentUser = nil
    }
}
