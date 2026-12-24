import AppKit
import AuthenticationServices
import CryptoKit
import Security

struct CloudError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

/// The Firebase project's public settings, the same as src/utils/firebase-config.ts.
enum Firebase {
    static let apiKey = "AIzaSyCAmgIjTb1uyrR8cpMBbMCYtFvRtEg-WmI"
    static let project = "recupero-app"

    /// OAuth client id (iOS type), put in Info.plist by scripts/build-app.sh. Nil: sign-in is off in this build.
    static var googleClientId: String? {
        let id = Bundle.main.object(forInfoDictionaryKey: "GoogleClientID") as? String ?? ""
        return id.hasSuffix(".apps.googleusercontent.com") ? id : nil
    }
}

struct Account: Codable, Equatable {
    var uid: String
    var email: String
    var refreshToken: String
}

/// Signs in with Google in the browser (PKCE, no secret) and gets a Firebase account for it.
@MainActor
final class GoogleSignIn: NSObject, ASWebAuthenticationPresentationContextProviding {
    private var session: ASWebAuthenticationSession?

    nonisolated func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        MainActor.assumeIsolated { NSApp.keyWindow ?? NSApp.windows.first ?? ASPresentationAnchor() }
    }

    /// Nil when the person closes the sign-in.
    func signIn() async throws -> Account? {
        guard let clientId = Firebase.googleClientId else { throw CloudError(message: "Sign-in isn't set up in this build.") }
        let scheme = clientId.split(separator: ".").reversed().joined(separator: ".")
        let redirect = "\(scheme):/oauthredirect"
        let verifier = Self.random()
        let state = Self.random()
        var page = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        page.queryItems = [
            .init(name: "client_id", value: clientId),
            .init(name: "redirect_uri", value: redirect),
            .init(name: "response_type", value: "code"),
            .init(name: "scope", value: "openid email"),
            .init(name: "state", value: state),
            .init(name: "code_challenge", value: Self.base64url(Data(SHA256.hash(data: Data(verifier.utf8))))),
            .init(name: "code_challenge_method", value: "S256"),
            .init(name: "prompt", value: "select_account"),
        ]
        guard let back = try await open(page.url!, scheme: scheme) else { return nil }
        let items = URLComponents(url: back, resolvingAgainstBaseURL: false)?.queryItems ?? []
        func item(_ name: String) -> String? { items.first { $0.name == name }?.value }
        guard item("state") == state, let code = item("code") else {
            throw CloudError(message: "Google didn't finish the sign-in.")
        }
        struct Tokens: Decodable { let id_token: String }
        let tokens: Tokens = try await Web.form("https://oauth2.googleapis.com/token", [
            "client_id": clientId, "code": code, "code_verifier": verifier, "grant_type": "authorization_code",
            "redirect_uri": redirect,
        ])
        struct SignedIn: Decodable { let localId: String; let email: String?; let refreshToken: String }
        let user: SignedIn = try await Web.json(
            "POST", "https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=\(Firebase.apiKey)",
            body: [
                "postBody": "id_token=\(tokens.id_token)&providerId=google.com", "requestUri": "http://localhost",
                "returnSecureToken": true,
            ]
        )
        return Account(uid: user.localId, email: user.email ?? "", refreshToken: user.refreshToken)
    }

    private func open(_ url: URL, scheme: String) async throws -> URL? {
        try await withCheckedThrowingContinuation { continuation in
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { back, error in
                if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin {
                    continuation.resume(returning: nil)
                } else if let error {
                    continuation.resume(throwing: error)
                } else {
                    continuation.resume(returning: back)
                }
            }
            session.presentationContextProvider = self
            self.session = session
            // When it can't open, the handler above still gets the reason
            session.start()
        }
    }

    private static func random() -> String { base64url(Data((0..<32).map { _ in UInt8.random(in: .min ... .max) })) }

    private static func base64url(_ data: Data) -> String {
        data.base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}

/// Small helper for the Google and Firebase calls.
enum Web {
    static func form<T: Decodable>(_ url: String, _ fields: [String: String]) async throws -> T {
        var allowed = CharacterSet.alphanumerics
        allowed.insert(charactersIn: "-._~")
        let body = fields.map { "\($0.key)=\($0.value.addingPercentEncoding(withAllowedCharacters: allowed) ?? "")" }
            .joined(separator: "&")
        var request = URLRequest(url: URL(string: url)!)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        request.httpBody = Data(body.utf8)
        return try JSONDecoder().decode(T.self, from: try await send(request))
    }

    static func json<T: Decodable>(_ method: String, _ url: String, body: [String: Any]? = nil, token: String? = nil) async throws -> T {
        try JSONDecoder().decode(T.self, from: try await data(method, url, body: body, token: token))
    }

    static func data(_ method: String, _ url: String, body: [String: Any]? = nil, token: String? = nil) async throws -> Data {
        var request = URLRequest(url: URL(string: url)!)
        request.httpMethod = method
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        return try await send(request)
    }

    struct Status: LocalizedError {
        let code: Int
        let reason: String
        var errorDescription: String? { "The server answered \(code)\(reason.isEmpty ? "" : ": \(reason)")" }
    }

    private static func send(_ request: URLRequest) async throws -> Data {
        let (data, response) = try await URLSession.shared.data(for: request)
        let code = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(code) else {
            let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            let reason = (json?["error"] as? [String: Any])?["message"] as? String ?? json?["error"] as? String ?? ""
            throw Status(code: code, reason: reason)
        }
        return data
    }
}

/// The signed-in account, in the Mac's keychain.
enum Keychain {
    private static let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "com.dleanjeans.recupero.mac",
        kSecAttrAccount as String: "cloud",
    ]

    static func read() -> Account? {
        var ask = query
        ask[kSecReturnData as String] = true
        var found: CFTypeRef?
        guard SecItemCopyMatching(ask as CFDictionary, &found) == errSecSuccess, let data = found as? Data else { return nil }
        return try? JSONDecoder().decode(Account.self, from: data)
    }

    static func save(_ account: Account?) {
        SecItemDelete(query as CFDictionary)
        guard let account, let data = try? JSONEncoder().encode(account) else { return }
        var add = query
        add[kSecValueData as String] = data
        SecItemAdd(add as CFDictionary, nil)
    }
}
