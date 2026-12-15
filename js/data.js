/* =========================================================
   ВСЕ ЦИФРЫ САЙТА — В ЭТОМ ФАЙЛЕ
   Поменяли здесь — поменялось на всех страницах (RU и KY).
   Тексты (слова) лежат в HTML-файлах.
   ========================================================= */

/* ---------- Контакты ---------- */

// Номер WhatsApp: только цифры, без «+» и пробелов. ЗАМЕНИТЬ на настоящий!
const WHATSAPP_NUMBER = '996700000000';

// Телефон, который видно на сайте. ЗАМЕНИТЬ на настоящий!
const PHONE = '+996 700 000 000';

/* ---------- Кредит ---------- */

const CREDIT_MONTHS = 36; // срок кредита, месяцев
const CREDIT_RATE = 0.24; // ставка: 0.24 — это 24 % годовых

/* ---------- Пакеты ---------- */

// price — цена «под ключ» в сомах
// inverter — мощность инвертора, кВт
// battery — емкость аккумулятора, кВт·ч
// panels — сколько солнечных панелей
const PACKAGES = {
  antiblackout: { price: 165000, inverter: 6, battery: 5, panels: 6 },
  comfort: { price: 450000, inverter: 8, battery: 10, panels: 12 },
  clean: { price: 890000, inverter: 12, battery: 15, panels: 24 },
  farmer: { price: 520000, inverter: 8, battery: 15, panels: 12 },
};

const PANEL_WATTS = 580; // мощность одной панели, Вт

// Если по ответам квиза аккумулятора в пакете мало, добавляем модули:
// kwh — емкость одного модуля, price — его цена с монтажом, max — не больше стольких модулей
const EXTRA_BATTERY = { kwh: 5, price: 89000, max: 3 };

/* ---------- Аккумулятор на зиму (аренда) ---------- */

// Аренда инвертора и аккумулятора без панелей на время лимитов, сом в месяц.
// Состав — как в пакете того же названия, только без панелей.
// ОРИЕНТИР: замените на свои цены.
const WINTER_RENT = { antiblackout: 8900, comfort: 13900, clean: 19900 };
const WINTER_EXTRA_BATTERY_RENT = 4900; // доп. модуль аккумулятора 5 кВт·ч на зиму, сом в месяц

/* ---------- Техника для квиза ---------- */

// watts — мощность, Вт
// kwhPerDay — расход за сутки, кВт·ч
// level — какой пакет нужен как минимум: 0 — «Анти-Блэкаут», 1 — «Домашний комфорт», 2 — «Чистый дом»
// onBattery — держим на аккумуляторе при отключении света
//             (false — работает только от солнца и сети, чтобы не тратить заряд)
const APPLIANCES = {
  light: { watts: 300, kwhPerDay: 1.0, level: 0, onBattery: true }, // свет
  internet: { watts: 30, kwhPerDay: 0.5, level: 0, onBattery: true }, // интернет, Wi-Fi
  fridge: { watts: 250, kwhPerDay: 1.2, level: 0, onBattery: true }, // холодильник
  boiler: { watts: 150, kwhPerDay: 1.5, level: 0, onBattery: true }, // котел отопления
  tv: { watts: 150, kwhPerDay: 0.5, level: 0, onBattery: true }, // телевизор
  computer: { watts: 250, kwhPerDay: 1.0, level: 0, onBattery: true }, // компьютер, касса
  security: { watts: 100, kwhPerDay: 1.2, level: 0, onBattery: true }, // видеонаблюдение, ворота
  washer: { watts: 2000, kwhPerDay: 0.8, level: 1, onBattery: true }, // стиральная машина
  pump: { watts: 1100, kwhPerDay: 1.5, level: 1, onBattery: true }, // насос скважины
  ac: { watts: 1200, kwhPerDay: 4, level: 1, onBattery: false }, // кондиционер
  waterHeater: { watts: 2000, kwhPerDay: 3, level: 1, onBattery: false }, // бойлер
  stove: { watts: 2500, kwhPerDay: 2, level: 1, onBattery: true }, // электроплита
  heating: { watts: 3000, kwhPerDay: 20, level: 2, onBattery: false }, // электроотопление
  ev: { watts: 7000, kwhPerDay: 8, level: 2, onBattery: false }, // зарядка электромобиля
  irrigation: { watts: 1100, kwhPerDay: 3, level: 1, onBattery: false }, // насосы для полива
  yardLight: { watts: 300, kwhPerDay: 2, level: 0, onBattery: true }, // освещение двора
  farm: { watts: 1500, kwhPerDay: 5, level: 1, onBattery: true }, // оборудование фермы
};

// Сколько часов без сети должен продержаться аккумулятор (шаг 3 квиза)
// offgrid — сети нет совсем: аккумулятор нужен на длинную зимнюю ночь
const BACKUP_HOURS = { short: 3, halfday: 12, day: 24, offgrid: 14 };
