import XCTest

/// Drives the real app in the simulator with made-up Health readings: first run, Apple Health in, screens, a reminder that rings while the app is closed.
/// The simulator has no camera and no Face ID owner, so those are not covered here.
final class R120UITests: XCTestCase {
    private let app = XCUIApplication()
    private let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    override func setUp() { continueAfterFailure = false }

    func testWholeApp() throws {
        app.launchArguments = ["-sampleHealth"]
        app.launch()

        XCTAssertTrue(text("أهلين. 120 يوم إلك.").waitForExistence(timeout: 60), "the first screen did not open")
        shot("01-start")
        for _ in 0..<5 { tap("التالي") }
        tap("ابدأ")
        XCTAssertTrue(app.webViews.links["المزيد"].firstMatch.waitForExistence(timeout: 20))
        shot("02-today")

        open("ربط الصحة والاستيراد")
        tap("اربط صحة أبل")
        allowHealth()
        XCTAssertTrue(text("آخر مزامنة ناجحة").waitForExistence(timeout: 60), "the Health sync did not finish")
        shot("03-health")

        open("النوم")
        XCTAssertTrue(text("7:20").waitForExistence(timeout: 15), "7:20 of sleep was expected")
        XCTAssertTrue(app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS 'صحيت 2 مرات'")).firstMatch.exists, "two awakenings were expected")
        shot("04-sleep")

        open("الجسم والقياسات")
        XCTAssertTrue(app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS '81.4'")).firstMatch.waitForExistence(timeout: 15), "81.4 kg was expected")
        shot("05-body")

        open("الإعدادات والخصوصية")
        tap("فعّل التنبيهات")
        let allow = home.alerts.buttons.matching(NSPredicate(format: "label IN {'Allow', 'السماح', 'سماح'}")).firstMatch
        XCTAssertTrue(allow.waitForExistence(timeout: 15), "no notification permission question")
        allow.tap()
        tap("جرّب التنبيه")
        shot("06-reminders")
        XCUIDevice.shared.press(.home)
        let banner = home.otherElements.matching(NSPredicate(format: "label CONTAINS 'التنبيهات شغّالة'")).firstMatch
        XCTAssertTrue(banner.waitForExistence(timeout: 25), "the reminder did not ring with the app closed")
        shot("07-notification")
        banner.tap()
        XCTAssertTrue(text("التذكير").waitForExistence(timeout: 20), "tapping the reminder did not open its screen")

        app.terminate()
        app.launch()
        XCTAssertTrue(app.webViews.links["المزيد"].firstMatch.waitForExistence(timeout: 30), "the records were gone after a restart")
        shot("08-after-restart")
    }

    // MARK: Helpers

    private func text(_ label: String) -> XCUIElement { app.webViews.staticTexts[label].firstMatch }

    private func reach(_ element: XCUIElement) {
        XCTAssertTrue(element.waitForExistence(timeout: 20), "missing: \(element)")
        for _ in 0..<14 where !element.isHittable { app.swipeUp(velocity: .slow) }
        element.tap()
    }

    private func tap(_ label: String) { reach(app.webViews.buttons[label].firstMatch) }

    private func open(_ module: String) {
        reach(app.webViews.links["المزيد"].firstMatch)
        reach(app.webViews.links.matching(NSPredicate(format: "label BEGINSWITH %@", module)).firstMatch)
    }

    /// The Health sheet belongs to iOS; its words follow the simulator's language.
    private func allowHealth() {
        let hosts = [app, XCUIApplication(bundleIdentifier: "com.apple.HealthPrivacyService")]
        let words = NSPredicate(format: "label IN {'Turn On All', 'Turn All On', 'Turn All Categories On', 'تشغيل الكل'}"), yes = NSPredicate(format: "label IN {'Allow', 'السماح', 'سماح'}")
        for _ in 0..<30 {
            for host in hosts where host.state == .runningForeground || host === app {
                let all = host.descendants(matching: .any).matching(words).firstMatch
                guard all.exists else { continue }
                shot("health-sheet")
                all.tap()
                let allow = host.buttons.matching(yes).firstMatch
                XCTAssertTrue(allow.waitForExistence(timeout: 5))
                allow.tap()
                return
            }
            sleep(1)
        }
        shot("no-health-sheet")
        XCTFail("the Health permission sheet did not appear: \(app.debugDescription.prefix(6000))")
    }

    private func shot(_ name: String) {
        let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        picture.name = name
        picture.lifetime = .keepAlways
        add(picture)
    }
}
