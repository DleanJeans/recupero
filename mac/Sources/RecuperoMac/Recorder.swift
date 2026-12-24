import AppKit
import UsageCore

/// Watches the front app and writes the history.
@MainActor
final class Recorder: ObservableObject {
    enum Pause: Equatable {
        case off
        case until(Date)
    }

    @Published private(set) var pause: Pause = .off
    /// Goes up after each write, so open screens read again
    @Published private(set) var revision = 0
    @Published private(set) var problem: String?

    let history: History?
    private let prefs: Prefs
    private var tracker = Tracker()
    private var timer: Timer?
    private var lastSave = Date.distantPast
    private var named: Set<String> = []
    private var asleep = false
    private var screenOff = false
    private var locked = false
    private var otherUser = false

    init(prefs: Prefs) {
        self.prefs = prefs
        do {
            history = try History(path: Self.file().path)
        } catch {
            history = nil
            problem = "The history file can't be opened. \(error)"
        }
        watch()
        let timer = Timer(timeInterval: 5, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.check() }
        }
        timer.tolerance = 1
        RunLoop.main.add(timer, forMode: .common)
        self.timer = timer
        check()
    }

    static func file() throws -> URL {
        let folder = try FileManager.default
            .url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent("Recupero", isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder.appendingPathComponent("usage.sqlite")
    }

    // MARK: Pause

    var isPaused: Bool { pause != .off }

    func pause(until date: Date) {
        pause = .until(date)
        check()
    }

    func resume() {
        pause = .off
        check()
    }

    // MARK: Reading

    /// Sessions in a range, with the running one up to its last check.
    func sessions(in range: Range<Millis>, app: String? = nil) -> [Session] {
        guard let history else { return [] }
        var found = (try? history.sessions(in: range, app: app, hidden: hidden)) ?? []
        if let running = tracker.current, !hidden.contains(running.app), app == nil || app == running.app, running.end > range.lowerBound,
           running.start < range.upperBound {
            found.removeAll { $0.id == running.id }
            found.append(running)
        }
        return found
    }

    func apps() -> [KnownApp] { (try? history?.apps(hidden: hidden)) ?? [] }

    /// The "Never record" apps
    private var hidden: Set<String> { Set(prefs.excluded.keys) }

    // MARK: Changing

    func exclude(_ id: String, name: String) {
        prefs.excluded[id] = name
        check()
        revision += 1
    }

    func allow(_ id: String) {
        prefs.excluded[id] = nil
        revision += 1
    }

    func eraseAll() {
        _ = tracker.stop(now: Date().millis)
        tracker = Tracker()
        named = []
        write { try $0.eraseAll() }
        check()
    }

    /// Before quitting: keeps the running session.
    func finish() {
        let changes = tracker.stop(now: Date().millis)
        write { try $0.apply(changes) }
    }

    // MARK: Watching

    private func watch() {
        let workspace = NSWorkspace.shared.notificationCenter
        func on(_ name: Notification.Name, _ action: @escaping @MainActor (Recorder) -> Void) {
            workspace.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated {
                    guard let self else { return }
                    action(self)
                    self.check()
                }
            }
        }
        on(NSWorkspace.didActivateApplicationNotification) { _ in }
        on(NSWorkspace.willSleepNotification) { $0.asleep = true }
        on(NSWorkspace.didWakeNotification) { $0.asleep = false }
        on(NSWorkspace.screensDidSleepNotification) { $0.screenOff = true }
        on(NSWorkspace.screensDidWakeNotification) { $0.screenOff = false }
        on(NSWorkspace.sessionDidResignActiveNotification) { $0.otherUser = true }
        on(NSWorkspace.sessionDidBecomeActiveNotification) { $0.otherUser = false }

        // Not an official signal. Without it, the idle limit still ends the session.
        let lock = DistributedNotificationCenter.default()
        for (name, value) in [("com.apple.screenIsLocked", true), ("com.apple.screenIsUnlocked", false)] {
            lock.addObserver(forName: Notification.Name(name), object: nil, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated {
                    self?.locked = value
                    self?.check()
                }
            }
        }
    }

    private func check() {
        if case .until(let date) = pause, date <= Date() { pause = .off }
        let front = NSWorkspace.shared.frontmostApplication
        let idle = MacState.idleSeconds()
        let limit = Double(max(1, prefs.idleMinutes)) * 60
        // Asking who keeps the screen awake is only worth it once idle
        let awake = idle >= limit && prefs.countVideo && front.map { MacState.holdsScreenAwake($0.processIdentifier) } == true
        var excluded = Set(prefs.excluded.keys)
        if let own = Bundle.main.bundleIdentifier { excluded.insert(own) }
        let rules = CountingRules(idleLimit: limit, countVideo: prefs.countVideo, paused: isPaused, excluded: excluded)
        let app = rules.countedApp(Snapshot(
            frontApp: front?.bundleIdentifier, idleSeconds: idle, holdsScreenAwake: awake,
            away: asleep || screenOff || locked || otherUser
        ))

        var changes = tracker.step(app: app, now: Date().millis)
        // Every 30 seconds the running session is saved too, so a crash loses no more than that
        if let running = tracker.current, !changes.isEmpty || Date().timeIntervalSince(lastSave) >= 30 {
            changes.append(.save(running))
        }
        guard !changes.isEmpty else { return }
        lastSave = Date()
        write { history in
            try history.apply(changes)
            if let app, let front, !self.named.contains(app) {
                try history.remember(app: app, name: front.localizedName ?? app)
                self.named.insert(app)
            }
        }
    }

    private func write(_ work: (History) throws -> Void) {
        guard let history else { return }
        do {
            try work(history)
            if problem != nil { problem = nil }
        } catch {
            problem = "The history couldn't be saved. \(error)"
        }
        revision += 1
    }
}
