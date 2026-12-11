export type PediatricPreopLabels = {
  mode: string
  adult: string
  pediatric: string
  pediatricUnavailableNew: string
  pediatricUnavailableDraft: string
  pediatricUnavailableExisting: string
  pediatricClientUpdateRequired: string
  preciseAge: string
  ageUnit: string
  days: string
  months: string
  years: string
  daysShort: string
  monthsShort: string
  yearsShort: string
  switchRequired: string
  adultRequired: string
  switchMode: string
  switchToPediatric: string
  switchToAdult: string
  softReference: string
  povoc: string
  povocSurgery: string
  povocStrabismus: string
  povocHistory: string
  povocAgeFactor: string
  coldsApplicable: string
  coldsScore: string
  currentSymptoms: string
  onset: string
  lungDisease: string
  airwayDevice: string
  surgery: string
  select: string
  none: string
  mild: string
  moderateSevere: string
  moreThan4Weeks: string
  twoTo4Weeks: string
  lessThan2Weeks: string
  maskOrNone: string
  supraglottic: string
  trachealTube: string
  nonAirway: string
  minorAirway: string
  majorAirway: string
  npoTitle: string
  npoHint: string
  npoUsePolicy: string
  npoHoursBefore: string
  npoSet: string
  npoClear: string
  npoBelowMinimum: string
  npoStopBy: string
  npoPreviousDay: string
  npoUseAdult: string
  npoUseHospital: string
  npoBelowMinimumAdult: string
  npoBelowMinimumHospital: string
  npoHospitalPolicy: string
  npoHintAdult: string
  emergencyHint: string
  lastIntake: string
  intakeUnknown: string
  intakeUnknownHint: string
  fastedFrom: string
  nextDay: string
  risksTitle: string
  risksNone: string
  risksFromRecord: string
  fullStomach: string
  because: string
  wardPreview: string
  notFastedAtStart: string
  intakeUnknownLine: string
  clearFluids: string
  breastMilk: string
  formula: string
  solids: string
  bsa: string
  maintenanceFluid: string
  resuscitation: string
  ruleset: string
  /** The intraop reference; {placeholders} are filled where it is drawn. */
  intraopReference: string
  maintenanceDaily: string
  maintenanceRange: string
  shockLine: string
  adrenalineLine: string
  amiodaroneLine: string
  referenceSources: string
  yes: string
  no: string
}

