/* =========================================================
   ПАНЕЛЬ АДМИНИСТРАТОРА (admin/index.html)
   1. Вход: пароль уходит на сервер в заголовке Authorization и хранится только до закрытия вкладки
   2. Список заявок: GET /api/leads, само обновляется раз в 30 секунд
   3. Статус заявки: PATCH /api/leads
   4. Удаление (например, тестовых заявок): DELETE /api/leads?id=…
   5. Выгрузка в CSV для Excel
   Данные клиентов выводятся только через textContent — чужой текст не может стать кодом на странице.
   ========================================================= */

import { formatPhone, STATUSES } from './lead-rules.js';

const API_URL = '/api/leads';
const STORAGE_KEY = 'ks-admin-password';
const REFRESH_MS = 30000;

const LABELS = {
  status: { new: 'Новая', work: 'В работе', done: 'Готово', spam: 'Спам' },
  interest: {
    station: 'Станция под ключ',
    winter: 'Аккумулятор на зиму',
    ev: 'Зарядка электромобиля',
    product: 'Товар из каталога',
    consult: 'Консультация',
  },
  package: { antiblackout: 'Анти-Блэкаут', comfort: 'Домашний комфорт', clean: 'Чистый дом', farmer: 'Фермер / Фазенда' },
  source: {
    packages: 'кнопка в пакетах',
    quiz: 'после квиза',
    sim: 'после симулятора лимита',
    winter: 'раздел «На зиму»',
    ev: 'раздел «Электромобиль»',
    final: 'низ страницы',
    catalog: 'каталог',
    other: 'сайт',
  },
};

const $ = (id) => document.getElementById(id);
const els = {
  login: $('login'),
  loginForm: $('login-form'),
  password: $('password'),
  loginError: $('login-error'),
  loginButton: $('login-button'),
  logout: $('logout'),
  panel: $('panel'),
  updated: $('updated'),
  refresh: $('refresh'),
  exportButton: $('export'),
  filters: $('filters'),
  search: $('search'),
  list: $('list'),
  empty: $('empty'),
  toast: $('toast'),
};

let password = sessionStorage.getItem(STORAGE_KEY) || '';
let leads = [];
let knownIds = new Set();
let filter = 'all';
let timer = null;

const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Bishkek',
});
const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const icons = () => window.lucide && window.lucide.createIcons();

/* ---------- Запросы к серверу ---------- */

async function api(method, { body, id } = {}) {
  const url = id ? API_URL + '?id=' + encodeURIComponent(id) : API_URL;
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: 'Bearer ' + password,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) {
    const error = new Error(data.error || 'http_' + response.status);
    error.status = response.status;
    error.code = data.error;
    throw error;
  }
  return data;
}

function explain(error) {
  if (error.code === 'unauthorized') return 'Неверный пароль.';
  if (error.code === 'admin_not_configured') return 'Пароль администратора еще не задан: Vercel → Settings → Environment Variables → ADMIN_PASSWORD, затем Redeploy.';
  if (error.code === 'db_not_configured') return 'База данных не подключена к проекту: Vercel → Storage → подключите базу Postgres.';
  if (error instanceof TypeError) return 'Нет связи с сервером. Проверьте интернет.';
  return 'Сервер ответил ошибкой (' + (error.code || error.status || 'неизвестно') + '). Попробуйте еще раз.';
}

let toastTimer = null;
function toast(text) {
  els.toast.textContent = text;
  els.toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    els.toast.hidden = true;
  }, 3500);
}

/* ---------- 1. Вход и выход ---------- */

function showLogin(message) {
  stopTimer();
  els.panel.hidden = true;
  els.logout.hidden = true;
  els.login.hidden = false;
  els.loginError.textContent = message || '';
  els.loginError.hidden = !message;
  els.password.value = '';
  els.password.focus();
}

function showPanel() {
  els.login.hidden = true;
  els.panel.hidden = false;
  els.logout.hidden = false;
  startTimer();
}

els.loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  password = els.password.value;
  if (!password) {
    els.loginError.textContent = 'Введите пароль.';
    els.loginError.hidden = false;
    return;
  }
  els.loginButton.disabled = true;
  try {
    await load();
    sessionStorage.setItem(STORAGE_KEY, password);
    showPanel();
  } catch (error) {
    password = '';
    showLogin(explain(error));
  } finally {
    els.loginButton.disabled = false;
  }
});

