import XCTest
@testable import UsageCore

private let min: Millis = 60_000
private let hour: Millis = 60 * 60_000
private let day: Millis = 86_400_000

private func at(_ id: String, _ app: String, _ start: Millis, _ end: Millis) -> Session {
    Session(id: id, app: app, start: start, end: end)
}

final class TotalsTests: XCTestCase {
    private func math(cutoff: Int) -> DayMath {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Asia/Ho_Chi_Minh")!
        return DayMath(calendar: calendar, cutoffHour: cutoff)
    }

    private func local(_ text: String) -> Millis {
        ISO8601DateFormatter().date(from: text + "+07:00")!.millis
    }

    func testDayStartsAtTheCutoffHour() {
        XCTAssertEqual(math(cutoff: 0).dayStart(local("2026-12-24T01:30:00")), local("2026-12-24T00:00:00"))
        XCTAssertEqual(math(cutoff: 4).dayStart(local("2026-12-24T01:30:00")), local("2026-12-23T04:00:00"))
        XCTAssertEqual(math(cutoff: 4).dayStart(local("2026-12-24T04:00:00")), local("2026-12-24T04:00:00"))
    }

    func testWeekStartsOnMonday() {
        let week = math(cutoff: 0).week(local("2026-12-24T00:00:00"))
        XCTAssertEqual(week.first, local("2026-12-21T00:00:00"))
        XCTAssertEqual(week.last, local("2026-12-27T00:00:00"))
        XCTAssertEqual(math(cutoff: 0).week(local("2026-12-27T00:00:00")).first, local("2026-12-21T00:00:00"))
    }

    func testMidnightSplitsOnlyWhenShown() {
        let days = math(cutoff: 0)
        let midnight = local("2026-12-24T00:00:00")
        let session = at("s", "xcode", midnight - 10 * min, midnight + 20 * min)
        XCTAssertEqual(Totals.sum(Totals.clip([session], to: days.day(midnight))), 20 * min)
        XCTAssertEqual(Totals.sum(Totals.clip([session], to: days.day(days.moved(midnight, days: -1)))), 10 * min)
    }

    func testTotalsAndFormat() {
        let sessions = [at("1", "a", 0, 5 * min), at("2", "b", 5 * min, 15 * min), at("3", "a", 15 * min, 18 * min)]
        XCTAssertEqual(Totals.perApp(sessions), [AppTotal(app: "b", time: 10 * min), AppTotal(app: "a", time: 8 * min)])
        XCTAssertEqual(Totals.format(65 * min), "1h 05m")
        XCTAssertEqual(Totals.format(38 * min), "38m")
        XCTAssertEqual(Totals.format(12_900), "12s")
    }

    func testCsvKeepsNamesInOneCellAndCannotRunFormulas() {
        let csv = Totals.csv([at("1", "x", 0, 90_000)], names: ["x": "=Say \"hi\", you"])
        XCTAssertEqual(csv, "app,bundle_id,start_utc,end_utc,seconds\n"
            + "\"'=Say \"\"hi\"\", you\",\"x\",1970-01-01T00:00:00Z,1970-01-01T00:01:30Z,90\n")
    }
}

final class HistoryTests: XCTestCase {
    func testSavesUpdatesFindsAndRemoves() throws {
        let history = try History(path: ":memory:")
        try history.save(at("1", "xcode", 0, 5 * min))
        try history.save(at("1", "xcode", 0, 9 * min))
        try history.save(at("2", "claude", 10 * min, 12 * min))
        XCTAssertEqual(try history.sessions(in: 0..<hour).map(\.end), [9 * min, 12 * min])
        XCTAssertEqual(try history.sessions(in: 11 * min..<hour).map(\.id), ["2"])
        XCTAssertEqual(try history.sessions(in: 0..<hour, app: "xcode").map(\.id), ["1"])
        try history.apply([.remove(id: "1")])
        XCTAssertEqual(try history.sessions(in: 0..<hour).map(\.id), ["2"])
    }

