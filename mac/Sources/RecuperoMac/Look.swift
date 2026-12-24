import SwiftUI
import UsageCore

/// Names, colors and icons of the apps in the history.
struct AppBook {
    private let apps: [String: KnownApp]
    // Recupero's metadata bar colors (src/utils/colors.ts), plus two
    private static let colors: [Color] = [
        Color(hex: 0x5ab0ff), Color(hex: 0xf2b84b), Color(hex: 0xf78c6c), Color(hex: 0xc792ea), Color(hex: 0x7bd88f),
        Color(hex: 0x89ddff), Color(hex: 0x9aa4b2), Color(hex: 0xf472b6),
    ]

    @MainActor
    init(_ recorder: Recorder) {
        apps = Dictionary(recorder.apps().map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
    }

    func name(_ id: String) -> String { apps[id]?.name ?? id }
    func color(_ id: String) -> Color { Self.colors[(max(1, apps[id]?.color ?? 1) - 1) % Self.colors.count] }
}

extension Color {
    init(hex: UInt32) {
        self.init(red: Double(hex >> 16 & 0xff) / 255, green: Double(hex >> 8 & 0xff) / 255, blue: Double(hex & 0xff) / 255)
    }
}

struct AppIcon: View {
    let id: String

    var body: some View {
        Group {
            if let icon = MacState.icon(bundleId: id) {
                Image(nsImage: icon).resizable()
            } else {
                RoundedRectangle(cornerRadius: 5).fill(.quaternary)
            }
        }
        .frame(width: 22, height: 22)
        .accessibilityHidden(true)
    }
}

/// A time that keeps its digits lined up and never wraps.
struct TimeText: View {
    let time: Millis

    var body: some View {
        Text(Totals.format(time)).monospacedDigit().lineLimit(1).fixedSize()
    }
}

extension Millis {
    var clock: String { Date(millis: self).formatted(date: .omitted, time: .shortened) }
}
