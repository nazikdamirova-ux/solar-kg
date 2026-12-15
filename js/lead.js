/* =========================================================
   ФОРМА ЗАЯВКИ
   Любая кнопка с атрибутом data-lead открывает окно заявки:
     data-lead="pkg"     — карточка пакета (data-lead-package="comfort")
     data-lead="quiz"    — результат квиза
     data-lead="sim"     — симулятор «Проверьте свой вечер»
     data-lead="winter"  — аккумулятор на зиму
     data-lead="ev"      — зарядка электромобиля
     data-lead="final"   — призыв в конце страницы
     data-lead="product" — товар в каталоге
   Необязательно: data-lead-summary (коротко о расчете), data-lead-details (подробно, уходит в базу),
   data-wa (текст для WhatsApp, если клиент выберет WhatsApp вместо формы).

   Заявка уходит на сервер: POST /api/leads (api/leads.js) и сохраняется в базе данных.
   Проверка полей — в js/lead-rules.js, та же, что на сервере.
   ========================================================= */

import { validateLead, formatPhone, normalizePhone } from './lead-rules.js';

const API_URL = '/api/leads';
const LANG = ['ky', 'en'].includes(document.documentElement.lang) ? document.documentElement.lang : 'ru';

/* ---------- Тексты на трех языках ---------- */

