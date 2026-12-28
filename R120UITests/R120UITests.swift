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
        XCTAssertTrue(app.webViews.links["بحث وكل الأقسام"].firstMatch.waitForExistence(timeout: 20))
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

        // a workout and its way into Apple Health and back
        open("ربط الصحة والاستيراد")
        reach(app.webViews.descendants(matching: .any).matching(NSPredicate(format: "elementType IN {12, 40, 41} AND label CONTAINS 'اكتب تماريني'")).firstMatch)
        sleep(3)
        reach(app.webViews.links["التمرين"].firstMatch)
        tap("سجّل حصة كروسفت")
        tap("احفظ")
        sleep(4)
        open("ربط الصحة والاستيراد")
        tap("زامن هلق")
        reach(app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'شو وصل لحد الآن'")).firstMatch)
        let minutes = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'دقائق التمرين'")).firstMatch
        XCTAssertTrue(minutes.waitForExistence(timeout: 30), "the workout did not reach Apple Health")
        shot("04-workout-in-health")

        open("الجسم والقياسات")
        XCTAssertTrue(app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS '81.4'")).firstMatch.waitForExistence(timeout: 15), "81.4 kg was expected")
        shot("05-body")

        open("الإعدادات والخصوصية")
        tap("فعّل التنبيهات")
        let allow = home.alerts.buttons.matching(NSPredicate(format: "label IN {'Allow', 'السماح', 'سماح'}")).firstMatch
        XCTAssertTrue(allow.waitForExistence(timeout: 15), "no notification permission question")
        allow.tap()
        // allowing must be enough: the schedule fills without reopening the app
        let waiting = app.webViews.staticTexts.matching(NSPredicate(format: "label MATCHES '(3|4|5)[0-9]'")).firstMatch
        XCTAssertTrue(waiting.waitForExistence(timeout: 15), "nothing was scheduled right after allowing")
        tap("افحص جوالي")
        XCTAssertTrue(text("خلص الفحص.").waitForExistence(timeout: 90), "the device check did not finish")
        shot("06-device-check")
        tap("جرّب التنبيه")
        shot("06-reminders")
        XCUIDevice.shared.press(.home)
        let banner = home.descendants(matching: .any).matching(NSPredicate(format: "identifier == 'NotificationShortLookView' OR label CONTAINS 'التنبيهات شغّالة'")).firstMatch
        XCTAssertTrue(banner.waitForExistence(timeout: 25), "the reminder did not ring with the app closed")
        shot("07-notification")
        banner.tap()
        XCTAssertTrue(text("التذكير").waitForExistence(timeout: 20), "tapping the reminder did not open its screen")

        app.terminate()
        app.launch()
        XCTAssertTrue(app.webViews.links["بحث وكل الأقسام"].firstMatch.waitForExistence(timeout: 30), "the records were gone after a restart")
        shot("08-after-restart")
    }

    // MARK: Helpers

    private func text(_ label: String) -> XCUIElement { app.webViews.staticTexts[label].firstMatch }

    private func reach(_ element: XCUIElement) {
        XCTAssertTrue(element.waitForExistence(timeout: 20), "missing: \(element)")
        // the reminder bar and the tab bar lie over the bottom of the page, and a tap there would land on them
        let tabs = ["اليوم", "التمرين", "الكاميرا", "التحوّل", "صحتي"]
        let isTab = element.elementType == .link && tabs.contains(element.label) && element.frame.minY > app.frame.height - 110
        for _ in 0..<14 {
            let before = element.frame
            if isTab || element.isHittable && before.maxY <= app.frame.height - 230 { break }
            app.swipeUp(velocity: .slow)
            if element.isHittable && element.frame == before { break } // the page does not scroll any further
        }
        element.tap()
    }

    private func tap(_ label: String) { reach(app.webViews.buttons[label].firstMatch) }

    private func open(_ module: String) {
        reach(app.webViews.links["اليوم"].firstMatch)
        reach(app.webViews.links["بحث وكل الأقسام"].firstMatch)
        reach(app.webViews.links.matching(NSPredicate(format: "label BEGINSWITH %@", module)).firstMatch)
    }

    /// The Health sheet belongs to iOS. iOS 26 and earlier: turn all on, allow. iOS 27: select all topics, continue, choose how far back, allow.
    private func allowHealth() {
        let hosts = [app, XCUIApplication(bundleIdentifier: "com.apple.HealthPrivacyService")]
        let all = NSPredicate(format: "label BEGINSWITH 'Select All' OR label IN {'Turn On All', 'Turn All On', 'تشغيل الكل'}")
        let next = NSPredicate(format: "identifier == 'UIA.Health.Allow.Button' OR label IN {'Continue', 'Allow', 'متابعة', 'السماح'}")
        let past = NSPredicate(format: "label BEGINSWITH 'All Recorded Data'")
        for _ in 0..<30 {
            for host in hosts where host === app || host.state == .runningForeground {
                let every = host.descendants(matching: .any).matching(all).firstMatch
                guard every.exists else { continue }
                shot("health-sheet")
                every.tap()
                for _ in 0..<3 {
                    let choice = host.descendants(matching: .any).matching(past).firstMatch
                    if choice.waitForExistence(timeout: 3) { choice.tap() }
                    let button = host.buttons.matching(next).firstMatch
                    if !every.exists, !choice.exists, !button.exists, !host.navigationBars["Health Access"].exists { return }
                    // on iOS 27 the button is not there at all until the list is scrolled
                    for _ in 0..<8 {
                        if button.exists && button.isHittable { break }
                        host.swipeUp()
                    }
                    guard button.waitForExistence(timeout: 3) else { return }
                    button.tap()
                }
                return
            }
            sleep(1)
        }
        shot("no-health-sheet")
        XCTFail("the Health permission sheet did not appear")
    }

    private func shot(_ name: String) {
        let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        picture.name = name
        picture.lifetime = .keepAlways
        add(picture)
    }
}
