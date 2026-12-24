import AppKit
import SwiftUI
import UsageCore

@main
struct RecuperoMacApp: App {
    @NSApplicationDelegateAdaptor(Delegate.self) private var delegate
    @StateObject private var model = Model.shared

    var body: some Scene {
        MenuBarExtra {
            PanelView().environmentObject(model).environmentObject(model.recorder).environmentObject(model.prefs)
        } label: {
            MenuBarLabel().environmentObject(model.recorder).environmentObject(model.prefs)
        }
        .menuBarExtraStyle(.window)

        Window("Usage", id: "usage") {
            UsageWindow().environmentObject(model).environmentObject(model.recorder).environmentObject(model.prefs)
                .environmentObject(model.cloud)
        }
        .defaultSize(width: 760, height: 620)
        .windowResizability(.contentMinSize)
    }
}

final class Delegate: NSObject, NSApplicationDelegate {
    func applicationWillTerminate(_ notification: Notification) {
        MainActor.assumeIsolated { Model.shared.recorder.finish() }
    }

    func application(_ application: NSApplication, open urls: [URL]) {
        MainActor.assumeIsolated { urls.forEach(Model.shared.cloud.signedIn) }
    }

    /// Closing the window leaves the menu bar app counting.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
}

/// What the usage window shows.
enum Page: Hashable {
    case day, week, settings
    case app(String)
}

@MainActor
final class Model: ObservableObject {
    static let shared = Model()

    let prefs: Prefs
    let recorder: Recorder
    let cloud: Cloud
    @Published var page: Page = .day
    /// 0 is today, -1 yesterday
    @Published var dayOffset = 0

    private init() {
        prefs = Prefs()
        recorder = Recorder(prefs: prefs)
        cloud = Cloud(recorder: recorder, prefs: prefs)
    }

    var math: DayMath { DayMath(cutoffHour: prefs.cutoffHour) }

    var shownDay: Millis {
        math.moved(math.dayStart(Date().millis), days: dayOffset)
    }

    func today() -> [Session] { sessions(on: math.dayStart(Date().millis)) }

    func sessions(on day: Millis) -> [Session] {
        let range = math.day(day)
        return Totals.clip(recorder.sessions(in: range), to: range)
    }
}
