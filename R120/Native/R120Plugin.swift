import Capacitor
import LocalAuthentication
import Photos
import Speech
import UIKit

/// Everything the screens ask the iPhone for. The matching JavaScript is r120/src/lib/native.ts.
@objc(R120Plugin)
final class R120Plugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "R120Plugin"
    let jsName = "R120"
    let pluginMethods: [CAPPluginMethod] = [
        "healthState", "healthAuthorize", "healthRead", "healthWrite",
        "remindersState", "remindersAsk", "remindersSet", "remindersTest", "launchRoute",
        "authenticate", "keepAwake", "fileWrite", "fileShare", "photoSave", "transcribe", "printPage", "openSettings"
    ].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private let health = Health()

    override func load() {
        Reminders.shared.onOpen = { [weak self] route in
            guard let data = try? JSONSerialization.data(withJSONObject: ["route": route]),
                  let json = String(data: data, encoding: .utf8) else { return }
            self?.bridge?.triggerWindowJSEvent(eventName: "r120-open", data: json)
        }
        Files.clear()
    }

    // MARK: Apple Health

    @objc func healthState(_ call: CAPPluginCall) {
        call.resolve(["available": health.available, "canWrite": health.canWrite])
    }

    @objc func healthAuthorize(_ call: CAPPluginCall) {
        health.authorize(write: call.getBool("write", false)) { error in
            if let error { call.reject(error.localizedDescription, "health") } else { call.resolve(["canWrite": self.health.canWrite]) }
        }
    }

    @objc func healthRead(_ call: CAPPluginCall) {
        guard let from = call.date("from"), let to = call.date("to"), from < to,
              let zone = TimeZone(identifier: call.getString("tz") ?? "") else { return call.reject("bad dates", "input") }
        health.read(from: from, to: to, zone: zone) { result in call.resolve(result) }
    }

    @objc func healthWrite(_ call: CAPPluginCall) {
        let workouts = (call.getArray("workouts") ?? []).compactMap { Health.Workout($0) }
        let weights = (call.getArray("weights") ?? []).compactMap { Health.Weight($0) }
        health.write(workouts: workouts, weights: weights) { saved, error in
            if let error { call.reject(error.localizedDescription, "health") } else { call.resolve(["saved": saved]) }
        }
    }

    // MARK: Reminders

    @objc func remindersState(_ call: CAPPluginCall) { Reminders.shared.state { call.resolve($0) } }

    @objc func remindersAsk(_ call: CAPPluginCall) {
        Reminders.shared.ask { Reminders.shared.state { call.resolve($0) } }
    }

    @objc func remindersSet(_ call: CAPPluginCall) {
        let items = (call.getArray("items") ?? []).compactMap { Reminders.Item($0) }
        StepWatch.shared.follow(goal: call.getInt("steps") ?? 0, zone: call.getString("tz") ?? "")
        Reminders.shared.set(items, done: call.getArray("done", String.self) ?? [], snooze: call.getString("snooze") ?? "Snooze") { count in
            StepWatch.shared.check()
            call.resolve(["scheduled": count])
        }
    }

    @objc func remindersTest(_ call: CAPPluginCall) {
        Reminders.shared.test(call.getString("title") ?? "R120", after: max(1, call.getDouble("seconds", 5))) { error in
            if let error { call.reject(error.localizedDescription, "reminder") } else { call.resolve() }
        }
    }

    @objc func launchRoute(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let route = Reminders.shared.takeRoute()
            call.resolve(["route": route ?? ""])
        }
    }

    // MARK: Phone

    /// Face ID, or the phone's passcode when Face ID is not set up.
    @objc func authenticate(_ call: CAPPluginCall) {
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else { return call.reject("no passcode", "unavailable") }
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: call.getString("reason") ?? "R120") { ok, _ in
            call.resolve(["ok": ok])
        }
    }

    @objc func keepAwake(_ call: CAPPluginCall) {
        let on = call.getBool("on", false)
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve()
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let url = URL(string: UIApplication.openSettingsURLString) else { return call.reject("settings") }
            UIApplication.shared.open(url)
            call.resolve()
        }
    }

    /// Large files arrive in pieces, so a long video never sits in memory as one piece of text.
    @objc func fileWrite(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), let data = Data(base64Encoded: call.getString("data") ?? "") else { return call.reject("bad file", "input") }
        do {
            try Files.append(data, to: name, first: call.getBool("first", false))
            call.resolve()
        } catch {
            call.reject(error.localizedDescription, "file")
        }
    }

    /// The phone's share sheet: save to Photos or Files, or send. Nothing leaves without the person choosing where.
    @objc func fileShare(_ call: CAPPluginCall) {
        guard let url = Files.url(call.getString("name")), FileManager.default.fileExists(atPath: url.path) else { return call.reject("no file", "input") }
        DispatchQueue.main.async {
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.completionWithItemsHandler = { activity, completed, _, error in
                if activity == nil || completed || error != nil { try? FileManager.default.removeItem(at: url) }
                if let error { call.reject(error.localizedDescription, "share") } else { call.resolve(["done": completed]) }
            }
            self.present(sheet, call)
        }
    }

    /// Adds a copy of a photo to the Photos app. The permission only allows adding; the app never sees the library.
    @objc func photoSave(_ call: CAPPluginCall) {
        guard let url = Files.url(call.getString("name")), FileManager.default.fileExists(atPath: url.path) else { return call.reject("no file", "input") }
        let taken = call.date("at")
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                try? FileManager.default.removeItem(at: url)
                return call.reject("not allowed", "denied")
            }
            PHPhotoLibrary.shared().performChanges {
                let request = PHAssetCreationRequest.forAsset()
                request.creationDate = taken
                request.addResource(with: .photo, fileURL: url, options: nil)
            } completionHandler: { ok, error in
                try? FileManager.default.removeItem(at: url)
                if ok { call.resolve() } else { call.reject(error?.localizedDescription ?? "photos", "failed") }
            }
        }
    }

    @objc func printPage(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let webView = self.webView else { return call.reject("no page") }
            let info = UIPrintInfo(dictionary: nil)
            info.jobName = call.getString("name") ?? "R120"
            info.outputType = .general
            let controller = UIPrintInteractionController.shared
            controller.printInfo = info
            controller.printFormatter = webView.viewPrintFormatter()
            controller.present(animated: true) { _, done, error in
                if let error { call.reject(error.localizedDescription, "print") } else { call.resolve(["done": done]) }
            }
        }
    }

    /// Writes down a recording on the phone itself. If the phone can't do this language offline, it refuses instead of sending audio away.
    @objc func transcribe(_ call: CAPPluginCall) {
        guard let url = Files.url(call.getString("name")) else { return call.reject("no file", "input") }
        SFSpeechRecognizer.requestAuthorization { status in
            guard status == .authorized else { return call.reject("not allowed", "denied") }
            DispatchQueue.main.async {
                guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: call.getString("lang") ?? "ar-SA")),
                      recognizer.isAvailable, recognizer.supportsOnDeviceRecognition else { return call.reject("not on this phone", "unsupported") }
                let request = SFSpeechURLRecognitionRequest(url: url)
                request.requiresOnDeviceRecognition = true
                request.shouldReportPartialResults = false
                var answered = false
                self.speech = recognizer.recognitionTask(with: request) { result, error in
                    guard !answered, error != nil || result?.isFinal == true else { return }
                    answered = true
                    try? FileManager.default.removeItem(at: url)
                    if let result, result.isFinal { call.resolve(["text": result.bestTranscription.formattedString]) } else { call.reject(error?.localizedDescription ?? "speech", "failed") }
                }
            }
        }
    }

    private var speech: SFSpeechRecognitionTask?

    private func present(_ sheet: UIViewController, _ call: CAPPluginCall) {
        guard var top = bridge?.viewController else { return call.reject("no screen") }
        while let next = top.presentedViewController { top = next }
        if let popover = sheet.popoverPresentationController {
            popover.sourceView = top.view
            popover.sourceRect = CGRect(x: top.view.bounds.midX, y: top.view.bounds.midY, width: 0, height: 0)
            popover.permittedArrowDirections = []
        }
        top.present(sheet, animated: true)
    }
}

extension CAPPluginCall {
    /// JavaScript time: milliseconds since 1970.
    func date(_ key: String) -> Date? { getDouble(key).map { Date(timeIntervalSince1970: $0 / 1000) } }
}

/// Short-lived copies made only to hand a file to the share sheet or to the speech recogniser.
enum Files {
    private static let folder = FileManager.default.temporaryDirectory.appendingPathComponent("r120-out", isDirectory: true)

    static func url(_ name: String?) -> URL? {
        guard let last = name.map({ ($0 as NSString).lastPathComponent }), !last.isEmpty, last != "/", last != "..", last != "." else { return nil }
        return folder.appendingPathComponent(last)
    }

    static func append(_ data: Data, to name: String, first: Bool) throws {
        guard let url = url(name) else { throw CocoaError(.fileWriteInvalidFileName) }
        if first {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try data.write(to: url, options: .completeFileProtectionUntilFirstUserAuthentication)
        } else {
            let handle = try FileHandle(forWritingTo: url)
            defer { try? handle.close() }
            try handle.seekToEnd()
            try handle.write(contentsOf: data)
        }
    }

    static func clear() { try? FileManager.default.removeItem(at: folder) }
}
