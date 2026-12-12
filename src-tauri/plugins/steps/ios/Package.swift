// swift-tools-version:5.3
import PackageDescription

let package = Package(
    name: "tauri-plugin-steps",
    platforms: [.macOS(.v10_13), .iOS(.v13)],
    products: [
        .library(name: "tauri-plugin-steps", type: .static, targets: ["tauri-plugin-steps"])
    ],
    dependencies: [
        .package(name: "Tauri", path: "../.tauri/tauri-api")
    ],
    targets: [
        .target(
            name: "tauri-plugin-steps",
            dependencies: [.byName(name: "Tauri")],
            path: "Sources")
    ]
)
