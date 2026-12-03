---
app: fly-witus
name: Fly.WitUS
stage: live
url: https://fly.witus.online
updated: 2026-12-03
---

## Live now
- Pre-flight checklist: 8 sections, more than 50 items aligned to 14 CFR Part 107
- Flight log: several flights per mission, battery voltage, takeoff and landing, notes
- PDF export of the pre-flight record (works in iOS Safari)
- Offline-first, with an outbox that flushes on reconnect
- Live weather from the NOAA gridpoint forecast
- Personal minimums, pre-flight risk assessment (PAVE), IMSAFE self-assessment
- Sunrise, sunset and civil twilight computed on the device
- Flight time calculator, photo attachments, aircraft profiles, custom checklist items, manned aircraft profiles
- Magic-link sign-in, cloud sync, account self-service, groups and meetups (paid)
- Public roadmap page at /roadmap

## In progress
- Battery health log: voltage captured today; trends and degradation flags to come
- Documents locker: in limited release while a pilot reviews it

## Next
- **FAA safety event reports.** See "Why the safety event report matters" below.
- Digital signature capture in the PDF
- Offline map with no-fly zones, airports and restricted areas
- Maintenance tracker with flight-hour alerts

## Backlog
- Emergency contacts with location share
- Spanish and French
- Voice notes on the walk-around
- Batch export to Excel

## Blocked on
- Nothing today.

## Why the safety event report matters

**The rule.** 14 CFR 107.9 says the remote pilot in command must report to the FAA, within 10 days, any
small drone operation that results in:
- a serious injury to any person, or any loss of consciousness; or
- damage to any property other than the drone, unless repairing it costs $500 or less, or, if it is a
  total loss, its fair market value is $500 or less.

**When it applies.** It is the pilot's duty after any Part 107 flight that meets one of those tests. It
applies to every certificated remote pilot flying under Part 107. Not reporting is a violation of Part 107.
The FAA takes reports online through FAA DroneZone (a 2026 Department of Transportation privacy notice calls
the form the "sUAS Part 107 Safety Event Reporting System"). Other agencies, such as the NTSB, have their own
rules for serious accidents; confirm those thresholds before the feature ships and link them in the help page.

**What the feature does.**
1. On any flight in the log, "Report a safety event": what happened, people involved and injury type,
   property damaged with a repair or replacement estimate, and photos (reuses the photo attachments).
2. A plain check against the two tests above: "A report to the FAA is required" or "not required by 107.9,"
   with the reason. Advisory only; the pilot decides.
3. A countdown to day 10 from the flight date, with a reminder.
4. A summary laid out in the order the DroneZone form asks, to copy and paste. The app does not file for the
   pilot.
5. A field for the FAA's report reference number, so the flight log, the photos and the filed report stay
   together. The event appears in the flight's PDF.

**Why it helps.** Pilots forget the 10-day clock in the stress after an accident, and the facts the form
wants (time, place, aircraft, damage, photos) are already in the flight log. Keeping the event with the
log also gives the pilot a record if the FAA follows up.

**Sources (read 2026-12-03).**
- 14 CFR 107.9, Safety event reporting (Cornell LII copy of the eCFR):
  https://www.law.cornell.edu/cfr/text/14/107.9
- FAA FAQ, "When do I need to report an accident?": https://www.faa.gov/faq/when-do-i-need-report-accident
  (blocked automated reading; open in a browser)
- U.S. DOT, Privacy Impact Assessment, sUAS Part 107 Safety Event Reporting System (2026):
  https://www.transportation.gov/sites/dot.gov/files/2026-05/Privacy%20-%20FAA-Appendix%20D-sUAS%20Part%20107%20Safety%20Event%20Reporting%20System-PIA-2026.pdf
  (seen in search results only)