els.logout.addEventListener('click', () => {
  password = '';
  sessionStorage.removeItem(STORAGE_KEY);
  leads = [];
  knownIds = new Set();
  els.list.replaceChildren();
  showLogin();
});

/* ---------- 2. Список ---------- */

async function load({ quiet = false } = {}) {
  const data = await api('GET');
  const fresh = new Set();
  if (knownIds.size) data.leads.forEach((lead) => !knownIds.has(lead.id) && fresh.add(lead.id));
  leads = data.leads;
  knownIds = new Set(leads.map((lead) => lead.id));
  render(fresh);
  els.updated.textContent = 'Обновлено в ' + timeFormat.format(new Date()) + ' · само обновляется каждые 30 секунд';
  if (quiet && fresh.size) toast(fresh.size === 1 ? 'Новая заявка!' : 'Новых заявок: ' + fresh.size);
}

async function refresh(quiet) {
  try {
    await load({ quiet });
  } catch (error) {
    if (error.code === 'unauthorized') return showLogin('Сессия закончилась: войдите снова.');
    if (!quiet) toast(explain(error));
  }
}

function startTimer() {
  stopTimer();
  timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') refresh(true);
  }, REFRESH_MS);
}

function stopTimer() {
  if (timer) window.clearInterval(timer);
  timer = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && password && !els.panel.hidden) refresh(true);
});

els.refresh.addEventListener('click', async () => {
  els.refresh.disabled = true;
  await refresh(false);
  els.refresh.disabled = false;
});

