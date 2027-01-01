// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "RecuperoMac",
    platforms: [.macOS(.v14)],
    targets: [
        // Counting rules, history and what is sent to Recupero. No screens, so it is tested on its own.
        .target(name: "UsageCore"),
        .executableTarget(name: "RecuperoMac", dependencies: ["UsageCore"]),
        .testTarget(name: "UsageCoreTests", dependencies: ["UsageCore"]),
    ]
)
