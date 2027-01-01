import Foundation

/// Milliseconds since 1970 in UTC, the unit Recupero uses for logs.
public typealias Millis = Int64

/// Time one app was in front, without a break.
public struct Session: Equatable, Codable, Identifiable {
    public var id: String
    public var app: String
    public var start: Millis
    public var end: Millis

    public init(id: String, app: String, start: Millis, end: Millis) {
        self.id = id
        self.app = app
        self.start = start
        self.end = end
    }

    public var duration: Millis { max(0, end - start) }
}

/// What the Mac looks like at one moment.
public struct Snapshot {
    /// Bundle id of the app that gets the keystrokes
    public var frontApp: String?
    /// Seconds since the last mouse or key press
    public var idleSeconds: Double
    /// The front app keeps the screen awake (a video, a call)
    public var holdsScreenAwake: Bool
    /// Asleep, screen off, locked, or another user is on
    public var away: Bool

    public init(frontApp: String?, idleSeconds: Double = 0, holdsScreenAwake: Bool = false, away: Bool = false) {
        self.frontApp = frontApp
        self.idleSeconds = idleSeconds
        self.holdsScreenAwake = holdsScreenAwake
        self.away = away
    }
}

public struct CountingRules {
    public var idleLimit: Double
    public var countVideo: Bool
    public var paused: Bool
    public var excluded: Set<String>

    /// The lock screen and screen saver are never "used".
    public static let systemApps: Set<String> = ["com.apple.loginwindow", "com.apple.ScreenSaver.Engine"]

    public init(idleLimit: Double = 120, countVideo: Bool = true, paused: Bool = false, excluded: Set<String> = []) {
        self.idleLimit = idleLimit
        self.countVideo = countVideo
        self.paused = paused
        self.excluded = excluded
    }

    /// The app to count now, or nil when nothing counts.
    public func countedApp(_ snapshot: Snapshot) -> String? {
        guard !paused, !snapshot.away, let app = snapshot.frontApp, !app.isEmpty else { return nil }
        if Self.systemApps.contains(app) || excluded.contains(app) { return nil }
        if snapshot.idleSeconds >= idleLimit && !(countVideo && snapshot.holdsScreenAwake) { return nil }
        return app
    }
}

/// What the history has to do after a step.
public enum Change: Equatable {
    case save(Session)
    case remove(id: String)
}

/// Turns "this app is in front now" checks into sessions. Has no clock of its own, so every case can be tested.
public struct Tracker {
    /// Shorter sessions are dropped (the browser extension's rule)
    public static let minSession: Millis = 1_000
    /// Coming back to an app this fast is one session (the browser extension's rule)
    public static let joinGap: Millis = 5_000
    /// No check for this long means the Mac slept or the app was stopped
    public static let staleAfter: Millis = 90_000
    /// The clock going back by more than this is a clock change
    static let clockSlack: Millis = 2_000

    public private(set) var current: Session?
    /// The last two finished sessions, newest last, to join a quick glance away
    private var recent: [Session] = []
    private let makeId: () -> String

    public init(makeId: @escaping () -> String = { UUID().uuidString.lowercased() }) {
        self.makeId = makeId
    }

    /// The app that counts now (nil for none) at `now`.
    public mutating func step(app: String?, now: Millis) -> [Change] {
        var changes: [Change] = []
        if let open = current, (now - open.end > Self.staleAfter || now < open.end - Self.clockSlack) {
            // Slept, was stopped, or the clock changed: the session ended when it was last seen
            changes += finish(at: open.end)
        }
        if var open = current, open.app == app {
            open.end = max(open.end, now)
            current = open
            return changes
        }
        if current != nil { changes += finish(at: now) }
        guard let app else { return changes }
        changes += begin(app, now: now)
        return changes
    }

    /// Ends the running session now, e.g. before the Mac sleeps or the app quits.
    public mutating func stop(now: Millis) -> [Change] {
        step(app: nil, now: now)
    }

    private mutating func finish(at end: Millis) -> [Change] {
        guard var done = current else { return [] }
        current = nil
        done.end = max(done.start, end)
        guard done.duration >= Self.minSession else { return [.remove(id: done.id)] }
        recent = Array((recent + [done]).suffix(2))
        return [.save(done)]
    }

    private mutating func begin(_ app: String, now: Millis) -> [Change] {
        var changes: [Change] = []
        if let last = recent.last, last.app != app, last.duration < Self.joinGap, recent.count == 2,
           recent[0].app == app, joins(recent[0], now) {
            // A glance at another app: it counts as time in the app you came back to
            changes.append(.remove(id: last.id))
            recent.removeLast()
        }
        if let last = recent.last, last.app == app, joins(last, now) {
            recent.removeLast()
            current = Session(id: last.id, app: app, start: last.start, end: now)
        } else {
            current = Session(id: makeId(), app: app, start: now, end: now)
        }
        return changes
    }

    private func joins(_ earlier: Session, _ now: Millis) -> Bool {
        now >= earlier.end && now - earlier.end < Self.joinGap
    }
}