    func testAppsKeepTheirColorAndTakeANewName() throws {
        let history = try History(path: ":memory:")
        try history.remember(app: "a", name: "Alpha")
        try history.remember(app: "b", name: "Beta")
        let before = try history.apps()
        try history.remember(app: "a", name: "Alpha 2")
        let after = try history.apps()
        XCTAssertEqual(after.map(\.name), ["Alpha 2", "Beta"])
        XCTAssertEqual(after.map(\.color), before.map(\.color))
    }

    func testHiddenAppsAreLeftOutButKept() throws {
        let history = try History(path: ":memory:")
        try history.remember(app: "a", name: "Alpha")
        try history.save(at("1", "a", 0, 5 * min))
        XCTAssertEqual(try history.apps(hidden: ["a"]), [])
        XCTAssertEqual(try history.sessions(in: 0..<hour, hidden: ["a"]), [])
        XCTAssertEqual(try history.apps().map(\.id), ["a"])
        XCTAssertEqual(try history.sessions(in: 0..<hour).map(\.id), ["1"])
    }
}

final class OutboxTests: XCTestCase {
    private let tracked = TrackedInfo(apps: ["claude"], mergeGapMin: 3)

    func testJoinsShortGapsAndNamesTheLogAfterItsFirstSession() {
        let sessions = [
            at("1", "claude", 0, 5 * min), at("x", "xcode", 5 * min, 7 * min), at("2", "claude", 7 * min, 10 * min),
            at("3", "claude", 20 * min, 25 * min),
        ]
        XCTAssertEqual(Outbox.blocks(sessions, tracked: tracked, now: hour), [
            Block(id: "mac-1", app: "claude", start: 0, end: 10 * min),
            Block(id: "mac-3", app: "claude", start: 20 * min, end: 25 * min),
        ])
    }

    func testWaitsUntilNothingCanJoin() {
        let sessions = [at("1", "claude", 0, 5 * min)]
        XCTAssertEqual(Outbox.blocks(sessions, tracked: tracked, now: 7 * min), [])
        XCTAssertEqual(Outbox.blocks(sessions, tracked: tracked, now: 8 * min).count, 1)
    }

    func testLeavesOutShortAndUntrackedTime() {
        let sessions = [at("1", "claude", 0, 50_000), at("2", "xcode", min, 30 * min)]
        XCTAssertEqual(Outbox.blocks(sessions, tracked: tracked, now: hour), [])
    }

    func testOnlyTheLastWeekGoesUpAndTheTextIsStable() {
        let now = 20 * day + hour
        let sessions = [at("old", "claude", 10 * day, 10 * day + hour), at("new", "claude", 19 * day, 19 * day + hour)]
        let docs = Outbox.dayDocs(sessions, tracked: tracked, device: "m1", sent: [], now: now)
        XCTAssertEqual(docs.map(\.id), ["day-m1-19"])
        XCTAssertEqual(docs[0].data, "[{\"app\":\"claude\",\"end\":1645200000,\"id\":\"mac-new\",\"start\":1641600000}]")
        XCTAssertEqual(docs, Outbox.dayDocs(sessions, tracked: tracked, device: "m1", sent: [], now: now))
    }

    func testUntrackingEmptiesWhatWasSent() {
        let sessions = [at("new", "claude", 19 * day, 19 * day + hour)]
        let docs = Outbox.dayDocs(sessions, tracked: TrackedInfo(), device: "m1", sent: ["day-m1-19"], now: 20 * day)
        XCTAssertEqual(docs, [CloudDoc(id: "day-m1-19", kind: "day", data: "[]")])
    }

    func testAppsAreSortedAndBigIconsLeftOut() {
        let doc = Outbox.appsDoc([
            SeenApp(id: "a", label: "Alpha", ms: min + 10),
            SeenApp(id: "b", label: "Beta", ms: 5 * min, icon: String(repeating: "x", count: 20_000)),
        ], device: "m1")
        XCTAssertEqual(doc.data, "[{\"id\":\"b\",\"label\":\"Beta\",\"ms\":300000},{\"id\":\"a\",\"label\":\"Alpha\",\"ms\":60000}]")
    }
}
