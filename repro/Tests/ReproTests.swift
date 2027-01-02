import XCTest

/// Drives the installed app from outside (REC-197). repro/run.sh seeds the app's storage and runs each test on its own.
final class ReproTests: XCTestCase {
  let app = XCUIApplication(bundleIdentifier: "com.dleanjeans.recupero.free")

  override func setUp() { continueAfterFailure = true }

  private func say(_ text: String) { print("REPRO \(name): \(text)") }

  private func shot(_ label: String) {
    let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    attachment.name = label
    attachment.lifetime = .keepAlways
    add(attachment)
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

  private var note: XCUIElement { app.staticTexts["Sat, Jan 2, 2027"] }

  /// Does the page scroll, and does the sidebar open?
  private func probe(_ label: String) {
    let shown = note.waitForExistence(timeout: 40)
    sleep(3)
    shot("\(label)-1-shown")
    say("\(label): patch notes shown=\(shown)")
    print("TREE \(label)\n" + String(app.debugDescription.prefix(5000)))
    guard shown else { XCTFail("\(label): patch notes not shown"); return }
    let before = note.frame.minY
    let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.75))
    from.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)))
    sleep(2)
    let after = note.exists ? note.frame.minY : -9999
    let scrolls = abs(after - before) > 20
    say("\(label): scrolls=\(scrolls) (\(before) -> \(after))")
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
    XCTAssertTrue(opened, "\(label): sidebar didn't open")
    XCTAssertTrue(scrolls, "\(label): didn't scroll")
  }

  private func restart(_ label: String) {
    app.terminate()
    sleep(2)
    app.launch()
    probe(label)
  }

  /// The update button in All screens, which is a Modal that's still open while the app restarts
  func testReloadFromSidebar() {
    app.launch()
    allowAlerts()
    let menu = app.buttons["Open the sidebar"].firstMatch
    XCTAssertTrue(menu.waitForExistence(timeout: 60))
    menu.tap()
    let update = app.buttons["Check for updates"].firstMatch
    XCTAssertTrue(update.waitForExistence(timeout: 10))
    shot("sidebar-before")
    update.tap()
    probe("sidebar-reload")
    restart("sidebar-restarted")
    restart("sidebar-restarted-again")
  }

  /// The update button in Settings, with no Modal open
  func testReloadFromSettings() {
    app.launch()
    allowAlerts()
    let update = app.buttons["Check for update"].firstMatch
    XCTAssertTrue(update.waitForExistence(timeout: 60))
    for _ in 0..<8 where !update.isHittable { app.swipeUp() }
    shot("settings-before")
    update.tap()
    probe("settings-reload")
    restart("settings-restarted")
  }

  /// Opens straight on a saved stack with Patch notes on top
  func testColdStart() {
    app.launch()
    allowAlerts()
    probe("cold")
    restart("cold-restarted")
  }
}
