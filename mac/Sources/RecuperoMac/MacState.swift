import AppKit
import IOKit.pwr_mgt

/// Reads what the Mac is doing. None of this needs a permission.
enum MacState {
    /// Seconds since the last mouse or key press.
    static func idleSeconds() -> Double {
        // kCGAnyInputEventType, which Swift has no name for
        guard let any = CGEventType(rawValue: ~0) else { return 0 }
        return CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: any)
    }

    /// Whether the app keeps the screen awake, as video players and calls do.
    static func holdsScreenAwake(_ pid: pid_t) -> Bool {
        var result: Unmanaged<CFDictionary>?
        guard IOPMCopyAssertionsByProcess(&result) == kIOReturnSuccess,
              let byProcess = result?.takeRetainedValue() as? [NSNumber: [[String: Any]]] else { return false }
        let kinds = ["PreventUserIdleDisplaySleep", "NoDisplaySleepAssertion"]
        for (owner, assertions) in byProcess {
            for assertion in assertions where kinds.contains(assertion["AssertType"] as? String ?? "") {
                // A system process can hold it for the app, e.g. for Safari's video
                let behalf = (assertion["AssertionOnBehalfOfPID"] as? NSNumber)?.int32Value
                if owner.int32Value == pid || behalf == pid { return true }
            }
        }
        return false
    }

    /// A small PNG of an app's icon as a data URI, for Recupero's app picker.
    static func iconURI(bundleId: String, side: CGFloat = 48) -> String? {
        guard let icon = icon(bundleId: bundleId),
              let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(side), pixelsHigh: Int(side),
                                            bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                                            colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0) else { return nil }
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
        icon.draw(in: NSRect(x: 0, y: 0, width: side, height: side))
        NSGraphicsContext.restoreGraphicsState()
        guard let png = bitmap.representation(using: .png, properties: [:]) else { return nil }
        return "data:image/png;base64," + png.base64EncodedString()
    }

    static func icon(bundleId: String) -> NSImage? {
        guard let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: bundleId) else { return nil }
        return NSWorkspace.shared.icon(forFile: url.path)
    }
}