const TEXTS = {
  ru: {
    title: 'Оставьте заявку',
    intro: 'Инженер перезвонит в течение рабочего дня, ответит на вопросы и назовет точную цену. Выезд бесплатный.',
    attached: 'Приложим к заявке: ',
    name: 'Имя',
    phone: 'Телефон',
    phonePlaceholder: '0555 123 456',
    interest: 'Что нужно',
    package: 'Пакет',
    packageUnknown: 'Пока не знаю',
    note: 'Комментарий',
    optional: 'необязательно',
    notePlaceholder: 'Адрес, удобное время для звонка',
    submit: 'Отправить заявку',
    sending: 'Отправляем…',
    consent: 'Нажимая кнопку, вы соглашаетесь, что мы позвоним по этому номеру.',
    or: 'Или',
    whatsapp: 'напишите в WhatsApp',
    close: 'Закрыть',
    interests: {
      station: 'Станция под ключ',
      winter: 'Аккумулятор на зиму',
      ev: 'Зарядка электромобиля',
      product: 'Товар из каталога',
      consult: 'Консультация',
    },
    packages: { antiblackout: 'Анти-Блэкаут', comfort: 'Домашний комфорт', clean: 'Чистый дом', farmer: 'Фермер / Фазенда' },
    errors: {
      name_required: 'Напишите, как к вам обращаться',
      name_long: 'Слишком длинное имя',
      name_invalid: 'В имени должны быть буквы',
      phone_invalid: 'Проверьте номер: 0555 123 456',
      note_long: 'Комментарий длиннее 1000 знаков',
    },
    errorNetwork: 'Не получилось отправить: нет связи с сервером. Попробуйте еще раз или напишите в WhatsApp.',
    errorServer: 'Сервер не принял заявку. Попробуйте позже или напишите в WhatsApp.',
    doneTitle: 'Заявка №{id} принята',
    doneTitleNoId: 'Заявка принята',
    doneText: 'Инженер позвонит на {phone} в течение рабочего дня.',
    doneButton: 'Готово',
    product: 'Товар',
    waDefault: 'Здравствуйте! Хочу подобрать солнечную станцию.',
  },
  ky: {
    title: 'Өтүнмө калтырыңыз',
    intro: 'Инженер иш күнүнүн ичинде чалып, суроолоруңузга жооп берет жана так баасын айтат. Инженердин келиши акысыз.',
    attached: 'Өтүнмөгө тиркейбиз: ',
    name: 'Атыңыз',
    phone: 'Телефон',
    phonePlaceholder: '0555 123 456',
    interest: 'Эмне керек',
    package: 'Пакет',
    packageUnknown: 'Азырынча билбейм',
    note: 'Комментарий',
    optional: 'милдеттүү эмес',
    notePlaceholder: 'Дарек, чалууга ыңгайлуу убакыт',
    submit: 'Өтүнмө жөнөтүү',
    sending: 'Жөнөтүлүүдө…',
    consent: 'Баскычты басып, бул номерге чалышыбызга макулдук бересиз.',
    or: 'Же',
    whatsapp: 'WhatsApp’ка жазыңыз',
    close: 'Жабуу',
    interests: {
      station: 'Даяр станция',
      winter: 'Кышка аккумулятор',
      ev: 'Электромобиль кубаттагыч',
      product: 'Каталогдон товар',
      consult: 'Кеңеш алуу',
    },
    packages: { antiblackout: 'Анти-Блэкаут', comfort: 'Үй ыңгайлуулугу', clean: 'Таза үй', farmer: 'Фермер / Фазенда' },
    errors: {
      name_required: 'Сизге кантип кайрылалы? Атыңызды жазыңыз',
      name_long: 'Аты өтө узун',
      name_invalid: 'Атта тамгалар болушу керек',
      phone_invalid: 'Номерди текшериңиз: 0555 123 456',
      note_long: 'Комментарий 1000 белгиден ашпашы керек',
    },
    errorNetwork: 'Жөнөтүлгөн жок: сервер менен байланыш жок. Кайра аракет кылыңыз же WhatsApp’ка жазыңыз.',
    errorServer: 'Сервер өтүнмөнү кабыл алган жок. Кийинчерээк аракет кылыңыз же WhatsApp’ка жазыңыз.',
    doneTitle: '№{id} өтүнмө кабыл алынды',
    doneTitleNoId: 'Өтүнмө кабыл алынды',
    doneText: 'Инженер иш күнүнүн ичинде {phone} номерине чалат.',
    doneButton: 'Даяр',
    product: 'Товар',
    waDefault: 'Саламатсызбы! Күн станциясын тандагым келет.',
  },
  en: {
    title: 'Request a call back',
    intro: 'An engineer will call you within one business day, answer your questions and give you an exact price. The site visit is free.',
    attached: 'We’ll attach: ',
    name: 'Name',
    phone: 'Phone',
    phonePlaceholder: '0555 123 456',
    interest: 'What you need',
    package: 'Package',
    packageUnknown: 'Not sure yet',
    note: 'Comment',
    optional: 'optional',
    notePlaceholder: 'Address, a good time to call',
    submit: 'Send request',
    sending: 'Sending…',
    consent: 'By pressing the button, you agree that we may call this number.',
    or: 'Or',
    whatsapp: 'message us on WhatsApp',
    close: 'Close',
    interests: {
      station: 'Turnkey system',
      winter: 'Winter battery',
      ev: 'EV charging',
      product: 'Catalog item',
      consult: 'Consultation',
    },
    packages: { antiblackout: 'Anti-Blackout', comfort: 'Home Comfort', clean: 'Clean Home', farmer: 'Farm & Off-Grid' },
    errors: {
      name_required: 'Please tell us your name',
      name_long: 'The name is too long',
      name_invalid: 'The name should contain letters',
      phone_invalid: 'Check the number: 0555 123 456',
      note_long: 'The comment is over 1,000 characters',
    },
    errorNetwork: 'Couldn’t send: no connection to the server. Try again or message us on WhatsApp.',
    errorServer: 'The server didn’t accept the request. Try again later or message us on WhatsApp.',
    doneTitle: 'Request #{id} received',
    doneTitleNoId: 'Request received',
    doneText: 'An engineer will call {phone} within one business day.',
    doneButton: 'Done',
    product: 'Item',
    waDefault: 'Hello! I’d like to choose a solar power system.',
  },
};

const T = TEXTS[LANG];

