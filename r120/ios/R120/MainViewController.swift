import Capacitor
import UIKit

/// Hosts the app's screens, which are files inside the app: nothing is loaded from the internet.
final class MainViewController: CAPBridgeViewController {
    private let cover = UIView()

    override func router() -> Router { PageRouter() }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(R120Plugin())
        webView?.allowsBackForwardNavigationGestures = true
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        buildCover()
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(hideContent), name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(showContent), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    /// Covers photos and numbers in the picture iOS keeps for the app switcher.
    private func buildCover() {
        cover.backgroundColor = UIColor(red: 0.067, green: 0.071, blue: 0.067, alpha: 1)
        cover.isHidden = true
        cover.frame = view.bounds
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        let label = UILabel()
        label.text = "120"
        label.font = .systemFont(ofSize: 120, weight: .black)
        label.textColor = UIColor(white: 0.25, alpha: 1)
        label.translatesAutoresizingMaskIntoConstraints = false
        cover.addSubview(label)
        NSLayoutConstraint.activate([
            label.centerXAnchor.constraint(equalTo: cover.centerXAnchor),
            label.centerYAnchor.constraint(equalTo: cover.centerYAnchor)
        ])
        view.addSubview(cover)
    }

    @objc private func hideContent() {
        view.bringSubviewToFront(cover)
        cover.isHidden = false
    }

    @objc private func showContent() { cover.isHidden = true }
}

/// Each screen is its own page ("/sleep/" is "/sleep/index.html"); Capacitor's own router would send them all to the first page.
struct PageRouter: Router {
    var basePath = ""

    func route(for path: String) -> String {
        guard URL(fileURLWithPath: path).pathExtension.isEmpty else { return basePath + path }
        let page = basePath + (path.hasSuffix("/") ? path : path + "/") + "index.html"
        return FileManager.default.fileExists(atPath: page) ? page : basePath + "/index.html"
    }
}
