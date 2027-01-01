import XCTest
@testable import UsageCore

private let sec: Millis = 1_000
private let min: Millis = 60_000

/// Runs checks every five seconds, the way the app does, and keeps the history they leave.
private struct Desk {
    var tracker: Tracker
    var now: Millis = 0
    var saved: [String: Session] = [:]

    init() {
        var next = 0
        tracker = Tracker(makeId: { next += 1; return "s\(next)" })
    }

    mutating func use(_ app: String?, for time: Millis) {
        let until = now + time
        step(app)
        while now < until {
            now = Swift.min(now + 5 * sec, until)
            step(app)
        }
    }

    mutating func step(_ app: String?) {
        for change in tracker.step(app: app, now: now) {
            switch change {
            case .save(let s): saved[s.id] = s
            case .remove(let id): saved[id] = nil
            }
        }
    }

    var sessions: [Session] { saved.values.sorted { $0.start < $1.start } }
}

final class TrackerTests: XCTestCase {
    func testSwitchingAppsClosesOneSessionAndStartsTheNext() {
        var desk = Desk()
        desk.use("xcode", for: 10 * min)
        desk.use("claude", for: 5 * min)
        desk.use(nil, for: 0)
        XCTAssertEqual(desk.sessions, [
            Session(id: "s1", app: "xcode", start: 0, end: 10 * min),
            Session(id: "s2", app: "claude", start: 10 * min, end: 15 * min),
        ])
    }

    func testAQuickGlanceAwayIsOneSession() {
        var desk = Desk()
        desk.use("xcode", for: 10 * min)
        desk.use("messenger", for: 3 * sec)
        desk.use("xcode", for: 10 * min)
        desk.use(nil, for: 0)
        XCTAssertEqual(desk.sessions, [Session(id: "s1", app: "xcode", start: 0, end: 20 * min + 3 * sec)])
    }

    func testALongerVisitElsewhereStaysItsOwnSession() {
        var desk = Desk()
        desk.use("xcode", for: 10 * min)
        desk.use("messenger", for: 20 * sec)
        desk.use("xcode", for: 1 * min)
        desk.use(nil, for: 0)
        XCTAssertEqual(desk.sessions.map(\.app), ["xcode", "messenger", "xcode"])
        XCTAssertEqual(Totals.sum(desk.sessions), 11 * min + 20 * sec)
    }

    func testSleepEndsTheSessionWhenItWasLastSeen() {
        var desk = Desk()
        desk.use("xcode", for: 10 * min)
        desk.now += 8 * 60 * min
        desk.use("xcode", for: 1 * min)
        desk.use(nil, for: 0)
        XCTAssertEqual(desk.sessions.map(\.duration), [10 * min, 1 * min])
    }

    func testClockGoingBackClosesTheSession() {
        var desk = Desk()
        desk.now = 60 * min
        desk.use("xcode", for: 10 * min)
        desk.now -= 30 * min
        desk.use("xcode", for: 5 * min)
        desk.use(nil, for: 0)
        XCTAssertEqual(desk.sessions.map(\.duration).sorted(), [5 * min, 10 * min])
    }

    func testABlinkIsDropped() {
        var desk = Desk()
        desk.step("finder")
        desk.now += 400
        desk.use("xcode", for: 1 * min)
        desk.use(nil, for: 0)
        XCTAssertEqual(desk.sessions.map(\.app), ["xcode"])
    }

    func testSessionOverMidnightIsStoredWhole() {
        var desk = Desk()
        desk.now = 86_400_000 - 10 * min
        desk.use("xcode", for: 30 * min)
        desk.use(nil, for: 0)
        XCTAssertEqual(desk.sessions.count, 1)
    }
}

final class CountingRulesTests: XCTestCase {
    private let rules = CountingRules()

    func testIdleStopsCountingAfterTwoMinutes() {
        XCTAssertEqual(rules.countedApp(Snapshot(frontApp: "xcode", idleSeconds: 119)), "xcode")
        XCTAssertNil(rules.countedApp(Snapshot(frontApp: "xcode", idleSeconds: 120)))
    }

    func testVideoKeepsCounting() {
        let watching = Snapshot(frontApp: "vlc", idleSeconds: 3_000, holdsScreenAwake: true)
        XCTAssertEqual(rules.countedApp(watching), "vlc")
        XCTAssertNil(CountingRules(countVideo: false).countedApp(watching))
    }

    func testAwayPausedExcludedAndLockScreenDoNotCount() {
        XCTAssertNil(rules.countedApp(Snapshot(frontApp: "vlc", holdsScreenAwake: true, away: true)))
        XCTAssertNil(CountingRules(paused: true).countedApp(Snapshot(frontApp: "xcode")))
        XCTAssertNil(CountingRules(excluded: ["passwords"]).countedApp(Snapshot(frontApp: "passwords")))
        XCTAssertNil(rules.countedApp(Snapshot(frontApp: "com.apple.loginwindow")))
        XCTAssertNil(rules.countedApp(Snapshot(frontApp: nil)))
    }
}