/* ---------- Окно ---------- */

const ICON_CLOSE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ICON_DONE = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="lead-done__tick" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(pointer: fine)');

let dialog = null;
let els = {};
let context = null;
let returnFocus = null;
let busy = false;

// Экранирование для текста, который вставляем в разметку окна (наши же тексты, но на всякий случай)
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function options(map, selected) {
  return Object.entries(map)
    .map(([value, label]) => '<option value="' + value + '"' + (value === selected ? ' selected' : '') + '>' + esc(label) + '</option>')
    .join('');
}

function build() {
  dialog = document.createElement('dialog');
  dialog.className = 'lead-dialog';
  dialog.setAttribute('aria-labelledby', 'lead-title');
  dialog.innerHTML =
    '<div class="lead-dialog__box">' +
      '<button class="lead-dialog__close" type="button" aria-label="' + esc(T.close) + '">' + ICON_CLOSE + '</button>' +
      '<form class="lead-form" novalidate>' +
        '<h2 class="lead-form__title" id="lead-title">' + esc(T.title) + '</h2>' +
        '<p class="lead-form__intro">' + esc(T.intro) + '</p>' +
        '<p class="lead-form__attached" hidden>' + ICON_CHECK + '<span></span></p>' +
        '<div class="lead-form__row">' +
          '<div class="field">' +
            '<label for="lead-name">' + esc(T.name) + '</label>' +
            '<input id="lead-name" name="name" type="text" autocomplete="name" maxlength="80" required aria-describedby="lead-name-error">' +
            '<p class="field__error" id="lead-name-error"></p>' +
          '</div>' +
          '<div class="field">' +
            '<label for="lead-phone">' + esc(T.phone) + '</label>' +
            '<input id="lead-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" required placeholder="' + esc(T.phonePlaceholder) + '" aria-describedby="lead-phone-error">' +
            '<p class="field__error" id="lead-phone-error"></p>' +
          '</div>' +
        '</div>' +
        '<div class="lead-form__row">' +
          '<div class="field field--select">' +
            '<label for="lead-interest">' + esc(T.interest) + '</label>' +
            '<select id="lead-interest" name="interest">' + options(T.interests, 'station') + '</select>' +
          '</div>' +
          '<div class="field field--select" data-package-field>' +
            '<label for="lead-package">' + esc(T.package) + '</label>' +
            '<select id="lead-package" name="package"><option value="">' + esc(T.packageUnknown) + '</option>' + options(T.packages) + '</select>' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label for="lead-note">' + esc(T.note) + ' <span>— ' + esc(T.optional) + '</span></label>' +
          '<textarea id="lead-note" name="note" rows="2" maxlength="1000" placeholder="' + esc(T.notePlaceholder) + '" aria-describedby="lead-note-error"></textarea>' +
          '<p class="field__error" id="lead-note-error"></p>' +
        '</div>' +
        // Ловушка для ботов: человек это поле не видит
        '<div class="lead-form__trap" aria-hidden="true"><label>Website <input name="website" type="text" tabindex="-1" autocomplete="off"></label></div>' +
        '<p class="lead-form__error" role="alert" hidden></p>' +
        '<button class="btn btn--sun btn--big btn--wide lead-form__submit" type="submit">' + esc(T.submit) + '</button>' +
        '<p class="lead-form__small">' + esc(T.consent) + ' ' + esc(T.or) + ' <a class="lead-form__wa" href="#" target="_blank" rel="noopener">' + esc(T.whatsapp) + '</a>.</p>' +
      '</form>' +
      '<div class="lead-done" hidden aria-live="polite">' +
        '<span class="lead-done__icon">' + ICON_DONE + '</span>' +
        '<h2 class="lead-done__title" tabindex="-1"></h2>' +
        '<p class="lead-done__text"></p>' +
        '<button class="btn btn--light btn--big btn--wide" type="button" data-lead-close>' + esc(T.doneButton) + '</button>' +
      '</div>' +
    '</div>';
  document.body.append(dialog);

  const $ = (selector) => dialog.querySelector(selector);
  els = {
    box: $('.lead-dialog__box'),
    form: $('.lead-form'),
    attached: $('.lead-form__attached'),
    attachedText: $('.lead-form__attached span'),
    name: $('#lead-name'),
    phone: $('#lead-phone'),
    interest: $('#lead-interest'),
    package: $('#lead-package'),
    packageField: $('[data-package-field]'),
    note: $('#lead-note'),
    trap: $('input[name="website"]'),
    error: $('.lead-form__error'),
    submit: $('.lead-form__submit'),
    wa: $('.lead-form__wa'),
    done: $('.lead-done'),
    doneTitle: $('.lead-done__title'),
    doneText: $('.lead-done__text'),
  };

  $('.lead-dialog__close').addEventListener('click', close);
  $('[data-lead-close]').addEventListener('click', close);
  // Esc закрывает окно с той же анимацией
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  // Клик по затемнению вокруг окна
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });

  els.interest.addEventListener('change', syncPackageField);
  els.phone.addEventListener('blur', () => {
    const phone = normalizePhone(els.phone.value);
    if (phone) els.phone.value = formatPhone(phone);
  });
  // Ошибка у поля пропадает, как только его начали исправлять
  [els.name, els.phone, els.note].forEach((input) => input.addEventListener('input', () => setFieldError(input, null)));

  els.form.addEventListener('submit', submit);
}