els.filters.addEventListener('click', (event) => {
  const button = event.target.closest('[data-status]');
  if (!button) return;
  filter = button.dataset.status;
  els.filters.querySelectorAll('[data-status]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  render();
});

els.search.addEventListener('input', () => render());

function visibleLeads() {
  const words = els.search.value.toLowerCase().split(/\s+/).filter(Boolean);
  return leads.filter((lead) => {
    if (filter !== 'all' && lead.status !== filter) return false;
    if (!words.length) return true;
    const haystack = [lead.id, lead.name, lead.phone, formatPhone(lead.phone), lead.note, lead.details].join(' ').toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

function render(fresh = new Set()) {
  // Счетчики на фильтрах
  const counts = { all: leads.length };
  STATUSES.forEach((status) => {
    counts[status] = leads.filter((lead) => lead.status === status).length;
  });
  els.filters.querySelectorAll('[data-count]').forEach((b) => {
    b.textContent = counts[b.dataset.count] || 0;
  });

  const shown = visibleLeads();
  els.list.replaceChildren(...shown.map((lead) => card(lead, fresh.has(lead.id))));
  els.empty.hidden = shown.length > 0;
  els.empty.textContent = leads.length
    ? 'Под этот фильтр заявок нет.'
    : 'Заявок пока нет. Оставьте тестовую заявку на сайте — она появится здесь.';
  icons();
}

// Маленький помощник: создает элемент с классом и текстом
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function card(lead, isFresh) {
  const root = el('article', 'lead-card' + (isFresh ? ' is-fresh' : ''));
  root.dataset.status = lead.status;
  root.dataset.id = lead.id;

  // Номер, дата, откуда
  const meta = el('div', 'lead-card__meta');
  meta.append(
    el('span', 'lead-card__id', '№' + lead.id),
    el('span', 'lead-card__date', dateFormat.format(new Date(lead.created_at))),
    el('span', 'lead-card__source', (LABELS.source[lead.source] || lead.source) + ' · ' + String(lead.lang || 'ru').toUpperCase()),
  );

  // Клиент: имя, телефон, позвонить, WhatsApp
  const client = el('div', 'lead-card__client');
  const phone = el('a', 'lead-card__phone', formatPhone(lead.phone));
  phone.href = 'tel:' + lead.phone;
  const call = el('a', 'btn btn--light');
  call.href = 'tel:' + lead.phone;
  call.append(icon('phone'), document.createTextNode('Позвонить'));
  const wa = el('a', 'btn btn--light');
  wa.href = 'https://wa.me/' + lead.phone.replace(/\D/g, '');
  wa.target = '_blank';
  wa.rel = 'noopener';
  wa.append(icon('message-circle'), document.createTextNode('WhatsApp'));
  const contacts = el('div', 'lead-card__contacts');
  contacts.append(call, wa);
  client.append(el('span', 'lead-card__name', lead.name), phone, contacts);

  // Что нужно, комментарий, расчет с сайта
  const body = el('div', 'lead-card__body');
  const interest = [LABELS.interest[lead.interest] || lead.interest, LABELS.package[lead.package]].filter(Boolean).join(' · ');
  body.append(el('span', 'lead-card__interest', interest));
  if (lead.note) body.append(el('p', 'lead-card__note', '«' + lead.note + '»'));
  if (lead.details) {
    const details = el('details', 'lead-card__details');
    details.append(el('summary', '', 'Расчет с сайта'), el('pre', '', lead.details));
    body.append(details);
  }

  // Статус и удаление
  const side = el('div', 'lead-card__side');
  const statusField = el('div', 'field field--select lead-card__status');
  const label = el('label', 'visually-hidden', 'Статус заявки №' + lead.id);
  const select = el('select');
  select.id = 'status-' + lead.id;
  label.htmlFor = select.id;
  STATUSES.forEach((status) => {
    const option = el('option', '', LABELS.status[status]);
    option.value = status;
    option.selected = status === lead.status;
    select.append(option);
  });
  select.addEventListener('change', () => changeStatus(lead, select, root));
  statusField.append(label, select);

  const del = el('div', 'lead-card__delete');
  const ask = el('button', 'link-button', 'Удалить');
  ask.type = 'button';
  ask.addEventListener('click', () => {
    // Удаление в два шага — без всплывающего окна браузера
    const yes = el('button', 'link-button is-danger', 'Да, удалить №' + lead.id);
    yes.type = 'button';
    const no = el('button', 'link-button', 'Отмена');
    no.type = 'button';
    yes.addEventListener('click', () => removeLead(lead, root));
    no.addEventListener('click', () => del.replaceChildren(ask));
    del.replaceChildren(yes, no);
    no.focus();
  });
  del.append(ask);
  side.append(statusField, del);

  root.append(meta, client, body, side);
  return root;
}

function icon(name) {
  const i = document.createElement('i');
  i.dataset.lucide = name;
  return i;
}

/* ---------- 3. Статус ---------- */

async function changeStatus(lead, select, root) {
  const previous = lead.status;
  const next = select.value;
  lead.status = next;
  root.dataset.status = next;
  select.disabled = true;
  try {
    await api('PATCH', { body: { id: lead.id, status: next } });
    toast('№' + lead.id + ': ' + LABELS.status[next]);
    render();
  } catch (error) {
    lead.status = previous;
    root.dataset.status = previous;
    select.value = previous;
    toast(explain(error));
  } finally {
    select.disabled = false;
  }
}

/* ---------- 4. Удаление ---------- */

async function removeLead(lead, root) {
  root.style.opacity = '0.5';
  try {
    await api('DELETE', { id: lead.id });
    leads = leads.filter((item) => item.id !== lead.id);
    knownIds.delete(lead.id);
    render();
    toast('Заявка №' + lead.id + ' удалена');
  } catch (error) {
    root.style.opacity = '';
    toast(explain(error));
  }
}

/* ---------- 5. Выгрузка в CSV (открывается в Excel) ---------- */

els.exportButton.addEventListener('click', () => {
  const rows = visibleLeads();
  if (!rows.length) return toast('Нечего выгружать: список пуст.');
  const header = ['№', 'Дата', 'Имя', 'Телефон', 'Что нужно', 'Пакет', 'Комментарий', 'Расчет с сайта', 'Откуда', 'Язык', 'Статус'];
  const cell = (value) => '"' + String(value === null || value === undefined ? '' : value).replace(/"/g, '""') + '"';
  const lines = [header].concat(
    rows.map((lead) => [
      lead.id,
      dateFormat.format(new Date(lead.created_at)),
      lead.name,
      formatPhone(lead.phone),
      LABELS.interest[lead.interest] || lead.interest,
      LABELS.package[lead.package] || '',
      lead.note,
      lead.details,
      LABELS.source[lead.source] || lead.source,
      lead.lang,
      LABELS.status[lead.status] || lead.status,
    ]),
  );
  // «;» и метка BOM — так Excel сразу открывает русские буквы и разбивает по столбцам
  const csv = '﻿' + lines.map((line) => line.map(cell).join(';')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = 'zayavki-kun-solar-' + new Date().toISOString().slice(0, 10) + '.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

/* ---------- Старт ---------- */

icons();
if (password) {
  load()
    .then(showPanel)
    .catch((error) => {
      password = '';
      sessionStorage.removeItem(STORAGE_KEY);
      showLogin(error.code === 'unauthorized' ? '' : explain(error));
    });
} else {
  showLogin();
}
