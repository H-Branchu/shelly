import HealthKit
import Tauri
import UIKit

class StepsPlugin: Plugin {
    private let store = HKHealthStore()
    private let stepType = HKQuantityType.quantityType(forIdentifier: .stepCount)!

    @objc public func requestPermission(_ invoke: Invoke) {
        guard HKHealthStore.isHealthDataAvailable() else {
            invoke.reject("HealthKit is not available on this device")
            return
        }
        // HealthKit never reveals whether read access was granted; the request
        // completing means the user has been prompted.
        store.requestAuthorization(toShare: [], read: [stepType]) { success, error in
            if let error = error {
                invoke.reject(error.localizedDescription)
            } else {
                invoke.resolve(["granted": success])
            }
        }
    }

    @objc public func getSteps(_ invoke: Invoke) {
        let calendar = Calendar.current
        let start = calendar.startOfDay(for: Date())
        let end = Date()
        let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate)
        let query = HKStatisticsQuery(
            quantityType: stepType, quantitySamplePredicate: predicate, options: .cumulativeSum
        ) { _, stats, error in
            if let error = error {
                invoke.reject(error.localizedDescription)
                return
            }
            let steps = stats?.sumQuantity()?.doubleValue(for: .count()) ?? 0
            let fmt = ISO8601DateFormatter()
            invoke.resolve([
                "steps": Int(steps),
                "start": fmt.string(from: start),
                "end": fmt.string(from: end),
                "source": "healthkit",
            ])
        }
        store.execute(query)
    }
}

@_cdecl("init_plugin_steps")
func initPlugin() -> Plugin {
    return StepsPlugin()
}