// Пакет имеет смысл только для станции и аккумулятора на зиму
function syncPackageField() {
  const show = els.interest.value === 'station' || els.interest.value === 'winter';
  els.packageField.hidden = !show;
}

function setFieldError(input, code) {
  const box = document.getElementById(input.id + '-error');
  input.setAttribute('aria-invalid', code ? 'true' : 'false');
  if (box) box.textContent = code ? T.errors[code] || '' : '';
}

function showFormError(text) {
  els.error.textContent = text || '';
  els.error.hidden = !text;
}

/* ---------- Откуда открыли: пакет, расчет, товар ---------- */

function readContext(trigger) {
  const kind = trigger.dataset.lead;
  const ctx = {
    source: { pkg: 'packages', product: 'catalog' }[kind] || kind,
    interest: 'station',
    package: trigger.dataset.leadPackage || '',
    summary: trigger.dataset.leadSummary || '',
    details: trigger.dataset.leadDetails || '',
    wa: trigger.dataset.wa || T.waDefault,
  };

  if (kind === 'pkg') {
    const winter = document.getElementById('packages')?.dataset.mode === 'winter';
    ctx.interest = winter ? 'winter' : 'station';
    if (winter && trigger.dataset.waWinter) ctx.wa = trigger.dataset.waWinter;
    ctx.summary = T.packages[ctx.package] || '';
  } else if (kind === 'winter') {
    ctx.interest = 'winter';
  } else if (kind === 'ev') {
    ctx.interest = 'ev';
  } else if (kind === 'final') {
    ctx.interest = 'consult';
  } else if (kind === 'product') {
    ctx.interest = 'product';
    const card = trigger.closest('.product');
    if (card) {
      const text = (selector) => card.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim() || '';
      const top = text('.product__top');
      const price = text('.product__price');
      ctx.summary = [top, price].filter(Boolean).join(' · ');
      ctx.details = T.product + ': ' + [top, text('h2'), text('.product__specs'), price].filter(Boolean).join(' — ');
    }
  }

  if (!['station', 'winter'].includes(ctx.interest)) ctx.package = '';
  if (!ctx.source || !['packages', 'quiz', 'sim', 'winter', 'ev', 'final', 'catalog'].includes(ctx.source)) ctx.source = 'other';
  return ctx;
}

