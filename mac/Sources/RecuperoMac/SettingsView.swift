import AppKit
import ServiceManagement
import SwiftUI
import UsageCore

struct SettingsView: View {
    @EnvironmentObject private var recorder: Recorder
    @EnvironmentObject private var prefs: Prefs
    @EnvironmentObject private var cloud: Cloud
    @State private var atLogin = SMAppService.mainApp.status == .enabled
    @State private var askDelete = false
    @State private var note: String?

    var body: some View {
        Form {
            Section {
                Toggle("Start at login", isOn: $atLogin).onChange(of: atLogin) { _, on in setLogin(on) }
                Toggle(isOn: $prefs.showTotal) {
                    Text("Show today's total in the menu bar")
                    Text("Off shows only the icon")
                }
            }
            Section {
                Picker(selection: $prefs.idleMinutes) {
                    ForEach([2, 5, 10], id: \.self) { Text("\($0) min").tag($0) }
                } label: {
                    Text("Pause when I step away")
                    Text("After no mouse or keys for this long")
                }
                Toggle("Keep counting during video and calls", isOn: $prefs.countVideo)
            }
            Section("Recupero") { recupero }
            Section("Never record") {
                if prefs.excluded.isEmpty {
                    Text("Open an app's page and choose Never record.").foregroundStyle(.secondary)
                }
                ForEach(prefs.excluded.sorted { $0.value < $1.value }, id: \.key) { id, name in
                    LabeledContent(name) { Button("Allow again") { prefs.excluded[id] = nil } }
                }
            }
            Section("History") {
                LabeledContent("Kept on this Mac") {
                    Button("Export CSV") { export() }
                    Button("Delete", role: .destructive) { askDelete = true }
                }
            }
            if let problem = note ?? recorder.problem { Text(problem).foregroundStyle(.red) }
        }
        .formStyle(.grouped)
        .confirmationDialog("Delete all history on this Mac?", isPresented: $askDelete) {
            Button("Delete all history", role: .destructive) { recorder.eraseAll() }
        } message: {
            Text("This can't be undone. Logs already in Recupero stay there.")
        }
    }

    @ViewBuilder private var recupero: some View {
        if let account = cloud.account {
            LabeledContent {
                Button("Send now") { cloud.sendSoon() }.disabled(cloud.busy)
                Button("Disconnect") { cloud.disconnect() }
            } label: {
                Text(account.email.isEmpty ? "Connected" : account.email)
                Text(sentText)
            }
        } else if cloud.available {
            LabeledContent {
                Button("Connect") { cloud.connect() }
            } label: {
                Text("Not connected")
                Text("Sign in with the Google account you use in Recupero")
            }
        } else {
            Text("This build has no Google sign-in yet. See mac/README.md.").foregroundStyle(.secondary)
        }
        if let problem = cloud.problem { Text(problem).foregroundStyle(.red) }
    }

    private var sentText: String {
        let count = cloud.tracked.apps.count
        let linked = count == 0 ? "No apps linked yet" : count == 1 ? "1 app linked" : "\(count) apps linked"
        guard let sent = cloud.lastSent else { return linked }
        return "\(linked), last sent \(sent.formatted(date: .omitted, time: .shortened))"
    }

    private func setLogin(_ on: Bool) {
        do {
            if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
            note = nil
        } catch {
            note = "Start at login couldn't be changed. \(error.localizedDescription)"
            let real = SMAppService.mainApp.status == .enabled
            if atLogin != real { atLogin = real }
        }
    }

    private func export() {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = "app-usage.csv"
        guard panel.runModal() == .OK, let url = panel.url else { return }
        let names = Dictionary(uniqueKeysWithValues: recorder.apps().map { ($0.id, $0.name) })
        do {
            try Totals.csv(recorder.sessions(in: 0..<Millis.max), names: names).write(to: url, atomically: true, encoding: .utf8)
            note = nil
        } catch {
            note = "The file couldn't be saved. \(error.localizedDescription)"
        }
    }
}
