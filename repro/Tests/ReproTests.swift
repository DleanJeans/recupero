import UIKit
import XCTest

/// Drives the installed app from outside (REC-197). repro/run.sh seeds the app's storage and runs each test on its own.
final class ReproTests: XCTestCase {
  let app = XCUIApplication(bundleIdentifier: "com.dleanjeans.recupero.free")

  override func setUp() { continueAfterFailure = true }

  private func say(_ text: String) { print("REPRO \(Int(Date().timeIntervalSince1970) % 10000) \(name): \(text)") }

  /// Small pictures and the element tree go to the log, which is all that can be read back from here
  private func shot(_ label: String) {
    let image = XCUIScreen.main.screenshot().image
    let size = CGSize(width: 260, height: 260 * image.size.height / image.size.width)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let small = UIGraphicsImageRenderer(size: size, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
    print("IMG \(name)|\(label)|\(small.jpegData(compressionQuality: 0.45)!.base64EncodedString())")
  }

  private func tree(_ label: String) {
    for line in app.debugDescription.split(separator: "\n").prefix(90) { print("TREE \(label)|\(line.prefix(170))") }
  }

  private func allowAlerts() {
    let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    for _ in 0..<3 {
      let allow = board.alerts.buttons["Allow"]
      if !allow.waitForExistence(timeout: 4) { return }
      say("allowed an alert")
      allow.tap()
    }
  }

  private var note: XCUIElement { app.staticTexts["Sat, Jan 2, 2027"].firstMatch }

  private func closeAway(_ label: String) {
    let got = app.buttons["Got it"].firstMatch
    let shown = got.waitForExistence(timeout: 60)
    sleep(3)
    shot("\(label)-0-away")
    say("\(label): away report exists=\(shown) hittable=\(shown && got.isHittable), notes exist=\(note.exists)")
    tree("\(label)-away")
    if got.exists && got.isHittable { got.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap(); sleep(2) }
  }

  /// Does the page scroll, and does the sidebar open?
  private func probe(_ label: String, away: Bool = false) {
    if away { closeAway(label) }
    let shown = note.waitForExistence(timeout: 60)
    sleep(3)
    shot("\(label)-1")
    say("\(label): patch notes shown=\(shown)")
    tree(label)
    let before = shown ? note.frame.minY : 0
    let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.75))
    from.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)))
    sleep(2)
    let after = note.exists ? note.frame.minY : -9999
    say("\(label): scrolls=\(abs(after - before) > 20) (\(before) -> \(after))")
    shot("\(label)-2-scrolled")
    let menu = app.buttons["Open the sidebar"].firstMatch
    say("\(label): menu exists=\(menu.exists) hittable=\(menu.exists && menu.isHittable)")
    var opened = false
    if menu.exists {
      menu.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
      opened = app.buttons["Customize"].firstMatch.waitForExistence(timeout: 6)
      shot("\(label)-3-sidebar")
    }
    say("\(label): sidebar opens=\(opened)")
  }

  private func restart(_ label: String, away: Bool = false) {
    app.terminate()
    sleep(2)
    app.launch()
    probe(label, away: away)
  }

  private func start() {
    app.launch()
    allowAlerts()
    shot("start")
    tree("start")
  }

  /// The update button in All screens, which is a Modal that's still open while the app restarts
  private func sidebarReload(away: Bool) {
    start()
    if away { closeAway("first") }
    let menu = app.buttons["Open the sidebar"].firstMatch
    guard menu.waitForExistence(timeout: 60) else { say("no menu"); shot("no-menu"); tree("no-menu"); return }
    menu.tap()
    let update = app.buttons["Check for updates"].firstMatch
    guard update.waitForExistence(timeout: 10) else { say("no update button"); shot("no-update"); tree("no-update"); return }
    shot("sidebar-before")
    update.tap()
    probe("reload", away: away)
    restart("restarted", away: away)
    restart("restarted-again", away: away)
  }

  func testReloadFromSidebar() { sidebarReload(away: false) }
  func testReloadAway() { sidebarReload(away: true) }
  func testReloadAwayB() { sidebarReload(away: true) }

  /// The same without the sidebar's Modal: Settings' own button
  func testSettingsAway() {
    start()
    closeAway("first")
    let update = app.buttons["Check for update"].firstMatch
    guard update.waitForExistence(timeout: 60) else { say("no update button"); shot("no-update"); tree("no-update"); return }
    for _ in 0..<8 where !update.isHittable { app.swipeUp() }
    update.tap()
    probe("reload", away: true)
    restart("restarted", away: true)
  }

  /// The update button in Settings, with no Modal open
  func testReloadFromSettings() {
    start()
    let update = app.buttons["Check for update"].firstMatch
    guard update.waitForExistence(timeout: 60) else { say("no update button"); shot("no-update"); tree("no-update"); return }
    for _ in 0..<8 where !update.isHittable { app.swipeUp() }
    shot("settings-before")
    update.tap()
    probe("reload")
    restart("restarted")
  }

  /// Opens straight on a saved stack with Patch notes on top
  func testColdStart() {
    start()
    probe("cold")
    restart("cold-restarted")
  }

  func testColdStartAway() {
    start()
    probe("cold", away: true)
    restart("cold-restarted", away: true)
  }

  /// The owner's ticket links arrive this many ms after the code starts, as when the saved sign-in is restored
  private func owner(_ delays: [Int], away: Bool) {
    for delay in delays {
      app.terminate()
      sleep(1)
      app.launchArguments = ["-reproOwner", String(delay)]
      app.launch()
      if delay == delays[0] { allowAlerts() }
      probe("owner-\(delay)", away: away)
      say("owner-\(delay): ticket links=\(app.links.matching(NSPredicate(format: "label BEGINSWITH 'REC'")).count)")
    }
  }

  func testOwner() { owner([0, 700, 1200, 1800, 3000], away: false) }
  func testOwnerAway() { owner([0, 700, 1200, 1800, 3000], away: true) }

  /// Each screen in turn just under Patch notes, as in a stack that was saved there
  private func under(_ screens: [String], rounds: Int = 1) {
    for round in 1...rounds {
      for screen in screens {
        app.terminate()
        app.launchArguments = ["-reproOwner", "1200", "-reproStack", "Dashboard,\(screen),PatchNotes"]
        app.launch()
        if screen == screens[0] && round == 1 { allowAlerts() }
        let shown = note.waitForExistence(timeout: 25)
        sleep(1)
        let before = shown ? note.frame.minY : 0
        let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.75))
        from.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)))
        sleep(1)
        let scrolls = shown && abs((note.exists ? note.frame.minY : -9999) - before) > 20
        let menu = app.buttons["Open the sidebar"].firstMatch
        var opened = false
        if menu.exists {
          menu.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
          opened = app.buttons["Customize"].firstMatch.waitForExistence(timeout: 6)
        }
        say("under-\(screen) round \(round): shown=\(shown) scrolls=\(scrolls) sidebar=\(opened) \(shown && scrolls && opened ? "ok" : "BAD")")
        if !(shown && scrolls && opened) { shot("under-\(screen)"); tree("under-\(screen)") }
      }
    }
  }

  func testUnder1() { under(["Social", "Cues", "Reminders", "Cravings", "Home", "Identity", "Guided", "CheckIn", "SavedPlaces"]) }
  func testUnder2() { under(["CueActivity", "Dashboard", "Tasks", "Journal", "Timer", "Day", "Projects", "ProjectTime", "Shop"]) }
  func testUnder3() { under(["Mood", "Parts", "Needs", "Measurements", "Health", "Sunlight", "Tidiness", "Inventory", "Fridge"]) }
  func testUnder4() { under(["Adenosine", "NeedsHistory", "ScreenUse", "Settings", "NeedsSettings", "Person", "ChatsProjects"]) }
  /// Same start many times. When a press does nothing: is it late, or is the app stuck?
  private func stuck(_ screen: String, rounds: Int = 10) {
    for round in 1...rounds {
      app.terminate()
      app.launchArguments = ["-reproOwner", "1200", "-reproStack", "Dashboard,\(screen),PatchNotes"]
      app.launch()
      say("round \(round): launched")
      if round == 1 { allowAlerts() }
      let shown = note.waitForExistence(timeout: 25)
      say("round \(round): shown=\(shown)")
      let menu = app.buttons["Open the sidebar"].firstMatch
      var opened = false
      for press in 1...5 where !opened && menu.exists {
        menu.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        say("round \(round): pressed \(press)")
        opened = app.buttons["Customize"].firstMatch.waitForExistence(timeout: 6)
        say("round \(round): press \(press) sidebar=\(opened)")
        if !opened { shot("round-\(round)-press-\(press)") }
      }
      if !opened { tree("round-\(round)"); sleep(30) }
      say("round \(round): \(opened ? "ok" : "BAD")")
    }
  }

  func testStuckHome() { stuck("Home") }
  func testStuckHomeB() { stuck("Home") }
  func testStuckSocial() { stuck("Social") }

  func testSocialTurned() { under(["Social"], rounds: 4) }
  func testSocialCircle() { under(["Social"], rounds: 4) }

  /// Old and new code by turns in the same simulator: some simulators never answer the notifications question
  private func startups() {
    let modes: [(String, [String])] = [
      ("old", ["-reproOld", "1"]), ("new", []), ("old", ["-reproOld", "1"]), ("new", []), ("new-asks-later", ["-reproAsk", "1"]),
    ]
    for (index, mode) in modes.enumerated() {
      app.terminate()
      sleep(1)
      app.launchArguments = mode.1 + ["-reproStack", "Dashboard,Settings,PatchNotes"]
      app.launch()
      let shown = note.waitForExistence(timeout: 40)
      say("startup \(index + 1) \(mode.0): opened=\(shown)")
      if mode.0 == "new-asks-later" {
        sleep(8)
        probe("asks-later")
        let settings = app.buttons["Settings"].firstMatch
        if settings.exists { settings.tap(); sleep(3) }
        let update = app.buttons["Check for update"].firstMatch
        say("asks-later: update button=\(update.exists)")
        if update.exists {
          for _ in 0..<8 where !update.isHittable { app.swipeUp() }
          update.tap()
          sleep(15)
          shot("asks-later-after-update-button")
          tree("asks-later-after-update-button")
        }
      } else { shot("startup-\(index + 1)-\(mode.0)") }
    }
  }

  func testStartA() { startups() }
  func testStartB() { startups() }
  func testStartC() { startups() }
  func testStartD() { startups() }
  func testStartE() { startups() }

  /// run.sh stops or wakes the simulator's notifications service when this file changes, so questions go unanswered
  private func notifications(answer: Bool) {
    try? (answer ? "CONT" : "STOP").write(toFile: "/tmp/rec197-notifications", atomically: true, encoding: .utf8)
    sleep(4)
    say("notifications answer=\(answer)")
  }

  private func look(_ label: String) {
    sleep(25)
    shot(label)
    say("\(label): patch notes=\(note.exists) menu=\(app.buttons["Open the sidebar"].firstMatch.exists)")
  }

  private func pressUpdate() {
    let update = app.buttons["Check for update"].firstMatch
    let there = update.waitForExistence(timeout: 30)
    say("update button=\(there)")
    guard there else { shot("no-update-button"); return }
    for _ in 0..<8 where !update.isHittable { app.swipeUp() }
    update.tap()
  }

  /// The update restart and the next start while iOS leaves the question unanswered, with the old code, then the new
  private func unanswered(_ mode: String, _ arguments: [String]) {
    app.launchArguments = arguments
    app.launch()
    sleep(10)
    shot("\(mode)-0-before")
    notifications(answer: false)
    pressUpdate()
    look("\(mode)-1-after-update-restart")
    app.terminate()
    sleep(1)
    app.launch()
    look("\(mode)-2-reopened")
    app.terminate()
    sleep(1)
    app.launch()
    look("\(mode)-3-reopened-again")
    if note.exists { probe("\(mode)-4-works") }
    notifications(answer: true)
    app.terminate()
  }

  func testUnansweredOld() { unanswered("old", ["-reproOld", "1"]) }
  func testUnansweredNew() { unanswered("new", []) }
  func testUnansweredNewAsks() { unanswered("new-asks", ["-reproAsk", "1"]) }
}
