# Changelog - LOSPOR Mobile

## [Unreleased]

## [10.23.0] - 2026-12-31

Released with API 10.23.0 and Web 10.23.0. Core stays 10.22.0. No migration.

### Added

- **A photo of a lab report is framed before it is sent.** Only what is inside the frame leaves the device, so the patient's name and
  number can be left out. When the reading fails the photo stays open and can be sent again. The monitor scan has no frame.

### Fixed

- **A long lab report is no longer cut off after 20 seconds** with "no connection to the server": lab and monitor scans wait up to 65.

## [10.22.0] - 2026-12-30

Released with Core 10.22.0, API 10.22.0 and Web 10.22.0. No migration.

### Added

- **Spinal anaesthesia in adults** (rule set v6): buttons 1.5, 2, 2.5, 3 and 3.5 mL for the local anaesthetic, a warning above 4 mL
  and a slider to 10 mL. It had buttons to 10 mL and a slider to 60 mL.
- **A warning for ketorolac** when renal failure is recorded or the patient takes an anticoagulant or antiplatelet. It blocks nothing.
- **Drug groups in the allergy field**: penicillins, cephalosporins, NSAIDs, local anaesthetics, opioids and muscle relaxants, for a
  patient who does not know the product. "пеницилин" typed by hand is read as the group. Each allergen has a code in the research export.

### Fixed

- **A new row in the instructions for home medicines no longer disappears** while its medicine is not chosen, and "24 h before
  surgery" is not chosen in advance: the hours are asked for.
- **A dose entered in mL shows how many mg it is** (local anaesthetics).
- Cancelled operations are not counted as ongoing.
- Laboratory tests are found by their Bulgarian names, and "2 г" or "2 g" is read as a dose.
- The suggestion cards name medicines in English, as the rest of the screen, unless Bulgarian names are chosen.
- Bulgarian names of diagnoses are not in capitals and have a space after a comma.
- Comorbidities are listed once, by system. Dates are in the language of the app. "ЦВН" in place of "CVP" in Bulgarian.
- A beta-blocker alone no longer suggests hypertension in STOP-BANG.
- Indicators say "под 5 случая" when a figure is withheld, and "—" when there is nothing to count; ages are in order.
- **The preoperative overview names the patient**: record number, age, weight, diagnosis and operation, with the medicine
  instructions and the premedication. A risk score with no answers is not shown as a low risk.
- **Allergies, age and weight are on every tab of the intraoperative screen**, and the postoperative screen names the patient.
- "+" and "−" in an empty vital sign start from the usual value for the age, not from the lowest.
- A normal pH of 7.40 is not marked as abnormal when typed by hand.
- "Undo" lies over the bottom of the timetable and no longer moves the rows under the finger.
- When the sign-in has expired, the message says so, not "check your connection".
- Entries refused by the server are listed in words, with their case and the reason; one replaced by a later change is not
  counted as lost. Diagnostics show the role, the hospital and the user.
- The list of diagnoses closes after a choice. Buttons are announced as buttons by screen readers.

## [10.21.1] - 2026-12-29

Released with Core 10.21.1, API 10.21.1 and Web 10.21.1.

### Added

- **"Which one stays?" when the same field was changed on another device**: "Междувременно от друго устройство е записано:
  кръвозагуба 300 mL. Да остане 300 mL или да се запише 150 mL?" Asked only when both changed the same field to different values. A change
  made without a connection is asked about when it is back.

### Fixed

- **A tap on the phone no longer undoes what another device entered.** Choosing a ventilation mode removed the airway note
  written on the web, a position replaced the other one, and blood loss emptied the diuresis. Each side's changes stay, in
  lists too, and also for changes made without a connection.
- **A preoperative form kept on the phone sends only what was changed in it**, not the whole form over the case.
- **The case's notes no longer write over a colleague's**, and there is no blank box when they could not be read. The last words
  are sent when the screen is left at once.
- The age of a small child is "5 месеца" in the preoperative overview and in unsent cases, not "0 г.".
- The question about a number changed twice says "от друго устройство" when no name is known, not "друг потребител".
- The list before closing a case says "Няма течности в картата", not "Няма инфузии", when no fluids are charted.

## [10.21.0] - 2026-12-29

Released with Core 10.21.0, API 10.21.0 and Web 10.21.0.

### Changed

- **Two people on one number are asked which stays**: "Meanwhile Dr Ivanova recorded heart rate 105. Keep 105 or record 120?"
  Only where both changed the same number of the same entry while the entry was open; anything else is kept from both.
- **A route typed in the search wins** ("midaz 8 mg po", "мидаз перо 8мг"): the dose opens on it.
- **During the operation a child's paracetamol, metamizole and clonidine open on the vein**; by mouth stays in the list.
  Clonidine has no intravenous dose in the library, so its box is empty. Premedication is as it was.
- **Who else has the case open is a circle with initials at the top**: nothing on the screen moves; a tap says who and where.
- A beard is not asked about under 12 years. An answer already saved is still shown.
- "Инцизия" finds "Оперативен разрез".
- An entry sheet's title says the time of the row it was opened from ("Жизнени показатели · 09:45").
- The timetable follows the current time only while it is on screen and no sheet is open.
- "… added · Undo" goes by itself after 15 seconds.

### Fixed

- **A corrected blood pressure no longer keeps the mean of the old one**, cuff and arterial line alike. A mean typed by hand stays.
- **A row's vital signs open with what is in the row.** In a case not begun on a whole five minutes the sheet could open empty
  over a reading already there, and saving wrote a second one.
- "Is the case still running?" waits 60 minutes from when something was last entered, also for an earlier hour, and is not asked
  again after Cancel until the next entry.
- "Still running?" names a fluid, an infusion or an agent as the table does, by the setting for Bulgarian names.
- The totals in an opened row count to the end of that row.
- The green dot marks only a row with vital signs in it.

## [10.20.0] - 2026-12-28

Released with Core 10.20.0, API 10.20.0 and Web 10.20.0.

### Added

- **A row of the timetable opens wide and names everything entered in its five minutes.** One tap opens it, with the strips at
  the side; a second tap opens its menu. Scrolling folds it back slowly, and a tap on another row only folds it.

### Fixed

- **The orange line of the current time crosses the whole timetable again.** Since 10.19.2 it was a short mark beside the hour. It
  runs behind the readings and stops at their words.
- **A child without an approved profile for an infusion no longer gets an adult's quick rates**, when it is started or its rate is
  changed. The rate is typed by hand.
- **The table of vital signs colours values by the patient's age.** A normal infant pressure or heart rate was marked as an
  adult's abnormal one.
- The TOF ratio in the table reads 0.4, as everywhere else.
- The event log gives the CVP in the unit chosen in the settings.

## [10.19.2] - 2026-12-28

Released with Core 10.19.2, API 10.19.2 and Web 10.19.2.

### Changed

- **A fluid bolus is shown as one** on the timeline: "Bolus 160 mL" with its name, in the row, the lanes and the undo
  message. It is no longer listed as a fluid that is still running. Strips packed side by side have a gap between them.
- **"Are you sure?" under a fluid's volume is asked for a bolus only.** The size of a bag is not what is given: 500 mL hung for a
  6 kg child was asked about each time.

### Fixed

- **Paracetamol IV as premedication for a child under 10 kg is 7.5 mg/kg.** The note said so, but the dose offered was worked
  out at 15 mg/kg: 50 mg for 3.5 kg.
- Two quick changes to one entry are no longer refused as "a later change on another screen".
- The premedication notes for children are in Bulgarian on a Bulgarian screen.
- The circles with a number in the sideways view have a name, "Entries"; a tap opens those five minutes. The figures of its grid
  are no longer cut, and a dose stays in sight when its bar is scrolled.
- **Monitoring shows the last reading, not the first**, in the units chosen in the settings (a CVP of 10.9 cmH2O stood there as 8), and a fluid suggestion starts from the last fluid used.
- **"No airway intervention" keeps the ventilation chosen with it** ("Spontaneous"); it was dropped on saving.
- **Vital signs filled in automatically no longer replace measured ones** when the automatic entry arrives after them.
- **BIS, TOF and CVP are in the record's table of vital signs** when the case has them, and a low pressure is marked by the
  patient's age: a newborn's normal pressures were all marked.
- **An EtCO2 nobody measured is no longer recorded after extubation.** It was copied along with the vital signs entered there.
- The glucose reminder stays until a value is entered, and "TOF 0.4: reversal before extubation?" goes once a reversal agent is
  given.
- **With both pressures recorded, the curve is drawn from the arterial one**, and from the cuff where a column has no
  arterial value. The record's table has an "IBP" column when the case has arterial values, and a row is marked low if
  either pressure is low.
- **A bag, infusion or gas stopped in a row says so** ("stopped 13:40") and is pale; it looked as if it was still running.
- **A closed case says so and its fields are locked**, also when it is closed on another device; a tap used to look saved.
- A value filled in automatically after a measured one was entered elsewhere is left out quietly; "Not saved" stood in red
  over a row that was saved.
- A total no longer shows an average rate while the infusion is still running or goes on after the operation.
- An open complication lists only what was given from its own card, not every drug since it began.
- The preop overview button is in the strip of sections and no longer covers fields; units of laboratory values, names of drug groups,
  diagnoses and the line "tap for the wheel" are no longer cut.
- Long drug names at the left of the record's chart are no longer cut.

## [10.19.1] - 2026-12-28

Released with Core 10.19.1, API 10.19.1 and Web 10.19.1.

### Changed

- **The premedication "Insulin" is "Regular insulin / Actrapid"**, as in the intraoperative list. Saved entries stay as written.

## [10.19.0] - 2026-12-28

Released with Core 10.19.0, API 10.19.0 and Web 10.19.0.

### Added

