import SwiftUI
import UsageCore

struct UsageWindow: View {
    @EnvironmentObject private var model: Model
    @EnvironmentObject private var recorder: Recorder

    var body: some View {
        Group {
            // The settings form scrolls by itself, and has no height inside another scroll view
            if model.page == .settings {
                SettingsView()
            } else {
                ScrollView {
                    Group {
                        switch model.page {
                        case .week: WeekView()
                        case .app(let id): AppView(id: id)
                        default: DayView()
                        }
                    }
                    .padding(20)
                    .frame(maxWidth: 860)
                    .frame(maxWidth: .infinity)
                }
            }
        }
        .frame(minWidth: 520, minHeight: 420)
        .toolbar {
            Picker("View", selection: tab) {
                Text("Day").tag(Page.day)
                Text("Week").tag(Page.week)
                Text("Settings").tag(Page.settings)
            }
            .pickerStyle(.segmented)
        }
    }

    /// An app's page belongs to Day, so Day stays lit there.
    private var tab: Binding<Page> {
        Binding(
            get: { if case .app = model.page { return .day } else { return model.page } },
            set: { model.page = $0 }
        )
    }
}

/// Moves a day or a week back and forward.
private struct DateStepper: View {
    let title: String
    let step: Int
    @EnvironmentObject private var model: Model

    var body: some View {
        HStack(spacing: 6) {
            Button { model.dayOffset -= step } label: { Image(systemName: "chevron.left") }
                .accessibilityLabel("Earlier")
            Button { model.dayOffset = min(0, model.dayOffset + step) } label: { Image(systemName: "chevron.right") }
                .disabled(model.dayOffset == 0)
                .accessibilityLabel("Later")
            Text(title).foregroundStyle(.secondary)
        }
    }
}

struct DayView: View {
    @EnvironmentObject private var model: Model
    @EnvironmentObject private var recorder: Recorder
    @EnvironmentObject private var cloud: Cloud

