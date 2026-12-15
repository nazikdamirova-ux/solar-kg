/* =========================================================
   АВТОТЕСТЫ
   1. Правила заявки (js/lead-rules.js): телефон, имя, поля
   2. Сервер (api/leads.js, api/health.js) с подменной базой (tests/mock-neon.js)
   Запуск: открыть tests/index.html через локальный сервер (VS Code → Live Server)
   ========================================================= */

import { normalizePhone, formatPhone, validateLead } from '../js/lead-rules.js';

const results = [];
let group = '';

function section(name) {
  group = name;
}

async function test(name, fn) {
  const started = performance.now();
  try {
    await fn();
    results.push({ group, name, ok: true, ms: performance.now() - started });
  } catch (error) {
    results.push({ group, name, ok: false, error: error.message, ms: performance.now() - started });
  }
}

function equal(actual, expected, message) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error((message ? message + ': ' : '') + 'получили ' + a + ', ждали ' + e);
}

const good = { name: 'Айбек', phone: '0555 123 456', interest: 'station', package: 'comfort', source: 'packages', lang: 'ky' };

/* ---------- 1. Правила заявки ---------- */

section('Телефон');
await test('0555 123 456 → +996555123456', () => equal(normalizePhone('0555 123 456'), '+996555123456'));
await test('555 123 456 (без нуля) → +996555123456', () => equal(normalizePhone('555 123 456'), '+996555123456'));
await test('+996 (555) 12-34-56 → +996555123456', () => equal(normalizePhone('+996 (555) 12-34-56'), '+996555123456'));
await test('996555123456 (без плюса) → +996555123456', () => equal(normalizePhone('996555123456'), '+996555123456'));
await test('Казахстан +7 701 123 4567 принимается', () => equal(normalizePhone('+7 701 123 4567'), '+77011234567'));
await test('Короткий номер 12345 — ошибка', () => equal(normalizePhone('12345'), null));
await test('+996 555 123 (не хватает цифр) — ошибка', () => equal(normalizePhone('+996 555 123'), null));
await test('Буквы вместо номера — ошибка', () => equal(normalizePhone('позвоните мне'), null));
await test('Пусто — ошибка', () => equal(normalizePhone(''), null));
await test('Показываем номер группами: +996 555 123 456', () => equal(formatPhone('+996555123456'), '+996 555 123 456'));

section('Проверка заявки');
await test('Правильная заявка проходит', () => {
  const r = validateLead(good);
  equal(r.ok, true);
  equal(r.lead.phone, '+996555123456');
  equal(r.lead.lang, 'ky');
});
await test('Без имени — name_required', () => equal(validateLead({ ...good, name: '   ' }).errors.name, 'name_required'));
await test('Имя из цифр — name_invalid', () => equal(validateLead({ ...good, name: '12345' }).errors.name, 'name_invalid'));
await test('Имя длиннее 80 знаков — name_long', () => equal(validateLead({ ...good, name: 'А'.repeat(81) }).errors.name, 'name_long'));
await test('Плохой телефон — phone_invalid', () => equal(validateLead({ ...good, phone: '123' }).errors.phone, 'phone_invalid'));
await test('Неизвестная тема — interest_invalid', () => equal(validateLead({ ...good, interest: 'pizza' }).errors.interest, 'interest_invalid'));
await test('Комментарий длиннее 1000 знаков — note_long', () => equal(validateLead({ ...good, note: 'я'.repeat(1001) }).errors.note, 'note_long'));
await test('Неизвестный пакет сбрасывается, заявка проходит', () => {
  const r = validateLead({ ...good, package: 'super' });
  equal([r.ok, r.lead.package], [true, null]);
});
await test('Неизвестный источник и язык → other и ru', () => {
  const r = validateLead({ ...good, source: 'hack', lang: 'de' });
  equal([r.lead.source, r.lead.lang], ['other', 'ru']);
});
await test('Лишние пробелы и служебные символы убираются', () => {
  const r = validateLead({ ...good, name: '  Айбек \u0000  Асанов ', note: 'Звоните\u0007 после 18:00' });
  equal([r.lead.name, r.lead.note], ['Айбек Асанов', 'Звоните после 18:00']);
});
await test('Несколько ошибок сразу', () => equal(Object.keys(validateLead({}).errors).sort(), ['interest', 'name', 'phone']));

/* ---------- 2. Сервер ---------- */

