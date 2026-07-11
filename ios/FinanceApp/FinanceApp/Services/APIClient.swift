import Foundation
import Combine

// MARK: - API Client
actor APIClient {
    static let shared = APIClient()

    private let session: URLSession
    private let decoder: JSONDecoder
    private let encoder: JSONEncoder
    private var baseURL: URL

    private init() {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 30
        config.timeoutIntervalForResource = 60
        self.session = URLSession(configuration: config)

        self.decoder = JSONDecoder()
        self.decoder.keyDecodingStrategy = .convertFromSnakeCase

        self.encoder = JSONEncoder()
        self.encoder.keyEncodingStrategy = .convertToSnakeCase

        self.baseURL = URL(string: "http://127.0.0.1:3000/api")!
    }

    func request<T: Decodable>(
        _ endpoint: Endpoint,
        responseType: T.Type
    ) async throws -> T {
        let urlRequest = try buildRequest(endpoint)
        let (data, response) = try await session.data(for: urlRequest)

        guard let httpResponse = response as? HTTPURLResponse else {
            throw APIError.invalidResponse
        }

        if httpResponse.statusCode == 401 {
            // Try token refresh
            try await TokenManager.shared.refreshAccessToken()
            let retried = try buildRequest(endpoint)
            let (retryData, retryResp) = try await session.data(for: retried)
            guard let retryHTTP = retryResp as? HTTPURLResponse, retryHTTP.statusCode < 400 else {
                throw APIError.unauthorized
            }
            return try decoder.decode(APIResponse<T>.self, from: retryData).data!
        }

        if httpResponse.statusCode >= 400 {
            let errorResp = try? decoder.decode(APIErrorResponse.self, from: data)
            throw APIError.serverError(errorResp?.message ?? "Unknown error", httpResponse.statusCode)
        }

        let apiResp = try decoder.decode(APIResponse<T>.self, from: data)
        guard let result = apiResp.data else { throw APIError.noData }
        return result
    }

    func requestNoContent(_ endpoint: Endpoint) async throws {
        let urlRequest = try buildRequest(endpoint)
        let (_, response) = try await session.data(for: urlRequest)
        guard let httpResponse = response as? HTTPURLResponse, httpResponse.statusCode < 400 else {
            throw APIError.invalidResponse
        }
    }

    private func buildRequest(_ endpoint: Endpoint) throws -> URLRequest {
        var components = URLComponents(url: baseURL.appendingPathComponent(endpoint.path), resolvingAgainstBaseURL: true)
        components?.queryItems = endpoint.queryItems

        guard let url = components?.url else { throw APIError.invalidURL }

        var request = URLRequest(url: url)
        request.httpMethod = endpoint.method.rawValue
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")

        if let token = TokenManager.shared.accessToken {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }

        if let body = endpoint.body {
            request.httpBody = try encoder.encode(body)
        }

        return request
    }
}

// MARK: - Endpoint
struct Endpoint {
    let path: String
    let method: HTTPMethod
    var queryItems: [URLQueryItem]?
    var body: (any Encodable)?

    enum HTTPMethod: String {
        case get = "GET", post = "POST", patch = "PATCH", put = "PUT", delete = "DELETE"
    }
}

// MARK: - Errors
enum APIError: LocalizedError {
    case invalidURL
    case invalidResponse
    case unauthorized
    case serverError(String, Int)
    case noData
    case decodingError(Error)

    var errorDescription: String? {
        switch self {
        case .invalidURL: return "Invalid URL"
        case .invalidResponse: return "Invalid server response"
        case .unauthorized: return "Session expired. Please log in again."
        case .serverError(let msg, _): return msg
        case .noData: return "No data received"
        case .decodingError(let e): return "Data parsing error: \(e.localizedDescription)"
        }
    }
}

struct APIErrorResponse: Codable {
    let message: String
}

// MARK: - Token Manager
actor TokenManager {
    static let shared = TokenManager()
    private let keychainService = "com.financeapp.tokens"

    var accessToken: String? {
        get { Keychain.get(key: "accessToken", service: keychainService) }
    }

    func storeTokens(access: String, refresh: String) {
        Keychain.set(key: "accessToken", value: access, service: keychainService)
        Keychain.set(key: "refreshToken", value: refresh, service: keychainService)
    }

    func clearTokens() {
        Keychain.delete(key: "accessToken", service: keychainService)
        Keychain.delete(key: "refreshToken", service: keychainService)
    }

    func refreshAccessToken() async throws {
        guard let refresh = Keychain.get(key: "refreshToken", service: keychainService) else {
            throw APIError.unauthorized
        }
        let endpoint = Endpoint(
            path: "/auth/refresh",
            method: .post,
            body: AnyEncodable(["refreshToken": refresh])
        )
        let tokens = try await APIClient.shared.request(endpoint, responseType: AuthTokens.self)
        storeTokens(access: tokens.accessToken, refresh: tokens.refreshToken)
    }
}

// MARK: - Keychain Helper
enum Keychain {
    static func set(key: String, value: String, service: String) {
        let data = value.data(using: .utf8)!
        let query: [CFString: Any] = [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: key,
            kSecValueData: data
        ]
        SecItemDelete(query as CFDictionary)
        SecItemAdd(query as CFDictionary, nil)
    }

    static func get(key: String, service: String) -> String? {
        let query: [CFString: Any] = [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: key,
            kSecMatchLimit: kSecMatchLimitOne,
            kSecReturnData: true
        ]
        var item: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
              let data = item as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    static func delete(key: String, service: String) {
        let query: [CFString: Any] = [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: key
        ]
        SecItemDelete(query as CFDictionary)
    }
}

// MARK: - AnyEncodable
struct AnyEncodable: Encodable {
    private let _encode: (Encoder) throws -> Void
    init<T: Encodable>(_ value: T) { _encode = value.encode }
    func encode(to encoder: Encoder) throws { try _encode(encoder) }
}
