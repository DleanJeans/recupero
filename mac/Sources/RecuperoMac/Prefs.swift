import Foundation

/// Settings kept on this Mac.
@MainActor
final class Prefs: ObservableObject {
    private let defaults: UserDefaults

    @Published var showTotal: Bool { didSet { defaults.set(showTotal, forKey: "showTotal") } }
    @Published var idleMinutes: Int { didSet { defaults.set(idleMinutes, forKey: "idleMinutes") } }
    @Published var countVideo: Bool { didSet { defaults.set(countVideo, forKey: "countVideo") } }
    @Published var excluded: [String: String] { didSet { defaults.set(excluded, forKey: "excluded") } }
    /// From Recupero, so both split days at the same hour
    @Published var cutoffHour: Int { didSet { defaults.set(cutoffHour, forKey: "cutoffHour") } }

    /// Names this Mac in the cloud, so two Macs don't overwrite each other
    let device: String

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        defaults.register(defaults: ["showTotal": true, "idleMinutes": 2, "countVideo": true])
        showTotal = defaults.bool(forKey: "showTotal")
        idleMinutes = defaults.integer(forKey: "idleMinutes")
        countVideo = defaults.bool(forKey: "countVideo")
        excluded = defaults.dictionary(forKey: "excluded") as? [String: String] ?? [:]
        cutoffHour = defaults.integer(forKey: "cutoffHour")
        if let saved = defaults.string(forKey: "device") {
            device = saved
        } else {
            device = String(UUID().uuidString.lowercased().prefix(8))
            defaults.set(device, forKey: "device")
        }
    }
}
