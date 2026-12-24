import Foundation
import UsageCore

/// Sends the tracked apps' time to Recupero, under users/{uid}/macUsage in Firestore. That is apart from the
/// synced records (users/{uid}/records), because app versions that don't know a record there delete it.
@MainActor
final class Cloud: ObservableObject {
    @Published private(set) var account: Account?
    @Published private(set) var tracked = TrackedInfo()
    @Published private(set) var lastSent: Date?
    @Published private(set) var busy = false
    @Published private(set) var problem: String?

    private let recorder: Recorder
    private let prefs: Prefs
    private let google = GoogleSignIn()
    private var idToken: (text: String, until: Date)?
    private var timer: Timer?
    private var icons: [String: String] = [:]

    var available: Bool { Firebase.googleClientId != nil }

    init(recorder: Recorder, prefs: Prefs) {
        self.recorder = recorder
        self.prefs = prefs
        account = Keychain.read()
        let timer = Timer(timeInterval: 180, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.sendSoon() }
        }
        timer.tolerance = 30
        RunLoop.main.add(timer, forMode: .common)
        self.timer = timer
        sendSoon()
    }

    /// The browser came back from Google.
    func signedIn(_ url: URL) { google.finish(url) }

    func connect() {
        problem = nil
        Task {
            do {
                guard let account = try await google.signIn() else { return }
                self.account = account
                Keychain.save(account)
                idToken = nil
                // Another account's cloud has none of what was sent before
                try recorder.history?.forgetSent()
                await send()
            } catch {
                problem = error.localizedDescription
            }
        }
    }

    func disconnect() {
        account = nil
        idToken = nil
        tracked = TrackedInfo()
        lastSent = nil
        problem = nil
        Keychain.save(nil)
        try? recorder.history?.forgetSent()
    }

    func sendSoon() {
        Task { await send() }
    }

    private func send() async {
        guard !busy, let account, let history = recorder.history else { return }
        busy = true
        defer { busy = false }
        do {
            let token = try await freshToken(account)
            let info = try await readTracked(account, token)
            tracked = info
            if prefs.cutoffHour != info.dayCutoffHour { prefs.cutoffHour = info.dayCutoffHour }
            var sent = try history.sentDocs()
            for doc in docs(info, sent: Set(sent.keys)) where sent[doc.id] != doc.data {
                try await write(doc, account, token)
                // Signed out while this was on its way
                guard self.account == account else { return }
                try history.markSent(doc)
                sent[doc.id] = doc.data
            }
            lastSent = Date()
            problem = nil
        } catch let error as URLError where error.code == .notConnectedToInternet || error.code == .networkConnectionLost {
            // Goes with the next try
        } catch let error as Web.Status where error.code == 403 {
            problem = "Recupero's cloud rules don't allow the Mac app yet."
        } catch {
            problem = error.localizedDescription
        }
    }

    private func docs(_ info: TrackedInfo, sent: Set<String>) -> [CloudDoc] {
        let now = Date().millis
        let day: Millis = 86_400_000
        let sessions = recorder.sessions(in: (now - (Outbox.backfillDays + 2) * day)..<(now + day))
        let week = Totals.perApp(Totals.clip(sessions, to: (now - Outbox.backfillDays * day)..<(now + day)))
        let names = Dictionary(uniqueKeysWithValues: recorder.apps().map { ($0.id, $0.name) })
        let seen = week.map { SeenApp(id: $0.app, label: names[$0.app] ?? $0.app, ms: $0.time, icon: icon($0.app)) }
        return [Outbox.appsDoc(seen, device: prefs.device)]
            + Outbox.dayDocs(sessions, tracked: info, device: prefs.device, sent: sent, now: now)
    }

    private func icon(_ app: String) -> String? {
        if let known = icons[app] { return known.isEmpty ? nil : known }
        let icon = MacState.iconURI(bundleId: app)
        icons[app] = icon ?? ""
        return icon
    }

    // MARK: Firebase

    private func freshToken(_ account: Account) async throws -> String {
        if let idToken, idToken.until > Date() { return idToken.text }
        struct Fresh: Decodable { let id_token: String; let expires_in: String }
        do {
            let fresh: Fresh = try await Web.form("https://securetoken.googleapis.com/v1/token?key=\(Firebase.apiKey)", [
                "grant_type": "refresh_token", "refresh_token": account.refreshToken,
            ])
            idToken = (fresh.id_token, Date().addingTimeInterval((Double(fresh.expires_in) ?? 3600) - 120))
            return fresh.id_token
        } catch let error as Web.Status where error.code == 400 {
            throw CloudError(message: "Recupero signed this Mac out. Connect again.")
        }
    }

    private func address(_ account: Account, _ doc: String) -> String {
        "https://firestore.googleapis.com/v1/projects/\(Firebase.project)/databases/(default)/documents/users/\(account.uid)/macUsage/\(doc)"
    }

    /// Which apps Recupero tracks. None until a Recupero version that knows the Mac app has run.
    private func readTracked(_ account: Account, _ token: String) async throws -> TrackedInfo {
        struct Doc: Decodable {
            struct Fields: Decodable { let data: Text? }
            struct Text: Decodable { let stringValue: String? }
            let fields: Fields?
        }
        do {
            let doc: Doc = try await Web.json("GET", address(account, "tracked"), token: token)
            guard let text = doc.fields?.data?.stringValue else { return TrackedInfo() }
            return (try? JSONDecoder().decode(TrackedInfo.self, from: Data(text.utf8))) ?? TrackedInfo()
        } catch let error as Web.Status where error.code == 404 {
            return TrackedInfo()
        }
    }

    private func write(_ doc: CloudDoc, _ account: Account, _ token: String) async throws {
        _ = try await Web.data("PATCH", address(account, doc.id), body: ["fields": [
            "kind": ["stringValue": doc.kind],
            "data": ["stringValue": doc.data],
            "updatedAt": ["integerValue": String(Date().millis)],
        ]], token: token)
    }
}
