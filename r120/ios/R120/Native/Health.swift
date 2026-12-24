import Foundation
import HealthKit

/// Reads daily totals, sleep stages and workouts, and writes only workouts and weight typed in R120, only when switched on.
final class Health {
    private enum Kind { case sum, mean, latest }
    private struct Metric { let key: String, id: HKQuantityTypeIdentifier, unit: HKUnit, label: String, kind: Kind, scale: Double }

    private static func metric(_ key: String, _ id: HKQuantityTypeIdentifier, _ unit: HKUnit, _ label: String, _ kind: Kind, _ scale: Double = 1) -> Metric {
        Metric(key: key, id: id, unit: unit, label: label, kind: kind, scale: scale)
    }

    /// Keys are the ones in r120/src/lib/metrics.ts.
    private static let perMinute = HKUnit.count().unitDivided(by: .minute())
    private static let metrics: [Metric] = [
        metric("weight", .bodyMass, .gramUnit(with: .kilo), "kg", .latest),
        metric("fat", .bodyFatPercentage, .percent(), "%", .latest, 100),
        metric("lean", .leanBodyMass, .gramUnit(with: .kilo), "kg", .latest),
        metric("waist", .waistCircumference, .meterUnit(with: .centi), "cm", .latest),
        metric("steps", .stepCount, .count(), "", .sum),
        metric("distance", .distanceWalkingRunning, .meterUnit(with: .kilo), "km", .sum),
        metric("active_kcal", .activeEnergyBurned, .kilocalorie(), "kcal", .sum),
        metric("rest_kcal", .basalEnergyBurned, .kilocalorie(), "kcal", .sum),
        metric("hr", .heartRate, perMinute, "bpm", .mean),
        metric("rhr", .restingHeartRate, perMinute, "bpm", .mean),
        metric("hrv", .heartRateVariabilitySDNN, .secondUnit(with: .milli), "ms", .mean),
        metric("resp", .respiratoryRate, perMinute, "/min", .mean),
        metric("spo2", .oxygenSaturation, .percent(), "%", .mean, 100),
        metric("vo2", .vo2Max, HKUnit(from: "ml/kg*min"), "ml/kg·min", .latest)
    ]
    private static let sleepType = HKCategoryType(.sleepAnalysis)
    private static let weightType = HKQuantityType(.bodyMass)

    struct Workout {
        let id: String, start: Date, end: Date, kind: String, version: Int

        init?(_ value: Any) {
            guard let v = value as? [String: Any], let id = v["id"] as? String, let from = (v["start"] as? NSNumber)?.doubleValue,
                  let to = (v["end"] as? NSNumber)?.doubleValue, to > from, let kind = v["kind"] as? String,
                  let version = (v["version"] as? NSNumber)?.intValue else { return nil }
            (self.id, self.start, self.end, self.kind, self.version) = (id, Date(timeIntervalSince1970: from / 1000), Date(timeIntervalSince1970: to / 1000), kind, version)
        }

        var activity: HKWorkoutActivityType {
            switch kind {
            case "rope": return .jumpRope
            case "kettlebell": return .functionalStrengthTraining
            case "class": return .crossTraining
            default: return .traditionalStrengthTraining
            }
        }
    }

    struct Weight {
        let id: String, at: Date, kilos: Double, version: Int

        init?(_ value: Any) {
            guard let v = value as? [String: Any], let id = v["id"] as? String, let at = (v["at"] as? NSNumber)?.doubleValue,
                  let kilos = (v["value"] as? NSNumber)?.doubleValue, kilos > 0, let version = (v["version"] as? NSNumber)?.intValue else { return nil }
            (self.id, self.at, self.kilos, self.version) = (id, Date(timeIntervalSince1970: at / 1000), kilos, version)
        }
    }

    private let store = HKHealthStore()
    #if targetEnvironment(simulator)
    private var sampled = false
    #endif

    var available: Bool { HKHealthStore.isHealthDataAvailable() }

    /// iOS tells an app only what it may write. What it may read is never disclosed, so the screens show what arrived instead.
    var canWrite: Bool {
        available && store.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized
            && store.authorizationStatus(for: Self.weightType) == .sharingAuthorized
    }

    func authorize(write: Bool, _ done: @escaping (Error?) -> Void) {
        guard available else { return done(HKError(.errorHealthDataUnavailable)) }
        var read: Set<HKObjectType> = [Self.sleepType, HKObjectType.workoutType()]
        Self.metrics.forEach { read.insert(HKQuantityType($0.id)) }
        let share: Set<HKSampleType> = write ? [HKObjectType.workoutType(), Self.weightType] : []
        #if targetEnvironment(simulator)
        if SampleHealth.requested, !sampled {
            store.requestAuthorization(toShare: SampleHealth.types, read: read) { _, error in
                self.sampled = true
                SampleHealth.write(to: self.store) { done(error) }
            }
            return
        }
        #endif
        store.requestAuthorization(toShare: share, read: read) { _, error in done(error) }
    }

    // MARK: Reading