// Серверные функции лежат в api/ — их можно загрузить только с локального сервера.
// На Vercel адрес /api/… — это сама работающая функция, а не ее код.
let api = null;
try {
  const mock = await import('@neondatabase/serverless');
  const leads = await import('../api/leads.js');
  const health = await import('../api/health.js');
  api = { db: mock.db, leads: leads.default, health: health.default };
} catch (error) {
  results.push({ group: 'Сервер', name: 'Тесты сервера запускаются только на своем компьютере (Live Server)', ok: null, error: error.message });
}

// Поддельные запрос и ответ — такие же поля, как дает Vercel
function call(handler, { method = 'GET', body, headers = {}, query = {} } = {}) {
  const req = { method, body, headers, query, url: '/api/leads' };
  const res = {
    statusCode: 200,
    headers: {},
    setHeader(key, value) {
      this.headers[key.toLowerCase()] = value;
    },
    end(text) {
      this.text = text;
      this.json = JSON.parse(text);
    },
  };
  return Promise.resolve(handler(req, res)).then(() => res);
}

const ENV = { DATABASE_URL: 'postgres://test', ADMIN_PASSWORD: 'test-password' };
const admin = { authorization: 'Bearer test-password' };

if (api) {
  const { db } = api;
  const fresh = () => {
    db.reset();
    process.env = { ...ENV };
  };

  section('Сервер: новая заявка (POST)');
  await test('Правильная заявка сохраняется, ответ 201 и номер', async () => {
    fresh();
    const res = await call(api.leads, { method: 'POST', body: good });
    equal([res.statusCode, res.json.ok, res.json.id], [201, true, 1]);
    equal(db.rows[0].phone, '+996555123456', 'телефон в базе');
    equal(db.rows[0].status, 'new', 'статус в базе');
  });
  await test('Ответ не кэшируется и это JSON', async () => {
    fresh();
    const res = await call(api.leads, { method: 'POST', body: good });
    equal([res.headers['cache-control'], res.headers['content-type']], ['no-store', 'application/json; charset=utf-8']);
  });
  await test('Повторная отправка с тем же телефоном не создает дубль', async () => {
    fresh();
    await call(api.leads, { method: 'POST', body: good });
    const res = await call(api.leads, { method: 'POST', body: { ...good, phone: '+996 555 123 456' } });
    equal([res.statusCode, res.json.id, res.json.duplicate, db.rows.length], [200, 1, true, 1]);
  });
  await test('Ошибка в поле — 400 и код ошибки по полю', async () => {
    fresh();
    const res = await call(api.leads, { method: 'POST', body: { ...good, phone: '123' } });
    equal([res.statusCode, res.json.error, res.json.fields], [400, 'invalid', { phone: 'phone_invalid' }]);
    equal(db.rows.length, 0, 'в базу ничего не попало');
  });
  await test('Бот заполнил скрытое поле — «успех», но в базу не пишем', async () => {
    fresh();
    const res = await call(api.leads, { method: 'POST', body: { ...good, website: 'http://spam.example' } });
    equal([res.statusCode, res.json.id, db.rows.length], [201, 0, 0]);
  });
  await test('Тело запроса строкой JSON тоже понимаем', async () => {
    fresh();
    const res = await call(api.leads, { method: 'POST', body: JSON.stringify(good) });
    equal(res.statusCode, 201);
  });
  await test('Сломанный JSON — 400 bad_json', async () => {
    fresh();
    const res = await call(api.leads, { method: 'POST', body: '{сломано' });
    equal([res.statusCode, res.json.error], [400, 'bad_json']);
  });
  await test('Слишком большой запрос — 413', async () => {
    fresh();
    const res = await call(api.leads, { method: 'POST', body: { ...good, note: 'x'.repeat(20000) } });
    equal([res.statusCode, res.json.error], [413, 'too_large']);
  });
  await test('База не подключена — 503 db_not_configured', async () => {
    fresh();
    delete process.env.DATABASE_URL;
    const res = await call(api.leads, { method: 'POST', body: good });
    equal([res.statusCode, res.json.error], [503, 'db_not_configured']);
  });

  section('Сервер: доступ администратора');
  await test('Список без пароля — 401', async () => {
    fresh();
    const res = await call(api.leads, { method: 'GET' });
    equal([res.statusCode, res.json.error], [401, 'unauthorized']);
  });
  await test('Неверный пароль — 401', async () => {
    fresh();
    const res = await call(api.leads, { method: 'GET', headers: { authorization: 'Bearer guess' } });
    equal(res.statusCode, 401);
  });
  await test('Пароль не задан в Vercel — 503 admin_not_configured', async () => {
    fresh();
    delete process.env.ADMIN_PASSWORD;
    const res = await call(api.leads, { method: 'GET', headers: admin });
    equal([res.statusCode, res.json.error], [503, 'admin_not_configured']);
  });
  await test('Без пароля нельзя менять и удалять', async () => {
    fresh();
    await call(api.leads, { method: 'POST', body: good });
    const patch = await call(api.leads, { method: 'PATCH', body: { id: 1, status: 'done' } });
    const del = await call(api.leads, { method: 'DELETE', query: { id: '1' } });
    equal([patch.statusCode, del.statusCode, db.rows.length, db.rows[0].status], [401, 401, 1, 'new']);
  });

  section('Сервер: работа администратора');
  await test('Список заявок — новые сверху', async () => {
    fresh();
    await call(api.leads, { method: 'POST', body: good });
    await new Promise((r) => setTimeout(r, 5));
    await call(api.leads, { method: 'POST', body: { ...good, phone: '0700 111 222', name: 'Нурия' } });
    const res = await call(api.leads, { method: 'GET', headers: admin });
    equal([res.statusCode, res.json.leads.map((l) => l.name)], [200, ['Нурия', 'Айбек']]);
  });
  await test('Смена статуса на «В работе»', async () => {
    fresh();
    await call(api.leads, { method: 'POST', body: good });
    const res = await call(api.leads, { method: 'PATCH', headers: admin, body: { id: 1, status: 'work' } });
    equal([res.statusCode, res.json.lead, db.rows[0].status], [200, { id: 1, status: 'work' }, 'work']);
  });
  await test('Несуществующий статус — 400', async () => {
    fresh();
    await call(api.leads, { method: 'POST', body: good });
    const res = await call(api.leads, { method: 'PATCH', headers: admin, body: { id: 1, status: 'lost' } });
    equal([res.statusCode, res.json.error], [400, 'bad_status']);
  });
  await test('Несуществующая заявка — 404', async () => {
    fresh();
    const res = await call(api.leads, { method: 'PATCH', headers: admin, body: { id: 99, status: 'done' } });
    equal(res.statusCode, 404);
  });
  await test('Удаление заявки', async () => {
    fresh();
    await call(api.leads, { method: 'POST', body: good });
    const res = await call(api.leads, { method: 'DELETE', headers: admin, query: { id: '1' } });
    const again = await call(api.leads, { method: 'DELETE', headers: admin, query: { id: '1' } });
    equal([res.statusCode, db.rows.length, again.statusCode], [200, 0, 404]);
  });
  await test('Неправильный номер для удаления — 400', async () => {
    fresh();
    const res = await call(api.leads, { method: 'DELETE', headers: admin, query: { id: 'abc' } });
    equal([res.statusCode, res.json.error], [400, 'bad_id']);
  });
  await test('Неизвестный метод PUT — 405', async () => {
    fresh();
    const res = await call(api.leads, { method: 'PUT' });
    equal([res.statusCode, res.headers.allow], [405, 'GET, POST, PATCH, DELETE']);
  });

  section('Сервер: проверка /api/health');
  await test('База подключена — 200 и число заявок', async () => {
    fresh();
    await call(api.leads, { method: 'POST', body: good });
    const res = await call(api.health);
    equal([res.statusCode, res.json.database, res.json.leads, res.json.admin], [200, 'ok', 1, 'configured']);
  });
  await test('База не подключена — 503 и понятный ответ', async () => {
    fresh();
    delete process.env.DATABASE_URL;
    const res = await call(api.health);
    equal([res.statusCode, res.json.database], [503, 'not_configured']);
  });
}

/* ---------- Вывод результатов ---------- */

const passed = results.filter((r) => r.ok === true).length;
const failed = results.filter((r) => r.ok === false).length;
const skipped = results.filter((r) => r.ok === null).length;

const summary = document.getElementById('summary');
summary.textContent = failed
  ? 'Ошибок: ' + failed + ' · пройдено ' + passed + ' из ' + (passed + failed)
  : 'Все тесты пройдены: ' + passed + ' из ' + passed + (skipped ? ' (тесты сервера — только на своем компьютере)' : '');
summary.dataset.state = failed ? 'fail' : 'pass';

const list = document.getElementById('results');
let lastGroup = null;
for (const r of results) {
  if (r.group !== lastGroup) {
    const h = document.createElement('h2');
    h.textContent = r.group;
    list.append(h);
    lastGroup = r.group;
  }
  const row = document.createElement('p');
  row.className = 'row ' + (r.ok === true ? 'pass' : r.ok === false ? 'fail' : 'skip');
  row.textContent = (r.ok === true ? '✓ ' : r.ok === false ? '✗ ' : '— ') + r.name + (r.ok === false ? ' — ' + r.error : '');
  list.append(row);
}

// Для автоматической проверки: window.testResults
window.testResults = { passed, failed, skipped, results };