function whatsappHref(text) {
  const number = typeof WHATSAPP_NUMBER !== 'undefined' ? WHATSAPP_NUMBER : '';
  return 'https://wa.me/' + number + '?text=' + encodeURIComponent(text);
}

/* ---------- Открыть и закрыть ---------- */

function open(trigger) {
  if (!dialog) build();
  context = readContext(trigger);
  returnFocus = trigger;

  // Свежая форма: имя и телефон оставляем, если человек уже вводил их
  els.form.hidden = false;
  els.done.hidden = true;
  showFormError('');
  [els.name, els.phone, els.note].forEach((input) => setFieldError(input, null));
  els.note.value = '';
  els.trap.value = '';
  els.interest.value = context.interest;
  els.package.value = context.package;
  syncPackageField();
  els.attached.hidden = !context.summary;
  els.attachedText.textContent = context.summary;
  els.wa.href = whatsappHref(context.wa);

  dialog.classList.remove('is-open', 'is-closing');
  dialog.showModal();
  document.documentElement.classList.add('has-dialog');
  els.box.scrollTop = 0;
  // На телефоне не открываем клавиатуру сразу — сначала человек видит окно целиком
  if (finePointer.matches) (els.name.value ? els.phone : els.name).focus();
  requestAnimationFrame(() => dialog.classList.add('is-open'));
}

function close() {
  if (!dialog || !dialog.open || dialog.classList.contains('is-closing')) return;
  dialog.classList.remove('is-open');
  dialog.classList.add('is-closing');
  window.setTimeout(() => {
    dialog.close();
    dialog.classList.remove('is-closing');
    document.documentElement.classList.remove('has-dialog');
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
  }, reduceMotion.matches ? 0 : 160);
}

/* ---------- Отправка ---------- */

async function submit(event) {
  event.preventDefault();
  if (busy) return;

  const payload = {
    name: els.name.value,
    phone: els.phone.value,
    interest: els.interest.value,
    package: els.packageField.hidden ? '' : els.package.value,
    note: els.note.value,
    details: context.details,
    source: context.source,
    lang: LANG,
    website: els.trap.value,
  };

  // Сначала проверяем в браузере — по тем же правилам, что и сервер
  const check = validateLead(payload);
  showFormError('');
  [els.name, els.phone, els.note].forEach((input) => setFieldError(input, check.ok ? null : check.errors[input.name]));
  if (!check.ok) {
    const first = [els.name, els.phone, els.note].find((input) => check.errors[input.name]);
    if (first) first.focus();
    return;
  }

  setBusy(true);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.ok) {
      showDone(data.id, check.lead.phone);
    } else if (response.status === 400 && data.fields) {
      [els.name, els.phone, els.note].forEach((input) => setFieldError(input, data.fields[input.name] || null));
    } else {
      showFormError(T.errorServer);
    }
  } catch {
    showFormError(T.errorNetwork);
  } finally {
    window.clearTimeout(timer);
    setBusy(false);
  }
}

function setBusy(on) {
  busy = on;
  els.submit.disabled = on;
  els.submit.setAttribute('aria-busy', String(on));
  els.submit.textContent = on ? T.sending : T.submit;
}

function showDone(id, phone) {
  els.doneTitle.textContent = id ? T.doneTitle.replace('{id}', id) : T.doneTitleNoId;
  els.doneText.textContent = T.doneText.replace('{phone}', formatPhone(phone));
  els.form.hidden = true;
  els.done.hidden = false;
  els.done.classList.remove('is-shown');
  void els.done.offsetWidth; // галочка рисуется заново при каждой заявке
  els.done.classList.add('is-shown');
  els.doneTitle.focus({ preventScroll: true });
}

/* ---------- Кнопки на странице ---------- */

// Знак для js/script.js: форма загрузилась, запасной переход в WhatsApp не нужен
window.KUN_LEAD_FORM = true;

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-lead]');
  if (!trigger) return;
  event.preventDefault();
  open(trigger);
});