    func read(from: Date, to: Date, zone: TimeZone, _ done: @escaping ([String: Any]) -> Void) {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let days = DateFormatter()
        days.calendar = calendar
        days.timeZone = zone
        days.locale = Locale(identifier: "en_US_POSIX")
        days.dateFormat = "yyyy-MM-dd"
        let start = calendar.startOfDay(for: from)
        // What R120 itself wrote is left out, or it would come back as a second source.
        let foreign = NSCompoundPredicate(notPredicateWithSubpredicate: HKQuery.predicateForObjects(from: HKSource.default()))
        let window = HKQuery.predicateForSamples(withStart: start, end: to)
        #if targetEnvironment(simulator)
        let predicate = SampleHealth.requested ? window : NSCompoundPredicate(andPredicateWithSubpredicates: [window, foreign])
        #else
        let predicate = NSCompoundPredicate(andPredicateWithSubpredicates: [window, foreign])
        #endif

        let group = DispatchGroup(), lock = NSLock()
        var rows: [[String: Any]] = [], sleep: [[String: Any]] = [], failed: [String] = []
        func finish(_ key: String, _ error: Error?, _ add: () -> Void) {
            lock.lock()
            // "No data" is a normal answer, not a failure.
            if let error, (error as? HKError)?.code != .errorNoData { failed.append(key) } else { add() }
            lock.unlock()
            group.leave()
        }

        for metric in Self.metrics {
            group.enter()
            let options: HKStatisticsOptions
            switch metric.kind {
            case .sum: options = .cumulativeSum
            case .mean: options = .discreteAverage
            case .latest: options = .mostRecent
            }
            // Apple merges the phone, the band and the watch here, so the same steps are not counted twice.
            let query = HKStatisticsCollectionQuery(
                quantityType: HKQuantityType(metric.id), quantitySamplePredicate: predicate, options: options,
                anchorDate: start, intervalComponents: DateComponents(day: 1))
            query.initialResultsHandler = { _, result, error in
                finish(metric.key, error) {
                    result?.enumerateStatistics(from: start, to: to) { day, _ in
                        let quantity: HKQuantity?
                        switch metric.kind {
                        case .sum: quantity = day.sumQuantity()
                        case .mean: quantity = day.averageQuantity()
                        case .latest: quantity = day.mostRecentQuantity()
                        }
                        guard let value = quantity?.doubleValue(for: metric.unit), value.isFinite else { return }
                        rows.append(["day": days.string(from: day.startDate), "metric": metric.key, "unit": metric.label, "value": value * metric.scale])
                    }
                }
            }
            store.execute(query)
        }

        group.enter()
        store.execute(HKSampleQuery(sampleType: Self.sleepType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, error in
            finish("sleep", error) {
                for case let sample as HKCategorySample in samples ?? [] {
                    guard let stage = Self.stage(sample.value) else { continue }
                    sleep.append([
                        "from": sample.startDate.timeIntervalSince1970 * 1000, "to": sample.endDate.timeIntervalSince1970 * 1000,
                        "stage": stage, "source": sample.sourceRevision.source.name
                    ])
                }
            }
        })

        group.enter()
        store.execute(HKSampleQuery(sampleType: .workoutType(), predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, error in
            finish("workouts", error) {
                var spans: [String: [(Date, Date)]] = [:]
                for case let workout as HKWorkout in samples ?? [] {
                    spans[days.string(from: workout.startDate), default: []].append((workout.startDate, workout.endDate))
                }
                for (day, list) in spans {
                    let minutes = (Self.covered(list) / 60).rounded()
                    if minutes > 0 { rows.append(["day": day, "metric": "workout_min", "unit": "min", "value": minutes]) }
                }
            }
        })

        group.notify(queue: .main) { done(["rows": rows, "sleep": sleep, "failed": failed]) }
    }

    /// Time covered by at least one workout: the same session recorded by two apps counts once.
    static func covered(_ spans: [(Date, Date)]) -> TimeInterval {
        var total: TimeInterval = 0, end = Date.distantPast
        for (from, to) in spans.sorted(by: { $0.0 < $1.0 }) where to > end {
            total += to.timeIntervalSince(max(from, end))
            end = to
        }
        return total
    }

    static func stage(_ value: Int) -> String? {
        switch HKCategoryValueSleepAnalysis(rawValue: value) {
        case .inBed: return "inbed"
        case .awake: return "awake"
        case .asleepCore: return "light"
        case .asleepDeep: return "deep"
        case .asleepREM: return "rem"
        case .asleepUnspecified: return "asleep"
        default: return nil
        }
    }

    // MARK: Writing

    /// The sync identifier makes Health replace an earlier copy instead of keeping two.
    func write(workouts: [Workout], weights: [Weight], _ done: @escaping (Int, Error?) -> Void) {
        guard canWrite else { return done(0, HKError(.errorAuthorizationDenied)) }
        Task {
            var saved = 0
            do {
                for item in workouts {
                    let configuration = HKWorkoutConfiguration()
                    configuration.activityType = item.activity
                    let builder = HKWorkoutBuilder(healthStore: store, configuration: configuration, device: .local())
                    try await builder.beginCollection(at: item.start)
                    try await builder.addMetadata(Self.sync(item.id, item.version))
                    try await builder.endCollection(at: item.end)
                    _ = try await builder.finishWorkout()
                    saved += 1
                }
                if !weights.isEmpty {
                    try await store.save(weights.map {
                        HKQuantitySample(type: Self.weightType, quantity: HKQuantity(unit: .gramUnit(with: .kilo), doubleValue: $0.kilos), start: $0.at, end: $0.at, metadata: Self.sync($0.id, $0.version))
                    })
                    saved += weights.count
                }
                done(saved, nil)
            } catch {
                done(saved, error)
            }
        }
    }

    private static func sync(_ id: String, _ version: Int) -> [String: Any] {
        [HKMetadataKeySyncIdentifier: "r120.\(id)", HKMetadataKeySyncVersion: version, HKMetadataKeyWasUserEntered: true]
    }
}
