import AVFoundation
import UIKit
import UserNotifications

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        // Set before launch ends, so a tap on a reminder that starts the app is not lost.
        UNUserNotificationCenter.current().delegate = Reminders.shared
        // Workout beeps are heard with the silent switch on, and music from other apps keeps playing.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
        // iOS may start the app in the background when new steps reach Health; the watch has to be running by then.
        StepWatch.shared.start()
        return true
    }
}
