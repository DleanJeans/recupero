import Foundation
import SQLite3

public struct KnownApp: Equatable, Identifiable {
    public var id: String
    public var name: String
    /// Steady number that picks the app's color
    public var color: Int
}

public struct HistoryError: Error, CustomStringConvertible {
    public var description: String
}

/// The history file on this Mac (SQLite). Use it from one thread.
public final class History {
    private var db: OpaquePointer?
    private static let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)

    /// `path` is a file, or ":memory:" in tests.
    public init(path: String) throws {
        guard sqlite3_open(path, &db) == SQLITE_OK else { throw failure("open") }
        // Survives a crash without waiting on the disk for every save
        try run("PRAGMA journal_mode = WAL")
        try run("""
            CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, app TEXT NOT NULL, start INTEGER NOT NULL, end INTEGER NOT NULL)
            """)
        try run("CREATE INDEX IF NOT EXISTS sessions_end ON sessions (end)")
        try run("CREATE TABLE IF NOT EXISTS apps (color INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, name TEXT NOT NULL)")
        try run("CREATE TABLE IF NOT EXISTS sent (doc TEXT PRIMARY KEY, data TEXT NOT NULL)")
    }

    deinit { sqlite3_close(db) }

    public func apply(_ changes: [Change]) throws {
        for change in changes {
            switch change {
            case .save(let s): try save(s)
            case .remove(let id): try run("DELETE FROM sessions WHERE id = ?", [.text(id)])
            }
        }
    }

    public func save(_ s: Session) throws {
        try run("INSERT OR REPLACE INTO sessions (id, app, start, end) VALUES (?, ?, ?, ?)",
                [.text(s.id), .text(s.app), .int(s.start), .int(s.end)])
    }

    /// Sessions that touch `range`, oldest first.
    public func sessions(in range: Range<Millis>, app: String? = nil) throws -> [Session] {
        var sql = "SELECT id, app, start, end FROM sessions WHERE end > ? AND start < ?"
        var values: [Value] = [.int(range.lowerBound), .int(range.upperBound)]
        if let app {
            sql += " AND app = ?"
            values.append(.text(app))
        }
        var found: [Session] = []
        try run(sql + " ORDER BY start", values) { row in
            found.append(Session(id: row.text(0), app: row.text(1), start: row.int(2), end: row.int(3)))
        }
        return found
    }

    /// Remembers an app's name (it may change with an update).
    public func remember(app id: String, name: String) throws {
        try run("INSERT INTO apps (id, name) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name",
                [.text(id), .text(name)])
    }

    public func apps() throws -> [KnownApp] {
        var found: [KnownApp] = []
        try run("SELECT id, name, color FROM apps ORDER BY color") { row in
            found.append(KnownApp(id: row.text(0), name: row.text(1), color: Int(row.int(2))))
        }
        return found
    }

    /// The text of each document as last sent, by document id.
    public func sentDocs() throws -> [String: String] {
        var found: [String: String] = [:]
        try run("SELECT doc, data FROM sent") { row in found[row.text(0)] = row.text(1) }
        return found
    }

    public func markSent(_ doc: CloudDoc) throws {
        try run("INSERT OR REPLACE INTO sent (doc, data) VALUES (?, ?)", [.text(doc.id), .text(doc.data)])
    }

    public func forgetSent() throws { try run("DELETE FROM sent") }

    /// Removes one app's sessions and name: it was put on the "never record" list.
    public func erase(app id: String) throws {
        try run("DELETE FROM sessions WHERE app = ?", [.text(id)])
        try run("DELETE FROM apps WHERE id = ?", [.text(id)])
    }

    public func eraseAll() throws {
        try run("DELETE FROM sessions")
        try run("DELETE FROM apps")
        try run("VACUUM")
    }

    // MARK: SQLite

    private enum Value { case text(String), int(Millis) }

    private struct Row {
        let statement: OpaquePointer?
        func text(_ column: Int32) -> String { sqlite3_column_text(statement, column).map { String(cString: $0) } ?? "" }
        func int(_ column: Int32) -> Millis { sqlite3_column_int64(statement, column) }
    }

    private func run(_ sql: String, _ values: [Value] = [], each: (Row) -> Void = { _ in }) throws {
        var statement: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &statement, nil) == SQLITE_OK else { throw failure(sql) }
        defer { sqlite3_finalize(statement) }
        for (index, value) in values.enumerated() {
            let position = Int32(index + 1)
            switch value {
            case .text(let text): sqlite3_bind_text(statement, position, text, -1, Self.transient)
            case .int(let number): sqlite3_bind_int64(statement, position, number)
            }
        }
        while true {
            switch sqlite3_step(statement) {
            case SQLITE_ROW: each(Row(statement: statement))
            case SQLITE_DONE: return
            default: throw failure(sql)
            }
        }
    }

    private func failure(_ what: String) -> HistoryError {
        HistoryError(description: "\(what): \(db.map { String(cString: sqlite3_errmsg($0)) } ?? "no database")")
    }
}