- The notes of the children's infusions are in Bulgarian on a Bulgarian screen.
- **Bolus** beside Bag and Rate when adding a fluid, with quick volumes (a child's by weight).
- **Total given (by hand)**: one row for each fluid, in Fluids and at the end of the case, with the calculated amount
  beside it and a way back to it.
- **Open screens keep up by themselves.** The intraop screen takes in technique, airway, access, monitoring, labs, blood
  loss and the preop visit; the preop and postop forms and the summaries follow too, never over something being typed.
- The case summary also shows blood loss, an anticipated difficult airway, PEEP, the volume of each infusion, discharge
  notes, and all diagnoses and procedures.
- **"Are you sure?" under an unusual value**, by the patient's age: height, weight, vital signs, labs, tube size, a single
  bolus or bag, urine and blood loss, and a diastolic pressure that is not below the systolic. It never stops saving.

### Fixed

- **A stop always says why.** "Continue" after postop lists what is missing, or the server's own reason, instead of "try again
  when online"; a value out of range, an end at or before the start, a missing reason for a new airway device and a
  missing cannula size are named beside the button.
- A save the server refused is no longer described as waiting for the network, and a Resume that was not stored is said.
- The timeline's search puts a medicine typed by its name first ("инсулин"), before the complications it treats.
- The offline-list notice is shown whole above the preop sections, not as a thin strip.
- The postop screen has its own header while it loads, and the long buttons of End case are centred.
- A newborn's age is shown in days, and an age entered in months in months.
- What was not measured is shown as "—", not as 0, and a missing recovery score no longer reads "/10".
- A total typed at the end of the case and not confirmed with Done is recorded.
- The handover instructions name a child's own limits for heart and breathing rate, in the form and in the summary.
- **What is to be read about a spinal or an epidural stands beside it**, wherever it was chosen, not only at the top.
- **A child's urine and blood loss** have quick buttons by weight ("2 mL/kg · 20 mL") and smaller steps.
- The chart's search finds urine and blood loss ("диуреза", "кръвозагуба") and opens Fluids on that number.
- "Приблизителна кръвозагуба" instead of "Очаквана".
- The two chart headers no longer show through each other while scrolling.
- Start for an inhaled agent stays at the bottom of the sheet on a low screen.
- "Score" in the recovery form opens at the score.
- A child too small for a Mallampati is not asked for the airway section, and an empty new case no longer says anything
  about saving.
- **"Today" goes by the start of anaesthesia**, each case shows its day and start time, and the dashboard's search knows
  everyday names ("сливици").
- A fluid started in the minute the case ends is no longer asked about as later than the end, and 12:27 to 12:33 is 6
  minutes.

## [10.18.1] - 2026-12-26

Released with Core 10.18.1, API 10.18.1 and Web 10.18.1.

### Fixed

- **Edit on a vital-signs reading opens the entry sheet with its values.** Before, it opened an editor without them.
- **Editing a reading no longer brings back values corrected on another screen**, and the undo bar shows the corrected
  values.
- Medicines saved as plain text are shown as a list, and the airway device in words instead of "8 cuffed".
- The language button on the sign-in screen is wider.

## [10.18.0] - 2026-12-26

Released with Core 10.18.0, API 10.18.0 and Web 10.18.0.

### Added

- **A dose typed by hand is kept exactly as typed**, with a warning when it is outside the range. Only numbers are taken,
  a refused entry says why, and a drug with no unit asks for one. The same holds for the keypad, a keyboard and the
  quick search.
- **Fentanyl for infants** (paediatric rules, edition 6): 1 mcg/kg from birth, up to 3 mcg/kg on the slider.
- **120/70 in the quick search records a blood pressure.**
- **Any allergy can be recorded**, not only a medicine.
- **Tube depth on a wheel**, filled in with the suggested depth, and the suggested tube size with one tap.
- **A patient strip over the timeline**: allergies in red, then age, weight and ASA.
- **Copied vital signs are marked**, on the chart and in the record.
- **Warnings that read the patient**: a spinal or epidural with an anticoagulant, methylergometrine with hypertension,
  the patient's own medicines in the planned anaesthesia, and a score that is not complete.
- **Removing an airway device can be undone.**

### Changed

- **The app waits for the server instead of asking for a sign-in.** When the server does not answer, a waiting screen
  tries again every few seconds and goes on by itself. A session that is over still leads to the login screen.
- **Typing vital signs no longer jumps to the next field by itself.** Next and Enter move one field.
- **The number wheel starts at usual values**, remembers the chosen way of entry and records nothing when only opened.
- **Start now opens the timeline.** Vital, drug, fluid and event are always the four add buttons.
- **End case does not ask about fluids**, and is not offered for a case that has already ended.
- A child's fluid starts at a volume for the weight. A local anaesthetic opens on the route of the chosen technique.
- Diagnoses are labelled ICD-10, and times are in 24 hours.

### Fixed

- **A corrected vital sign is sent.** It was compared with itself and never reached the server.
- **A quick-add amount in another unit, or one that was refused, is no longer dropped in silence.** The sheet opens with
  an empty box and says what was not entered.
- **Continue no longer drops the operation's Bulgarian names.**
- **Leaving the postoperative page sends the change still waiting to be saved.**
- End case, Resume and entries made on another device appear here.
- The disposition buttons hold their Bulgarian names.
- Elapsed time, end-case items and the diagnostics are in the chosen language, and diagnoses have Bulgarian names.

## [10.17.2] - 2026-12-24

Released with Core 10.17.2, API 10.17.2 and Web 10.17.2.

### Fixed

- **Scanning a patient's questionnaire never takes back a recorded Yes.** A patient's No cleared an allergy, or any other
  Yes, that staff had already recorded. The recorded answer now stays, and the scan names what it kept.
- **A patient's "I don't know" no longer blocks the scanned questionnaire** (Core 10.17.2).
- **Signing out an idle tablet works after sleep and after reopening the app.** The touch that wakes a tablet signs the
  last person out once the idle time has passed, and opening the app again does not start the time again.
- **A case started from a Time tab left open over midnight** gets the current day and time, not yesterday's.
- **A laboratory value confirmed in our unit is no longer marked as unconverted** (Core 10.17.2).
- The backdrops of the unit and hours wheels follow the light theme.
- Centring a field above the keyboard no longer reports an error when its timer fires after the page has closed.

### Dependencies

- domutils, css-what and css-select held at fixed versions (six domutils advisories, high; css-what, moderate) and
  postcss-selector-parser 6.1.6. They come with react-native-svg's CSS support, which LOSPOR does not use.
  `npm audit --omit=dev` finds nothing.
- Expo 58.1.5, expo-router 58.1.2 and the Expo packages it expects; typescript-eslint 8.77.

## [10.17.1] - 2026-12-19

Released with Web 10.17.1. Core and API stay 10.17.0.

### Fixed

- **Choosing a technique for an airway charted without one now saves it.** With no anaesthesia start recorded, the
  intraoperative prompt "Which exact sedation or general technique applies?" (and every prompt like it, such as a
  block's side) needs its clinical time confirmed. Choosing the technique did nothing and said nothing. The choice is
  now held and "Confirm the time and save" appears under it, with the time it will be saved at.

### Dependencies

- expo-router 58.1.1 (Expo's expected version), react-native-svg 15.16.2, react-hook-form 7.94.0, Playwright 1.66.1.
- `npm audit --omit=dev`: three moderate findings (css-what via react-native-svg); the only offered fix is a
  downgrade of react-native-svg to 10, so they stay. No high or critical.

## [10.17.0] - 2026-12-17

Released with Core 10.17.0, Web 10.17.0 and API 10.17.0.

### Added

- **Scan the patient questionnaire** into the preoperative form (PWA). Where the hospital turned the questionnaire on,
  "Scan the patient questionnaire" sits just before the AI section. The back camera reads the QR code on the patient's
  phone; nothing leaves the tablet. Every answer is written at once: the switches, the profile's questions, allergens,
  coded illnesses and medications as written, added to what is there and none twice. Height and weight are taken only
  where the form has none. The patient's age, sex, height and weight are shown to check it is the right patient, and a
  child's questionnaire is refused on an adult's case and the other way round. The installed app does not offer it.
- **The sideways intraop view shows the vital signs as a grid** of five-minute cells: systolic, diastolic, mean, heart
  rate and SpO2, and every monitor that is on or has values (EtCO2, temperature, BIS, TOF, CVP, invasive pressure).
  Each cell is coloured by range; an empty cell where a reading was due stands out, and a tap on a column opens the
  vitals entry at that time.

### Changed

- **A congenital heart defect (Q20–Q26) is suggested as an ASA II reason** (Core rules 2026.12.1).

### Dependencies

- Expo 58.1.4 (expo-notifications 58.1.12, babel-preset-expo 58.0.31, react-native-worklets 0.13.3), jsqr 1.4.0 (new,
  Apache-2.0, for the questionnaire scan), Vite 8.4.4 in the test tools (GHSA-p4f5-76q4-ffq7, development only).
- expo-router stays at 58.0.35 (Expo suggests 58.1.1, a minor step left for its own release). css-what inside
  react-native-svg (moderate, no fix without a major change) stays.

## [10.16.0] - 2026-12-16

Released with Core 10.16.0, Web 10.16.0 and API 10.16.0.

### Added

- **One search on top of a row's panel in the intraop chart** (newer layout). It finds medications, infusions, fluids,
  inhalational agents, events, every complication, and FGF, jet and shock; Bulgarian letters find Latin names ("нор",
  "фент").
- **A number after a name gives ready-made entries**: "nor 8" offers 8 mcg, 8 mcg/kg/min and 8 mL/hr; "лидо 2%" a 2 %
  infiltration; "RL 500", "sevo 2", "fgf 2", "кисл 50" (FiO2), "jet 2" (bar) or "jet 150" (/min), "шок 200" (J). Only the
  units, routes and strengths the library gives that medicine are offered, within the ranges the sheets accept; one
  outside the usual range is marked and listed last. A tap opens that item's own sheet at the row's time with the value
  filled in; its Add button still confirms. An event or complication is charted at once, as from the event list.
- **The keyboard's Enter moves on to the next field**; on the last field it closes the keyboard.

### Changed

- **Lab units are chosen on a scroll wheel, never typed.** Manual entry (preop and intraop) and the scan review offer only
  the units the conversion table knows for the test, ours first. A value typed in another unit is stored in ours, with
  "= 89 g/L" shown beside what was typed; a scanned unit nobody recognised shows in amber until one is chosen, and the
  row is ticked once it converts. A test with one unit keeps a fixed label.
- **The test of a scanned row is chosen from the list, never typed.** Tapping the name opens a search of the library;
  a name the library does not have shows in amber and cannot be added until a test is chosen.
- **The newer intraop layout is the default** on a device that has not chosen one; the classic layout stays in
  Settings → Appearance.

### Fixed

- **The field being typed in stays above the on-screen keyboard**, and so do the search results under it, on Android
  and iPhone. Moving to the next field no longer makes the screen jump.

### Dependencies

- Expo 58.1.3 (expo-dev-client 58.0.23, expo-file-system 58.0.18), typescript-eslint 8.76.
- glob held at 14.0.9 and semver at 6.3.2 and 7.8.6 (build tools only). expo-router stays at 58.0.35: Expo suggests
  58.1.0, a minor step left for its own release. css-what inside react-native-svg (moderate, no fix without a major
  change) stays.

## [10.15.3] - 2026-12-13

PWA only; Core stays at 10.15.0, Web and API at 10.15.2.

### Fixed

- **The opening animation no longer plays again after signing in.** Signing in briefly took the screen away while the
  account's language loaded, and the app was rebuilt with its animation; a kiosk browser read that as the app shutting
  down. It now plays once when the app or its link is opened, and again after signing out, over the sign-in screen.

## [10.15.2] - 2026-12-13

Released with Web 10.15.2 and API 10.15.2; Core stays at 10.15.0.

### Added

- **A head of department or an administrator can assign a case to themselves**: "Assign to me" in the case menu, on the dashboard
  and the preop summary. The case moves at once.

### Fixed

- **Intraop times follow the case's clock, not the device's.** Row times, the event list, the time wheels and the end time
  saved by End case used the device's own clock, so a tablet left on another time zone showed and saved wrong times. They now
  use the case's zone, then the hospital's declared zone, then the device's.
- New intraop layout: a finger on the running chips scrolls only the chips, and a short table no longer shakes while scrolling.
- PWA installed full screen: the page draws under the camera strip instead of leaving it black.

### Changed

- **The preop, postop and case sidebar layouts are under Appearance**, beside the intraop layout (they were under Smart functions).
- Turning the phone sideways opens the lane view; turning it back upright closes it.
- The amount of a stopped fluid is set with the +/- stepper instead of the keyboard.
- Position tab: larger tiles that fill the width, near the thumb.

## [10.15.0] - 2026-12-12

Released with Core 10.15.0, API 10.15.0 and Web 10.15.0.

### Added

- **Quick login on registered tablets.** The login screen offers the names of people who signed in on the tablet in the last
  days; a name and a PIN pad sign in. A tablet is registered once with the hospital's one-time code. Account has the PIN
  card (set, change, remove) and "forget this tablet". An idle tablet signs the person out after the hospital's time and
  keeps unsent edits; if the server cannot be reached, the sign-out is finished before any session is restored.
- **Editing cues** (only where the hospital switches them on): who is in the case and where, who entered or changed what, and
  the chart, preop and postop take in a colleague's change while open. A reopened preop case takes no typing, and cannot be
  submitted, until its saved copy has loaded; if it cannot be read, it says so and offers a retry.

### Changed

- A case started on this screen gets the editing cues as soon as it is saved, and the cues ask for changes by revision.
- A finger that is never heard lifting no longer blocks a colleague's change from coming in after 15 seconds.
- Finishing a sign-out at app start gives up after 5 seconds on a connection that goes nowhere, so the login screen shows.
- A tablet that sleeps or goes to the background leaves the case at once and comes back when woken.

## [10.14.0] - 2026-12-11

Released with Core 10.14.0, API 10.14.0 and Web 10.14.0.

### Added

- **Nil by mouth for adults and emergencies**, as on the web: a planned case gets a fasting order (ASA/ESAIC for adults,
  APAGBI for children, or the hospital's own hours); an emergency records the last intakes on the time wheel, or
  "Неизвестно". **"Фактори с повишен риск за аспирация"** is a list read from the diagnoses, comorbidities, home medications
  and the pregnancy answer, with nothing to tick; any factor, an emergency or an unknown intake shows "Пълен стомах – RSI".
- **Intraop, Equipment tab:** the full-stomach warning, an emergency's last intakes (red when not yet fasted at the start of
  surgery) and an adult's order as clock times.
- **The preop summary** shows the fasting order, the emergency record, the warning and the ward instructions, led by the
  fasting order, as on the printout.
- **"Действия със случая" on the preop summary:** edit, print, hand over, operating theatre, planned date, nurses, team and
  cancelling the procedure (or undoing it). Start intraop stays on the screen; a cancelled case no longer offers it.

### Changed

- The cancel item in the summary menu says "Отменена процедура", as on the web and the dashboard.

## [10.13.1] - 2026-12-11

Tests only; the app is the same as 10.13.0.

### Fixed

- The Back-button browser tests check the end of the page address, so they also pass where the app is served under a path (LOSPOR Hospital serves it
  under `/app`).

## [10.13.0] - 2026-12-10

Released with Core 10.13.0, API 10.13.0 and Web 10.13.0.

### Added

- **A new intraoperative timetable layout, to choose in Settings → Appearance.** The classic layout stays, and is the default. The new one keeps what is
  running on top, opens a row as a panel from below, folds empty past rows, and has a sideways lane view (drag to scroll, "Now" to come back). The running
  strips spread out and show their names while the timetable scrolls.
- **Back closes what is open first.** The phone's Back button (and the browser's Back in the web build) closes an open sheet, picker, menu or settings
  category before it leaves the screen; it used to go straight back, usually to the dashboard.
- **Settings follow the account.** Theme, text size, the intraop layout, case reminders and the reminder interval are saved with the account, so the same setup
  shows on every device you sign in on. A device's own earlier choice is kept only where the account has never stored one; changes made offline are sent
  when the device is back online.

### Changed

- **The Time tab works like the web's time section.** Start case opens a card with Start now, a date and the time wheel; a started case shows its start
  locked. End case opens the same card with End now, the length the end gives and Confirm; an ended case shows its end with a chip to reopen the card.

### Fixed

- **End case from the Time tab.** On a running case, End now and an end that has passed open the End case sheet, which stops or continues each running item
  at that end; a bare end that left everything running (and the case impossible to finalise) is no longer saved. A time picked on a running case ends it at
  the most recent moment with that clock time, also for a case longer than a day. A planned end still ahead stays a planned end and can be moved without a
  correction reason. A refused end is said, and the case stays running with the end it had.
- **End case shows only once the case is started**, and a case saved with an end and no start can still be started.
- **End case pressed while the case is still loading** says so, instead of reporting the start time and technique as missing.
- Deepen anaesthesia opens the running agent's change card. The fluids tab redraws every second while open. The epidural context prompt suggests its
  time in the case's zone, not UTC. The splash keeps a fixed width on tablets. The installed web app runs full screen.
- Light theme colours for the new layout's lines, lane tags and buttons.

### Changed (dependencies)

- Expo 58.1.2 with its matching packages (React Native 0.88.2, expo-router 58.0.35, react-native-screens 4.31), Playwright 1.66.

## [10.12.3] - 2026-12-08

Released with Core 10.12.2, API 10.12.3 and Web 10.12.3.

### Fixed

- **Queued clinical work can no longer land in another account (PWA).** If the signed-in account changed while a save or read of the offline store was
  waiting, the operation is dropped instead of using the new account's keys.

## [10.12.2] - 2026-12-07

Released with Core 10.12.2, API 10.12.2 and Web 10.12.2.

### Fixed

- **"Next steps" for cardiac arrest no longer opens an empty sheet** when CPR was started without an arrest logged: the card is looked up in the log with the
  implied arrest added, as the waiting list builds it.

## [10.12.0] - 2026-12-06

Released with Core 10.12.0, API 10.12.0 and Web 10.12.0.

### Changed

- **A card action folds and is offered again.** What is done from a suggestion card (a drug, an infusion, a fluid, a shock, a stop, an airway, a line, an event)
  folds into a greyed row with its tick, the dose and the time, and the same is offered again in a fresh row below it. The dose controls close once a dose
  is charted.
- **Dismiss and Complication managed.** The card button reads Dismiss (Откажи), not Not now, and so do the follow-up sheet and the suggestion line.
  Complication managed (Усложнението е овладяно) appears next to it once any suggestion on the card was used and closes the card as done.

### Fixed

- **Airway exchange asks the size with buttons.** Reintubation and Airway exchange showed typed text fields for the tube size, the double-lumen type and side, and the LMA size; they now ask exactly what the add-a-device panel asks (sizes, cuffed or not, type, side) with buttons.

## [10.11.1] - 2026-12-06

Released with Hospital 1.17.0. Core stays 10.11.0, API 10.11.1. No change to what the app does.

### Changed

- The `react-native-css-interop` patch file is named for the installed version (0.2.7, was 0.2.4), so `patch-package` no longer warns of a version mismatch. The patch itself is unchanged.

## [10.11.0] - 2026-12-06

Released with Core 10.11.0, API 10.11.0 and Web 10.11.0. **Ship it with the API 10.11.0** (indicators over all time).

### Added

- **Intraosseous access** in the Vascular access tab and from the `IO access` event: place, side, needle (15, 25, 45 mm or manual), as the
  other lines.
- **Settings in sections**, in the web's order, each on its own page; **Account**: change the password and sign out the other devices.
- **Indicators for all time** with trends by month and year (small curves in a row, the detail in a sheet).
- **Case notes** in the Timing tab (1000 characters, with a counter).
- **A running fluid of the same kind**: the PWA asks whether to stop the first one (the stop sheet), run both, or cancel.

### Changed

- The long-press menu stays inside text fields; in the search fields Enter adds what the web's Enter adds.
- Minor updates of Expo (58.1.1) and its packages, as `expo install` asks.

## [10.10.1] - 2026-12-01

A patch of the PWA alone; Core and API stay 10.10.0.

### Fixed

- **An auto-filled row of vitals could be written twice.** After switching to another app and coming back, two runs could plan
  the same empty 5-minute row from a log that did not yet show the first run's entry, and each saved a record of its own: two
  records for one row, one of the pair put away a little later. Each row now has one id, so a second fill is another version of
  the same entry and never a second entry. Found on the hospital test appliance.
- **A card's "at a time" is turned on the wheels.** ROSC, ROSB, Death and the resolve row of a card (and the time of a
  context question) asked for the time in a box to type in. They now open the 24-hour wheels, the one time entry of the app, and
  say when the time belongs to no day of the case.
- **An oxygen row on a card could be pressed again and again.** "100 % oxygen" stayed open after it was given, and each press
  wrote another gas start at the same setting. A row already at its target (the gas as last set after the complication) is not
  pressed again; it opens again if the oxygen is turned down below the target.
- **The gas sheet stayed open until the save finished.** "Start" on the gas settings (from a card row or the chart) waited for
  the save before closing, so it could be pressed again and wrote the same setting twice. It closes first now, as the dose,
  infusion, fluid and agent sheets do.
- **A search field keeps its results above the keyboard.** The field being typed in was centred alone, so the list under it
  (diagnoses, planned procedure, medications, the drug and infusion pickers) fell behind the keyboard. The field and its
  results are placed together, centred while they fit and at the top of what is visible when they do not, and again when the
  results arrive.
- **Start stayed grey on an infusion opened from a card.** "Switch to TIVA" on the malignant hyperthermia card (and any card
  row that starts an infusion) opened the sheet with the drug and rate but without the route and the rule the picker sets. For
  a child the rule is required, so Start stayed grey with everything filled in. The sheet now resolves them for a drug that
  arrives without them.

### Security

- `minimatch` 11.0.10 (GHSA-cf2h-pxjq-68xw, high; GHSA-c859-jr93-m5j4 and GHSA-hqmv-qgp3-jx75 and GHSA-3924-r96c-gp9w, medium), `ws` 7.5.14 (GHSA-37g9-w4hg-h9qr, high, in the React Native tooling) and `terser` 5.51.4 (GHSA-6jpm-p5cq-9q44, medium). Development tooling only; nothing in what runs for a user changes.

## [10.10.0] - 2026-12-01

Released with Core, API and Web 10.10.0. No change to what the PWA does. The CI of this repository now tests against the main branch of a companion repository when
that repository has no branch of the same name, so a release of one app alone needs no matching branches.

### Security

- **`cross-spawn` 7.0.6 to 7.1.2** (a transitive dependency; advisory GHSA-ghv9-86vm-4v8m, CVE-2026-137199, published 2026-12-01). On Windows it could
  be made to run commands through a batch file's arguments. It is not reachable on the Linux appliance; the dependency audit of the Hospital
  appliance refuses a critical advisory all the same, so it is fixed here. The lock file changes in that one entry only.

## [10.9.2] - 2026-11-30

The preoperative form matches the web's 10.9.0 to 10.9.2. Released with Web 10.9.2; Core and API stay 10.9.1.

### Added

- **Whole-card switches** for the AI consent, the ward orders and "COLDS applies": one press switches the card, it glows when on, and what
  it explains shows for a few seconds after a press instead of as text above it.
- **The hours of each fasting intake are set on a wheel** in a sheet (whole and half hours, 0 to 24, Clear and Set), instead of a number box.
- **FLACC answers are green, yellow and red** by their points (0, 1, 2).
- **Diagnoses and comorbidities can be typed as written** where the hospital allows it (Status): what was typed is the last row of the
  list, and a comma makes each part its own pill. A typed pill is marked and is saved without a code. The same comma rule now applies to a
  current medication typed as written. A decimal comma ("0,5 g") stays in the text.

### Changed

- **COLDS is answered with pills; pressing the chosen pill clears it.** A COLDS answer the form refused is named in the notice Continue
  shows ("COLDS: Onset"), and Continue goes to the risk section.
- **Ventilation after the operation**, in the planned anaesthesia, is a pill like the rest of the plan; the small print under the plan is gone.
- **The history of a difficult airway is asked in the Anamnesis**, with its notes, not in the airway examination.
- **The history cards are named Comorbidities and Anamnesis** (Придружаващи заболявания, Анамнеза); the search subtitle under
  Comorbidities is gone.
- **The login has no subtitle under the username field.** The rules stay as the field's hint for a screen reader.

### Tests

- The toggle card, the COLDS card, the planned anaesthesia, the fasting wheel, FLACC's colours, the anamnesis and its card names, typed text
  and its commas, a typed diagnosis saved with no code, and that a field marked wrong goes back to normal once filled.

## [10.9.1] - 2026-11-30

Released with Core and API 10.9.1. Resuming what was stopped, as on the web.

### Added

- **Resume, for everything that continues**: the menu of a stopped agent, gas, jet, infusion or fluid has "Възобнови от сега" (a new start
  at the cell) and "Възобнови от момента на спиране" (the stop taken away). A bag starts again with what was left in it.
- **A running agent's menu has "Пусни втори инх. анестетик"**, which opens the agent sheet for a new one.

### Changed

- **The agent is called "Инхалационен анестетик"** ("Инх. анестетик" on the row) in Bulgarian; "Inhalational Agent" in English.

### Tests

- `use-intraop-cell-menu.resume.test.tsx`: both resumes for every kind, the bag, the rate, an empty bag, a second agent.

## [10.9.0] - 2026-11-29

Released with Core and API 10.9.0. The PWA's time entry becomes the web's wheel everywhere, and a case can be charted afterwards.

### Added

- **Who is on a case, on the dashboard row**: the doctor, then the anaesthesia nurses, as on the web.
- **No box to type a time in**: the time wheel's own field is gone, and the airway and vascular cards' "Pick" time is the
  wheel too. In the PWA, digits typed on a keyboard while a wheel is open turn it (2243 sets 22:43), as on the web.

- **The End case and Start at sheets use the wheel**, the same as the web, instead of a typed HH:MM. A case started 12 hours back or
  more opens the End case sheet by itself, on a given end, asking whether the case has ended and showing its duration; closing it
  leaves the case running. The End button says "End case" (it used to say "Continue to Postoperative", which read as if the sheet
  went on to the postoperative form; "Continue to postoperative" stays in the footer).
- **End case opens while something is still running**, or a planned entry or a stop entered ahead is still open: the sheet is where
  those are answered, so they no longer keep it closed (they still block leaving intraop until answered). The End case sheet ends
  the case now or at a time already past; a planned end after now is set on the Time tab, as the web's end chip sets one.
- An event edit to a time that belongs to no day of the case is refused in words and the editor stays open, instead of closing as
  if it were saved; the time follows the case's own start even when suggestions are off.
- **The wheel chooses while it scrolls**, with a haptic tick for each value, and coasts further after a flick. In the browser the touch
  drag events never fire, so the column follows every scroll and counts as at rest after a moment.
- **A time typed on a card, in the context link sheet and in an event edit** is the first such time at or after the case start
  (`instantWithinCase`), so a case across midnight keeps its order.
- **A field being typed in goes to the middle above the keyboard** (PWA), including in sheets, with room added below a field near the
  end of its container and removed again when it is left.
- Something still running at the case end is worded on the phone, in the readiness card and the finalisation message.

### Changed

- The chart's columns stop growing with the clock 48 hours after the start for an open case; an entry charted later still gives it
  its length.

### Fixed

- **Review fixes:** a refused edit or batch is no longer deleted on the phone (the server still holds it, and the live refresh
  brings it back); a refused new entry leaves the chart and no longer shows as running; an edited time is the moment nearest the
  entry's own, so a case longer than a day never moves an entry back a day; Start at opens on now in the hospital's zone; the
  End case sheet opened by a start 12 hours back passes the same check as the End case button, opens once the Start sheet has
  gone (iOS), and an end at the start itself is no end; the hospital's zone is asked for again after a missed first answer
  and when the app comes back to the front; the room added below a field near the end never grows past the screen.
- **An arrest dose whose time is changed by hand is exact**: the editor takes away its approximate mark (≈), so a later ROSC or
  Death does not move it again.
- **An entry the server refuses by a timeline rule** is said in a dialog ("Not saved: this is before the start of the case."),
  and the entry leaves the chart, as on the web; it used to stay on the chart and appear only in the refused list.
- **A new case starts in the hospital's time zone** where the deployment declares one (Hospital), read once at start and kept on
  the device for a start without a network; a case keeps the zone it was started in; serverless is unchanged.
- **Now comes from the server clock** (`serverNow`), not the phone's: Start at, the Time tab's now, the suggestion sheets, airway
  charting, the totals and the End case fluid volume; Start at opens on now in the case zone.
- **The event editor opens on the entry's time in the case zone**, not the phone's.
- **A typed lab value with a comma** ("5,8") is 5.8 in the manual lab list: it was read as 5, and a high potassium lost its flag.

### Tests

- End case sheet (asked, duration, no end in the future, wheel), what keeps End case from opening, Start at sheet (wheel), the wheel (follows scroll, rests on a timer),
  context link time, event edit times, chart columns bound, the finalisation message for a running item; the typed digits on the wheels (`typedTimeStep`); the airway and vascular cards' Pick time on the wheel (`SmartPanelsPickTime.test.tsx`).

## [10.8.0] - 2026-11-23

Released with Core and API 10.8.0.

### Added

- **Anaesthesia team** in the case's long-press menu: who was on the case and when, doctors and nurses, kept for good.
- **Senior nurse**: the administration offers the role; a nurse sees every case of her hospital, edits the ones she is on, and
  "Put me on this case" puts her on a case with no nurse. The menus and sheets say why something was refused.
- The allergy button says "Give despite allergy to ...". The stop sheet of an infusion or a fluid gets the same clamped time as the web.

- **The chart's menu on the phone**, the same actions as the web's: opening a running item's cell or an entry offers
  Stop, Change dose, Resume, Fix start or end, Delete and the planned ones, with an Undo bar and many steps of Undo and Redo.
  Stopping asks only what it must (a TCI infusion, a fluid entered as a bag).
- **Totals** for each running item: an infusion's amount, a fluid's volume with time and rate, a duration for an agent,
  gas and jet, in Core's words.
- **Anaesthesia nurses on the phone:** the nurse's view of a case, nurses of a case, nurses by theatre on the dashboard, the
  planned date (on the wheels) and the hand-over in the case's menu.
- **"Case open by: <names>"** when another screen is in the case.
- **Touch:** every control 44 px, no text under 12 px (guarded by a test), no browser menu on a right click or a long
  press (except at sign-in, and not on the two-factor code), an ✕ beside each airway device and a ⋯ on the dashboard
  card, so nothing depends on a long press.
- **Colours by ISO 26825 by default** through the API; a second infusion of one group in a row gets a shade of its colour.
- Start and end of anaesthesia on the shared wheels, with typing ("1024"); reminders: one in view and a +N for the rest.

### Changed

- A dose change goes through Core's rule for infusions, fluids, agents, gas and jet; "Edit" on an airway or vascular entry
  opens its section; the display-size setting lays the page out for the window's width, not `screen.width`.
- End case asks about a tourniquet still on, and items still running stop at the end marked as going on after the case.

## [10.7.0] - 2026-11-19

Released with Core and API 10.7.0.

### Added

- **Inhaled agents: one entry for every case.** The agent sheet takes its range, step and quick buttons from the
  active clinical rule (the catalogue answers where there is none), the same on the phone and the web:
  sevoflurane 0-8, desflurane 0-18, isoflurane 0-5. Prefill 0, - and + and typing in 0.1, the slider in 0.5, quick
  buttons in every mode, children included (the yellow "manual" note is gone).
- **"Доза" on a running agent.** Opening the cell of a running agent offers the dose again ("Change %" in English),
  so the concentration is changed without stopping the agent first. A repeated start is a new concentration.
- **Quick buttons for fresh gas flow and FiO2** (0.5 / 1 / 2 / 4 / 6 L/min; 30 / 40 / 50 / 80 / 100 %), for an
  adult with guidance on.
- **A dose with no range gets - / number / +, not the keyboard.** Where guidance is off, a drug was found only by
  search, the rules are not loaded or a premedication has no calculation, the dose keeps the stepper (hold to
  repeat, the in-app keypad) without a slider. The step follows the unit: mg 1, mcg 10, mL 5, g 0.5.

### Changed

- **The in-app numpad replaces the shown value** with the first digit typed, in the vital steppers, the preop
  numbers and the clinical number field.
- **The slider lands on its own step** (0.5 for agents), while - and + and typing keep the finer step.

### Fixed

- Desflurane above 10 % can be stepped with - and + (the ceiling had stopped at 10).

## [10.6.0] - 2026-11-16

Released with Core and API 10.6.0.

### Added

- **Preoperative vitals the hospital has made optional.** Validation, the Continue list, the section overview
  ("Жизнените показатели не са задължителни") and the asterisks follow the rule set in Status for the patient's
  population. The readiness card and the Finalise count follow it too, as the server does.
- **A current medication typed as written**, where the hospital has turned it on: the search ends with
  "Добави „…“ както е написано", and the chip is marked "въведено ръчно".

## [10.5.0] - 2026-11-16

Released with API 10.5.0 (OMOP exchange contract 2.9.0, ICD-10 mapping, security fixes); no client change.

### Changed

- Core 10.5.0: ICD-10 N18.2–N18.5 read "стадий".

## [10.4.2] - 2026-11-15

### Fixed

- **A new-case draft the server refused was retried every 15 seconds, silently.** A refusal no resend can get past
  (a 4xx other than sign-in, timeout, an app too old, or rate limit) is now kept with its reason, no longer retried,
  and the dashboard says what to fix: age and mode disagree, the paediatric age is missing or invalid, paediatric
  cases are off, a preop answer the changed profile refuses, identifying text, or no permission. Saving the draft
  again from the form clears it. A draft refused only because the app is too old keeps retrying.
- **Drug doses with float dust** (`0.30000000000000004`) are rounded through Core's `roundDoseToStep`.
- **Earlier lab draws** show local time, not UTC.
- **Unit indicators** ask for department calendar days, not UTC days (API 10.4.2).
- **One unreadable draft file** no longer stops the drafts after it from being claimed at sign-in.
- **Raw labels.** The handover screen names the role through Core; the paediatric age group no longer shows the raw
  key (`ADOLESCENT`) in Bulgarian.

### Changed

- Core 10.4.2.

### Dependencies

- Expo-managed versions checked with `expo install --check`: up to date. `npm audit --omit=dev`: 0.

## [10.4.1] - 2026-11-14

### Fixed

- **Lab report scans read photos sideways (PWA).** On the web the lab photo now goes through the same canvas step as
  the monitor scan: the browser applies the photo's EXIF turn, and the JPEG sent has upright pixels, at most
  3000 px, and no EXIF (no location). Sent as stored, the AI provider read the report at 90 degrees and put values
  on the wrong rows (API 10.4.1 has the numbers). The native app passes the picker's own image through, as before.

### Changed

- **AI assistance is a section of its own**, right after the patient: the consent and the adult advisor, with its
  own pill in the section rail and its own line in the overview ("Allowed for this case" once consented). It was
  inside the risk scores. With every AI feature off in Status the section is not shown. The lab-scan consent
  message now points to it. Bulgarian: „Помощ от ИИ“.

### Dependencies

- No updates since 10.4.0: `expo install --check` is up to date; the newer react, react-native-svg,
  gesture-handler and worklets releases stay where the Expo SDK pins them. `npm audit --omit=dev`: 0.

## [10.4.0] - 2026-11-14

### Added

- **Procedures in Bulgarian.** With the app in Bulgarian, the procedure search shows each group and its section in
  Bulgarian, and the exact-operation list shows and filters the operations by their Bulgarian names, online and from
  the bundled copy offline. The stored tag is the same as the web app's for the same tap.

### Changed

- Searching for a procedure matches words in any order, in either language, online and offline (Core 10.4.0).

### Dependencies

- Expo SDK 58 patch releases (expo 58.0.25, expo-dev-client 58.0.20, as `expo install --fix` chose them),
  @playwright/test 1.65.1, eslint 10.15. `npm audit --omit=dev`: 0.


## [10.3.2] - 2026-11-12

### Fixed

- **An opened five-minute row lists everything charted in it**: events, complications, shocks, drugs, infusions and
  the jet, with no heading. The collapsed line shows complications and shocks too. A jet line opens the jet sheet to
  edit it.
- **Answers to suggestions reach the screen at once.** A technique answer (and an airway answer that names the
  device) updates the state of the case when the event is saved, so the next suggestion no longer asks again. The
  airway list follows an answer that names the airway. The older per-kind airway fields still follow on reload.
- **Side-scrolling rails keep the swipe**: one shared style for every horizontal scroll view in a page, and the
  overflow cues fade when the scrolling stops.
- **Light theme**: the Jet button and the timetable quick-add buttons go through `shade()`; Jet gets a readable teal.

### Dependencies

- Expo SDK 58 patch releases (expo 58.0.24, expo-router 58.0.31 and the other Expo-managed modules, as
  `expo install --fix` chose them), react-hook-form 7.92, react-test-renderer 19.3.1. `npm audit --omit=dev`: 0.


## [10.3.1] - 2026-11-09

### Fixed

- **The Jet button is in the timetable.** Ticking Jet among the ventilation modes puts a Jet button beside FGF in the
  quick-add grid of every expanded row. It opens the jet sheet at that row's time; a running jet is drawn as a strip
  down the rows, as before. Until now it was only reachable from the Event sheet.
- **Equipment: the airway shortcut asks the time.** "Record in Airway" on the suggested tube or LMA opens the Airway
  tab's own panel (details, then the time: start, now or picked) and writes nothing until it is confirmed. Before, it
  wrote the device at the start of anaesthesia without asking.
- **The Airway tab stops suggesting a size once the device is in place.** An oral or a nasal tube in use answers the
  single tube suggestion for both cards; an LMA in use answers its own.
- **Overflow cues show only while something scrolls.** The edge fades and chevrons on rails and sheets appear during
  movement and fade out after about a second and a half at rest.
- **The preop screen has its header back.** Home and Settings sit at the top of the preop form again (the header had
  been left empty since 10.0.0); the Home button in the section rail takes its place only once the header has
  scrolled away.
- **The carrier gas buttons (O2, Air, N2O) are centred**, in both directions, also when the label wraps.

## [10.3.0] - 2026-11-09

### Added

- **The planned procedure on the postoperative record follows a Status switch.** "Procedure done" still starts as
  the planned procedure, now as one line of the SPS Reminders group that a hospital switches off in Status (or the
  whole group) and a clinician for themselves. Off, the field starts empty. The screen fills the field in once the
  policy has loaded, so a switched-off line is never overtaken by the fill.

### Dependencies

- Patch updates (React 19.3.1, react-native-svg, babel-preset-expo and others) and `minimatch` overridden to the
  patched 11.0.5. The moderate advisories that remain are in the Expo tool chain (`expo`, `@expo/cli`, `glob`) and the
  lint tool chain; their fixes are a different Expo major or a tool downgrade. None is an error under the repo's gate
  (`npm audit --omit=dev --audit-level=high`).

## [10.2.0] - 2026-11-02

### Added

- **Shared settings IA:** profile/account, Smart Functions, clinical defaults,
  appearance, units, notifications, and privacy are grouped consistently;
  case-layout choices follow the account while web/tablet sidebar behavior is
  shown explicitly as web/tablet-only.

- **Smart intraoperative screens:** Smart and Legacy selection for airway,
  vascular access, monitoring, equipment, technique, and events, with fast
  thumb-friendly entry and bilingual search.
- **Fluid status summary:** added the Hybrid summary for mobile, keeping
  timetable aggregates read-only and limiting editing to urine output and blood
  loss; Legacy remains selectable in Settings.
- **Event log timeline:** added the filterable Smart Timeline stream for mobile;
  today’s chronological event list remains available as Legacy in Settings.
- **SPS — Smart Prediction System:** Likely now, reminders, learned succession,
  treatment cards, reading questions, and timed follow-ups.
- **Context links:** reminder-scoped suggestions now connect local anaesthetic,
  induction, TCI, volatile, airway, technique-side, and placement records to
  exact techniques and clinical times. Induction flows ask Sedation or General
  anaesthesia, then the exact technique and airway-device choice where needed.
- **Per-suggestion settings:** every Status-enabled automation has its own
  account-wide switch; new context links are opt-in for the clinician, while
  prebundled lines keep their enabled default.
- **Vital-question settings:** the Vital Questions group now exposes separate
  account-wide switches for hypotension, hypertension, bradycardia and
  tachycardia, without removing the group switch.
- **Clinical record detail:** invasive-pressure vitals, BIS/TOF monitor scans,
  block sides, unilateral spinal, urinary catheter, failed devices and lines,
  and the expanded event log.

- **The anaesthesia record on the phone and in the PWA:** the case summary shows
  a timetable card (the vitals graph and a lane for every drug with its doses,
  bars for infusions, agents, gas and fluids, episode bands), the event log with
  deleted entries struck through, the vitals every five minutes behind a
  "View table" button, and the episodes with what was given. The read-only
  timetable viewer (the 📊 Chart button, and finished cases) draws the same
  record on one chart, with pinch or − / + zoom that widens it.
- **Treatment cards and the SPS on the phone:** cards with in-place dosing
  controls, an arrest card (Give / Now / At with approximate times, re-spread on
  ROSC or Death from any screen), monitoring reading intervals from Status, and
  one waiting list with reminders and timed follow-ups.
- **Warnings:** malignant-hyperthermia-history warning, local anaesthetic
  maximum, latex banner (each with its own switch), a death in theatre, and the
  dantrolene vials on the MH card.
- **Chart entries:** a jet-ventilation lane drawn as a running bar, the
  tourniquet body picker, an airway picker and failed lines, and fresh gas flow
  0–20 L/min (typed to 100).
- **Settings:** defibrillator energy-knob skins and the suggestion switches.
- **Timed complications, shocks and End at (from the 10.1.0 work):** vitals
  questions, complications with their own times and shocks, and End at asking
  about entries after the chosen end in its sheet.
- **PWA end-to-end coverage:** infusions, agents, gas, labs, undo and remove,
  suggestion cards, and the hold-and-drag gestures (56 tests).

### Fixed

- **Strict lint:** the intraoperative tab timing hook read its save count through an inline
  lint disable, which `lint:strict` (no inline config) turned into a warning. It reads it
  through a ref now.
- **The End at tests no longer depend on the day they run:** they stepped the end date back at
  most ten days from today to reach the case's start, which stopped being enough after
  2026-11-08. The date is fixed for those tests.
- **Airway selection consistency:** selecting «Без намеса в дихателния път»
  clears selected airway devices and instruments, while recording a device
  clears that state; Smart airway uses the same configured option list as
  Legacy.
- **Equipment reset and ambiguity:** Smart Equipment no longer uses a
  misleading transient checklist; recorded devices/flags are compared with
  suggestions, and preparation markers persist through the API.
- **Airway autosave:** Smart airway writes the canonical list together with its
  legacy compatibility fields; clearing the list now persists as a real clear
  instead of returning the old devices after reload.
- **Airway events:** the device details panel now opens inline beneath the
  selected card row, and airway additions from both Smart and Legacy record
  the corresponding intubation, reintubation, LMA, or DLT event.
- **Vascular access events:** confirming a line placed by the anaesthesia team
  now records IV line, arterial line, CVC, or PICC events; tapping the selected
  access type again collapses its panel.
- **Suggestion dismissal:** succession and context-link prompts use a
  definitive, persisted case-scoped **Dismiss** action; ordinary clinical
  questions retain **Not now**.

- **Automation collision handling:** linked airway/vascular writes are sent
  atomically with their clinical events, and rapid suggestion answers are
  serialized against the latest local event log so one answer cannot erase
  another.

- **Hold and drag controls keep the finger:** sliders and press-and-hold buttons
  cannot be swiped into a tab change and never select text (PWA).
- **End case always opens its sheet,** and a chart is kept when an episode closes
  on load.
- **Bulgarian names:** blood pressure reads Сис / Диас / САН; Струйна вентилация.

### Changed

- **Core comes from its tag:** `@lospor/core` is pinned to `github:…/lospor-core#v10.2.0`
  again, not `file:../lospor-core`.
- **Bulgarian UI copy:** the interactive timetable is labelled «Времева линия»,
  vital signs use «жизнени показатели», and Smart/Legacy labels and clinical
  suggestions use the reviewed Bulgarian wording.
- **Neutral clinical statuses:** airway and vascular summaries use
  «неуспешен опит» and «подмяна» consistently.
- **PWA parity:** the phone app and exported PWA use the canonical web/API
  fields and shared Core clinical logic.

- **Expo SDK 58** (React Native 0.88, React 19.3, react-native-gesture-handler 3),
  merged after the PWA end-to-end run; the native build is not yet exercised on
  a device.
- **Reads less:** the timetable viewer asks for the chart alone
  (`?view=timetable&deleted=1`).
- **Dependencies** within SDK 56 were updated first; **contact address** in the
  Play Store listing is support@lospor.org.

### Removed

- **The written event list card, the old summary card and its chart model, the
  half-case panel viewer and its numbered pins** are replaced by the record
  above; the old complications tick-list sheet is gone.

## [10.0.2] - 2026-10-29

### Changed

- **Release-train follow-up:** version synchronized with the web score-race
  hardening release; the mobile clinical workflow is unchanged.

## [10.0.1] - 2026-10-29

### Changed

- **Maintenance release:** the mobile/PWA development lint toolchain now uses
  ESLint 10.13.0; the clinical workflow is unchanged.

## [10.0.0] - 2026-10-28

### Added

- **Preoperative workflow:** section-based forms, ward and medication orders,
  consultation specialties, and an explicit “procedure not yet determined”
  state.
- **Recovery and operating workflow:** paediatric Steward and pain controls,
  Broselow guidance, operating-theatre assignment, unit indicators, drug
  colours and cancellation of a procedure before anaesthesia starts.
- **Intraoperative details:** agent percentage changes and the corresponding
  timetable and case-summary behavior.

### Changed

- Case detail, dashboard paging, form sections and accessibility controls were
  refined, with matching English and Bulgarian clinical copy.
- Added workflow controls are available through the mobile case actions,
  section navigation, hold/repeat interaction, UI scale preferences and
  intraoperative touch/timetable behavior.

## [9.15.1] - 2026-10-20

On Core 9.15.0.

### Fixed

- **Start at took only a time.** The intraop Start at sheet placed HH:MM on
  today, or yesterday when ahead of now, while the Time tab steps the start
  date two weeks back. The sheet now has the same date stepper, and both use
  one rule: left at today, a time ahead of now means yesterday; a stepped day
  places the time on that day.

## [9.15.0] - 2026-10-19

On Core 9.15.0.

### Added

- **Target-controlled infusions.**
  - **Start:** the infusion sheet offers **Rate** or **TCI** for propofol,
    remifentanil, sufentanil and alfentanil, with the same choices as the web:
    model, Cp or Ce, Eleveld's opioid switch, syringe, target and preview.
  - **Change and stop:** the action sheet changes the target and takes the
    pump's own total on **Stop**. **End case** takes it too.
  - **Timetable:** a tapped row reads "Propofol Ce 4 mcg/mL ≈3.6", the
    target and the predicted value.
  - **Totals:** totals say whether they came from the pump or the model.
- **Infusions with both rates.**
  - **Syringe:** syringe pills, or Other with amount and volume sliders.
  - **Units:** the drug's unit, its other dose unit, or mL/hr, with the other
    rate read out. Both rates are saved.
  - **Fluid status:** shows each infusion's mL, Drug infusions and Total in.
    A running infusion row shows its unit.
- **Children's local anaesthetic infusions** in mL/kg/hr, limited by the
  strength picked, with the pump rate read out and a mL/hr unit switch.
- **Other strengths with sliders**, and every refusal said. A number typed
  past a field's limit is brought to the limit, and the field says so.
  Numbers show without trailing zeros (0.5).
- **Preop summary screen**, when a hospital switches it on. Start intraop,
  hand over, print the summary and consent as an A4 PDF in the hospital's
  layout, or go back to edit preop. With layout C, tick the planned
  techniques before printing. Offline, the flow stays preop to intraop.
- **Planned anaesthesia** in the risk section, using the intraop technique
  and line tabs.
- **Gupta MICA card**, choice questions and the PAED band, as on the web.
- **ASA suggestion** shown until a class is chosen, only on evidence, and in
  the clinician's language. A child's suggestion no longer applies the adult
  BMI rule.
- **Paediatric fasting as nil-by-mouth assignments**, with clock times in
  intraop once surgery has started.
- **A date beside the start and end of surgery** (‹ Today ›), as on the web.
  The case month comes from the start date, and the duration from the stored
  instants.
- **Bulgarian names for drugs, infusions, agents and fluids** (Settings → UI).

### Changed

- **Case-detail chart**: each infusion, agent and fluid has its own row. Ones
  running together used to cover each other.
- **Paediatric calculations** moved to the intraop Equipment tab.
- **Score badges take their colour from each score's own band.**
- **Bulgarian screens**: "Оценка по ASA", "Модифицирана скала на Алдрет",
  АН / СЧ / ДЧ / Темп., server messages, the event log, warnings and preop
  summaries in Bulgarian.

### Fixed

- Case detail BMI showed every digit; it is now rounded to one decimal.
- Case detail showed "undefinedundefined" for a line without a size.
- The adult risk questions appeared twice when Gupta was on.

## [9.14.5] - 2026-10-11

## [9.14.5] - 2026-10-11

### Changed

- **Preoperative form follows the case's own profile**: adults and children
  each have their own hospital profile. Both arrive in one download, which is
  kept for offline use, and the form follows the one for the case's mode. On
  Core 9.14.5.

## [9.14.4] - 2026-10-10

### Security

- **Build tooling patched**: shell-quote 1.12.0 (critical, GHSA-pqg4-j6r4-53mv)
  and source-map-js 1.2.2 (GHSA-68fv-2mgg-jv7q). No change to the app.

## [9.14.3] - 2026-10-07

### Fixed

- **"The image could not be read" when consent was missing.** A lab or monitor
  scan on a case without AI consent was refused by the server, and every
  refusal read as an unreadable photo. The lab scan now says consent is missing
  before the camera is offered; every scan error names its cause (consent,
  image size or type, the hourly limit, a retired model, AI not set up, a
  timeout, no connection). A consent ticked moments ago is waited for once.
- **AI consent for paediatric cases.** The consent switch lived in the adult
  advisor, hidden in paediatric mode, so a paediatric case could not scan. It
  is now shown whenever any AI feature is on; the advisor stays adult-only.
  With every AI feature off in Status nothing new is shown.

### Changed

- **Warnings for SpO₂, EtCO₂ and low systolic pressure** in the vitals sheet,
  each with its own text (Core 9.14.3).

## [9.14.2] - 2026-10-06

### Fixed

- **Event pills in the clinician's language.** An event added in Bulgarian
  showed an English pill on the timetable, because events are saved under
  their English name. The pill, the event log and the undo bar now name it in
  the clinician's language, "Anaesthesia start" included; a typed detail is
  kept as typed.
- **Undo after a delete.** Adding an event offered Undo / Hide and deleting one
  did not. Deleting now offers the same bar; Undo puts the entry back at the
  same time, an infusion with its rate changes and stop.
- **Bulgarian descriptions** under positions (Core 9.14.2).

## [9.14.1] - 2026-10-06

### Fixed

- **The allergy prompt says Give anyway / Don't give in the browser.** On the
  PWA the prompt was the browser's own confirm box, whose buttons only read
  OK / Cancel. It now opens in the app's sheet with its own labels; closing
  the sheet any other way counts as Don't give.
- **Continue names every missing required field at once.** On an empty case,
  Continue listed Sex, Height, Weight and ASA, and age, diagnosis, procedure,
  vitals and Mallampati came one notice later. All are now listed together in
  form order, and the form opens at the first.

## [9.14.0] - 2026-10-04

### Added

- **Readiness cockpit.** The case summary lists everything that stops the case
  from being finalized, and what is only worth a look, before anyone presses
  Finalize; each item goes straight to the screen and section where it is fixed. The
  Finalize button shows how many items block. A refused finalization shows the
  server's list the same way. Ending the case checks the intraoperative items
  first: blockers stop the end, warnings ask. Core 9.14.0.
- **Allergy check when a drug is given.** A bolus or infusion that clashes with
  an allergy typed in preop or accepted from the hospital system asks first,
  naming the allergy and whether it is the same drug, the same class or a
  possible cross-reaction. "Give anyway" records the acknowledgement on the
  dose; "Don't give" adds nothing. It never blocks. Allergies the check cannot
  recognise are listed as not checked automatically. Core 9.14.0.

### Fixed

- **An imported age from the hospital system switches the clinical mode.** A
  paediatric age arriving at an adult case was held back with "Switch to
  paediatric mode first", and switching did not release it, so the age could
  not be added. The age is now ticked like any other value; adding it switches
  the case to paediatric mode (or an adult age to adult mode) first, with the
  same clearing as the mode toggle, and then writes the imported values, so
  imported vitals are kept. The review says what the switch will clear before
  it happens. Core 9.13.9.

### Changed

- Core dependency moved to 9.14.0.

## [9.13.8] - 2026-10-03

### Fixed

- **A refused finalization says what is missing.** A case not yet ended, a
  missing start time, chart entries after the case end and an unconfirmed
  infusion stop each have their own message (Core 9.13.8); they used to show
  "check all required fields". An unfinished section of an existing
  preoperative assessment says it is incomplete, not missing.

### Changed

- Core dependency moved to 9.13.8.
- **Expo SDK 56 patch update.** Expo 56.0.18 → 56.0.23 with its matching
  module versions (dev client, image picker, linking, notifications, sharing,
  splash screen). The node-forge advisory in Expo's build tooling remains:
  1.4.0 is the newest release, and it is not part of the shipped app.

## [9.13.7] - 2026-10-01

### Security

- **Coordinated the PWA version with the API and Web 9.13.7 security release.**
  The native client has no Next.js runtime, but the version/client header stays
  aligned while the server-facing applications carry the patched Next.js
  dependency.

## [9.13.6] - 2026-10-01

### Fixed

- Finalization refusals now use Core's shared error classification. The PWA
  explains a known missing preoperative-demographics requirement instead of
  showing only a generic failure or an internal protocol value.
- Added regression coverage for the localized finalization mapping and kept
  the client on Core 9.13.6 so the PWA, web app, and API share the same
  finalization vocabulary.

## [9.13.5] - 2026-09-30

### Security

- **Refreshed the transitive brace-expansion dependency** to the patched
  release and advanced the shared Core pin to 9.13.5. The PWA clinical
  behavior is unchanged.
- The native app version and client-version header are stamped to 9.13.5.

## [9.13.4] - 2026-09-30

### Changed

- Released with Web, API, and Core 9.13.4 so the PWA consumes the same
  authoritative clinical-mode finalization contract as the other clients.

## [9.13.3] - 2026-09-28

### Added

- **Home medications and allergies search offline.** With no connection the
  medication search answers from Core's medication list with Core's search --
  the list and the search the server uses, so the same query gives the same
  products -- and says it is the offline copy. Loaded on first offline search
  only, in its own chunk.

## [9.13.2] - 2026-09-28

### Fixed

- **A planned change says when it is for.** Opened from a row after now, the
  rate sheet reads "Propofol · at 14:35" and "Change to 10 mg/kg/hr at
  14:35"; the note after it says "planned for 14:35", not "added"; and the
  closed row shows "Change planned · Propofol 10" instead of only a stripe in
  the lane (1.4.14 appliance test).
- **Watching mode is read-only**, as on the web. A phone watching a case
  another device holds only blocked End case and the attention answers: it
  still planned rate changes and added entries over the device holding the
  case. Every intraop write is now refused until this phone takes over, with a
  notice; autofilled vitals are refused silently.
- **Signing in no longer changes the account's language.** The login sent
  whatever language the screen showed, and the server saves a sent language
  to the account: on an appliance whose default was English, every phone
  sign-in turned a Bulgarian account English. Only a language pressed on the
  login screen is sent now.

## [9.13.1] - 2026-09-28

### Added

- **Running items in the rows after now.** Opening a later row of a live case
  shows what will still be running there, dashed: tapping propofol in the
  15:55 row opens propofol's own sheet dated to 15:55, so the change is a
  planned change of the same infusion, not a second propofol. The same for
  fluids, agents and the gas. Rows after a planned stop, and every row of an
  ended case, show nothing running on.

### Fixed

- **The import review in the clinician's language.** Values the hospital
  sends as codes read as words ("Мъж", "Години", "Да", "Локално"), and a
  result's date is its day where it was taken, as dd.MM.yyyy in Bulgarian
  (Core's `describeEhrReviewItem`, shared with the web).
- **An ended case reopened later.** The header shows how long the case
  lasted, not the time since it started ("+ 40h 42m" on a 31-minute case).
  The chart stops at the case end: it opens with the end at the bottom of
  the screen, has no "now" row, and is no longer pulled down every five
  minutes towards a now some 500 empty rows below.
- **Resume and autofilled vitals on the server's clock.** The resume
  countdown of an ended case ticked on the phone's clock after opening on the
  server's, so a phone set wrong shortened the 30-minute window or held Resume
  past it; nothing on the server checks it. Autofilled vitals judged "now" by
  the phone's clock too: a fast phone filled the row the now line had not
  reached, and a slow one skipped the current row for good.

## [9.13.0] - 2026-09-28

### Added

- **Every timetable row says whether what it holds is saved,** from the
  queue itself: entries, running infusions' starts, changes and stops, labs.
  Refusals are listed until marked seen; totals show "≈" while part of them
  is unsaved.
- **Questions on the timetable:** a banner and the stop's own row ask about a
  stop entered ahead whose time came; End case and an ended case ask about
  entries after the end. Planned changes show in their row.

### Fixed

- "Now" on the timeline follows the server's clock.
- The chart view prints each dose at its minute in the case's time zone.

### Fixed (test coverage review)

- **The intraop screen stopped on opening a case** ("This device could not
  start the app"). The save-state hook re-rendered the whole screen on every
  autosave report, and the header's options were re-applied on each render
  until React gave up. It now updates only when what is shown changes.
- Deleting an entry right after saving another -- one tick, before the screen
  re-rendered -- removed the one just saved as well; an edit in that window
  re-sent it. Both now read the log as last written.
- Refused changes say what they were and why, in the case's zone -- the web's
  line, from Core.
- Resume after reopening an ended case follows the server's clock.

### Tests

- The preop profile offline, follow-ups cleared with their parent,
  suggestions accepted and rejected; the save badge store; the save-state
  hook's re-renders; the save-then-delete race.

### Fixed (release sweep)

- Deleting an entry went around the case's send lock: an entry deleted while
  it was being sent was saved anyway and came back on the next reload, and an
  entry queued at that moment could be dropped from the queue. Every deletion
  now goes through the autosave manager, which cancels an unsent entry or
  deletes a sent one after it arrives.

### Included from 9.12.3 (never released on its own)

#### Fixed

- **The case summary totalled infusions on a built-in weight table** instead of
  the institution's drug library. It now uses the library (cached on the
  device, the bundle before the first sync), as the intraop screen does, so the
  summary, the web form and the printed record agree.
- **Infusion totals follow Core 9.12.3:** the time actually run, per kg when no
  weight is recorded, mg and mcg converted, and the weight used named when the
  drug's own could not be.

#### Added

- **New infusions record their weight basis** from the library, and per-m²
  infusions are totalled on the body surface area.

## [9.12.2] - 2026-09-26

### Fixed

- **"This case was ended automatically" is said once** when the case is
  opened, not once for each of the loads the screen starts together (five on
  the appliance, each a dialog to dismiss).

## [9.12.1] - 2026-09-26

### Fixed

- **An ended case opened again shows as ended.** It looked still running (a
  counting clock, the "now" line) and offered End case again, which moved the
  saved end to the moment it was pressed. It now shows Case ended, with
  Resume for what is left of the 30 minutes after the saved end, and always
  for a case ended automatically after 48 hours. End case on an ended case
  does nothing.
- **Sign-in no longer flashes "The sign-in configuration could not be
  verified"** for the few seconds before the appliance has answered; the
  sign-in, password-recovery and registration screens wait for the answer.

## [9.12.0] - 2026-09-26

### Changed

- **Every entry is timed by the row it is made in.** A stop or rate change
  entered in an earlier row records that row's time, not the moment the button
  was pressed; in the row "now" falls in, the exact minute. Entries the
  timeline rules refuse (a stop before its start, a vital in the future, ...)
  are not saved and say why.
- **Several volatile agents can run at once.** Starting one while another runs
  asks whether to switch (stopping the other) or run both.
- **End case.** Only items marked Stop are stopped, at the end time; items
  continued postoperatively keep running and their totals stop at the end.
  Entries planned after the end must be marked happened or not before
  finalising. Resume offers to take back the stops End case made.
- **Premedication follows the route.** Changing the route replaces the dose
  with that route's own, even one typed by hand.
- **A real light theme** for the whole app, matching the web, including the
  intraoperative screen. Switching applies at once, without a reload.

### Added

- Planned (future-dated) entries are shown as markers until their time comes.
- Lab draws show as a teal "Labs · n" pill in the chart and in the event log.
- A case ended automatically 48 hours after it started says so when opened.

### Fixed

- **Vitals autofill after reopening a case did nothing.** It read the event
  log before the screen had loaded it. It now offers the empty rows of the
  last 30 minutes, never fills the future or past the end, marks auto-filled
  vitals, and pauses after 60 minutes without a manual entry to ask whether
  the case is still running.
- **The offline banner flashed on almost every screen open.** A list still
  loading counted as offline; only cached or bundled data does now.
- **A running item was drawn one row past "now"**, and its total counted five
  minutes too many.

## [9.11.5] - 2026-09-25

### Fixed

- **"Non-smoker (auto)" is ticked only when smoking was answered No.** It was
  ticked for an unanswered smoking question, while the Apfel score (correctly)
  did not count it.
- **A saved local draft can no longer overwrite a newer edit.** The
  background sync replayed a case's local draft in full; picked up just as the
  open form saved a newer value, the older draft could land last. The draft of
  a form that is open is now left to that form, and replayed once it closes.
- **An accepted suggestion keeps its source** after the next save
  (API 9.11.5).
- **Submitting a case that was finalised elsewhere says so** and opens the
  case, instead of "try again when online".

## [9.11.4] - 2026-09-25

### Fixed

- **A background save could put back a value you had already changed.** The
  save after an edit and the periodic background sync could send the same
  change twice; the late duplicate overwrote a newer edit on the server while
  the screen kept showing the new value. Fixed in Core 9.11.4, which this
  release uses.
- **Opening the intraoperative screen no longer re-saves the airway section.**
  The whole airway block (about 20 fields) was sent again, unchanged, every
  time the screen opened. It is now saved only when an airway value actually
  changes, and a change made just before leaving the screen is no longer
  dropped.
- **Leaving the Premedication tab no longer saves.** Every premedication
  control already saves when it is tapped; leaving the tab sent both lists
  again, unchanged, every time.
- **Fluid status saves as you enter it.** Urine output and blood loss were
  saved only when you switched to another tab, so a figure could be lost if
  the screen was left another way (End case, the app going to the
  background). They now save shortly after each change, and at once when the
  tab or screen is left. Nothing is sent when the figures are unchanged.

## [9.11.3] - 2026-09-25

### Fixed

- **Reopening a case could erase its preoperative diagnosis and procedure.**
  The preop screen renders blank defaults and autosaves every change after a
  2-second pause. When the case read took longer than that, the autosave ran
  first and wrote the blanks (empty diagnosis, procedures, medications) over
  the stored assessment. A reopened case is now never autosaved until its
  server copy is in the form, and not at all if it could not be read.

## [9.11.2] - 2026-09-25

### Changed

- **Version alignment only, no behaviour change.** Released with API 9.11.2,
  which fixes preoperative saves staying at "Saved locally" on the hosted demo.

## [9.11.1] - 2026-09-25

### Changed

- **Version alignment only, no behaviour change.** Released with API 9.11.1,
  which fixes preoperative saves failing ("Saved locally") after the
  catalogue upgrade on a hosted database.

## [9.11.0] - 2026-09-24

### Added

- **The preoperative screen follows the hospital's profile**, cached on the
  device so it still applies offline. Switched-on bundled questions appear as
  yes/no rows in their own section, in the operator's order, with follow-ups
  only under a Yes, Unknown/N/A where the question allows it, a required
  marker, progress, sub-headings, and suggestions from the record to accept
  or reject (only on an unanswered question). Switched-off baseline controls
  are hidden, and a score with a switched-off input says it is not available.

### Fixed

- **"Saved locally - syncs when online" after a refused save.** A 4xx is now
  labelled refused instead of queued, and a refused preop answer is shown as
  a blocked field.
- **Required questions are checked when continuing to intraop**, not on
  every draft save.

## [9.10.7] - 2026-09-23

### Added

- **Shared preoperative assessment contract.** Mobile/PWA now preserves the
  catalog-driven answers, profile pin, suggestion state, and offline
  reconciliation fields used by Hospital 1.4.7.

## [9.10.6] - 2026-09-23

### Security

- **Pinned patched Metro and image-size dependency lines.** Mobile now resolves
  Metro, Metro Config and Metro Transform Worker to 0.84.5 and removes the
  vulnerable image-size resolution from the installed dependency tree. The
  remaining moderate decode-uri-component advisory requires a breaking Expo
  Router upgrade and is deferred separately.

### Changed

- **Shared EHR import contract aligned with Core 9.10.3.** Mobile/PWA consumes
  the coordinated API/Core release used by Hospital 1.4.6 for reviewable vital
  and medication proposals. The client version remains aligned at 9.10.6.

## [9.10.3] - 2026-09-20

### Changed

- **Version alignment only, no behaviour change.** The API, Web and Mobile
  clients are released as one set and share request contracts, and LOSPOR
  Hospital verifies that the three vendored versions match. Web moved to
  9.10.3 for the refreshed PeriOp Laboratories mark, so API and Mobile move
  with it. LOSPOR_MOBILE_CLIENT_VERSION moves with the package, as it is sent
  as x-lospor-client-version and gates paediatric writes.

## [9.10.2] - 2026-09-16

### Fixed

- **Intraoperative vital edits stay atomic, visible and recoverable.** Device-
  scale errors are shown before submission, hidden invalid scan fields become
  visible for correction, warning-range clinical extremes remain saveable,
  edits preserve the original event ID, and partial BIS/TOF/CVP observations
  no longer erase the previous BP/HR display.
- **Offline vocabulary tests are stable under release-runner load.** The real
  generated ICD-10 dataset is warmed under an explicit cold-load boundary so
  functional search assertions retain their normal, strict timeouts.

## [9.10.0] - 2026-09-15

### Added

- **Premedication phases renamed.** "The day before" and "Morning before surgery" (Предишния ден / Сутринта преди операцията) replace evening and morning on the premedication tab and case detail. Each entry now exports as its coded drug.
- **Exact planned operation.** Below the planned-procedure field, each chosen group offers its ICD-10-PCS operations, narrowed by typing ("лапароскопска" and "laparoscopic" both work), from `/api/search/procedures/codes`. Picking one stores the exact code, which is also its research code. An imported procedure shows the hospital's code and wording, lists the operations its code crosswalked to first, and keeps the hospital's code when an operation is picked. With no network the list comes from the copy of every ICD-10-PCS operation bundled in Core, loaded only then; the planned-procedure line on the record and printed sheet names the chosen operation. A procedure now keeps its system, group, section and provenance through the form instead of only its label and code.

### Fixed

- **Offline diagnosis search after a fresh PWA install.** The service worker now pre-caches every static asset the build emits during installation, including the lazily loaded ICD-10 vocabulary chunk, instead of only the ones a device happened to fetch already. A clinician who went offline before ever triggering a fallback search used to get no results.

## [9.9.5] - 2026-09-07

### Changed

- Follows the set. No change in this repository: the API, web and PWA are
  released together and share request contracts, and the appliance's
  `verify:version-defaults` requires the three vendored versions to match.
  9.9.5 exists to publish an API fix — the case-closure cron froze hosted
  deployment at 9.8.0 — and this repository moves with it.

## [9.9.4] - 2026-09-07

### Fixed

- **A failed submit-for-review looked exactly like a successful one.** Sending
  the case for review was fire-and-forget, on the reasoning that the case screen
  re-reads the case from the server anyway. That is true of the status and false
  of anything the clinician would notice: nothing on that screen says whether a
  closure countdown is running. `apiFetch` also resolves on a 4xx, so the empty
  catch only ever caught the network and every readiness refusal passed through
  as success. It returns a typed result now; a refusal keeps the clinician on
  the postop form and says why.

- **The "Awaiting Postop" tab counted one thing and listed another.** The server
  counts cases whose `intraop.endTime` is set; the screen's filter — and the
  offline fallback count — asked only whether an intraop record existed. A case
  still in theatre was therefore counted and not listed, so the tab showed a
  number larger than the list it labelled, with nothing to explain the gap.

### Changed

- Allocation readiness now comes from `@lospor/core`'s
  `preopReadyForAllocation`, shared with the web dashboard, rather than a local
  copy the two clients had let drift apart. This client previously ignored the
  diagnosis; it now requires it alongside procedure, ASA, age and sex, and no
  longer treats a sex of `UNKNOWN` as recorded.

## [9.9.3] - 2026-09-07

### Fixed

- **The intraoperative screen stopped redrawing itself on every autosave.**
  Four causes, of which only the first is what a clinician actually sees:

  - **The header grew and shrank.** Its retry control was mounted only while a
    save was outstanding, so every autosave made the header taller, pushed the
    tab bar and every control below it down, then pulled them back when the
    save landed. That is the movement under a thumb at 2am. It is always
    mounted now and hidden with `opacity`; the height never changes.
  - **Save status lived in the screen's own state.** `syncState`,
    `pendingCount` and `lastSavedAt` were `useState` on a 799-line component
    with every tab beneath it, so one tap on an airway option re-rendered the
    whole screen twice for a change only a badge can see. They now live in a
    small per-screen store, and the badge is its only subscriber.
  - **The tab rail re-rendered once a second**, because the header beside it
    shows a running clock and both sit in the same chrome. It is memoised now.
  - **`caseInfo` was written by the silent poll.** `setCaseInfo` sat outside
    the `if (!silent)` guard every other field is held to, so the 15-second
    refresh could revert the technique line a clinician had just chosen and
    restore it a poll later.

## [9.9.2] - 2026-09-07

### Fixed

- **The PWA had no service worker at all where it is served under a path
  prefix.** Expo prefixes the bundle assets it emits with
  `experiments.baseUrl`, but everything hand-written beside them — the
  manifest, the worker, its registration, and the tags `patch-pwa.mjs`
  injects — asked for files at the site root. On the Hospital appliance,
  which serves this app under `/app`, the site root is a different
  application, so every one of them 404'd:

  - `register-sw.js` never loaded, so **no service worker registered and the
    app had no offline capability**;
  - `boot-watchdog.js` never loaded, so the blank-screen self-repair added in
    9.7.5 was inert exactly where a phone needs it;
  - the manifest 404'd, and its `start_url` pointed at the other app anyway.

  Inside the worker the same absolute paths meant its precache list, its
  static-bundle rule and its offline fallback could never match a request,
  because a worker scoped to `/app/` sees `/app/...` pathnames.

  All of it now derives from one `__BASE__` that `patch-pwa.mjs` stamps from
  `experiments.baseUrl`, and the patcher refuses to ship a file that still
  carries an unstamped placeholder. **At a site root the base is `""` and the
  output is byte-identical to before** — verified by exporting both ways.

## [9.9.1] - 2026-09-07

### Fixed

- **`npm audit fix`**: resolved the `@xmldom/xmldom` XML fragment injection
  advisory (transitive, via `plist`). The remaining 7 advisories
  (`decode-uri-component` via `expo-router`'s `query-string`, `image-size`
  via `metro`) only resolve through `--force`, which would downgrade
  `expo-router` to 5.1.11 — a breaking regression on Expo SDK 56 — and
  `image-size` is a Metro build-time dependency, not code shipped in the app
  bundle. Left alone.
- **Depends on Core 9.9.1** (unused-import cleanup, no behavioral change).
- `LOSPOR_MOBILE_CLIENT_VERSION`, `package.json`, and `app.json` bumped to
  9.9.1.

## [9.9.0] - 2026-09-07

### Added

- **Postop's "continue to summary" now calls `POST /api/cases/:id/submit-for-review`**
  before returning to the case screen, matching the web app: reaching the case
  summary is the clinician's deliberate "I'm done with postop" signal, not
  whichever autosave happened to complete the last field. The case screen shows
  a countdown banner (`PendingCloseBanner`, sharing `@lospor/core/case-close-window`
  with web) whenever the server says the case is `AWAITING_REVIEW`, and silently
  auto-finalizes when it expires with no confirmation dialog — the countdown
  itself was already the warning.
- Dashboard stat tiles, filter counts, and "Load more" now read the server's
  true, whole-accessible-set figures via `/api/cases?take=200`, not values
  derived from whatever 50-case page happened to load by default. A "Load more"
  control fetches the next 200-row page in the server's own priority order.

### Fixed

- Case rows and the dashboard's Delete/Handover menu route by `caseIsWritable`
  (from core), not case status alone — a case handed to someone else, or an
  older response with no `capabilities`, is now read-only rather than showing
  actions the server was always going to refuse.
- The case-summary screen's Finalize/Unfinalize/Delete actions gained the same
  `caseIsWritable` check, and Unfinalize additionally requires the undo window
  still be open.
- `preopReadyForAllocation` now also recognizes a precise days/months age
  (`ageValue`+`ageUnit`), not only `ageYears` — an infant's age recorded that
  way no longer reads as "not yet entered" on the dashboard.
- Reopening postop no longer defaults an unassessed Aldrete component to `0`:
  0 is a real, pathological score, not "not yet assessed" (`postop-aldrete-hydration`).
- Reopening a preop draft via `?continue=<id>` now flushes any queued offline
  patch before the GET that hydrates the form, so a patch still waiting for
  the background flusher's next tick no longer gets silently overwritten by
  the stale pre-edit snapshot the GET would otherwise return.
- The preop autosave debounce no longer `JSON.stringify`s the entire ~106-field
  form on every keystroke to decide whether a change was a discrete tap; only
  boolean fields are compared, which is all that decision ever needed.

### Changed

- `LOSPOR_MOBILE_CLIENT_VERSION`, `package.json`, and `app.json` bumped to 9.9.0.
- `@lospor/core` moved from a local `file:` link to `github:kaloyandjunow-prog/lospor-core#v9.9.0`.
- Internal-only: `app/(app)/settings.tsx` and `AirwayTab.tsx` split into
  smaller files under `src/components/settings/` and
  `src/components/intraop/tabs/` respectively, and `app/(app)/index.tsx`
  and `app/(app)/cases/[id].tsx` had pagination/finalize logic extracted into
  `src/lib/use-dashboard-pagination.ts` and `src/lib/use-case-finalize.ts`, to
  stay under this repo's per-file line budget. No behavior change.

## [9.8.0] - 2026-09-06

### Changed

- **Clinical provenance comes from Core.** The six fields that say which rule
  and which preset produced a recorded dose were written out by hand here and
  again in the web timetable — nine sites across the two apps. They are one
  concept and now have one home, `@lospor/core/clinical-provenance`.

  It also fixes something this app did quietly: a preset id was recorded even
  when its version or scope was missing. An id with no version cannot be
  resolved back to what was applied, so the shared version drops a
  half-recorded preset rather than storing a reference that reads as an answer
  and resolves to nothing. The rule fields are unaffected.

- **Depends on Core 9.8.1**, which also resolves an age from a date of birth
  by calendar arithmetic rather than by dividing days by an average year.

### Added

- **The EHR import review says what it does not know:** when a patient was
  matched on the record number alone, because the site has not yet said which
  of its numberings a record number belongs to; and which groups the hospital
  system could not be read for. An empty allergy list reads as reassurance, and
  it must not be the same empty list a failed fetch produces.

## [9.7.5] - 2026-09-02

### Added

- **The app repairs itself when it fails to start.** If the bundle has finished
  arriving and nothing has been rendered, the cached copy is the suspect: it is
  deleted and the page reloads to fetch a fresh one. One attempt per tab, then
  it stops and says where to look, because a repair that loops is worse than the
  fault it is repairing.

  This is what the previous four releases were missing. Each fixed a cause; none
  of them helped the person holding the phone, who saw a black screen with
  nothing to act on and no console to consult. A clinician at 2am does not clear
  Cache Storage — they give up and document on paper.

  It waits for the bundle to finish before deciding, so a slow connection is not
  mistaken for a fault, and it does nothing when the app starts normally, so a
  healthy device never loses a good cache.

  **It clears only Cache Storage.** Queued clinical patches live in
  `localStorage` and the local case store in IndexedDB, and neither is ever
  touched — losing a case to fix a rendering fault would be a far worse trade
  than the one this exists to make. There is a test for exactly that.

### Fixed

- **Terms and Privacy opened a page that does not exist.** The links resolved
  against whatever origin was serving the app. That is right on an appliance,
  where this app sits at `/app` and the Web application at `/` on one host whose
  name cannot be known here — and wrong on the public deployment, where this app
  owns its origin and the Web application is somewhere else. A configured web
  base now wins outright instead of being consulted only off the web: a
  deployment stating where its Web application lives should not be overridden by
  an inference. A redirect covers PWAs already installed, which carry the old
  link baked into their bundle until they update.

- **The app reported the wrong version, in two different ways.** Three places
  stated it and nothing held them together: 9.7.5 in `package.json`, 9.3.1 in
  `app.json`, 8.0.0 in the version sent to the server. About named a release
  four behind, and a support report — the one artifact whose whole job is to say
  what was running — named two different wrong versions.

  The last of those could have done real harm. It is sent as
  `X-LOSPOR-Client-Version` and compared against `PEDIATRIC_MIN_CLIENT_VERSION`
  before the server permits a paediatric write. Frozen at 8.0.0 through nine
  releases, it was saved only by the minimum still being 8.0.0 as well; raising
  that minimum would have refused paediatric dosing on every phone that already
  carried the fix, and told the clinician to update an app that was up to date.

  A test now fails when the three drift, because nothing else will — a stale
  version string breaks nothing on the day it goes stale.

## [9.7.4] - 2026-09-02

### Fixed

- **A release that fixed the caching rules could not retire what the old rules
  had written.** The service worker's cache name was derived from the emitted
  bundle filenames alone, so a release changing only the worker produced an
  identical name and `activate` retired nothing. 9.7.3 shipped in exactly that
  shape: it stopped new devices being damaged, and left every already-damaged
  one damaged, which is the set it was written for.

  The name now covers the worker's own source as well as the bundles. A change
  to the caching rules retires the entries written under the old rules — which
  is precisely the set a rule change exists to distrust — while a redeploy that
  changes nothing keeps its caches rather than throwing away every device's.

  Verified by poisoning a cache, releasing a worker-only change, and watching
  the bad cache disappear on the first visit and the app render on the second.

## [9.7.3] - 2026-09-02

### Fixed

- **Leaving during the splash could break the app on that device.** The service
  worker's cache write was neither awaited nor held open. `respondWith` keeps a
  worker alive only until the response is *returned*, which happens when the
  headers arrive and not when the body finishes, so a write started after that
  point was unprotected and closing the tab mid-download could kill the worker
  in the middle of it. The write is now held open with `waitUntil`, the body is
  read to the end and weighed against the length the server declared, and
  nothing short is stored — a broken transfer leaves no entry, so the next visit
  simply asks the network again.

  9.7.2 could not have caught this: a half-written entry is still a 200 with an
  ordinary type, and nothing about the response says it is short.

### Added

- **A diagnostics page at `/diagnostics.html`** that loads no app code, so it
  works on a device where the app does not. It reports the worker's state and
  build id, the caches held, and — the measurement everything else is context
  for — the bytes of each cached bundle against the bytes the server sends for
  the same URL right now. It also offers a reset, because clearing cookies does
  not reach Cache Storage and there is otherwise nothing a person can do.

  The worker steps aside for the page's probe. Without that a controlled page
  cannot reach past its own worker, and the report compares the cache with
  itself and calls a corrupt bundle healthy.

## [9.7.2] - 2026-09-02

### Fixed

- **A phone could cache a half-downloaded bundle and never recover.** The
  service worker served bundles cache-first, never revalidated them, stored
  anything with an ok status, and named its caches with a hand-written version
  no release had ever changed. One interrupted download — a phone leaving a
  lift, a hotspot dropping mid-fetch — put a truncated bundle in Cache Storage
  under the exact filename the app asks for, and that device then failed to
  parse it on every visit afterwards.

  The failure shows nothing: no splash, no error, a black screen, while the same
  build loads correctly for everyone else and in a private window. Nothing could
  reach the device either, because every later release served the same cache
  names, and Cache Storage is not cleared by clearing cookies.

  The cache names now carry the build id, stamped in at export time, so
  activating a new worker retires everything the previous one held. A device
  already in this state recovers on its own: the first visit after a release
  activates the new worker and clears the bad entry, and the app renders on the
  next. Only whole, first-party responses are stored now — a range response or
  an opaque one can no longer be kept under the name of a script.

### Changed

- The export refuses to finish if the service worker's build id was not stamped,
  and the end-to-end suite asserts both the stamping and the narrowed store.

## [9.7.1] - 2026-09-02

### Fixed

- **The installed web app opened to a blank dark screen.** The deployment's
  Content-Security-Policy set `style-src-elem 'self'` with no `'unsafe-inline'`.
  React Native Web assembles its stylesheet as components mount and inserts it
  as a `<style>` element, so all of its rules were refused and the app rendered
  its root container with nothing inside it. The failure produced no error to
  find: the bundle loaded, nothing threw, every asset returned 200, and a static
  host has no request log to read.

  That stylesheet cannot be hashed or moved to a file, because it does not exist
  until the app runs, so inline style elements are now allowed. The concession is
  narrow — `script-src` stays `'self'`, and `connect-src`, `img-src` and
  `font-src` already refuse the outbound requests that would make CSS-based
  exfiltration possible.

  Present since 9.3.1, the first release to carry the policy.

### Changed

- **The end-to-end suite now serves the deployment's own response headers**,
  read from `vercel.json` rather than restated, so the two cannot drift apart.
  The suite previously sent no headers at all, which is why a policy that
  blanked the app passed every gate. A new spec asserts the two halves of the
  failure separately: that nothing is refused, and that something is actually on
  the screen. Either alone would have passed while the app was blank.

## [9.7.0] - 2026-09-02

### Added

- **A Fluid status tab on the bedside intraop screen.** Infusion totals, bolus
  drug totals, and the crystalloid/colloid/blood/urine balance existed only on
  the web form and the printed record, so an anaesthetist running the case on a
  phone could not see the numbers the case would later be judged by. Totals come
  from Core, not a second implementation.
- **Blood loss**, an optional field with nowhere to be recorded before. It never
  blocks finalisation, and "not recorded" stays distinct from a recorded zero.
- **EHR import review**, the screen that shows what a hospital system sent and
  asks the clinician to accept it field by field. Nothing an import proposes is
  ever written unattended.

### Fixed

- **A cleared vital did not reach the server.** An emptied measurement was
  dropped from the patch instead of being sent as an explicit clear, so the
  stored value survived the edit.

## [9.6.0] - 2026-08-31

### Fixed

- **Scanning a lab report failed on every attempt.** API 9.5.0 began requiring
  per-case AI consent in the request body and this app never sent it, so every
  scan came back 403. The phone app's own 9.5.0 carried no source change, so the
  break shipped to production unnoticed — nothing in CI exercises the AI routes,
  because there is no provider credential to exercise them with.

### Changed

- **Lab scanning is case-scoped.** It now calls `/api/cases/{id}/ai/read-labs`,
  where the server reads consent from the stored case instead of trusting the
  caller. The panel saves the draft first and waits for any autosave still in
  flight, so a consent tick made moments earlier is in the database before the
  server is asked about it — the same sequence the AI advisor already used, now
  shared by both rather than written twice.

## [9.5.0] - 2026-08-31

Dependency maintenance only: the shared core repin, a `nanoid` override, and a
non-blocking dependency audit added to CI. No source change.

## [9.4.0] - 2026-08-29

### Fixed

- **Correcting a case from pediatric to adult could trap the clinician in a
  permanent "saved locally" draft while the server was reachable.** The same
  defect as the web client, in the same place: selecting Adult cleared
  `ageValue`/`ageUnit` with `undefined`, which never reaches the server, so the
  stored pediatric age kept refusing the write and the screen reported a
  deterministic rejection as something that would sync later. The clear is now
  an explicit `null`, and the age fields are nullable so it survives validation
  rather than being rejected as a non-number.

  The under-18 rule is unchanged. A genuine thirteen-year-old still cannot be
  recorded as an adult.

- **These refusals no longer claim the patient's age contains identifying
  information.** Any unrecognised blocked-save reason fell through to the
  generic personal-data wording.

### Changed

- Blocked-save copy moved out of the case screen into
  `src/lib/blocked-save-message.ts`, where the two kinds of refusal — personal
  data, and age or mode — sit side by side and the distinction is visible. This
  also took the case screen 32 lines below its size budget, which is tightened
  here rather than left slack.
- The mode-mismatch action names its destination. "Switch mode", beside a
  warning about the mode just chosen, reads as an offer to override it.
- Changing the age unit continues to clear the value rather than converting it.
  An auto-converted clinical age that nobody re-read is not an improvement; the
  field now visibly requires re-entry instead.
- Repinned to `@lospor/core` v9.4.0.

## [9.3.1] - 2026-08-24 - 1.2.0 phone wave

### Added

- Hospital authentication-capability support in native Mobile and the PWA:
  username-only sign-in, administrator-assisted recovery, and
  administrator-created accounts. The Bulgarian/English UI explains the exact
  username syntax and the separate Unicode/Cyrillic display-name allowance.
- Complete Bulgarian/English audit action labels and an exact searchable action
  filter for administrators. Mobile/PWA consumes the API-owned append-only
  catalog rather than duplicating lifecycle codes; malformed definitions are
  ignored and unknown historical actions remain visible as raw codes.
- Administrator TOTP enrollment and sign-in for both native Mobile and the
  exported PWA. The continuation and setup secret stay in memory; malformed or
  expired challenges fail closed; enrollment accepts an authenticator link or
  manual key; and navigation remains blocked until the administrator confirms
  that all ten one-use recovery codes were saved. PWA completion receives only
  the HttpOnly cookie, while native completion validates and stores the bearer
  token in the operating-system secure store.
- Version-matched local help for case entry, saving, offline behavior,
  reminders, account access, and privacy. Core instructions remain available
  without internet access; public documentation is a clearly secondary link.
- An optional deployment-provided HTTPS or `mailto:` support destination and a
  deliberate problem-report flow. The clinician previews a bounded diagnostic
  summary before copying, sharing, or opening the configured contact; patient,
  case, clinical, account, institution, token, and free-text data are excluded
  and nothing is transmitted automatically.
- Bulgarian-first Mobile/PWA localization with a retained English runtime
  fallback, a prominent BG/EN login selector, account-scoped language syncing,
  localized app metadata, and automated Bulgarian/English key-parity checks.
- Appliance-locale discovery for first unauthenticated use. A stored explicit
  login choice wins; an unavailable or invalid appliance response safely falls
  back to Bulgarian.
- Unit, component, and PWA-capable regression coverage for locale precedence,
  account preference compatibility, offline fallback, registration validation,
  authentication failure handling, and medication-guidance presentation.
- A production-JSX translation inventory, Bulgarian render contracts, and
  fail-closed legal-document contract tests. Named scores, calculations, drugs,
  routes, units, abbreviations, and canonical codes are explicit intentional
  tokens rather than false untranslated-copy findings.

### Changed

- Public/serverless Mobile and PWA retain email sign-in, self-registration, and
  email recovery. An explicit Hospital username contract removes registration
  and email-reset navigation, posts `username` without an email fallback, and
  preserves identifier case for the API's case-insensitive match. Missing,
  partial, contradictory, and unknown authentication contracts fail closed;
  only the exact legacy public email-recovery contract receives a compatibility
  default, while its registration setting is preserved.
- Standardized clinician-approved Bulgarian surrounding copy across
  Mobile/PWA case, equipment, pediatric-calculator and timetable surfaces:
  `анамнеза за труден дихателен път`, `дълбочина на ЕТТ при устната комисура`,
  `с маншет`, `поддържаща скорост на инфузия на течности`, `референтен
  интервал` and generic `медикамент`. Controlled drug names, codes and formal
  medical compounds remain unchanged.
- Split oversized Mobile/PWA case, settings, registration, preoperative, and
  intraoperative modules into focused components, typed helpers, and smaller
  test suites without changing runtime behavior; component-size ratchets now
  preserve the reduced boundaries.
- Fail closed on missing, malformed, draft, wrong-mode/wrong-version, or
  otherwise non-production-ready selected clinical baselines. Mobile/PWA now
  re-derives profiles from validated effective rules and preserves
  identity/routes/hidden-state/manual entry while suppressing every prospective
  OptionLibrary dose, rate, volume, concentration, formulation, agent quick
  value, premedication route recalculation, and adult/pediatric fluid fallback;
  mode changes cannot expose the prior mode's ready snapshot. Български: невалиден baseline не
  подава бъдещи изчислени стойности; ръчното документиране и hidden-state се
  запазват.
- Mark the institution section as required in both Bulgarian and English on
  the registration screen before country selection; the existing PWA E2E now
  asserts the marker as well as the absence of the retired optional wording.
- Make the registration screen's sign-in link work from a direct/deep link by
  routing explicitly to Login instead of relying on browser history; a PWA E2E
  prevents the untranslated framework warning from returning.
- Heads of department can now discover the institution-membership request
  queue from Settings without being shown unrelated administrator controls.
  The API remains the authority for the exact department scope; Members and
  research-only users receive no link. The HOD-only page title and explanatory
  copy are localized as a membership task rather than mislabeled as an Admin
  console.
- PWA session creation now declares the exact `pwa` client type and version.
  The API binds this into the signed session so intraoperative event provenance
  is recorded as Mobile without trusting a forgeable request-source header.
- Replaced the profile placeholder with self-service first-name, last-name,
  and professional-title correction backed by the current server profile.
  Governed email and institution fields remain read-only, failed loading has a
  retry state, and successful changes refresh Settings when it regains focus.
- PWA reminder copy now states at the control and in local help that reminders
  are foreground-only and stop when the app or active case screen closes.
- An explicit login-language selection can no longer be overwritten by a late
  appliance-default lookup.
- PWA startup now treats the cookie session as authenticated only when the
  same-origin API returns a valid user identity. A reverse-proxy or development
  fallback that returns app HTML with HTTP 200 therefore fails closed instead
  of opening the clinical shell.
- Legal links in a PWA now stay on its current Web origin, so a Hospital
  appliance displays its own exact Terms and Privacy documents. Native builds
  may set `EXPO_PUBLIC_WEB_BASE`; the public distribution keeps its public-Web
  fallback.
- Split authentication by runtime: PWA Web now uses a same-origin HttpOnly,
  SameSite cookie and never stores a bearer credential in localStorage;
  Android/iOS continue to use the operating-system secure store. Public Vercel
  and Hospital Caddy route `/v1` on the PWA origin. Upgraded PWAs delete the old
  browser token, cookie mutations are covered by the API origin boundary, and
  production PWA responses carry a restrictive CSP/security-header policy.
- PWA sign-out now remains visibly authenticated when server-side cookie
  revocation cannot be confirmed. It warns explicitly before discarding queued
  clinical writes, while native sign-out retains its offline local-token
  revocation behavior.
- Localized the Mobile/PWA authentication, account, settings, case,
  preoperative, intraoperative, postoperative, handover, audit, notification,
  validation, offline, and administrative UI. English remains selectable and
  becomes the fallback for any unexpected missing runtime key.
- Public-demo registration now requires an institution in both Bulgarian and
  English. The incorrect claim that institution selection is optional has been
  removed; Hospital provisioning controls are not exposed in Mobile.
- Terms and privacy navigation carries the selected locale so the hosting
  rollout can serve the authoritative Bulgarian or English document.
- Login requests now carry the visible BG/EN selection and synchronize it to
  `User.preferences.ui.locale` after authentication. Registration binds consent
  to the API's exact active Terms and Privacy version/hash descriptors and is
  disabled when those documents cannot be verified.
- Failed authentication and expired-session paths clear bearer credentials
  conservatively, preserve unrelated clinical drafts on expiry, and present a
  stable localized `CLINICAL_APP_FORBIDDEN` outcome for research-only accounts.
- The Audit logs navigation item is now rendered only for Administrators, in
  line with the API authorization boundary; ordinary clinicians no longer see
  a control that can only end in an access-denied response.
- Clinical AI entry points now follow the API's explicit deployment-capability
  contract. When external AI is disabled or no provider is configured, the
  advisor, laboratory-image reader, and monitor scanner are absent and the
  Bulgarian/English UI directs the clinician to the unchanged manual workflow.
- Mobile/PWA refreshes the Status-backed external-AI capability contract every
  15 seconds and immediately on foreground return. Bulgarian generic AI copy is
  standardized to `ИИ`; the `Mistral AI` provider brand is preserved.
- New Pediatric case selection now follows the exact
  `features.pediatricMode` deployment contract. Missing, malformed, disabled,
  clinically unreviewed, or client-incompatible declarations fail closed with
  Bulgarian/English explanation instead of exposing a selection the server
  will reject. Existing `PEDIATRIC` records keep their Pediatric fields visible
  and explain that Pediatric changes cannot reach the server while disabled.
- Localized the offline reference snapshot date, active-gas quick action,
  action-sheet fallback, keypad controls, sync details, complication counts,
  diagnostic timing detail, and medical disclaimer. Raw server sync errors are
  replaced at the display boundary by stable localized guidance.

### Safety

- Added native and PWA regressions for capability parsing, username syntax,
  case-preserved request bodies, absence of email fallback, public isolation,
  direct registration/recovery routes, Bulgarian/English copy, and malformed
  contract refusal.
- Removed drug-dose ranges, ruleset/source advisory copy, paediatric provenance,
  caps/weight arithmetic, and rule-derived quick-value pills from bolus,
  volatile-agent, infusion, premedication, and paediatric dose surfaces. A
  single editable calculated prefill is retained for the appliance guidance
  policy; manual direct and increment/decrement entry remains available.
- Added boundary tests that inject recommendation-like text and multiple rule
  values into every medication surface and prove that the UI cannot display
  them, while preserving audit provenance in recorded paediatric event data.
- Ruleset-hidden bolus drugs and infusions are now absent from scenarios,
  favourites, and ordinary browse lists but remain findable after an explicit
  typed search. That path opens an empty manual-entry field with no calculated
  value, quick choices, range/source copy, concentration/formulation choices,
  or route-change recalculation; the saved event still carries the exact rule
  and ruleset provenance. Historical events remain readable.
- Added pure option-policy tests, native/PWA component-path tests, event-payload
  provenance tests, Bulgarian/English parity coverage, and a historical-render
  regression for the search-only manual workflow.
- Added fail-closed capability-contract tests so a missing, malformed, or
  unreachable capabilities response cannot enable an external-AI control or a
  new Pediatric case path. Component tests cover disabled, enabled, and existing
  Pediatric-record behavior in Bulgarian and English.

### Documentation

- Added `docs/localization-bg-review.md` with the locale contract, screen
  coverage, safety boundary, external legal-content limits, and the locked
  terminology boundary for standardized medical names, codes, and units.

### Fixed

- HPWA-01: the exported PWA's static server now proxies `/v1/*` to the API
  instead of silently serving the SPA shell for it, so the exported build is
  actually installable and reproducible rather than only working when a
  browser happened to already hold a session.

### Changed

- Repinned to `@lospor/core` v9.3.1: an offline event save is now reported as
  queued rather than failed, matching the fact that it is retained for retry
  and does replay once the connection returns.
- Migrated Vitest config to ESM (`vitest.config.mts`).

## [9.3.0] - 2026-08-20

### Added

- **Handing a case to a colleague, from the phone.** End of a shift, or a
  pre-assessment done days before by someone who will not be in that theatre —
  both happen with a phone in hand. A head of department assigns and the case
  moves at once; anyone else sends a request, and the case stays theirs until it
  is accepted. The confirmation says which of the two just happened, so nobody
  walks away believing they have handed over when they have only offered to.

- **Withdrawing an offer nobody answered**, from the case menu. While a request
  stands the case cannot be offered to anyone else, so without this a case
  handed to a colleague on annual leave was stuck.

### Fixed

- **The assign control never appeared for a head of department.** It was gated on
  a role value of `"HOD"`, which the API has never returned — the role is
  `HEAD_OF_DEPT`, and `"HOD"` is only a display label. The condition was never
  true, so the control was in practice administrator-only. The gate is gone
  entirely now that the server decides what a handover means.

## [9.2.0] - 2026-08-18

### Changed

- **A risk score says how much of it was actually asked.** The preoperative
  summary showed each score as a number, a maximum and a colour band. The
  calculators count an unasked criterion as absent — deliberately, and
  documented — so "RCRI 1/6, low" read identically whether five criteria had
  been answered "no" or never put to the patient at all.

  Each card now says how many of its criteria were answered, and only when some
  were not. The score and the band are unchanged: a partial score is still the
  best available estimate as long as it says what it rests on.

  Only criteria that can be "not asked" are counted. BMI, age and sex are
  derived, and `highRiskSurgery` is binary by design.

- Pins `@lospor/core` 9.2.0, whose case contract can now express that a risk
  criterion was never asked. Twelve fields that were typed `boolean` are
  `boolean | null`, matching what the database has recorded since 9.1.0.

## [9.1.1] - 2026-08-17

### Changed

- Version alignment with the API fix for clinical questions answered "not
  asked" being rejected at the API boundary and dropped. No mobile change was
  needed: the app was sending the right thing, and the API was refusing it.

## [9.1.0] - 2026-08-16

### Added

- A Chart action in the intraop timetable footer opens the web-shaped vitals
  chart and table as a read-only quickview. Mobile renders the timetable in
  columns and web renders it in rows, and there was no way to see the row view
  from a phone during a case without leaving the cockpit. Nothing in the viewer
  can write to the case.

  It carries its own close control. The first version relied on the system back
  gesture, which is neither discoverable nor where a thumb already is.

  The button sits first and compact, so End case stays rightmost where muscle
  memory expects it.

### Changed

- Clinical yes/no questions are asked with three answers instead of a switch:
  yes, no, and not asked.

  A switch cannot say "nobody asked". Off meant either a recorded "no" or an
  untouched field, and both were saved as a documented negative. Fifteen call
  sites across the preop form and the paediatric sections were converted; six
  correctly stay switches.

  Tapping the chosen side again clears it, so a mis-tap is undoable. Only a
  positive finding is coloured, so a recorded "no allergy" does not paint the
  row like an alarm.

- `preop-form-schema` and `valuesFromServerPreop` stop coercing null to false.
  Without that, reopening a saved case and letting it autosave converted every
  unasked question into a documented no.

## [9.0.1] - 2026-08-11

### Fixed

- **The Android build was stamped with the wrong version.** `package.json` moved
  to 9.0.0 in the release but `app.json` did not, and `eas.json` sets
  `appVersionSource` to `local` — so EAS reads `app.json`, and an APK built from
  the 9.0.0 tag would have installed as 8.5.0.

  This is released as 9.0.1 rather than by moving the 9.0.0 tag. The tag was
  already published, and a tag that changes what it points at is worse than one
  that is merely superseded. 9.0.0 remains what it always was; 9.0.1 is the
  first Android build whose stated version matches its contents.

  An APK carries no provenance beyond what is stamped into it. "Which version
  are you running?" has to be answerable from the phone, by a clinician, without
  reference to anything else.

## [9.0.0] - 2026-08-11

### Fixed

- **A child matched by two overlapping paediatric dose bands was given the
  first band's dose.** The phone sorted the applicable profiles and took one,
  while the web app refused — so the same child, on the same ruleset, could be
  suggested a different dose depending on the device. The phone now states the
  conflict and suggests nothing.
- **A stated conflict was then a dead end.** Having correctly refused to invent
  a dose, the sheet also refused the one the clinician typed: the confirm
  button was permanently disabled with no message. A conflict is now stated,
  not enforced — the hand-entered dose is accepted and recorded with no
  clinical rule credited to it, because no rule was used.
- **The infusion sheet offered routes a ruleset had withdrawn**, and selecting
  one produced an empty box with no reason given. It also dropped a drug
  entirely when only its *default* route had been withdrawn, even though the
  drug still had a usable one. Offered routes are now decided before a default
  is chosen.

### Removed

- The second, phone-side timetable editor, about 820 lines that nothing could
  reach. The tab bar can only select a key from `INTRAOP_TAB_KEYS`, that list
  never contained "chart", and its single caller rendered it with
  `showActions={false}`, which disabled seven of its branches anyway. Every
  test written against it was testing code that never shipped. The timetable
  clinicians actually use, `IntraopTimetableTab`, is untouched. The module's
  types stay: eleven files import them, and they re-export
  `@lospor/core/intraop-types` so the phone and the web cannot disagree about
  what a chart is.

### Changed

- `@lospor/core` moved to v9.0.0 and is installed from the published tag rather
  than `file:../lospor-core`, a sibling directory CI never checked out — so
  `npm ci` could not install at all.
- Paediatric ambiguity, the infusion route filter and the option-metadata
  reader now come from core rather than being kept here as a second copy.

### Internal

- `DrugSheet.tsx` reduced 728 -> 658 lines by extraction, with the size budget
  ratcheted down to match rather than raised.
- Tests for `drugBaseProfilesMap` and `drugRouteProfilesMap`, the wrappers the
  dosing sheets read. A wrong shape there does not throw; it shows up as a
  wrong suggested dose, or a route the clinician cannot find.

## [8.5.0] - 2026-08-07

### Fixed

- **Switching intraop tabs took over a second; it now takes tens of
  milliseconds.** Every switch re-rendered all fourteen bottom sheets — drugs,
  infusions, fluids, agents, vitals and the rest — even though every one of them
  was closed. `Modal` draws nothing while hidden, so nothing appeared on screen
  and nothing looked wrong, but each component body still ran: filtering the drug
  catalogue, building scenario lists, computing doses. On-device measurement put
  the closed sheets at **1335–1652 ms per switch** against **5–41 ms** for the
  tab actually being opened. Only the open sheet renders now.

- **The preoperative form got slower the more of it you filled in.** Every
  keystroke re-rendered the form and then `JSON.stringify`-compared all 106
  fields against their previous values — over 200 serialisations per character,
  across an object graph that grew with each diagnosis, medication and lab added.
  All of it existed to choose between two debounce delays, a question that only
  concerns boolean fields. It now compares those with `!==` and serialises
  nothing. A second render per keystroke, from marking the draft "saving" two
  seconds before any save began, is also gone.

- **Autosave no longer announces "Offline" while online.** The network timeout
  had been shortened to 3 s, which a healthy save over mobile data can exceed;
  the abort was read as a network failure and the app reported itself offline
  while saving perfectly well. Back to 8 s, with the circuit breaker below
  ensuring that wait is paid once rather than per save.

- Autosave gives up on an unreachable server quickly instead of retrying at full
  cost: after a failure, saves go straight to the durable queue until a short
  cooldown passes. Nothing is lost — a save is queued before any network attempt.

- Nothing waits on the network indefinitely: `apiFetch` now carries a 20 s
  default timeout. One request without a bound, inside the sync poll, was enough
  to stop background syncing for the rest of a session.

- **Three Android Keystore operations per API call, removed.** Every request read
  the bearer token back out of SecureStore and wrote two diagnostic timestamps
  into it. Those are encrypted operations, on the path of every poll, every
  autosave and every event recorded during a case. The token is cached in memory
  and the timestamps no longer persist. On web these were free `localStorage`
  calls, which is why the PWA never showed the cost.

- The intraop screen no longer re-renders every 10 seconds regardless of change.

### Added

- **Settings → Diagnostics** now breaks a tab switch into named phases — time
  blocked before the render, the render itself, props construction, and each
  subtree measured by React's own profiler — alongside queued edits, server
  reachability and the offline vocabulary version. This is what located the sheet
  rendering after a day of wrong theories, and it stays so the next question
  starts with a measurement.

## [8.4.0] - 2026-08-06

### Added

- **Diagnosis and procedure search work with no connection.** Both pickers were
  network-only and, on failure, returned an empty list — which reads as "there is
  no such diagnosis" rather than "there is no network". Since a case cannot be
  finalised without a diagnosis, a case could be documented in full offline and
  only then found to be unfinishable. The whole ICD-10 vocabulary and procedure
  list now ship with the app (~390 KB compressed) and are loaded lazily on the
  first search that needs them.
- Results that came from the device are labelled as such, and fields with no
  offline copy say so, so an empty list is never mistaken for an answer. Applies
  to diagnoses, procedures and medications, which share one component and all
  failed the same silent way.
- Diagnoses and procedures chosen offline record which vocabulary version
  produced them, so a case coded from a stale copy can be found later.
- **Settings → Diagnostics**: queued edits, whether the server is reachable, the
  vocabulary version on the device, and how long recent intraop tab switches
  took. A performance problem on a phone in another building cannot be profiled
  remotely; this turns an impression into a number.

### Fixed

- Autosave no longer spends the full network timeout discovering it is offline.
  The timeout drops from 8 s to 3 s, and after a failure saves go straight to the
  durable queue until a short cooldown passes — intraop writes are serialised per
  case, so one unreachable save used to hold up everything behind it, and the
  next save paid the cost again. Nothing is lost: a save is queued before any
  network attempt.
- The clinical storage adapter no longer consults SecureStore on every cache miss
  and delete a key on every write, long after the one-time migration drained it.
  Each was an Android Keystore round trip that could only return nothing: 25
  native calls on the first save of a case, 12 of them Keystore.
- The intraop screen no longer re-renders every 10 seconds regardless of change.
  It rebuilt the whole timetable and redrew the screen to display an elapsed time
  that reads in whole minutes — five ticks in six changed nothing visible.

## [8.3.3] - 2026-08-06

### Fixed

- **Dragging a vital slider no longer changes tab.** The intraop tab swipe claims
  any horizontal movement, and React Native grants a termination request by
  default, so a slider handed the gesture over mid-drag — the tab changed while a
  clinician was still setting a value. Both steppers now refuse to hand it over
  once the finger is down.
- **A three-digit blood pressure no longer truncates to `13…`.** Between the two
  44 px buttons a half-width field is about 61 px, and `130 mmHg` needed 88 px.
  Measured at smaller sizes it still did not fit — 69 px at 17 pt, 62 px at 15 pt,
  by which point the number is too small to read at arm's length. The unit is what
  did not fit, so it now sits below the field and the value has room at 19 pt.
  Applies to every vital field, in preoperative assessment and in recovery, so the
  form keeps one rhythm rather than making blood pressure a special case.
- The label row no longer collides with its neighbour at half width: the label
  yields and truncates, and the *unable to obtain* control keeps its size instead
  of being pushed out of its column.

### Changed

- The intraoperative screen builds props for the tab it is showing, not for all
  eleven. Housekeeping rather than a measured speed-up — see below.

### Note on the reported intraoperative lag

Tab switching was profiled against the real API through the PWA. Wall-clock
timing showed 65–341 ms per switch, but a control that re-clicked the *already
active* tab measured 52–96 ms of pure harness overhead, and a V8 CPU profile over
twenty switches found 2,466 ms of 3,434 ms idle with no application function
above 18 ms of self time. The lag is not reproducible in the PWA, and those
numbers described the test harness rather than the app.

The PWA and the native app share JavaScript but not the renderer, so a cost in
native layout or view mounting cannot appear there. This release therefore makes
no claim to have fixed it; that needs measuring on a device.

## [8.3.2] - 2026-08-06

### Added

- Premedication in paediatric mode. The library used to be handed over empty, so
  the screen offered nothing and explained itself with a banner. Every entry is
  now rebuilt from the child's weight and age, drugs without a paediatric rule
  are dropped rather than shown at their adult dose, and withheld drugs appear
  disabled with the reason. The dose carries its own arithmetic —
  `0.5 mg/kg × 14 kg` — and changing route recalculates it.
- Equipment suggestions are translated into Bulgarian. A coverage test walks the
  full input space and fails if `@lospor/core` rewords anything without a
  matching translation, so the two cannot drift apart silently.

### Fixed

- **Preferences no longer follow one clinician into another's account.** The
  device copy lived under a single key that survived sign-out, and any field the
  server did not have fell back to it and was then pushed up — so on a shared
  phone, the previous user's favourite drugs and infusions became the next
  user's, permanently. Snapshots are stamped with the account that wrote them
  and discarded on mismatch, which holds even when the app is killed without a
  clean sign-out. They are also cleared on sign-out and on session expiry;
  unsynced drafts and queued patches are deliberately left alone, because a
  session timing out is not a reason to destroy clinical work.
- Equipment suggestions no longer run off the edge of the card. The value column
  had no flex bound, so it sized to its content and squeezed the label until it
  wrapped into it.
- Preoperative and recovery vitals no longer print their own name twice. The
  field label was being passed as the stepper's placeholder, which renders at
  the same size and weight as a real value and overflowed into the +/− buttons.
- Paediatric drug and infusion menus have their scenario categories back —
  induction, relaxants and the rest. They were being emptied in paediatric mode,
  leaving favourites and browse-all with nothing between them. The adult dose
  presets stay suppressed; the categories are navigation only.

## [8.3.1] - 2026-08-05

Android `versionCode` is 35. Requires `@lospor/core` v8.3.0 and LOSPOR API
v8.3.1.

### Fixed

- Registration no longer tells you to check your email when no email was sent.
  The account exists either way, but without a verification link there is no way
  to sign in — so the screen says so and points at the administrator, instead of
  leaving somebody waiting on a message that is never coming.

## [8.3.0] - 2026-08-05

Android `versionCode` is 34. Requires `@lospor/core` v8.3.0 and LOSPOR API
v8.3.0.

### Added

- **Ask to join a department, and decide one.** Settings files a request rather
  than relabelling itself as though the move had already happened; the admin
  screen gains the departmental queue, which a head of department gets on its
  own.
- **Leave**, beside the institution row. Confirms first — this still changes who
  can see the cases you record from here on — and reports where you landed,
  because the server applies a leave immediately. Hidden when there is nothing
  to leave.

### Fixed

- **A postoperative assessment is never pre-filled.** The form defaulted all
  five Aldrete components to 0 and PONV to false, so opening the recovery screen
  and saving anything else recorded a complete 0/10 for a patient nobody had
  looked at. Zero is not "not yet scored" — it is the worst score on the scale.

### Testing

- A PWA end-to-end suite covering the institution loop end to end, including the
  head of department approving from their queue, and the administration screen's
  scope. Plus the login screen, a wrong password leaving no token behind on a
  shared device, and the sign-in rate limiter — which had never been tested.
- The suite now runs on every pull request, not only in the release gate.

## [8.2.1] - 2026-08-05

Android `versionCode` is 33.

### Fixed

- The paediatric weight wheel opens without lag. It renders every value eagerly
  into a scroll view, and paediatric weight asked for 0.1 kg steps across a
  range that ran to 700 kg — about seven thousand rows built before the field
  could paint. The weight ladder is deliberately non-uniform, because the
  granularity a clinician needs tracks the size of the patient; that rule now
  follows the caller's step rather than one hard-coded value, so a paediatric
  wheel gets tenths below 10 kg where a neonate needs them, half-kilos to 20,
  and whole kilograms above. Roughly 7000 rows become 350. The adult ladder is
  unchanged.
- The paediatric weight ceiling was 700 kg, which no child approaches and which
  the web form does not use — it takes the API's maximum. Mobile now matches.
- Weight values no longer collapse to repeated whole numbers on the wheel; see
  `@lospor/core` v8.2.1.

## [8.2.0] - 2026-08-05

Keeps clinical data off Android backups and out of forms that never measured it.
Android `versionCode` is 32.

Requires `@lospor/core` v8.2.0 and LOSPOR API v8.2.0.

### Fixed

- Clinical data is excluded from Android backups (`allowBackup: false`), so a
  case cannot be carried off the device into a cloud backup. This is a native
  manifest change and takes effect only in a newly built binary.
- Storage failures surface instead of being swallowed, so a save that did not
  persist is not reported as saved.
- New-case and postop screens no longer assume demographics or fabricate
  observations that were not taken.
- Lab rows whose unit was not recognised are no longer pre-ticked.

## [8.0.0] - 2026-08-04

First stable release. Adds pediatric clinical mode and clinical rulesets.
Android `versionCode` is 31.

Requires `@lospor/core` v8.0.0 and LOSPOR API v8.0.0.

### Added

- Pediatric preop sections and pediatric-aware intraop dosing.
- Clinical rules are cached on the device, so dosing still resolves offline.
- Component tests for the dose selector, drug sheet and end-case sheet, plus an
  encoding guard covering `app/` and `src/`.

### Changed

- Fluid entry now runs through the shared core logic rather than its own copy.
- Drug profile editing stays web-only by design: mobile consumes rulesets and
  does not author them.

### Fixed

- Ruleset-hidden fluids are hidden from the picker but kept in the lookup maps,
  so a fluid recorded earlier in the case still resolves.

## [7.3.0] - 2026-07-28

Clinical serialization compatibility release. Android `versionCode` is 30.

- Identifies native and PWA requests as v7.3.0 for the API release that
  serializes clinical writes with finalization and tracks parent revisions.
- Aligns Expo SDK 56 packages with Expo's supported patch versions; Expo Doctor
  now passes all checks.
- No clinical form or offline workflow behavior changed in this client release.

## [7.2.1] - 2026-07-27

Security and CI maintenance release. Android `versionCode` is 29.

- Patched transitive Expo, Metro, React Native, and CSS build dependencies
  reported by `npm audit`.
- Moved GitHub Actions and CI verification to the Node.js 24 toolchain.

## [7.2.0] - 2026-07-27

Research-governance coordination release. Android `versionCode` is 28.
No APK, AAB, deployment, or production configuration change was made locally.

- Mobile and PWA remain compatible with the action-scoped research contracts
  and immutable export metadata introduced in Core and the dedicated API.
- Clinical application behavior is unchanged; this version coordinates the
  ecosystem contract and release metadata for the research hardening release.
## [7.1.0] - 2026-07-27

Clinical display and research-platform release. Android `versionCode` is 27.
No APK or AAB was started for this web-ecosystem release.

- Mobile and PWA clinical forms, timetable sheets, summaries, handover,
  scenarios, complications, laboratories, fluids, drugs, and gas settings now
  use the canonical Core English/Bulgarian display registry.
- Stable clinical codes remain unchanged for persistence, synchronization,
  offline recovery, and compatibility with existing v7 clients.
- Timetable summary segments and gas descriptions use shared semantic metadata
  instead of client-specific raw labels.

## [7.0.1] - 2026-07-25

Reliability release. Android `versionCode` is 26.

- PWA new-case drafts now use IndexedDB and survive offline navigation and
  reloads; native Android/iOS drafts remain in private filesystem storage.
- Browser tests cover offline draft creation, persistence, reconnection, and
  synchronization.
- The coordinated release gate verifies PWA, web, API, PostgreSQL, Core, and
  Android export compatibility before tagging.

## [7.0.0] - 2026-07-25

Dedicated API and offline durability release. Android `versionCode` is 25.

### Changed

- Mobile and PWA call the dedicated versioned API at
  `https://api.lospor.org` instead of depending on the web deployment.
- The V6 web `/api/*` compatibility address remains available for already
  installed older clients during the transition period.

### Fixed

- Clinical autosave queues now use durable app-private files on native and
  local storage on PWA instead of Android's size-limited secret store.
- Existing queued patches, event appends, edits, and deletions migrate from
  the old storage on first access.
- Every intraoperative tap is stored before network debouncing, so leaving the
  form or losing connectivity cannot erase a technique or position change.
- Starting intraoperative documentation writes a durable transition marker.
  Queued intraoperative work routes back to intraoperative even while the
  server still has an older case snapshot.
- Dashboard requests time out instead of remaining on "Loading cases"
  indefinitely and retry automatically after connectivity returns.
- Server-backed preoperative recovery drafts update their original case rather
  than creating a duplicate after reconnecting.

## [6.0.0] - 2026-07-24

### Changed

- Mobile and PWA now read the complete clinical option catalog and offline
  fallback directly from Core; copied JSON and hardcoded drug, infusion,
  fluid, agent, technique-favourite, and handover lists were removed.
- Labs, ASA/risk bands, ICD body systems, preop completion, intraop end-case
  blockers/warnings, postoperative/Aldrete rules, event labels, summaries,
  timing, units, account policy, and search result mapping use Core.
- Option caching, case-lock leases, live polling, and revision/conflict
  decisions use shared Core controllers with native storage and AppState
  adapters.
- Existing cases normalize legacy technique codes while translations,
  styling, animations, haptics, and native controls remain mobile-owned.
- CI rejects reintroduced clinical copies and hardcoded timetable intervals.

### Fixed

- PII-rejected values remain on the device and are shown with a specific reason
  in preop, postop, and intraop save status instead of becoming a generic
  queued/offline failure.
- Reopening a form restores a blocked value over the server copy. The same
  unchanged value is not sent in a loop; editing that field retries it.
- Coded ICD-10 catalogue labels may contain legitimate uppercase Bulgarian
  clinical wording without disabling stronger identifier checks.
- Mobile and web now resolve the gas settings active at each timetable column
  through the same Core helper.
- Starting or ending a case persists the exact instant and case timezone before
  timetable events are sent.
- Reopening uses `startedAt` as the chart anchor in every timezone. Legacy
  wall-clock-only snapshots stay readable without being converted into guessed
  or future event timestamps.
- The shared readiness check now handles database Date/ISO times, overnight
  wall clocks, and the projected `keyEvents.log` shape consistently.

## [5.6.1] - 2026-07-24

Strict lint and shared type hardening. Android `versionCode` is 23.

### Fixed

- Mobile now rejects malformed server timetable rows and queued event edits
  before they enter the intraoperative screen.
- Hook dependencies were corrected so callbacks use the current case,
  language, save function, and translated messages.

### Changed

- Case-detail and intraoperative wire types now come from the shared Core
  package instead of mobile-only copies.
- The intraoperative render surface keeps unchanged tab and sheet props stable,
  reducing avoidable rerenders while callbacks still invoke current logic.
- CI now runs lint with zero warnings and ignores inline suppression comments.
  The existing suppression directives and explicit `any` render-builder types
  were removed.
- App/package version set to `5.6.1`; shared Core dependency targets `v5.6.1`.

## [5.6.0] - 2026-07-23

Autosave Manager implementation. Android `versionCode` is 22.

### Added

- Preop, intraop, and postop now share one durable save manager backed by
  SecureStore. It owns ordering, revision tracking, offline replay, and status.
- Intraoperative event edits and deletions are stored as targeted operations,
  so offline removal cannot resurrect an older full timeline.
- Reopening a case reapplies pending event edits/deletes before rendering.
- Final submission and case finalization wait for queued work and refuse to
  advance while changes remain unsynced.

### Changed

- Removed the obsolete direct preop PATCH, private section snapshot, and
  whole-intraop-log save engines. Live clinical writes can no longer bypass the
  shared manager.
- App/package version set to `5.6.0`; shared Core dependency targets `v5.6.0`.

## [5.5.1] - 2026-07-23

Auto-fill vitals correctness release. No new native modules; Android
`versionCode` stays 21.

### Fixed
- Auto-fill settings now use the same shared semantics as the web app. Turning
  off Auto-fill vitals also clears BP/HR carry-forward and background backfill,
  so hidden stale options cannot create observations later.
- Background backfill can no longer run while the master Auto-fill vitals switch
  is off.
- Intraop screens refresh auto-fill preferences while the app is open, so
  changing settings no longer requires remounting the case screen.
- Multi-column gaps are planned by the shared core helper, matching the web app.

### Changed
- App/package version set to `5.5.1` so the four LOSPOR repos share one release
  line.

## [5.5.0] - 2026-07-23

Version alignment with web, core, and docs. No mobile runtime or native module
changes; Android `versionCode` stays 21.

### Changed
- App/package version set to `5.5.0` so the four LOSPOR repos share one release
  line again.

## [5.4.5] - 2026-07-22

Internal cleanup release — **nothing a user can see changes**. `versionCode`
stays 21.

### Changed
- Dead imports now fail the lint gate instead of passing as a hidden warning.
  This closes the gap that let a feature ship disabled (a hook imported but
  never called). Cleared the resulting backlog of unused imports.
- Removed two features that were fully built but had no way to be triggered, so
  they were never reachable: the emergency crisis shortcuts (one-tap presets for
  hypotension, bradycardia, desaturation and difficult airway) and the
  airway-event detail sheet. Both are slated to return in a later feature update
  with proper triggers; the dead code is removed for now. The airway equipment
  section (the Airway tab) is a separate, working feature and is untouched.

## [5.4.4] - 2026-07-22

Mobile-only patch. `versionCode` stays 21.

### Fixed
- **Automatic vitals carry-forward now actually runs.** The setting to carry
  EtCO₂, temperature and SpO₂ (and optionally BP/HR) forward as the timetable
  advances had no effect — the hook that does the work was imported but never
  called, so toggling the setting did nothing. It is now wired in and respects
  the Settings toggle as before. (It slipped through because an unused import is
  only a lint warning, which the quiet lint run hides.)
- **Carry-forward now copies the *previous* cell, not the first reading of the
  case.** The source vital was taken by array position, which is only the most
  recent reading while the log stays newest-first — after a reload or sync it
  could be the oldest, so the first vitals of the case were carried forward
  instead. It now picks the most recent reading before the column, by time,
  regardless of order. The same fix applies to the values pre-filled when you
  open a vitals cell by hand.

## [5.4.3] - 2026-07-22

Mobile-only patch (web, core and docs stay at 5.4.2). `versionCode` stays 21.

### Fixed
- **The intraoperative input sheets no longer bounce up and down when a field is
  focused.** The shared sheet wrapped its content in a keyboard-avoiding view set
  to adjust by the keyboard's height on Android — but Android already resizes the
  window under the keyboard, so inside a modal the two adjustments fought and the
  sheet oscillated. Android now leaves the native resize to do the work; iOS is
  unchanged. Affects every input sheet — vitals, drug dose, infusion rate, gas.

## [5.4.2] - 2026-07-22

Version alignment. `versionCode` stays 21.

### Fixed
- Whole-number weights are accepted again. The shared weight step is now 0.5 kg,
  so both whole and half kilos are valid — the phone wheel already stepped in
  half-kilos under 20 kg, so this only affected the web app in practice, but the
  definition is shared and now correct for both.

## [5.4.1] - 2026-07-22

Version alignment. No new native modules, so Android `versionCode` stays at 21.

### Fixed

- **Four pickers offered values the record refuses**, shared with the web app:
  systolic pressure started at 1 where the minimum accepted is 40, diastolic at
  1 against 20, heart rate at 1 against 10, and temperature at 0 against 25.
  Reaching the bottom of any of those wheels produced a save the server would
  not store. All picker bounds now match what the record accepts.
- Creating a case no longer risks losing the whole assessment to one
  out-of-range value — the server keeps everything else and names what it
  refused.

## [5.4.0] - 2026-07-21

Version alignment with the web app's start/end time fix. No new native modules,
so Android `versionCode` stays at 21 and existing builds continue to work.

### Fixed

- **The intraoperative chart now starts where the case actually started,
  wherever you are.** Start times were stored as a bare clock reading with no
  record of the timezone, while everything charted against them is a real moment
  in time. Comparing the two put the chart origin out by the local UTC offset —
  three hours here in summer — which is why a case opened on the phone could
  still begin at the wrong time even after the previous release's fix. Times now
  carry their zone, and the correction applies on both devices.
- A case spanning a daylight-saving change now reports its true elapsed
  duration rather than the difference on the clock face.

## [5.3.0] - 2026-07-21

No new native modules, so Android `versionCode` stays at 21 — existing builds
continue to work.

### Fixed

- **The timetable could start at the wrong time when a case was reopened.**
  Starting a case on the web at 08:25 having entered a start time of 08:00, then
  reopening it here, drew the chart from the moment charting began rather than
  the induction time entered. Nobody charts at the moment of induction, so the
  time you enter is now the chart's origin on both devices.
- **Offline cases could be lost once enough of them accumulated.** They were held
  in secure storage, which is meant for small secrets and silently refuses values
  past a size limit. They are now kept as files, which is what they always should
  have been.
- **Sex was pre-selected as male when the record did not specify one.** Reopening
  a case that never had a sex recorded showed "Male" already chosen, and saving
  wrote that guess into the record — where it would count as data. Unrecorded now
  stays visibly unrecorded.
- Live refresh no longer relies on the server-sent event stream, which never
  functioned in production.

### Changed

- The drug and infusion menus now read their eight clinical categories from the
  shared core package instead of a local copy. The menus are unchanged here — the
  web app had drifted to a different one, and this is what stops that recurring.

## [5.2.1] - 2026-07-21

### Fixed
- **Autosave works again.** Entering a height sent the value while it was still being typed; the server rejected anything under 30 cm and refused the *entire* save, so every other field edited at that moment was lost too. The height, weight and age pickers now offer only values the server accepts, and a rejected value no longer takes the rest of the save down with it.
- **Saving no longer erases fields you did not touch.** The app saves only what changed, and the server was treating every unmentioned field as "cleared" — so editing one value could blank others in the same section.
- If a value is still refused, the form now says **"Not saved — value out of range"** and names the field, in preop and postop. Previously the value stayed on screen looking saved.

### Changed
- Login, register and password-reset screens now show the real LOSPOR mark — the anaesthesia machine on its trolley with bellows, matching the app icon — instead of a simplified lamp-and-box drawing, and it is centred on the machine's axis.
- Chart labels in the case summary and timetable viewer are translated in Bulgarian (АН, СЧ, Темп, Инф, Газова смес, Флуиди, Позиция, Лекарства, mmHg/удм).
- Settings → About reads its version from the app configuration, so it can no longer drift out of date.

## [5.2.0] - 2026-07-20

The case summary is aligned with the web summary and the printed protocol (one shared model), and gains an at-a-glance intraoperative timetable visualization plus a zoomable read-only viewer for finished cases. Android `versionCode` 21 — this release adds a native module (`react-native-gesture-handler`), so a new binary is required.

### Added
- **Case summary timetable card**: the case summary now shows a read-only, paper-style intraoperative timetable (SBP/DBP/HR trend, event flags, Agent/Infusion/Gas/Fluid/Position lanes, numbered drug pins matching the printed record's administration log) rendered from the same projected data as the printed record. The live intraop cockpit itself is unchanged.
- **Fully native printing — the phone never opens the web app**: long-press a **finished** case in the list → Print case, or use the print action on the case screen; finishing a case offers printing immediately. The app downloads the server-generated A4 PDF using your login (with a "Generating PDF…" state) and opens Android's native share sheet — view it in your PDF app, save, send, or print. No browser, no print token.
- **Encoding repair**: fixed garbled symbols ("вњ“", "в–ј", "kg/mВІ" …) across the case-detail, preop and postop widgets — checkmarks, chevrons and units (✓ ▾ kg/m²) render correctly again.
- **Read-only timetable viewer for finished cases**: tapping the summary timetable on a finished case now opens a dedicated in-app viewer — the printed record's stacked chart panels (traces, event flags, numbered drug pins, vitals table, lanes) with the numbered drug administration log below, theme-aware and horizontally scrollable. Ongoing cases still open the live intraop cockpit; the card's hint switches to "View timetable ›" when the case is closed.
- **Pinch-to-zoom timetable (semantic zoom)**: pinch or use − / + in the viewer — zoomed in shows the full 5-minute detail, zoomed out re-samples the vitals table to the coarse printed look (q10/q15/q30, badge shows the current interval). Traces, drugs, events and lanes always keep every recorded point; the printed record itself is unchanged.

## [5.1.0] - 2026-07-13

Hardening release addressing an external code review of v5.0.0. Android `versionCode` 20 — the first binary built from the v5.x sync-engine line (JS-only changes since v5.0.0; no native changes).

### Fixed
- **Queued intraop section patches and queued intraop events no longer share a storage key.** Since v4 both wrote to `lospor_pending_intraop_<case>` in SecureStore, so one could silently overwrite — or a flush could destroy — the other when a case had both queued offline. Patches moved to their own namespace; existing queued data is migrated automatically at startup.
- **A queued offline save that hits a conflict now self-heals once on flush** (adopts the server timestamp and retries) instead of replaying the same stale base forever.
- Field-diffing compares values canonically, so nested key order can no longer trigger pointless saves.
- Mojibake repaired in RELEASE_PLAN.md.

### Changed
- Password reset now terminates existing mobile sessions: bearer tokens issued before the reset are rejected by the server within ≤5 minutes (you'll be asked to log in again after resetting your password).

## [5.0.0] - 2026-07-12

Unified save/sync engine. Android `versionCode` 19 (JS-only, no native changes).

### Added
- **Settings → "Unsaved events"**: a recovery screen listing intraop events the server permanently rejected (they were always kept on-device so no clinical data is silently lost — now you can actually see and clear them).

### Changed
- **All save/offline/conflict logic now runs on one shared engine** (`@lospor/core/sync`), used identically by mobile and web. The offline patch queue, pending intraop-event journal, per-case write queue, and 409 self-heal are one tested implementation instead of parallel copies — a fix in one place now reaches both apps. Storage keys and screen behavior are unchanged; queued data on devices survives the upgrade.
- **Preop and postop saves are now field-level.** Autosaves send only the fields that changed since the last confirmed save, so two clinicians editing *different* fields of the same case no longer overwrite each other, and unchanged autosaves skip the network entirely. Manual submit still sends the complete record as the convergence point.
- **Toggle and pill taps in preop save near-instantly** (~300 ms after the tap); typing keeps the 2-second pause so half-typed values are never saved.
- **Smarter retry rhythm.** The background flusher backs off while saves keep failing (5 s → 15 s → 60 s windows) and resets the moment the app returns to the foreground.

### Fixed
- A latent race in the offline queue's index bookkeeping (two flushes running at once could silently lose a queue entry) — index updates are now serialized in the shared engine.
- **Rapid multi-select taps in intraop (positions, monitoring, techniques, complications) no longer fail to sync.** Each tap used to fire its own save carrying the timestamp from tap time; later taps then collided with their own predecessor. Taps now coalesce into one save shortly after the last tap, and every queued save reads the freshest timestamp at the moment it actually executes.
- **Fluid/agent quick-value autofill can no longer be knocked out by a stale offline cache.** Option-library caches from older app builds (before quick values existed for fluids and agents) could shadow the correct data while offline; caches are now version-stamped and stale ones ignored. Selecting a fluid/agent prefilling the first library preset is now covered by component tests.

## [4.1.6] - 2026-07-11

Intraop autosave race fix. Android `versionCode` 18 (JS-only, no native changes).

### Fixed
- **Overlapping intraop autosaves no longer race or clobber each other.** Every event write for a case now goes through a per-case single-flight queue, so saves that previously fired concurrently — rapid vitals/drug/event entry, or a live refresh landing mid-save — run one at a time instead of colliding and overwriting each other.
- **A stale-timestamp conflict on the full-log save now self-heals.** The full intraop-log save (`PUT /api/cases/[id]/events`) retries once on a `409` using the server's returned `updatedAt`, instead of leaving the save stuck in a failed state that needed a manual "Sync retry".

## [4.1.5] - 2026-07-05

Android `versionCode` 17.

### Fixed
- Replaced the corrupted preop section-overview floating button text with a real app icon, fixing the mojibake shown in mobile and Expo PWA builds.
- Normalized the Expo web manifest description so PWA install metadata avoids fragile glyph encoding.

## [4.1.4] - 2026-07-05

Intraop bug fixes (regressions surfaced after the shared-core refactor). Android `versionCode` 16 (JS-only, no native changes).

### Fixed
- **Airway devices with sub-panels (LMA / oral & nasal ETT / DLT / endobronchial) can be re-edited again.** Reopening a confirmed device to edit it left the panel unable to auto-collapse (a "was complete on open" flag that was never reset). Reopening an already-added device now clears its sub-fields so it opens deselected and re-picks from scratch, identical to first-time entry — and collapses again on completion.
- **Changing an infusion's rate now splits the bar at the column you're editing, not the whole case.** The manage/rate sheet had lost the tapped-column context in the shared-core refactor, so the rate change was stamped at wall-clock "now" instead of the column being edited. The rate change now anchors to the tapped column (v3.5.0 behavior restored); e.g. starting Propofol 4 mg/kg/hr at 12:00 and changing to 6 at 13:00 now correctly shows 4 from 12:00–13:00 and 6 from 13:00 on.
- **Adding vitals no longer fails and requires a manual "Sync retry".** On a case that had been touched on the web app, the first event save does a full-log migration PUT with a conflict header; if the client's base timestamp was stale it 409'd and stuck in "failed". The single-event save path now self-heals a 409 once with the server's timestamp (mirroring the whole-log sync path), so the first vitals of such a case save automatically.

### Changed
- **Adding or ending a fluid no longer fires a second, redundant save.** Every fluid change used to also recompute the fluid totals and PATCH them separately — an extra request that always lost a conflict race and retried (three round-trips per fluid change, and the "multiple autosave rolls" in the sync badge). The server now derives fluid totals from the fluid events themselves, so the app just records the fluid event and the totals follow — one save per fluid action.

## [4.1.3] - 2026-07-05

Version alignment across all four LOSPOR repos (core, app, mobile, docs) — no functional changes beyond v4.1.2. Android `versionCode` 16 (no native changes).

## [4.1.2] - 2026-07-05

Sync-race and correctness fixes in the intraop timetable, following a live incident where the backend's database connection pool was exhausted (see lospor-app v4.1.2) and made these worse. Android `versionCode` 16 (no native changes this round, JS-only fixes).

### Fixed
- **Stopping an infusion/agent/fluid, and changing rate, no longer feel stuck behind unrelated network activity.** v4.1.1 fixed a lost-update race in the local offline pending-events cache by routing it through the same single-flight queue used for network saves — but that queue is a strict FIFO, so every local bookkeeping step then had to wait behind whatever network call was currently in flight (worse under the connection-pool exhaustion above). Local storage now has its own dedicated queue, decoupled from network latency.
- **Ending a case with multiple active infusions/agents/fluids is faster.** The end-case confirmation stopped each active item one full round-trip at a time; they now stop concurrently.
- **Changing a volatile agent's percentage no longer truncates its timeline bar.** There's no dedicated "agent rate change" event (unlike infusions, which have one) — adjusting percent on an already-running agent re-fires a plain start event, and the timetable projection was treating that as a full restart, cutting the bar's visible history back to the adjustment point. It now recognizes a same-agent restart and keeps the original start column.
- **Adding vitals now closes the entry sheet immediately**, matching how adding a drug, infusion, or fluid already worked — previously it waited for the full network save to finish before dismissing, making vitals entry feel uniquely slow.
- CI (`npm ci`) lockfile version drift fixed (see lospor-app v4.1.2 for the root cause — regenerated to prevent the same class of issue here, even though this repo's own CI hadn't hit it yet).

## [4.1.1] - 2026-07-05

Bug-fix follow-up to v4.1.0. Android `versionCode` 16 (no native changes this round, JS-only fixes).

### Fixed
- **Airway device / vascular access / premedication selections no longer flicker and revert.** The initial case-load GET could clobber a just-made selection with the pre-edit server snapshot before an in-flight autosave committed; the existing in-flight-save guard (already protecting techniques/positions/monitoring) was never extended to these fields.
- **Rapid drug/event entry in the intraop timetable no longer silently drops items.** The local offline pending-events cache did an unguarded read-modify-write on every add/remove; tapping 2-3 items within ~1-2 seconds could race and lose one from the offline safety net. Now serialized through the same single-flight queue already used for network saves.
- **Preop data (age, height, weight, diagnosis, comorbidities, etc.) no longer silently lost on close/reopen.** Two causes: the debounced autosave was cancelled (not flushed) on navigating away within its 2s window, and reopening a case could race a still-unflushed queued offline patch, showing stale server data in the meantime. Autosave now flushes on unmount, and reopening a case first attempts to flush any queued patch before fetching.
- **Account deletion wording no longer overpromises (Bulgarian).** The Bulgarian confirmation text claimed the action "permanently deletes your profile and all related data" — stronger than what actually happens (disable + token revoke, deletion/anonymisation per retention policy). Wording now matches the accurate English text.
- Residual encoding corruption (mojibake) cleaned up in 10 files — bullets, arrows, middle dots, ellipses, and a garbled "SpO₂"/"EtCO₂" in a test file; earlier fixes this release cycle were incomplete, not a full sweep.

## [4.1.0] - 2026-07-05

Full Bulgarian localization pass and shared clinical-data consolidation. Android `versionCode` 16.

### Added
- **Deep Bulgarian translation coverage** across the intraop screen (vitals, airway, vascular access, timing, drug/infusion pickers, timetable row/footer/undo bar, monitor header), preop, case-detail cards, dashboard, settings, and admin/audit-logs.
- Base and clinical UI strings extracted into `src/i18n/strings.ts` and `src/i18n/clinical-strings.ts`, with an automated English/Bulgarian key-parity test so the two languages can no longer silently drift apart.
- Ventilation-mode lists, the complications picker's category list, and case-status label text now come from `@lospor/core` instead of hand-duplicated local copies, shared with the web app.

### Fixed
- Repaired broken characters (UTF-8/cp1251 mojibake) found in postop handover items and several case-detail card files while translating them.
- **Registration now sends a normalized email** (trimmed + lowercased), matching the login and forgot-password screens; the API helpers normalize defensively as well. The server (lospor-app 4.1.0) normalizes all auth emails authoritatively.
- Repaired broken characters (UTF-8/cp1251 mojibake) in `docs/play-store-data-safety.md` and `RELEASE_PLAN.md`.

## [4.0.0] - 2026-07-03

Quality/stability milestone. The intraop screen was rebuilt internally (same UX, far more maintainable and faster), account email flows arrived, and the mobile test suite grew from 95 to 228 tests.

### Added
- **Forgot password** screen; register/login now use shared auth API helpers (`registerAccount`, `requestPasswordReset`, `confirmPasswordReset`).
- **Single-flight event save queue**: event POSTs, whole-log syncs, retries, and live-refresh reloads are serialized so fast sequences like "start infusion → immediately Undo" no longer produce transient "Sync error" badges. Full-log sync also retries once with the server timestamp after a 409 (e.g. when a fluid-total autosave races an undo/delete).
- **Timetable performance pass**: per-column row data memoized, `React.memo` rows (the moving now-marker only invalidates the current row), batched running-item projection, tuned FlatList batching, press feedback restored via `FeedbackPressable`.
- **In-app medical disclaimer** and crypto-backed event IDs.
- **Shared `@lospor/core` package** for dosing, scores, unit conversion, ranges, equipment suggestions, option-library mappers, and timetable math — one source of truth with the web app.
- Offline hardening: cached empty option-library categories fall back to the bundled library instead of blanking clinical menus.

### Changed
- **Registration success screen** now says to verify your email — admin approval no longer gates login (see web 4.0.0 notes).
- **Intraop route refactor**: `cases/intraop/[id].tsx` went from 4,073 to ~650 lines. Logic moved to ~40 unit-tested `src/lib` modules (projection, running items, event edit/actions, lifecycle, monitoring defaults, premedication, airway, timing, pending-event queue…) and the UI to ~25 focused components (tab hosts, sheet hosts, timetable rows, monitor header…). Behaviour-preserving; verified on device.
- **Preop route refactor**: `cases/new.tsx` from 2,220 to ~1,180 lines (schema, section overview, server value/create/patch mappers, ASA suggestion, validation navigation, form widgets extracted). Preop autosave now serializes with in-flight saves; age accepts up to 149; airway wheel values (mouth opening ≤10 cm, thyromental ≤15 cm) no longer fail validation.
- Case detail and postop screens split into card/section components.

> Note: versions 3.4.x–3.5.0 shipped as combined web+mobile releases; their detailed notes live in the web app changelog.

## [3.3.0] - 2026-06-27

### Fixed
- Allergy details on the case summary now displays drug names (e.g. "Analgin") instead of raw JSON (`[{"label":"Analgin",...}]`). Parsing matches the existing behaviour for current medications.

### UX
- Case detail action area redesigned from a scrollable horizontal pill row into a structured review bar. The bar shows the case status, inline edit shortcuts (Preop / Intraop / Postop), a prominent Finalise Now button for non-COMPLETE cases, Print PDF, Unfinalize (when COMPLETE), and Delete. All previous actions are preserved.
- Print PDF now uses a dedicated `handlePrint` function (print token + browser open) extracted from the old inline handler, making it callable independently of finalization state.

## [3.2.2] - 2026-06-27

### Fixed
- Drug dose stepper now shows decimal digits for drugs with fractional step sizes (e.g. Atropine 0.5 mg steps now display "0.5", "1", "1.5" instead of "1", "2"). `DoseSelector` now auto-derives display precision from the step value when the caller doesn't supply one explicitly.
- Selecting a drug from the drug sheet no longer auto-fills the first quick-dose pill. Dose field starts empty so the anesthesiologist can deliberately choose from the quick pills or use the stepper before confirming.
- End case modal now shows the finalise button even when there are no active running items (no agent, fluid, infusion, or gas). The previous `&&` guard kept the button hidden whenever the item list was empty, making it impossible to end the case in a clean session.

## [3.2.1] - 2026-06-27

### Fixed
- Server-side relational-sync now uses sequential writes instead of `$transaction([...])`, eliminating P2028 errors that appeared in Vercel logs after every case save (background mirror only; case data was always saved correctly). No client change.

## [3.2.0] - 2026-06-27

### Changed
- Finalise action now calls `POST /api/cases/:id/finalize` instead of `PATCH` with `{ status: "COMPLETE" }`. The new endpoint validates preop/intraop/postop completeness before committing.
- Case creation now sends `X-Idempotency-Key: <localDraftId>` on the POST request so offline drafts that lose their response are not duplicated on retry.

### Fixed
- Drug allergy autosave from PWA was rejected by the server PII filter when a drug name contained two capitalised words (e.g. "Morphine Sulfate"). Fixed server-side; no client change required.
- Intraoperative event and case autosave returned 500 errors under load due to a Prisma transaction timeout (P2028). Fixed server-side by replacing the interactive transaction with sequential writes.

## [3.1.0-hotfix] - 2026-06-27

### Fixed
- PWA login was blocked with 403 after the v3.1.0 CSRF hardening incorrectly applied the origin check to `/api/auth/token`. Fixed server-side; no client change required.

## [3.1.0] - 2026-06-25

### Security and privacy hardening
- Version metadata aligned to `3.1.0`.
- Failed login now uses a generic message instead of probing the server for pending-account state.
- Logout clears local clinical drafts, queued case patches, and queued intraoperative events before removing the token.
- PWA storage notes now state that browser `localStorage` is weaker than native secure storage.
- Account deletion copy now matches the implemented soft-delete/access-disable behavior instead of promising automatic hard deletion.

### Intraoperative cockpit polish
- Bolus drug and infusion pickers now open through scenario-based 2-column cockpit menus instead of exposing raw catalogue groups first.
- Synced user favourites for bolus drugs and infusions can be managed from Settings and appear as the first picker action.
- Browse-all remains available with search and canonical library grouping/listing.
- Route-specific dose profiles are respected on mobile/PWA: IV lidocaine stays a dose entry, while local/PD/IT/peripheral block routes show concentration/volume controls.
- Starting a bolus drug as an infusion now preloads the same canonical quick-rate default as selecting that infusion directly.

## [3.0.0] - 2026-06-25

### Summary
- Promotes the accumulated mobile work to **v3.0.0** and aligns with the web/API v3.0 canonical data contract.
- App metadata now uses Expo `version: 3.0.0`; Android `versionCode` is `10`; package metadata is `3.0.0`.

### Added - Mobile/web parity
- Mobile now maps payloads to canonical web/API field names before saving, instead of behaving like an independent schema.
- Case detail actions now cover the web-parity surfaces: printable protocol, share summary, audit logs, admin console, handover, postop, AI advisor, and intraop timetable.
- Dashboard scopes and statistics now match the web defaults and filter behavior.
- Live refresh and queued-save states make web-side changes visible on mobile and mobile-side changes visible on web.

### Added - Offline-safe shared libraries
- Intraop option lists now come from the shared web `OptionLibrary` endpoint: positions, techniques, airway management, ventilation, monitoring, premedication, bolus drugs, infusions, inhalational agents, fluids, clinical events, handover items, numeric ranges, and postop/preop pickers.
- First-install/offline fallback uses a bundled option-library snapshot; cached/bundled data is visible through an offline-library banner and refreshes automatically when the live API is reachable.
- EAS and PWA export can fetch the fallback snapshot from the protected web endpoint before build.

### Changed - Preop UX and canonical data
- Preop entry was rebuilt into a section-based mobile form with universal app header, sticky section rail, side scroll rail, inline autocomplete, and context-specific clinical number entry.
- Diagnosis and comorbidity search use the shared Bulgarian/English ICD-10 API and store code-first tags with both labels.
- Procedure search uses the shared API and displays the web/API `group` as the primary label.
- AI lab scan uses the same canonical lab catalogue, canonical units, LOINC mappings, and normal ranges as web.
- Medication allergy saves as `Medication.kind = ALLERGY`; deselecting the allergy boolean clears the associated text/row state.
- Difficult-airway notes, team notes, physical exam report, and event complication notes are limited to 500 characters and cleared when disabled.

### Changed - Intraop timetable
- Drug, infusion, fluid, agent, event, vitals, glucose, and gas entries use the shared canonical library metadata and event API.
- Fresh gas flow has its own entry path and timeline lane; FiO2 is clamped to 21-100%, O2-only is represented as FiO2 100%, and Air/N2O fractions are calculated and persisted.
- Running infusion, fluid, agent, and gas lanes extend after reopening a live case instead of freezing at last save.
- General inhalational anaesthesia auto-selects SpO2, NBP, ECG, temperature, and EtCO2 monitoring.
- Serum/peripheral glucose is available as a timed intraop vital with canonical `mmol/L` and LOINC `2345-7` on the backend.

### Reliability and tooling
- Offline case-section saves queue and flush safely; intraop events retain idempotent queued replay behavior.
- Added baseline ESLint, TypeScript typecheck, and Vitest test suites for mobile logic/components.
- Cleared current lint errors/warnings targeted during the v3.0 pass.

---
All notable changes to the Expo mobile companion app are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [2.3.0] — 2026-06-20

### Changed
- Version aligned to **2.3.0** (Android `versionCode` 9).
- Intraop option lists (positions, technique tree, airway management/instruments, monitoring, premedication drugs, intraop drugs, infusions, inhalational agents, fluids, clinical events) now come from the shared `OptionLibrary` API instead of being hardcoded separately in `IntraopTimetable.tsx` and the intraop case screen — this fixes a real drift where those two mobile surfaces had different drug/infusion/fluid lists from each other, and where mobile's technique codes didn't match web's for the same techniques.
- Monitoring now uses a genuine `respiratory` group (capnography, temperature) shared with web, instead of a mobile-only distinction the web app didn't have.
- Mobile's airway instrument list grew from 6 to 8 options (now matches web's full set automatically, since both read the same library).
- `offline-case-patches.ts`: 401 handling during a flush is now explicit and documented (patches were already correctly preserved on auth expiry, just not clearly so); idempotency keys were evaluated but intentionally not added here — unlike the events queue, a case-section PATCH naturally converges to the same result on retry, so a dedup key isn't needed the same way.

### Added — Offline-safe option library
- The app now falls back to a snapshot of the option library bundled into the app itself if a device has never successfully synced and has no SecureStore cache either (first install + no connectivity) — previously this showed silently empty pickers with no fallback at all.
- A visible banner appears in the app header whenever any picker is running on cached or bundled (non-live) data, so a clinician never silently trusts a list without knowing it might be stale; a background retry every 30s swaps in live data the moment connectivity returns, no restart needed.
- The bundled snapshot (`src/data/option-library-fallback.json`) is now fetched automatically from `lospor-app`'s shared-secret-protected snapshot endpoint via the `eas-build-pre-install` lifecycle hook (`scripts/fetch-fallback-snapshot.mjs`) before every EAS build and before `npm run export:web` — requires `EXPO_PUBLIC_API_BASE` and `OPTION_LIBRARY_SNAPSHOT_SECRET` set as EAS secrets (see `lospor-app/docs/post-migration-seeds.md`); without them, the hook logs a warning and keeps whatever snapshot is already committed, rather than failing the build.

### Changed — Code quality
- `IntraopTimetable.tsx` and the intraop case screen no longer populate option-library data by mutating module-level arrays inside `useMemo`. Every category (drugs, infusions, fluids, agents, clinical events, positions, monitoring, technique tree, airway, premedication) is now a plain `useMemo`-derived value scoped to the component itself, removing the only place in this codebase doing side effects inside `useMemo`. Two dead helper functions (`findTechNode`, and web's equivalent `labelFor`) were found and removed along the way.

### Fixed
- A case closed mid-infusion (or mid-fluid, mid-agent) and reopened later now shows the running bar correctly extended to the current time, instead of frozen wherever it was at the last save — the same backend fix web got, since both apps load a case through the same endpoint.
- `package-lock.json` was still pinned at `2.1.1` despite `package.json` reading `2.3.0`.

## [2.1.1] — 2026-06-19

### Changed
- Version aligned to **2.1.1** (Android `versionCode` 8).
- Bulgarian ICD-10 diagnosis and comorbidity search now uses the shared language-aware API path and stores code-first tags with English/Bulgarian label snapshots.
- Added a Settings control to clear local clinical cache: offline drafts, queued preop/postop saves, pending intraoperative event queues, and dropped-event recovery logs.
- Settings/About now reports the current 2.1.1 release line.
- Privacy posture aligned with the web app: local offline data is explicit and user-clearable.

## [1.2.0] - 2026-06-18

### Changed
- Version aligned to **1.2.0** (Android `versionCode` 5). The v1.2 work — storing
  clinical data as queryable database rows — is entirely server-side; the app sends
  the same data and behaves identically, so there is no functional change here.

---

## [1.1.1] - 2026-06-17

### Fixed
- **Offline intraoperative events are no longer lost on a transient sign-in expiry.** A `401` while replaying queued events now keeps them for retry after you sign in again, instead of discarding them. Events the server permanently rejects (invalid, finalised, or deleted case) are recorded for visibility rather than silently dropped.
- **Unfinalize ("undo finalise") now works** — the button called the wrong HTTP method (`PATCH`) for the server, which only accepts `POST`. It now uses `POST`.

### Changed
- Android `versionCode` bumped to 4.

---

## [1.1.0] - 2026-06-15

### Added
- **Case reminders (notifications)** — opt-in reminders during an active case. When enabled, you get a "vitals due" reminder every few minutes that resets whenever you chart a set of vitals. Settings → Notifications has a toggle, an interval picker (3/5/10/15 min), a live permission-status line, and a "Send test notification" button. Native uses on-device scheduled notifications (fire even when backgrounded); the PWA uses browser notifications over HTTPS.

### Changed
- **Offline intraoperative events** now replay automatically when the connection returns (idempotency-keyed, so nothing is duplicated or lost), not only while the case screen is open.
- **Sign out** now revokes the session on the server, so a token can't be reused after logout.
- Offline "saved/discarded" sync counts are reported accurately.

### Fixed
- Infusion rate changes now show the correct rate for each time slot on the running-infusion pill (previously it kept showing the starting rate).

---

## [1.0.0-hotfix2] - 2026-06-12

### Changed
- Aligned the PWA/native registration flow with the web app by adding country selection, country-aware institution handling, password confirmation, and the full production password policy.
- Standardized registration consent on the backend-compatible `acceptedTerms` field.

### Fixed
- PWA/native account creation no longer fails with `Invalid input: expected boolean, received undefined` after accepting the Terms of Use and Privacy Policy.
- Anchored development screenshot ignore patterns to the repository root so EAS Build includes the adaptive Android icon assets during prebuild.

---

## [1.0.1] — 2026-06-09

### Added
- Swipe navigation across intraoperative sections with automatic active-tab centring.
- Persisted five-minute automatic vital events, including optional BP/HR carry-forward and background gap filling.
- FGF 0-100 L/min and FiO2 0-100% controls using the shared slider/stepper/custom-keypad input.
- O2 plus mutually exclusive Air/N2O carrier-gas selection.
- Stop or Continue postop decisions for every running volatile agent, infusion, and fluid at case end.
- Recovery SBP, DBP, HR, SpO2, and temperature controls with preop-style random initial values.

### Changed
- Technique pills now include category context.
- Ventilation mode families provide immediate feedback and switch cleanly between assisted and controlled modes.
- Mobile case summaries display current gas settings and recovery vitals.

### Removed
- Time in PACU from the postoperative workflow.

### Fixed
- Automatic vitals now reach the shared event log and web app instead of disappearing during timetable reconstruction.
- Rapid VCV/PCV and Assisted/Controlled selection no longer relies on stale rendered state.

---

## [1.0.0] — 2026-05-26

### Added

#### Authentication
- Login screen with email + password; JWT stored in `expo-secure-store`
- Automatic Bearer token injection on all API requests via `apiFetch()`
- Auth expiry detection: token refresh or sign-out prompt on 401 responses
- Secure device ID generation (stored in SecureStore with `mob-` prefix) for case presence locking

#### Dashboard
- Dashboard now defaults to **All cases**, newest first, matching the web app and showing the full accessible history
- Clinical toolbar with dashboard, new case, and settings actions
- Clickable stat cards and visible horizontal scope rail for All, Today, Month, Active, Drafts, Awaiting Postop, Complete, and Handovers
- Floating **New case** action is labelled so it is no longer an ambiguous plus-only button
- Case list with status badges (Draft / In Progress / Complete) and last-updated timestamp
- Floating action button → New case
- Pull-to-refresh

#### New Case — Preoperative Form
- Preop section dashboard summary for Patient, Case, Meds & Safety, Airway, Vitals, Risk, and Labs completion; tapping a section opens a focused editor instead of the old endless scroll
- Shared clinical number input for age, height, weight, mouth opening, thyromental distance, and other numeric clinical fields
- Decimal parsing accepts comma and dot input without saving `NaN`
- Camera/gallery AI lab scan using the web Mistral extraction endpoint, with review-before-import
- Drug/medication search results use stable keys even when duplicate labels are returned
- Form validation now reports missing fields instead of jumping back to the top on submit
- Demographics: age, sex, height, weight, blood type, Rh factor
- Live BMI, IBW (Devine formula), and ABW badges displayed alongside the weight field
- ICD-10 diagnosis and procedure tagging with search
- Comorbidities search and tag
- Allergies (allergen search + latex flag)
- Current medications search and tag
- Family anaesthesia problems flag with free-text notes
- Dental flags: prosthetics, loose teeth
- Airway feature flags: retrognathia, prominent incisors, facial hair
- Habits: smoking, substance abuse
- RCRI checkbox panel (5 factors + high-risk surgery) with live score and risk label (Very low / Low / Moderate / High)
- APFEL checkbox panel with live score and risk label (Low / Moderate / High)
- STOP-BANG checkbox panel with live score and risk label (Low / Intermediate / High)
- Airway assessment: Mallampati (I–IV with description hints), mouth opening, thyromental distance, neck mobility, Upper Lip Bite Test (with ULBT hints), Cormack-Lehane grade (with description hints), difficult airway history and notes
- **Unable to Obtain** toggle for the entire airway block — collapses all airway fields
- Vitals: BP systolic/diastolic, heart rate, SpO₂, temperature, respiratory rate
- **Unable to Obtain** toggle for the entire vitals block — collapses all vitals fields
- Lab results with searchable panel and value entry
- ASA classification (I–VI) with emergency flag
- Form validation scrolls to the top and highlights the first failing field on submit

#### Case Detail (Summary)
- Full clinical detail for all three sections (preop, intraop, postop)
- Creation date and case code in header
- Airway risk flags computed from boolean fields (difficult airway history, Mallampati III–IV, CL grade III–IV, retrognathia, prominent incisors, facial hair, ULBT Class III)
- Dedicated intraop complications section
- Action buttons: Edit preop, Edit intraop, Edit postop, Share summary, Printable protocol, AI advisor, Handover, Finalise, Delete case
- Audit log navigation shortcut

#### Edit Case (Preop)
- Pre-fills all fields from the API response
- PATCH on save with conflict detection (updatedAt header)
- Presence lock: entering the form acquires the lock; watching mode disables the save button

#### Intraop Screen
- Premedication entry: evening and morning fields with quick-select chip rows (10 common premeds each)
- Complications picker: 6 complication categories (Airway, Cardiovascular, Respiratory, Neurological, Metabolic/Other, Regional) with multi-select items per group and free-text addition; saved via PATCH
- Presence lock: form acquires lock on mount; watching mode shows amber overlay with "Take over" button; all action bar buttons exit early when watching

#### Postop Screen
- Grouped handover checklist: 8 groups (Airway, Breathing, Circulation, Neurology, Pain, Fluids, Safety & Environment, Handover Communication) with 31 checklist items total
- Collapsible accordion per group; all groups start expanded
- Checked/total counter per group header; green border when all items in group are checked
- Presence lock: watching mode disables the save button

#### Case Presence Lock (all edit screens)
- Device ID stored in SecureStore (`mob-<uuid>` prefix)
- Lock acquired on screen mount, refreshed by 15-second heartbeat, released on screen unmount
- `AppState` listener: heartbeat paused when app moves to background, lock reacquired when app returns to foreground
- `WatchingOverlay` component: amber banner with "Take over" button, rendered above all content
- Fail-open: network errors never block editing

#### Admin Screen
- Pending registration approvals (approve / reject)
- Head of Department requests
- User role management

#### Audit Log Screen
- Paginated audit event list
- Action-type filter

#### Settings
- Sign out
- Language preference (English / Bulgarian)
- Theme preference (Light / Dark / System)

#### Infrastructure
- Offline patch queue: failed saves are queued locally and flushed when connectivity is restored (`src/lib/offline-case-patches.ts`)
- Queued-save flusher on app resume (`src/lib/use-queued-save-flusher.ts`)
- Live case refresh: polling / SSE fallback so the mobile app reflects web-side changes in near-real time (`src/lib/use-live-refresh.ts`, `src/lib/use-case-live-updates.ts`)
- Shared colour palette in `src/theme/colors.ts` — all general screens use this; intraop retains a specialised dark clinical palette
- Language and theme preference context provider (`src/lib/preferences-context.tsx`)

### Fixed
- `Haptics.notificationAsync` crash on Android (dev builds without full native linking) — error silently ignored, save completes normally
- Scroll-to-top on validation failure in the preop form
