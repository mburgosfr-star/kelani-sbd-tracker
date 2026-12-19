import Capacitor
import EventKit
import Foundation

@objc(KelaniCalendarIntegration)
public final class KelaniCalendarIntegration: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "KelaniCalendarIntegration"
    public let jsName = "CalendarIntegration"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "calendarAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "allowCalendarAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getWritableCalendars", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "upsertWorkoutEvent", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "deleteWorkoutEvent", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ensureWorkoutEventReminder", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getManagedWorkoutEvents", returnType: CAPPluginReturnPromise)
    ]

    private let queue = DispatchQueue(label: "kelani.calendar")
    private let store = EKEventStore()
    private let prefix = "kelani://workout/"

    private func access() -> String {
        let status = EKEventStore.authorizationStatus(for: .event)
        if status == .notDetermined { return "prompt" }
        if #available(iOS 17, *) { return status == .fullAccess ? "granted" : "denied" }
        return status == .authorized ? "granted" : "denied"
    }

    @objc func calendarAccess(_ call: CAPPluginCall) {
        call.resolve(["calendar": access()])
    }

    @objc func allowCalendarAccess(_ call: CAPPluginCall) {
        let completion: (Bool, Error?) -> Void = { _, error in
            if error != nil { call.reject("Calendar permission unavailable"); return }
            self.calendarAccess(call)
        }
        DispatchQueue.main.async {
            if #available(iOS 17, *) {
                self.store.requestFullAccessToEvents(completion: completion)
            } else {
                self.store.requestAccess(to: .event, completion: completion)
            }
        }
    }

    private func writable(_ calendar: EKCalendar) -> Bool {
        calendar.allowsContentModifications && calendar.allowedEntityTypes.contains(.event)
    }

    @objc func getWritableCalendars(_ call: CAPPluginCall) {
        queue.async {
            guard self.access() == "granted" else { call.reject("Calendar permission unavailable"); return }
            let calendars = self.store.calendars(for: .event).filter(self.writable).map { calendar in
                ["id": calendar.calendarIdentifier, "name": calendar.title ?? "",
                 "accountName": calendar.source?.title ?? "", "accountType": String(calendar.type.rawValue)]
            }
            call.resolve(["calendars": calendars])
        }
    }

    private enum Failure: Error { case missing, invalid, ambiguous }

    private func perform(_ call: CAPPluginCall, _ action: @escaping (EKCalendar) throws -> JSObject) {
        queue.async {
            guard self.access() == "granted", let id = call.getString("calendarId"),
                  let calendar = self.store.calendar(withIdentifier: id), self.writable(calendar)
            else { call.reject("Calendar unavailable"); return }
            do { call.resolve(try action(calendar)) }
            catch Failure.missing { call.reject("Workout event not found", "EVENT_NOT_FOUND") }
            catch { call.reject("Calendar operation failed", "CALENDAR_ERROR") }
        }
    }

    private func identity(_ call: CAPPluginCall) throws -> String {
        guard let cycle = call.getInt("cycleId"), let number = call.getInt("workoutId"),
              cycle > 0, number > 0 else { throw Failure.invalid }
        return prefix + String(cycle) + "/" + String(number)
    }

    private func owned(_ event: EKEvent, _ calendar: EKCalendar, _ marker: String) -> Bool {
        event.calendar?.calendarIdentifier == calendar.calendarIdentifier &&
        event.url?.absoluteString == marker && !event.hasRecurrenceRules &&
        !event.isDetached && !event.hasAttendees && event.organizer == nil
    }

    private func linked(_ call: CAPPluginCall, _ calendar: EKCalendar) throws -> EKEvent {
        let marker = try identity(call)
        guard let id = call.getString("eventId"), !id.isEmpty,
              let event = store.event(withIdentifier: id), owned(event, calendar, marker)
        else { throw Failure.missing }
        return event
    }

    private func date(_ call: CAPPluginCall, _ key: String) throws -> Date {
        guard let millis = call.getDouble(key), millis.isFinite, millis > 0 else { throw Failure.invalid }
        return Date(timeIntervalSince1970: millis / 1000)
    }

    private func events(_ calendar: EKCalendar, from start: Date, until end: Date) -> [EKEvent] {
        let predicate = store.predicateForEvents(withStart: start, end: end, calendars: [calendar])
        return store.events(matching: predicate)
    }

    @objc func getManagedWorkoutEvents(_ call: CAPPluginCall) {
        perform(call) { calendar in
            let start = try self.date(call, "fromMillis")
            let events = self.events(calendar, from: start, until: start.addingTimeInterval(366 * 86400))
            let rows: [JSObject] = events.compactMap { event in
                guard let url = event.url?.absoluteString, url.hasPrefix(self.prefix),
                      let id = event.eventIdentifier, event.startDate >= start else { return nil }
                let parts = url.dropFirst(self.prefix.count).split(separator: "/")
                guard parts.count == 2, let cycle = Int(parts[0]), let number = Int(parts[1]),
                      cycle > 0, number > 0,
                      self.owned(event, calendar, self.prefix + String(cycle) + "/" + String(number))
                else { return nil }
                return ["calendarId": calendar.calendarIdentifier, "eventId": id,
                        "cycleId": cycle, "workoutId": number, "title": event.title ?? "",
                        "startMillis": event.startDate.timeIntervalSince1970 * 1000]
            }
            return ["events": rows]
        }
    }

    @objc func upsertWorkoutEvent(_ call: CAPPluginCall) {
        perform(call) { calendar in
            let start = try self.date(call, "startMillis")
            let end = try self.date(call, "endMillis")
            let marker = try self.identity(call)
            guard end > start, let title = call.getString("title"), !title.isEmpty else { throw Failure.invalid }
            let event: EKEvent
            var creating = false
            if call.getString("eventId") != nil {
                event = try self.linked(call, calendar)
            } else {
                let matches = self.events(calendar, from: start.addingTimeInterval(-7 * 86400),
                                          until: end.addingTimeInterval(7 * 86400))
                    .filter { self.owned($0, calendar, marker) }
                guard matches.count <= 1 else { throw Failure.ambiguous }
                if let existing = matches.first {
                    event = existing
                } else {
                    creating = true
                    event = EKEvent(eventStore: self.store)
                    event.calendar = calendar
                    event.url = URL(string: marker)
                    event.addAlarm(EKAlarm(relativeOffset: 0))
                }
            }
            if creating || !call.getBool("preserveTiming", false) {
                event.startDate = start
                event.endDate = end
                event.timeZone = .current
            }
            let titles = call.getArray("generatedTitles", String.self) ?? []
            if creating || (!call.getBool("preserveTitle", false) &&
                (titles.contains(event.title ?? "") || event.title == call.getString("alternateTitle"))) {
                event.title = title
            }
            try self.store.save(event, span: .thisEvent, commit: true)
            guard let id = event.eventIdentifier else { throw Failure.invalid }
            return ["eventId": id]
        }
    }

    @objc func ensureWorkoutEventReminder(_ call: CAPPluginCall) {
        perform(call) { calendar in
            let event = try self.linked(call, calendar)
            if !event.hasAlarms {
                event.addAlarm(EKAlarm(relativeOffset: 0))
                try self.store.save(event, span: .thisEvent, commit: true)
            }
            return [:]
        }
    }

    @objc func deleteWorkoutEvent(_ call: CAPPluginCall) {
        perform(call) { calendar in
            let event = try self.linked(call, calendar)
            try self.store.remove(event, span: .thisEvent, commit: true)
            return [:]
        }
    }
}
