import SwiftUI
import UsageCore

struct MenuBarLabel: View {
    @EnvironmentObject private var recorder: Recorder
    @EnvironmentObject private var prefs: Prefs

    /// The app icon at menu bar size. The file is square, so the corners are rounded here.
    private static let icon = NSImage(size: NSSize(width: 18, height: 18), flipped: false) { rect in
        NSBezierPath(roundedRect: rect, xRadius: 4, yRadius: 4).addClip()
        Bundle.main.image(forResource: "icon")?.draw(in: rect)
        return true
    }

    var body: some View {
        let _ = recorder.revision
        HStack {
            if recorder.isPaused { Image(systemName: "pause.circle") } else { Image(nsImage: Self.icon) }
            if prefs.showTotal { Text(recorder.isPaused ? "Paused" : Totals.format(Totals.sum(Model.shared.today()))) }
        }
    }
}

/// The panel under the menu bar icon: today's total, the top apps, pause and open.
struct PanelView: View {
    @EnvironmentObject private var model: Model
    @EnvironmentObject private var recorder: Recorder
    @EnvironmentObject private var prefs: Prefs
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        let _ = recorder.revision
        let totals = Totals.perApp(model.today())
        let top = totals.prefix(4)
        let rest = totals.dropFirst(4)
        let book = AppBook(recorder)

        VStack(alignment: .leading, spacing: 10) {
            VStack(alignment: .leading, spacing: 0) {
                Text(status).font(.callout).foregroundStyle(.secondary)
                TimeText(time: totals.reduce(0) { $0 + $1.time }).font(.system(size: 34, weight: .bold))
            }
            if totals.isEmpty { Text("Nothing recorded yet today.").foregroundStyle(.secondary) }
            ForEach(top) { total in
                Button { show(.app(total.app)) } label: {
                    HStack(spacing: 8) {
                        AppIcon(id: total.app)
                        Text(book.name(total.app)).lineLimit(1)
                        Spacer()
                        TimeText(time: total.time)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
            if !rest.isEmpty {
                HStack {
                    Text(rest.count == 1 ? "1 other" : "\(rest.count) others")
                    Spacer()
                    TimeText(time: rest.reduce(0) { $0 + $1.time })
                }
                .foregroundStyle(.secondary)
            }
            if let problem = recorder.problem { Text(problem).font(.callout).foregroundStyle(.red) }
            Divider()
            HStack {
                if recorder.isPaused {
                    Button("Resume") { recorder.resume() }
                } else {
                    Menu("Pause") {
                        Button("For 15 minutes") { recorder.pause(until: Date().addingTimeInterval(15 * 60)) }
                        Button("For 1 hour") { recorder.pause(until: Date().addingTimeInterval(60 * 60)) }
                        Button("Until tomorrow") {
                            let math = model.math
                            recorder.pause(until: Date(millis: math.moved(math.dayStart(Date().millis), days: 1)))
                        }
                    }
                    .fixedSize()
                }
                Button("Open") { show(.day) }
                Spacer()
                Button("Quit") { NSApp.terminate(nil) }.buttonStyle(.borderless)
            }
        }
        .padding(16)
        .frame(width: 290)
    }

    private var status: String {
        if case .until(let date) = recorder.pause {
            return "Paused until \(date.formatted(date: .omitted, time: .shortened))"
        }
        return "Today"
    }

    private func show(_ page: Page) {
        model.dayOffset = 0
        model.page = page
        openWindow(id: "usage")
        NSApp.activate(ignoringOtherApps: true)
    }
}
