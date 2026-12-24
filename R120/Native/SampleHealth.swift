#if targetEnvironment(simulator)
import Foundation
import HealthKit

/// Made-up readings for the automated check in the simulator (launch argument "-sampleHealth"). This file is empty in a build for a real iPhone.
enum SampleHealth {
    static let requested = ProcessInfo.processInfo.arguments.contains("-sampleHealth")
    static let types: Set<HKSampleType> = [HKCategoryType(.sleepAnalysis), HKQuantityType(.stepCount), HKQuantityType(.bodyMass), HKQuantityType(.restingHeartRate), HKObjectType.workoutType()]

    /// One night of 7:20 asleep with two awakenings, 9,100 steps in two parts, 81.4 kg and a resting pulse of 58.
    static func write(to store: HKHealthStore, _ done: @escaping () -> Void) {
        let day = Calendar.current.startOfDay(for: Date())
        func at(_ minutes: Double) -> Date { day.addingTimeInterval(minutes * 60) }
        func quantity(_ id: HKQuantityTypeIdentifier, _ unit: HKUnit, _ value: Double, _ from: Double, _ to: Double) -> HKSample {
            HKQuantitySample(type: HKQuantityType(id), quantity: HKQuantity(unit: unit, doubleValue: value), start: at(from), end: at(to))
        }
        let night: [(HKCategoryValueSleepAnalysis, Double)] = [
            (.asleepCore, 70), (.asleepDeep, 60), (.asleepREM, 30), (.awake, 8), (.asleepCore, 110), (.asleepDeep, 50), (.awake, 12), (.asleepREM, 60), (.asleepCore, 60)
        ]
        // Yesterday's times, so nothing lies in the future whatever the hour of the check.
        var clock = -1440.0 - 60, samples: [HKSample] = []
        for (stage, minutes) in night {
            samples.append(HKCategorySample(type: HKCategoryType(.sleepAnalysis), value: stage.rawValue, start: at(clock), end: at(clock + minutes)))
            clock += minutes
        }
        samples += [
            quantity(.stepCount, .count(), 4100, -900, -870), quantity(.stepCount, .count(), 5000, -600, -540),
            quantity(.bodyMass, .gramUnit(with: .kilo), 81.4, -950, -950),
            quantity(.restingHeartRate, HKUnit.count().unitDivided(by: .minute()), 58, -930, -930)
        ]
        store.save(samples) { _, _ in done() }
    }
}
#endif