    var body: some View {
        let _ = recorder.revision
        let day = model.shownDay
        let sessions = model.sessions(on: day)
        let totals = Totals.perApp(sessions)
        let book = AppBook(recorder)
        let most = totals.first?.time ?? 1

        VStack(alignment: .leading, spacing: 14) {
            TimeText(time: Totals.sum(sessions)).font(.system(size: 34, weight: .bold))
            DateStepper(title: Date(millis: day).formatted(.dateTime.weekday(.abbreviated).month(.abbreviated).day()), step: 1)
            if sessions.isEmpty {
                Text("Nothing recorded on this day.").foregroundStyle(.secondary)
            } else {
                DayStrip(sessions: sessions, book: book)
            }
            ForEach(totals) { total in
                Button { model.page = .app(total.app) } label: {
                    HStack(spacing: 10) {
                        AppIcon(id: total.app)
                        Text(book.name(total.app)).lineLimit(1).frame(width: 130, alignment: .leading)
                        Bar(share: Double(total.time) / Double(most), color: book.color(total.app))
                        TimeText(time: total.time).frame(width: 66, alignment: .trailing)
                        Text(cloud.tracked.apps.contains(total.app) ? "in Recupero" : "")
                            .font(.callout).foregroundStyle(.secondary).frame(width: 84, alignment: .trailing)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct Bar: View {
    let share: Double
    let color: Color

    var body: some View {
        GeometryReader { space in
            RoundedRectangle(cornerRadius: 5).fill(color).frame(width: max(4, space.size.width * share))
        }
        .frame(height: 10)
        .accessibilityHidden(true)
    }
}

/// The day from its first to its last used hour, colored by the app in front.
private struct DayStrip: View {
    let sessions: [Session]
    let book: AppBook

    var body: some View {
        let hour: Millis = 3_600_000
        let from = (sessions.map(\.start).min() ?? 0) / hour * hour
        let to = max(from + hour, ((sessions.map(\.end).max() ?? 0) + hour - 1) / hour * hour)
        let span = Double(to - from)

        VStack(spacing: 4) {
            GeometryReader { space in
                ZStack(alignment: .leading) {
                    Rectangle().fill(.quaternary)
                    ForEach(sessions) { session in
                        Rectangle().fill(book.color(session.app))
                            .frame(width: max(1, space.size.width * Double(session.duration) / span))
                            .offset(x: space.size.width * Double(session.start - from) / span)
                            .help("\(book.name(session.app)), \(session.start.clock) to \(session.end.clock)")
                    }
                }
            }
            .frame(height: 40)
            .clipShape(RoundedRectangle(cornerRadius: 7))
            .accessibilityHidden(true)
            HStack {
                Text(from.clock)
                Spacer()
                Text(to.clock)
            }
            .font(.callout).foregroundStyle(.secondary)
        }
    }
}

struct WeekView: View {
    @EnvironmentObject private var model: Model
    @EnvironmentObject private var recorder: Recorder

    var body: some View {
        let _ = recorder.revision
        let days = model.math.week(model.shownDay)
        let perDay = days.map { Totals.perApp(model.sessions(on: $0)) }
        let sums = perDay.map { $0.reduce(0) { $0 + $1.time } }
        let most = max(1, sums.max() ?? 1)
        let used = sums.filter { $0 > 0 }.count
        let all = sums.reduce(0, +)
        let totals = Totals.perApp(days.flatMap { model.sessions(on: $0) })
        let book = AppBook(recorder)

        VStack(alignment: .leading, spacing: 14) {
            TimeText(time: all).font(.system(size: 34, weight: .bold))
            DateStepper(title: title(days, average: used == 0 ? 0 : all / Millis(used)), step: 7)
            HStack(alignment: .bottom, spacing: 10) {
                ForEach(Array(days.enumerated()), id: \.element) { index, day in
                    VStack(spacing: 4) {
                        if sums[index] > 0 { TimeText(time: sums[index]).font(.caption).foregroundStyle(.secondary) }
                        VStack(spacing: 1) {
                            ForEach(perDay[index].reversed()) { total in
                                Rectangle().fill(book.color(total.app))
                                    .frame(height: 170 * Double(total.time) / Double(most))
                            }
                        }
                        .clipShape(RoundedRectangle(cornerRadius: 4))
                        Text(Date(millis: day).formatted(.dateTime.weekday(.abbreviated)))
                            .font(.callout).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity)
                }
            }
            .frame(height: 220, alignment: .bottom)
            ForEach(totals) { total in
                Button { model.page = .app(total.app) } label: {
                    HStack(spacing: 10) {
                        AppIcon(id: total.app)
                        Text(book.name(total.app)).lineLimit(1)
                        Spacer()
                        TimeText(time: total.time)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func title(_ days: [Millis], average: Millis) -> String {
        let style = Date.FormatStyle.dateTime.month(.abbreviated).day()
        let range = "\(Date(millis: days[0]).formatted(style)) to \(Date(millis: days[6]).formatted(style))"
        return average > 0 ? "\(range), \(Totals.format(average)) a day" : range
    }
}

/// One app: its last 14 days and its sessions on the shown day.
struct AppView: View {
    let id: String
    @EnvironmentObject private var model: Model
    @EnvironmentObject private var recorder: Recorder
    @EnvironmentObject private var cloud: Cloud
    @State private var askExclude = false

    var body: some View {
        let _ = recorder.revision
        let shown = model.shownDay
        let days = (0..<14).map { model.math.moved(shown, days: $0 - 13) }
        let sums = days.map { Totals.sum(sessions($0)) }
        let most = max(1, sums.max() ?? 1)
        let book = AppBook(recorder)

        VStack(alignment: .leading, spacing: 14) {
            Button("Back to the day") { model.page = .day }
            HStack(spacing: 10) {
                AppIcon(id: id)
                Text(book.name(id)).font(.title2.bold())
                Spacer()
                Button("Never record") { askExclude = true }
            }
            Text(cloud.tracked.apps.contains(id)
                ? "Its time becomes logs in Recupero."
                : "Not linked. To log its time, pick it in Recupero under Edit Behavior.")
                .foregroundStyle(.secondary)
            HStack(alignment: .bottom, spacing: 6) {
                ForEach(Array(days.enumerated()), id: \.element) { index, day in
                    RoundedRectangle(cornerRadius: 3)
                        .fill(book.color(id).opacity(index == 13 ? 1 : 0.55))
                        .frame(height: 140 * Double(sums[index]) / Double(most))
                        .frame(maxWidth: .infinity)
                        .help("\(Date(millis: day).formatted(date: .abbreviated, time: .omitted)): \(Totals.format(sums[index]))")
                }
            }
            .frame(height: 140, alignment: .bottom)
            HStack {
                Text(Date(millis: days[0]).formatted(.dateTime.month(.abbreviated).day()))
                Spacer()
                Text("\(Date(millis: shown).formatted(.dateTime.month(.abbreviated).day())), \(Totals.format(sums[13]))")
            }
            .font(.callout).foregroundStyle(.secondary)
            ForEach(sessions(shown)) { session in
                HStack {
                    Text("\(session.start.clock) to \(session.end.clock)").monospacedDigit()
                    Spacer()
                    TimeText(time: session.duration)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .confirmationDialog("Never record \(book.name(id))?", isPresented: $askExclude) {
            Button("Never record it", role: .destructive) {
                recorder.exclude(id, name: book.name(id))
                model.page = .day
            }
        } message: {
            Text("This also deletes its history on this Mac. You can allow it again in Settings.")
        }
    }

    private func sessions(_ day: Millis) -> [Session] {
        let range = model.math.day(day)
        return Totals.clip(recorder.sessions(in: range, app: id), to: range)
    }
}
