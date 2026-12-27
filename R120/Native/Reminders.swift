import Foundation
import UserNotifications

/// Reminders that ring while the app is closed. They are scheduled on the phone; there is no server and no push.
final class Reminders: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Reminders()

    struct Item {
        let key: String, day: String, title: String, body: String, at: Date, route: String
        var id: String { "r120.\(day).\(key)" }

        init?(_ value: Any) {
            guard let v = value as? [String: Any], let key = v["key"] as? String, let day = v["day"] as? String, let title = v["title"] as? String,
                  let at = (v["at"] as? NSNumber)?.doubleValue, let route = v["route"] as? String else { return nil }
            (self.key, self.day, self.title, self.at, self.route) = (key, day, title, Date(timeIntervalSince1970: at / 1000), route)
            body = v["body"] as? String ?? ""
        }
    }

    /// iOS keeps at most 64 waiting notifications per app; a few are left free for "remind me in 15 minutes".
    private static let limit = 58
    private static let category = "r120.reminder"
    private static let snoozeAction = "r120.snooze"
    private let center = UNUserNotificationCenter.current()
    private var route: String?
    var onOpen: ((String) -> Void)?

    func takeRoute() -> String? {
        defer { route = nil }
        return route
    }

    func ask(_ done: @escaping () -> Void) {
        center.requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in done() }
    }

    func state(_ done: @escaping ([String: Any]) -> Void) {
        center.getNotificationSettings { settings in
            let permission: String
            switch settings.authorizationStatus {
            case .notDetermined: permission = "ask"
            case .denied: permission = "denied"
            default: permission = "granted"
            }
            self.center.getPendingNotificationRequests { pending in
                let next = pending.compactMap { ($0.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate() }.min()
                done(["permission": permission, "waiting": pending.count, "next": next.map { $0.timeIntervalSince1970 * 1000 } ?? 0])
            }
        }
    }

    /// Replaces the whole schedule. `done` holds "day.key" for things already finished, whose snoozed copies are dropped too.
    func set(_ items: [Item], done: [String], snooze: String, _ finish: @escaping (Int) -> Void) {
        let action = UNNotificationAction(identifier: Self.snoozeAction, title: snooze)
        center.setNotificationCategories([UNNotificationCategory(identifier: Self.category, actions: [action], intentIdentifiers: [])])
        center.getPendingNotificationRequests { pending in
            let stale = pending.map(\.identifier).filter { $0.hasPrefix("r120.") } + done.map { "snooze.r120.\($0)" }
            self.center.removePendingNotificationRequests(withIdentifiers: stale)
            self.center.removeDeliveredNotifications(withIdentifiers: done.flatMap { ["r120.\($0)", "snooze.r120.\($0)"] })
            let next = items.filter { $0.at.timeIntervalSinceNow > 1 }.sorted { $0.at < $1.at }.prefix(Self.limit)
            let group = DispatchGroup()
            var failed = 0
            let lock = NSLock()
            for item in next {
                let content = UNMutableNotificationContent()
                content.title = item.title
                content.body = item.body
                content.sound = .default
                content.categoryIdentifier = Self.category
                content.threadIdentifier = item.key
                content.userInfo = ["route": item.route]
                var calendar = Calendar(identifier: .gregorian)
                calendar.timeZone = .current
                var parts = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: item.at)
                parts.timeZone = calendar.timeZone
                parts.calendar = calendar
                group.enter()
                self.center.add(UNNotificationRequest(identifier: item.id, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: parts, repeats: false))) { error in
                    if error != nil { lock.lock(); failed += 1; lock.unlock() }
                    group.leave()
                }
            }
            group.notify(queue: .main) { finish(next.count - failed) }
        }
    }

    /// Cancels one reminder whose reason is gone, for example the steps one once the goal is reached.
    func drop(_ key: String, day: String) {
        let ids = ["r120.\(day).\(key)", "snooze.r120.\(day).\(key)"]
        center.removePendingNotificationRequests(withIdentifiers: ids)
        center.removeDeliveredNotifications(withIdentifiers: ids)
    }

    func test(_ title: String, after seconds: TimeInterval, _ done: @escaping (Error?) -> Void) {
        let content = UNMutableNotificationContent()
        content.title = title
        content.sound = .default
        content.userInfo = ["route": "/settings/"]
        center.add(UNNotificationRequest(identifier: "test", content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)), withCompletionHandler: done)
    }

    // While the app is open its own bar shows the reminder, so only the sound and banner are added.
    func userNotificationCenter(
        _ center: UNUserNotificationCenter, willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) { completionHandler([.banner, .sound]) }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let request = response.notification.request
        if response.actionIdentifier == Self.snoozeAction {
            let id = request.identifier.hasPrefix("snooze.") ? request.identifier : "snooze." + request.identifier
            let later = UNNotificationRequest(identifier: id, content: request.content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 15 * 60, repeats: false))
            center.add(later) { _ in completionHandler() }
            return
        }
        if response.actionIdentifier == UNNotificationDefaultActionIdentifier, let to = request.content.userInfo["route"] as? String {
            route = to
            onOpen?(to)
        }
        completionHandler()
    }
}
