import SwiftUI
import Capacitor

@main
struct R120App: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    var body: some Scene {
        WindowGroup {
            WebScreen()
                .ignoresSafeArea()
                .onOpenURL { SceneDelegateProxy.shared.handle(openURL: $0) }
        }
    }
}

struct WebScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> MainViewController { MainViewController() }
    func updateUIViewController(_ controller: MainViewController, context: Context) {}
}
