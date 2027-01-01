import Foundation

/// What Recupero tells the Mac (users/{uid}/macUsage/tracked, written by src/utils/mac-usage-sync.ts).
public struct TrackedInfo: Codable, Equatable {
    /// Bundle ids that a behavior tracks
    public var apps: [String]
    /// Recupero's "join logs closer than" setting, in minutes
    public var mergeGapMin: Double
    public var dayCutoffHour: Int

    public init(apps: [String] = [], mergeGapMin: Double = 3, dayCutoffHour: Int = 0) {
        self.apps = apps
        self.mergeGapMin = mergeGapMin
        self.dayCutoffHour = dayCutoffHour
    }
}

/// Sessions of one app joined over short gaps: exactly one log in Recupero.
public struct Block: Codable, Equatable {
    public var id: String
    public var app: String
    public var start: Millis
    public var end: Millis
}

/// An app the Mac has seen, for the picker in Edit Behavior.
public struct SeenApp: Codable, Equatable {
    public var id: String
    public var label: String
    /// Time in the last 7 days
    public var ms: Millis
    /// PNG data URI, left out when too big
    public var icon: String?

    public init(id: String, label: String, ms: Millis, icon: String? = nil) {
        self.id = id
        self.label = label
        self.ms = ms
        self.icon = icon
    }
}

/// One Firestore document: its id under users/{uid}/macUsage, what it is, and its content as JSON text.
public struct CloudDoc: Equatable {
    public var id: String
    public var kind: String
    public var data: String
}

/**
 Decides what goes to Recupero. The Mac joins sessions into finished logs itself, and each log's id comes from
 its first session. So the phone and the web can both add it and still end up with one log.
 */
public enum Outbox {
    /// Shorter blocks are not logged (Recupero's APP_SESSION_MIN_MS)
    static let minBlock: Millis = 60_000
    static let dayMs: Millis = 86_400_000
    /// A newly tracked app fills in its last 7 days
    public static let backfillDays: Millis = 7
    static let maxIconChars = 12_000
    static let maxApps = 60

    /// Blocks of the tracked apps that are over: nothing more can join them.
    public static func blocks(_ sessions: [Session], tracked: TrackedInfo, now: Millis) -> [Block] {
        let gap = Millis(max(0, tracked.mergeGapMin) * 60_000)
        let wanted = Set(tracked.apps)
        var open: [String: Block] = [:]
        var done: [Block] = []
        for s in sessions.sorted(by: { $0.start < $1.start }) where wanted.contains(s.app) {
            if var block = open[s.app], s.start - block.end < gap {
                block.end = max(block.end, s.end)
                open[s.app] = block
            } else {
                if let block = open[s.app] { done.append(block) }
                open[s.app] = Block(id: "mac-\(s.id)", app: s.app, start: s.start, end: s.end)
            }
        }
        done += open.values.filter { now - $0.end >= gap }
        return done.filter { $0.end - $0.start >= minBlock }
            .sorted { $0.start == $1.start ? $0.id < $1.id : $0.start < $1.start }
    }

    /**
     One document per UTC day a block starts on, for the backfill window. `sessions` should reach a day further
     back than the window, so a block at its edge keeps its first session. Days with nothing get an empty
     document only when `sent` had one, so untracking an app takes its times out of the cloud again.
     */
    public static func dayDocs(_ sessions: [Session], tracked: TrackedInfo, device: String, sent: Set<String>, now: Millis) -> [CloudDoc] {
        let firstDay = now / dayMs - backfillDays
        let byDay = Dictionary(grouping: blocks(sessions, tracked: tracked, now: now)) { $0.start / dayMs }
        return (firstDay...(now / dayMs)).compactMap { day in
            let id = "day-\(device)-\(day)"
            let blocks = byDay[day] ?? []
            if blocks.isEmpty && !sent.contains(id) { return nil }
            return CloudDoc(id: id, kind: "day", data: json(blocks))
        }
    }

    public static func appsDoc(_ apps: [SeenApp], device: String) -> CloudDoc {
        let list = apps.sorted { $0.ms == $1.ms ? $0.id < $1.id : $0.ms > $1.ms }.prefix(maxApps).map { app -> SeenApp in
            var slim = app
            // Whole minutes, so the document isn't sent again every few seconds of use
            slim.ms = app.ms / 60_000 * 60_000
            if let icon = app.icon, icon.count > maxIconChars { slim.icon = nil }
            return slim
        }
        return CloudDoc(id: "apps-\(device)", kind: "apps", data: json(Array(list)))
    }

    /// Same content, same text, so an unchanged document is not sent again.
    static func json<T: Encodable>(_ value: T) -> String {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        guard let data = try? encoder.encode(value) else { return "[]" }
        return String(decoding: data, as: UTF8.self)
    }
}