export const PEDIATRIC_PREOP_LABELS: Record<"en" | "bg", PediatricPreopLabels> = {
  en: {
    mode: "Clinical mode",
    adult: "Adult",
    pediatric: "Pediatric",
    pediatricUnavailableNew: "Pediatric mode is not currently available for this installation. It cannot be selected for a new case.",
    pediatricUnavailableDraft: "Pediatric mode became unavailable before this case was created. The entered Pediatric information remains visible, but it cannot be sent to the server. Switch to Adult or ask the installation administrator to enable Pediatric mode.",
    pediatricUnavailableExisting: "This existing case remains visible in Pediatric mode. Pediatric changes cannot be sent to the server while Pediatric availability is disabled or cannot be confirmed.",
    pediatricClientUpdateRequired: "This Mobile/PWA version cannot start a Pediatric case. Update the app, then try again.",
    preciseAge: "Precise age",
    ageUnit: "Age unit",
    days: "Days",
    months: "Months",
    years: "Years",
    daysShort: "d",
    monthsShort: "mo",
    yearsShort: "y",
    switchRequired: "This age requires pediatric mode.",
    adultRequired: "Pediatric mode is limited to patients under 18.",
    switchMode: "Switch mode",
    switchToPediatric: "Switch to pediatric mode",
    switchToAdult: "Switch to adult mode",
    softReference: "Age-based reference, not a hard limit",
    povoc: "POVOC",
    povocSurgery: "Expected surgery duration at least 30 minutes",
    povocStrabismus: "Strabismus surgery",
    povocHistory: "Patient or family history of postoperative vomiting",
    povocAgeFactor: "Age at least 3 years",
    coldsApplicable: "Current or recent upper respiratory infection",
    coldsScore: "COLDS score",
    currentSymptoms: "Current symptoms",
    onset: "Onset",
    lungDisease: "Lung disease",
    airwayDevice: "Planned airway device",
    surgery: "Surgery type",
    select: "Select",
    none: "None",
    mild: "Mild",
    moderateSevere: "Moderate or severe",
    moreThan4Weeks: "More than 4 weeks",
    twoTo4Weeks: "2 to 4 weeks",
    lessThan2Weeks: "Less than 2 weeks",
    maskOrNone: "Face mask or none",
    supraglottic: "Supraglottic airway",
    trachealTube: "Tracheal tube",
    nonAirway: "Non-airway surgery",
    minorAirway: "Minor airway surgery",
    majorAirway: "Major airway surgery",
    npoTitle: "Nil-by-mouth assignment",
    npoHint: "How many hours before surgery each intake stops. The times follow from the start of surgery.",
    npoUsePolicy: "Assign APAGBI 2023 hours",
    npoHoursBefore: "h before surgery",
    npoSet: "Set",
    npoClear: "Clear",
    npoBelowMinimum: "Shorter than the APAGBI minimum of {hours} h",
    npoStopBy: "{category}: by {time} ({hours} h before)",
    npoPreviousDay: "the day before",
    npoUseAdult: "Assign ASA/ESAIC hours",
    npoUseHospital: "Assign the hospital's hours",
    npoBelowMinimumAdult: "Shorter than the ASA/ESAIC minimum of {hours} h",
    npoBelowMinimumHospital: "Shorter than the hospital's minimum of {hours} h",
    npoHospitalPolicy: "The hospital's own times, set in Status",
    npoHintAdult: "How many hours before surgery each intake stops.",
    emergencyHint: "Emergency: record when the patient last ate and drank instead of ordering fasting.",
    lastIntake: "Last intake",
    intakeUnknown: "Not known",
    intakeUnknownHint: "Nobody knows when the patient last ate or drank.",
    fastedFrom: "{category}: last {last}, fasted from {fasted}",
    nextDay: "next day",
    risksTitle: "Factors raising the risk of aspiration",
    risksNone: "No record of increased risk of aspiration of gastric contents",
    risksFromRecord: "Read from the diagnoses, comorbidities, home medications and the pregnancy question.",
    fullStomach: "Full stomach – RSI",
    because: "Because: {reasons}",
    wardPreview: "The ward orders will say:",
    notFastedAtStart: "not yet fasted at the start of surgery",
    intakeUnknownLine: "Last intake unknown",
    clearFluids: "Clear fluids",
    breastMilk: "Breast milk",
    formula: "Infant formula under 1 year",
    solids: "Solid food or cow milk",
    bsa: "BSA (Mosteller)",
    maintenanceFluid: "Maintenance fluid",
    resuscitation: "Resuscitation reference",
    ruleset: "Ruleset",
    intraopReference: "Paediatric reference",
    maintenanceDaily: "{daily} ml/day · {hourly} ml/h",
    maintenanceRange: "{min}–{max} ml/day (newborn, by day of life)",
    shockLine: "Shock {first} J (4 J/kg); from the 5th shock up to {escalated} J (8 J/kg, max 360 J)",
    adrenalineLine: "Adrenaline {mcg} mcg IV/IO every 3–5 min (max 1 mg)",
    amiodaroneLine: "Amiodarone {first} mg after the 3rd shock, {second} mg after the 5th",
    referenceSources: "Mosteller · NICE NG29 · RCUK 2025",
    yes: "Yes",
    no: "No",
  },
  bg: {
    mode: "Клиничен режим",
    adult: "Възрастен",
    pediatric: "Педиатричен",
    pediatricUnavailableNew: "Педиатричният режим в момента не е достъпен за тази инсталация. Той не може да бъде избран за нов случай.",
    pediatricUnavailableDraft: "Педиатричният режим е станал недостъпен, преди този случай да бъде създаден. Въведената педиатрична информация остава видима, но не може да бъде изпратена към сървъра. Преминете към режим за възрастен или помолете администратора на инсталацията да активира педиатричния режим.",
    pediatricUnavailableExisting: "Този съществуващ случай остава видим в педиатричен режим. Промените по него не могат да бъдат изпратени към сървъра, докато достъпността на педиатричния режим е изключена или не може да бъде потвърдена.",
    pediatricClientUpdateRequired: "Тази версия на Mobile/PWA не може да започне педиатричен случай. Обновете приложението и опитайте отново.",
    preciseAge: "Точна възраст",
    ageUnit: "Единица за възраст",
    days: "Дни",
    months: "Месеци",
    years: "Години",
    daysShort: "д.",
    monthsShort: "мес.",
    yearsShort: "г.",
    switchRequired: "Тази възраст изисква педиатричен режим.",
    adultRequired: "Педиатричният режим е за пациенти под 18 години.",
    switchMode: "Смени режима",
    switchToPediatric: "Премини към педиатричен режим",
    switchToAdult: "Премини към режим за възрастен",
    softReference: "Референтни стойности за възрастта, а не твърди граници",
    povoc: "POVOC",
    povocSurgery: "Очаквана продължителност на операцията поне 30 минути",
    povocStrabismus: "Операция за страбизъм",
    povocHistory: "Анамнеза за постоперативно повръщане при пациента или семейството",
    povocAgeFactor: "Възраст поне 3 години",
    coldsApplicable: "Настояща или скорошна инфекция на горните дихателни пътища",
    coldsScore: "Оценка по COLDS",
    currentSymptoms: "Настоящи симптоми",
    onset: "Начало",
    lungDisease: "Белодробно заболяване",
    airwayDevice: "Планирано устройство за дихателните пътища",
    surgery: "Вид операция",
    select: "Избери",
    none: "Няма",
    mild: "Леки",
    moderateSevere: "Умерени или тежки",
    moreThan4Weeks: "Преди повече от 4 седмици",
    twoTo4Weeks: "Преди 2 до 4 седмици",
    lessThan2Weeks: "Преди по-малко от 2 седмици",
    maskOrNone: "Лицева маска или без устройство",
    supraglottic: "Супраглотично устройство",
    trachealTube: "Трахеална тръба",
    nonAirway: "Операция извън дихателните пътища",
    minorAirway: "Малка операция на дихателните пътища",
    majorAirway: "Голяма операция на дихателните пътища",
    npoTitle: "Предписание за гладуване",
    npoHint: "Колко часа преди операцията се спира всеки прием. Часовете се изчисляват от началото на операцията.",
    npoUsePolicy: "Попълни часовете по APAGBI 2023",
    npoHoursBefore: "ч преди операцията",
    npoSet: "Задай",
    npoClear: "Изчисти",
    npoBelowMinimum: "По-кратко от минимума по APAGBI от {hours} h",
    npoStopBy: "{category}: до {time} ({hours} h преди)",
    npoPreviousDay: "предния ден",
    npoUseAdult: "Попълни часовете по ASA/ESAIC",
    npoUseHospital: "Попълни часовете на болницата",
    npoBelowMinimumAdult: "По-кратко от минимума по ASA/ESAIC от {hours} h",
    npoBelowMinimumHospital: "По-кратко от минимума на болницата от {hours} h",
    npoHospitalPolicy: "Часовете на болницата, зададени в Status",
    npoHintAdult: "Колко часа преди операцията се спира всеки прием.",
    emergencyHint: "Спешна операция: запишете кога пациентът е ял и пил за последно, вместо да назначавате гладуване.",
    lastIntake: "Последен прием",
    intakeUnknown: "Неизвестно",
    intakeUnknownHint: "Не се знае кога пациентът е ял или пил за последно.",
    fastedFrom: "{category}: последно {last}, на гладно от {fasted}",
    nextDay: "на следващия ден",
    risksTitle: "Фактори с повишен риск за аспирация",
    risksNone: "Без данни за повишен риск от аспирация на стомашно съдържимо",
    risksFromRecord: "Извличат се от диагнозите, придружаващите заболявания, домашните медикаменти и въпроса за бременност.",
    fullStomach: "Пълен стомах – RSI",
    because: "Причини: {reasons}",
    wardPreview: "В назначенията към отделението ще пише:",
    notFastedAtStart: "не е на гладно при началото на операцията",
    intakeUnknownLine: "Последният прием е неизвестен",
    clearFluids: "Бистри течности",
    breastMilk: "Кърма",
    formula: "Мляко за кърмачета под 1 година",
    solids: "Твърда храна или краве мляко",
    bsa: "BSA (Mosteller)",
    maintenanceFluid: "Поддържаща скорост на инфузия на течности",
    resuscitation: "Референтни стойности за ресусцитация",
    ruleset: "Версия на правилата",
    intraopReference: "Педиатрична справка",
    maintenanceDaily: "{daily} ml/day · {hourly} ml/h",
    maintenanceRange: "{min}–{max} ml/day (новородено, според деня от живота)",
    shockLine: "Дефибрилация {first} J (4 J/kg); от 5-ия шок до {escalated} J (8 J/kg, макс. 360 J)",
    adrenalineLine: "Адреналин {mcg} mcg i.v./i.o. на всеки 3–5 min (макс. 1 mg)",
    amiodaroneLine: "Амиодарон {first} mg след 3-ия шок, {second} mg след 5-ия",
    referenceSources: "Mosteller · NICE NG29 · RCUK 2025",
    yes: "Да",
    no: "Не",
  },
}
