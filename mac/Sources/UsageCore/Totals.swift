import Foundation

public struct AppTotal: Equatable, Identifiable {
    public var app: String
    public var time: Millis
    public var id: String { app }

    public init(app: String, time: Millis) {
        self.app = app
        self.time = time
    }
}

/// Day boundaries and sums. A day starts at Recupero's "day cutoff" hour.
public struct DayMath {
    public var calendar: Calendar
    public var cutoffHour: Int

    public init(calendar: Calendar = .current, cutoffHour: Int = 0) {
        self.calendar = calendar
        self.cutoffHour = min(max(cutoffHour, 0), 23)
    }

    /// Start of the day that `time` belongs to.
    public func dayStart(_ time: Millis) -> Millis {
        let date = Date(millis: time)
        var start = calendar.date(bySettingHour: cutoffHour, minute: 0, second: 0, of: date) ?? calendar.startOfDay(for: date)
        if start > date { start = calendar.date(byAdding: .day, value: -1, to: start) ?? start }
        return start.millis
    }

    /// Start of the day `days` away from the one starting at `start` (correct across clock changes).
    public func moved(_ start: Millis, days: Int) -> Millis {
        (calendar.date(byAdding: .day, value: days, to: Date(millis: start)) ?? Date(millis: start)).millis
    }

    public func day(_ start: Millis) -> Range<Millis> {
        start..<max(start, moved(start, days: 1))
    }

    /// The seven day starts of the week (Monday first) that holds the day starting at `start`.
    public func week(_ start: Millis) -> [Millis] {
        let weekday = calendar.component(.weekday, from: Date(millis: start)) // 1 = Sunday
        let monday = moved(start, days: -((weekday + 5) % 7))
        return (0..<7).map { moved(monday, days: $0) }
    }
}

public enum Totals {
    /// Sessions inside `range`, cut at its edges. A session over midnight counts on both days.
    public static func clip(_ sessions: [Session], to range: Range<Millis>) -> [Session] {
        sessions.compactMap { session in
            var cut = session
            cut.start = max(session.start, range.lowerBound)
            cut.end = min(session.end, range.upperBound)
            return cut.end > cut.start ? cut : nil
        }
    }

    /// Time per app, most first.
    public static func perApp(_ sessions: [Session]) -> [AppTotal] {
        var sums: [String: Millis] = [:]
        for session in sessions { sums[session.app, default: 0] += session.duration }
        return sums.map { AppTotal(app: $0.key, time: $0.value) }
            .sorted { $0.time == $1.time ? $0.app < $1.app : $0.time > $1.time }
    }

    public static func sum(_ sessions: [Session]) -> Millis {
        sessions.reduce(0) { $0 + $1.duration }
    }

    /// "1h 05m", "38m", "12s", the same way Recupero's extension writes it
    public static func format(_ time: Millis) -> String {
        let minutes = Int(time / 60_000)
        if minutes < 1 { return "\(max(0, Int(time / 1000)))s" }
        let hours = minutes / 60
        let rest = minutes % 60
        return hours > 0 ? "\(hours)h \(rest < 10 ? "0" : "")\(rest)m" : "\(rest)m"
    }

    /// All sessions as a CSV file: app name, bundle id, start and end in UTC, seconds.
    public static func csv(_ sessions: [Session], names: [String: String]) -> String {
        let iso = ISO8601DateFormatter()
        func cell(_ text: String) -> String {
            // A name starting with = + - @ would run as a formula in a spreadsheet
            let safe = text.first.map { "=+-@".contains($0) } == true ? "'" + text : text
            return "\"" + safe.replacingOccurrences(of: "\"", with: "\"\"") + "\""
        }
        let rows = sessions.map { s in
            [cell(names[s.app] ?? s.app), cell(s.app), iso.string(from: Date(millis: s.start)),
             iso.string(from: Date(millis: s.end)), String(s.duration / 1000)].joined(separator: ",")
        }
        return (["app,bundle_id,start_utc,end_utc,seconds"] + rows).joined(separator: "\n") + "\n"
    }
}

public extension Date {
    init(millis: Millis) { self.init(timeIntervalSince1970: Double(millis) / 1000) }
    var millis: Millis { Millis((timeIntervalSince1970 * 1000).rounded()) }
}
