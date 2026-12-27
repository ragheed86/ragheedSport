import Foundation
import HealthKit

/// Cancels today's steps reminder as soon as Apple Health shows the goal is reached, even while the app is closed.
/// iOS decides when the app is woken (at most once an hour, and not while the phone is locked), so the reminder can still ring
/// if the last steps arrived late. Nothing leaves the phone.
final class StepWatch {
    static let shared = StepWatch()

    private static let goalKey = "r120.steps.goal", zoneKey = "r120.steps.zone"
    private let store = HKHealthStore(), type = HKQuantityType(.stepCount)
    private var observer: HKObserverQuery?

    private var goal: Int { UserDefaults.standard.integer(forKey: Self.goalKey) }
    private var zone: TimeZone { TimeZone(identifier: UserDefaults.standard.string(forKey: Self.zoneKey) ?? "") ?? .current }

    /// A goal of 0 means the reminder, or reading Health, is switched off.
    func follow(goal: Int, zone: String) {
        UserDefaults.standard.set(goal, forKey: Self.goalKey)
        UserDefaults.standard.set(zone, forKey: Self.zoneKey)
        if goal > 0 { start() } else { stop() }
    }

    func start() {
        guard goal > 0, observer == nil, HKHealthStore.isHealthDataAvailable() else { return }
        let query = HKObserverQuery(sampleType: type, predicate: nil) { [weak self] _, finished, error in
            guard let self, error == nil else { return finished() }
            self.check(finished)
        }
        observer = query
        store.execute(query)
        store.enableBackgroundDelivery(for: type, frequency: .hourly) { _, _ in }
    }

    private func stop() {
        guard let query = observer else { return }
        store.stop(query)
        observer = nil
        store.disableBackgroundDelivery(for: type) { _, _ in }
    }

    func check(_ done: @escaping () -> Void = {}) {
        let goal = Double(self.goal), zone = self.zone
        guard goal > 0, HKHealthStore.isHealthDataAvailable() else { return done() }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let start = calendar.startOfDay(for: Date()), parts = calendar.dateComponents([.year, .month, .day], from: start)
        let day = String(format: "%04d-%02d-%02d", locale: Locale(identifier: "en_US_POSIX"), parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
        let today = HKQuery.predicateForSamples(withStart: start, end: nil)
        // Apple merges the phone and the band here, so the same steps are not counted twice.
        store.execute(HKStatisticsQuery(quantityType: type, quantitySamplePredicate: today, options: .cumulativeSum) { _, result, _ in
            if let sum = result?.sumQuantity()?.doubleValue(for: .count()), sum >= goal { Reminders.shared.drop("steps", day: day) }
            done()
        })
    }
}
