/* =========================================================
   ПРАВИЛА ЗАЯВКИ — общие для сайта и сервера
   Этот файл подключают:
   — форма на сайте (js/lead.js) — чтобы сразу подсказать ошибку;
   — сервер (api/leads.js) — чтобы не принять плохие данные, даже если форму обошли.
   Одни правила в одном месте: сайт и сервер проверяют одинаково.
   ========================================================= */

// Что нужно клиенту
export const INTERESTS = ['station', 'winter', 'ev', 'product', 'consult'];

// Пакеты — те же ключи, что в js/data.js (PACKAGES)
export const PACKAGE_IDS = ['antiblackout', 'comfort', 'clean', 'farmer'];

// Где на сайте нажали кнопку
export const SOURCES = ['packages', 'quiz', 'sim', 'winter', 'ev', 'final', 'catalog', 'other'];

// Язык страницы
export const LANGS = ['ru', 'ky', 'en'];

// Статусы заявки в панели администратора
export const STATUSES = ['new', 'work', 'done', 'spam'];

// Самая длинная строка в каждом поле
export const LIMITS = { name: 80, note: 1000, details: 2000 };

// Невидимые служебные символы (кроме перевода строки и табуляции)
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

// Убирает служебные символы и пробелы по краям
function clean(value, keepLines) {
  if (typeof value !== 'string') return '';
  let text = value.replace(CONTROL_CHARS, '');
  text = keepLines ? text.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n') : text.replace(/\s+/g, ' ');
  return text.trim();
}

/**
 * Приводит телефон к одному виду: +996XXXXXXXXX.
 * «0555 123 456», «555 123 456», «+996 (555) 12-34-56» → «+996555123456».
 * Номера других стран принимаем, если в них 10–15 цифр и они начинаются с «+».
 * Возвращает null, если номер не похож на телефон.
 */
export function normalizePhone(raw) {
  if (typeof raw !== 'string') return null;
  const hasPlus = raw.trim().startsWith('+');
  let digits = raw.replace(/\D/g, '');
  if (!hasPlus && digits.length === 10 && digits.startsWith('0')) digits = '996' + digits.slice(1);
  else if (!hasPlus && digits.length === 9) digits = '996' + digits;
  if (digits.startsWith('996')) return digits.length === 12 ? '+' + digits : null;
  if (!hasPlus) return null;
  return digits.length >= 10 && digits.length <= 15 ? '+' + digits : null;
}

/** +996555123456 → «+996 555 123 456» (для показа человеку) */
export function formatPhone(phone) {
  const match = /^\+996(\d{3})(\d{3})(\d{3})$/.exec(phone || '');
  return match ? '+996 ' + match[1] + ' ' + match[2] + ' ' + match[3] : phone || '';
}

/**
 * Проверяет заявку. Принимает то, что прислала форма, возвращает:
 *   { ok: true, lead }            — чистые данные для базы;
 *   { ok: false, errors }         — коды ошибок по полям, например { phone: 'phone_invalid' }.
 * Необязательные поля с неизвестным значением не ломают заявку — их просто сбрасываем.
 */
export function validateLead(input) {
  const data = input && typeof input === 'object' ? input : {};
  const errors = {};

  const name = clean(data.name, false);
  if (!name) errors.name = 'name_required';
  else if (name.length > LIMITS.name) errors.name = 'name_long';
  else if (!/\p{L}/u.test(name)) errors.name = 'name_invalid';

  const phone = normalizePhone(typeof data.phone === 'string' ? data.phone : '');
  if (!phone) errors.phone = 'phone_invalid';

  const interest = INTERESTS.includes(data.interest) ? data.interest : null;
  if (!interest) errors.interest = 'interest_invalid';

  const note = clean(data.note, true);
  if (note.length > LIMITS.note) errors.note = 'note_long';

  const lead = {
    name,
    phone,
    interest,
    package: PACKAGE_IDS.includes(data.package) ? data.package : null,
    note: note || null,
    details: clean(data.details, true).slice(0, LIMITS.details) || null,
    source: SOURCES.includes(data.source) ? data.source : 'other',
    lang: LANGS.includes(data.lang) ? data.lang : 'ru',
  };

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, lead };
}
