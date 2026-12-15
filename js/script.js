/* =========================================================
   СКРИПТЫ САЙТА
   Цифры (цены, телефон, кредит) берутся из js/data.js

   1. Помощники
   2. Кнопки WhatsApp и телефон
   3. Цены и состав пакетов, переключатель «Купить / На зиму»
   4. Мобильное меню
   5. Фильтр каталога
   6. Квиз «Подбор по технике»
   7. Иконки
   8. Симулятор лимита мощности
   9. Переключатель темы
   10. Шапка при прокрутке
   11. Плавное появление блоков
   12. Плавная прокрутка колесом мыши

   Форма заявки (окно, отправка на сервер) — отдельный файл js/lead.js
   ========================================================= */

/* ---------- 1. Помощники ---------- */

// Формат чисел по языку страницы: RU и KY — «450 000» и «1,5», EN — «450,000» и «1.5»
const LOCALE = document.documentElement.lang === 'en' ? 'en-US' : 'ru-RU';

// 450000 → «450 000»
function formatNumber(number) {
  return Math.round(number).toLocaleString(LOCALE);
}

// Подставляет значения в шаблон: fillTemplate('от {price} сом', { price: '1 000' }) → «от 1 000 сом»
function fillTemplate(template, values) {
  for (const key in values) {
    template = template.replace('{' + key + '}', values[key]);
  }
  return template;
}

// Ежемесячный платеж по кредиту (одинаковыми платежами), округляем вверх до 10 сом
function monthlyPayment(price) {
  const rate = CREDIT_RATE / 12;
  const payment = (price * rate) / (1 - Math.pow(1 + rate, -CREDIT_MONTHS));
  return Math.ceil(payment / 10) * 10;
}

// Ссылка на чат WhatsApp с готовым текстом сообщения
function whatsappLink(text) {
  return 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(text);
}

/* ---------- 2. Кнопки WhatsApp и телефон ---------- */

// У каждой кнопки WhatsApp в HTML есть data-wa="текст сообщения"
document.querySelectorAll('a[data-wa]').forEach((link) => {
  link.href = whatsappLink(link.dataset.wa);
});

// Кнопки заявки (data-lead) открывают форму из js/lead.js. Если форма не загрузилась
// (например, страницу открыли двойным щелчком по файлу, без сервера), кнопка ведет в WhatsApp
document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-lead]');
  if (!trigger || window.KUN_LEAD_FORM) return;
  const winter = trigger.dataset.waWinter && document.getElementById('packages')?.dataset.mode === 'winter';
  window.open(whatsappLink(winter ? trigger.dataset.waWinter : trigger.dataset.wa || ''), '_blank', 'noopener');
});

// Ссылки с классом js-phone получают номер телефона из data.js
document.querySelectorAll('.js-phone').forEach((link) => {
  link.href = 'tel:' + PHONE.replace(/\s/g, '');
  link.textContent = PHONE;
});

/* ---------- 3. Цены и состав пакетов ---------- */

// Пример из HTML: <span data-package="comfort" data-template="от {price} сом"></span>
// Можно использовать {price}, {monthly}, {months}, {inverter}, {battery}, {panels}, {kw}
// и {rent} — аренда на зиму в месяц (WINTER_RENT в data.js)
function packageValues(key) {
  const pack = PACKAGES[key];
  return {
    price: formatNumber(pack.price),
    monthly: formatNumber(monthlyPayment(pack.price)),
    months: CREDIT_MONTHS,
    inverter: pack.inverter,
    battery: pack.battery,
    panels: pack.panels,
    kw: ((pack.panels * PANEL_WATTS) / 1000).toLocaleString(LOCALE, { maximumFractionDigits: 1 }),
    rent: WINTER_RENT[key] ? formatNumber(WINTER_RENT[key]) : '',
  };
}

// mode: 'buy' — купить станцию, 'winter' — аккумулятор на зиму.
// В режиме 'winter' берется шаблон data-winter-template, если он есть у элемента
function renderPackages(mode) {
  document.querySelectorAll('[data-package]').forEach((element) => {
    const useWinter = mode === 'winter' && element.dataset.winterTemplate !== undefined;
    element.textContent = fillTemplate(useWinter ? element.dataset.winterTemplate : element.dataset.template, packageValues(element.dataset.package));
  });
}
renderPackages('buy');

// Цена аренды в тексте: <span data-winter-package="antiblackout" data-template="от {rent} сом в месяц"></span>
document.querySelectorAll('[data-winter-package]').forEach((element) => {
  element.textContent = fillTemplate(element.dataset.template, packageValues(element.dataset.winterPackage));
});

// Переключатель «Купить станцию / На зиму» в разделе #packages
(function () {
  const section = document.getElementById('packages');
  if (!section) return;
  const buttons = section.querySelectorAll('.mode button');

  // Белая «таблетка», которая переезжает под выбранную кнопку (css/style.css, .mode__thumb)
  const modeBox = section.querySelector('.mode');
  let thumb = null;
  function placeThumb() {
    const active = modeBox.querySelector('[aria-pressed="true"]');
    if (!thumb || !active) return;
    thumb.style.width = active.offsetWidth + 'px';
    thumb.style.height = active.offsetHeight + 'px';
    thumb.style.transform = 'translate(' + active.offsetLeft + 'px, ' + active.offsetTop + 'px)';
  }
  if (modeBox) {
    thumb = document.createElement('span');
    thumb.className = 'mode__thumb';
    thumb.setAttribute('aria-hidden', 'true');
    modeBox.prepend(thumb);
    thumb.style.transition = 'none'; // первая расстановка — без анимации
    placeThumb();
    modeBox.classList.add('has-thumb');
    void thumb.offsetWidth;
    thumb.style.transition = '';
    // Ширина кнопок меняется с размером окна и шрифтом — пересчитываем
    if ('ResizeObserver' in window) new ResizeObserver(placeThumb).observe(modeBox);
  }

  function setMode(mode) {
    if (section.dataset.mode !== mode) {
      // Короткая смена цен с легким размытием (css/style.css, раздел 10)
      section.classList.remove('is-switching');
      void section.offsetWidth; // перезапуск анимации, если переключают быстро
      section.classList.add('is-switching');
    }
    section.dataset.mode = mode;
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
    placeThumb();
    renderPackages(mode);
    section.querySelectorAll('[data-wa-winter]').forEach((link) => {
      link.href = whatsappLink(mode === 'winter' ? link.dataset.waWinter : link.dataset.wa);
    });
  }

  buttons.forEach((button) => button.addEventListener('click', () => setMode(button.dataset.mode)));
  // Кнопка «Цены на зиму» в разделе #winter сразу включает нужный режим
  document.querySelectorAll('[data-show-mode]').forEach((link) => {
    link.addEventListener('click', () => setMode(link.dataset.showMode));
  });
})();

// Условия кредита: <span data-credit data-template="{months} мес, {rate}% годовых"></span>
document.querySelectorAll('[data-credit]').forEach((element) => {
  element.textContent = fillTemplate(element.dataset.template, {
    months: CREDIT_MONTHS,
    rate: Math.round(CREDIT_RATE * 100),
  });
});

/* ---------- 4. Мобильное меню ---------- */

const menuButton = document.querySelector('.menu-button');

if (menuButton) {
  menuButton.addEventListener('click', () => {
    const isOpen = document.body.classList.toggle('menu-open');
    menuButton.setAttribute('aria-expanded', isOpen);
  });

  // После клика по пункту меню закрываем его
  document.querySelectorAll('.nav a').forEach((link) => {
    link.addEventListener('click', () => {
      document.body.classList.remove('menu-open');
      menuButton.setAttribute('aria-expanded', false);
      syncThemeColor();
    });
  });
}

/* ---------- 5. Фильтр каталога ---------- */

// У кнопки data-filter="coal", у товара data-tags="outages coal"
const filterButtons = document.querySelectorAll('.filter');

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const tag = button.dataset.filter;

    filterButtons.forEach((other) => other.classList.toggle('filter--active', other === button));

    document.querySelectorAll('.product').forEach((product) => {
      const tags = product.dataset.tags.split(' ');
      product.hidden = tag !== 'all' && !tags.includes(tag);
    });
  });
});

/* ---------- 6. Квиз «Подбор по технике» ---------- */

const quiz = document.querySelector('.quiz');

if (quiz) {
  setupQuiz();
}

function setupQuiz() {
  const steps = quiz.querySelectorAll('.quiz__step');
  const questions = quiz.querySelector('.quiz__questions');
  const result = quiz.querySelector('.quiz__result');
  const stepNumber = quiz.querySelector('.quiz__step-number');
  const progressBar = quiz.querySelector('.quiz__progress-bar');
  const errorText = quiz.querySelector('.quiz__error');
  const backButton = quiz.querySelector('.quiz__back');
  const nextButton = quiz.querySelector('.quiz__next');
  const nextText = quiz.querySelector('.quiz__next-text');
  let current = 0;

  // Показать шаг номер index (0, 1, 2)
  function showStep(index) {
    current = index;
    steps.forEach((step, i) => {
      step.hidden = i !== index;
    });
    stepNumber.textContent = index + 1;
    // Полоска на всю ширину, лишнее справа срезается — так она растет плавно (css/style.css)
    const done = ((index + 1) / steps.length) * 100;
    progressBar.style.clipPath = 'inset(0 ' + (100 - done).toFixed(2) + '% 0 0 round 999px)';
    backButton.hidden = index === 0;
    nextText.textContent = index === steps.length - 1 ? nextText.dataset.last : nextText.dataset.next;
    errorText.hidden = true;
  }

  // Отмеченные варианты (кроме спрятанных)
  function checkedInputs(name) {
    const inputs = quiz.querySelectorAll('input[name="' + name + '"]:checked');
    return Array.from(inputs).filter((input) => !input.closest('.option').hidden);
  }

  // Название варианта, как оно написано на странице
  function optionName(input) {
    return input.closest('.option').querySelector('.option__name').textContent.trim();
  }

  // Прячем варианты, которые не подходят выбранному месту (например, полив для квартиры)
  function filterByPlace() {
    const place = checkedInputs('place')[0].value;
    quiz.querySelectorAll('.option[data-places]').forEach((option) => {
      const fits = option.dataset.places.split(' ').includes(place);
      option.hidden = !fits;
      if (!fits) {
        option.querySelector('input').checked = false;
      }
    });
  }

  nextButton.addEventListener('click', () => {
    const answered = Array.from(steps[current].querySelectorAll('input')).some(
      (input) => input.checked && !input.closest('.option').hidden,
    );
    if (!answered) {
      errorText.hidden = false;
      return;
    }
    if (current === 0) {
      filterByPlace();
    }
    if (current < steps.length - 1) {
      showStep(current + 1);
    } else {
      showResult();
    }
  });

  backButton.addEventListener('click', () => showStep(current - 1));

  quiz.addEventListener('change', () => {
    errorText.hidden = true;
  });

  // Расчет станции по ответам
  function calculate(place, ids, backup) {
    // Пиковая нагрузка: самая мощная техника целиком, остальная — на 60 % (все сразу не включают)
    const watts = ids.map((id) => APPLIANCES[id].watts).sort((a, b) => b - a);
    let peakKw = 0;
    watts.forEach((w, i) => {
      peakKw += (i === 0 ? w : w * 0.6) / 1000;
    });

    // Пакет: ферма или «сети нет» — «Фермер», иначе по самой «тяжелой» технике
    let packageId = 'farmer';
    if (place !== 'farm' && backup !== 'offgrid') {
      const levels = ['antiblackout', 'comfort', 'clean'];
      let level = 0;
      ids.forEach((id) => {
        level = Math.max(level, APPLIANCES[id].level);
      });
      // Не хватает мощности инвертора — берем пакет мощнее
      while (level < 2 && peakKw > PACKAGES[levels[level]].inverter) {
        level++;
      }
      packageId = levels[level];
    }
    const pack = PACKAGES[packageId];
    const offGrid = packageId === 'farmer';

    // Аккумулятор: сколько энергии нужно технике, которую держим при отключении
    let kwhPerDay = 0;
    ids.forEach((id) => {
      if (APPLIANCES[id].onBattery) kwhPerDay += APPLIANCES[id].kwhPerDay;
    });
    const hours = offGrid ? BACKUP_HOURS.offgrid : BACKUP_HOURS[backup];
    const neededKwh = (kwhPerDay * hours) / 24 / 0.9; // используем 90 % емкости
    let extra = Math.ceil(Math.max(0, neededKwh - pack.battery) / EXTRA_BATTERY.kwh);
    extra = Math.min(extra, EXTRA_BATTERY.max);
    const batteryKwh = pack.battery + extra * EXTRA_BATTERY.kwh;

    return {
      packageId: packageId,
      pack: pack,
      offGrid: offGrid,
      extra: extra,
      batteryKwh: batteryKwh,
      // сколько часов продержится без сети (null — нечего держать на аккумуляторе)
      autonomy: kwhPerDay > 0 ? Math.floor((batteryKwh * 0.9 * 24) / kwhPerDay) : null,
      // техника, которая работает только от солнца и сети
      gridOnly: offGrid ? [] : ids.filter((id) => !APPLIANCES[id].onBattery),
      price: pack.price + extra * EXTRA_BATTERY.price,
    };
  }

  // Заполняет элемент результата по его шаблону data-template
  function fillById(id, values) {
    const element = document.getElementById(id);
    element.textContent = fillTemplate(element.dataset.template, values);
    return element;
  }

  function showResult() {
    const placeInput = checkedInputs('place')[0];
    const backupInput = checkedInputs('backup')[0];
    const applianceInputs = checkedInputs('appliances');
    const ids = applianceInputs.map((input) => input.value);
    const r = calculate(placeInput.value, ids, backupInput.value);

    // Название пакета берем из его карточки на странице
    const packageName = document.getElementById('pkg-' + r.packageId).dataset.name;
    const title = fillById('result-title', { name: packageName });

    // Отмеченная техника
    // (список отмеченной техники убран из результата — если вернуть <ul id="result-chips">, он заполнится)
    const chips = document.getElementById('result-chips');
    if (chips) {
      chips.innerHTML = '';
      applianceInputs.forEach((input) => {
        const item = document.createElement('li');
        item.textContent = optionName(input);
        chips.append(item);
      });
    }

    // Сколько продержится без сети
    const autonomy = document.getElementById('result-autonomy');
    autonomy.parentElement.hidden = r.autonomy === null && !r.offGrid;
    if (r.offGrid) {
      autonomy.textContent = autonomy.dataset.offgrid;
    } else if (r.autonomy >= 48) {
      autonomy.textContent = autonomy.dataset.long;
    } else {
      autonomy.textContent = fillTemplate(autonomy.dataset.template, { hours: r.autonomy });
    }

    // Добавленные модули аккумулятора
    const extraNote = fillById('result-extra', { kwh: r.extra * EXTRA_BATTERY.kwh });
    extraNote.parentElement.hidden = r.extra === 0;

    // Техника, которую питаем только от солнца и сети
    const gridNames = applianceInputs
      .filter((input) => r.gridOnly.includes(input.value))
      .map((input) => optionName(input).toLowerCase());
    const gridNote = fillById('result-grid', { items: gridNames.join(', ') });
    gridNote.parentElement.hidden = gridNames.length === 0;

    // Что внутри
    const kw = ((r.pack.panels * PANEL_WATTS) / 1000).toLocaleString(LOCALE, { maximumFractionDigits: 1 });
    fillById('result-inverter', { inverter: r.pack.inverter });
    fillById('result-battery', { battery: r.batteryKwh });
    fillById('result-panels', { panels: r.pack.panels, kw: kw });

    // Цена и кредит
    const price = fillById('result-price', { price: formatNumber(r.price) });
    fillById('result-monthly', { monthly: formatNumber(monthlyPayment(r.price)), months: CREDIT_MONTHS });

    // Расчет для заявки и для WhatsApp: вопросы и ответы, как на странице
    const question = (i) => steps[i].querySelector('.quiz__title').textContent.trim();
    const answers = [
      question(0) + ' — ' + optionName(placeInput),
      question(1) + ' — ' + applianceInputs.map(optionName).join(', '),
      question(2) + ' — ' + optionName(backupInput),
      title.textContent + ': ' + price.textContent,
    ];
    // Кнопка «Получить точную смету» открывает форму заявки (js/lead.js) — расчет уйдет в базу вместе с заявкой
    const leadButton = document.getElementById('result-lead');
    const waText = [leadButton.dataset.intro].concat(answers).join('\n');
    leadButton.dataset.leadPackage = r.packageId;
    leadButton.dataset.leadSummary = packageName + ' · ' + price.textContent;
    leadButton.dataset.leadDetails = answers.join('\n');
    leadButton.dataset.wa = waText;

    // Нижняя кнопка WhatsApp на телефоне тоже отправляет этот расчет
    const mobileWa = document.querySelector('.mobile-bar .btn--wa');
    if (mobileWa) mobileWa.href = whatsappLink(waText);

    document.getElementById('result-package-link').href = '#pkg-' + r.packageId;

    questions.hidden = true;
    result.hidden = false;
    quiz.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // «Пройти заново»
  document.getElementById('result-restart').addEventListener('click', () => {
    quiz.querySelectorAll('input').forEach((input) => {
      input.checked = false;
    });
    quiz.querySelectorAll('.option').forEach((option) => {
      option.hidden = false;
    });
    result.hidden = true;
    questions.hidden = false;
    showStep(0);
  });

  showStep(0);
}

/* ---------- 8. Симулятор лимита мощности ---------- */

// Лимит в часы пик (7–9 и 18–22). Вечерний пик — 4 часа, столько аккумулятор отдает сверх лимита.
(function () {
  const root = document.getElementById('limit');
  if (!root) return;

  const SCALE_KW = 13; // сколько кВт помещается в полоску
  const PEAK_HOURS = 4;
  const num = (n) => n.toLocaleString(LOCALE, { maximumFractionDigits: 1 });
  const share = (kw) => Math.min(100, Math.max(0, (kw / SCALE_KW) * 100)); // доля полоски, %
  const pct = (kw) => share(kw) + '%';

  const boxes = root.querySelectorAll('input[data-kw]');
  const rowNow = document.getElementById('row-now');
  const rowSolar = document.getElementById('row-solar');
  const needEl = document.getElementById('sim-need');
  const priceEl = document.getElementById('sim-price');
  const rentEl = document.getElementById('sim-rent');
  const leadEl = document.getElementById('sim-lead'); // «Получить расчет» — форма заявки (js/lead.js)

  // parts — отрезки [начало, длина] в кВт. Отрезок занимает всю дорожку,
  // а видимую часть вырезает clip-path: так полоска меняется плавно (css/style.css, .meter__fill)
  function setRow(row, parts, limit, text, icon) {
    row.querySelectorAll('.meter__fill').forEach((fill, i) => {
      const from = share(parts[i][0]);
      const to = share(parts[i][0] + parts[i][1]);
      fill.style.clipPath = 'inset(0 ' + (100 - to).toFixed(2) + '% 0 ' + from.toFixed(2) + '% round 999px)';
    });
    row.querySelector('.meter__limit').style.left = pct(limit);
    row.querySelector('.meter__text span').textContent = text;
    row.querySelector('.meter__text i, .meter__text svg').outerHTML = '<i data-lucide="' + icon + '"></i>';
  }

  // Подбор пакета: инвертор должен вытянуть превышение, аккумулятор — вечерний пик
  function pickPackage(excess, kwh) {
    for (const key of ['antiblackout', 'comfort', 'clean']) {
      const pack = PACKAGES[key];
      if (pack.inverter < excess) continue;
      const extra = Math.max(0, Math.ceil((kwh - pack.battery) / EXTRA_BATTERY.kwh));
      if (extra <= EXTRA_BATTERY.max) {
        return { key, extraKwh: extra * EXTRA_BATTERY.kwh, price: pack.price + extra * EXTRA_BATTERY.price };
      }
    }
    return null;
  }

  function update() {
    // Выбор лимита убрали ради простоты: считаем по 3 кВт (или по data-limit у секции)
    const limitInput = root.querySelector('input[name="limit"]:checked');
    const limit = limitInput ? Number(limitInput.value) : Number(root.dataset.limit || 3);
    let load = 0;
    boxes.forEach((box) => { if (box.checked) load += Number(box.dataset.kw); });
    load = Math.round(load * 10) / 10;

    const over = Math.max(0, Math.round((load - limit) * 10) / 10);
    const grid = Math.min(load, limit);
    const d = root.dataset;
    const unit = ' ' + d.kw;

    // Без станции: все, что выше лимита, — это отключение
    const tripped = over > 0;
    rowNow.classList.toggle('is-tripped', tripped);
    setRow(rowNow, [[0, grid], [limit, over]], limit,
      tripped ? fillTemplate(d.tripped, { over: num(over) }) : fillTemplate(d.within, { load: num(load) }),
      tripped ? 'zap-off' : 'check');

    // Со станцией: из сети не больше лимита, остальное — аккумулятор
    setRow(rowSolar, [[0, grid], [grid, over]], limit,
      over > 0 ? fillTemplate(d.solar, { grid: num(grid), batt: num(over) }) : fillTemplate(d.solarok, { grid: num(grid) }),
      'battery-charging');

    // Рекомендация
    const kwh = Math.ceil(over * PEAK_HOURS);
    let pack = null;
    if (over > 0) pack = pickPackage(over, kwh);
    rentEl.hidden = true;
    if (over === 0) {
      needEl.textContent = d.noexcess;
      priceEl.textContent = '';
    } else if (!pack) {
      needEl.textContent = d.none;
      priceEl.textContent = '';
    } else {
      const name = document.getElementById('pkg-' + pack.key).dataset.name;
      const extra = pack.extraKwh ? fillTemplate(d.extra, { kwh: pack.extraKwh }) : '';
      needEl.textContent = fillTemplate(d.need, { kwh: num(kwh), name: name, extra: extra });
      priceEl.textContent = fillTemplate(d.price, { price: formatNumber(pack.price) });
      // Тот же комплект без панелей — в аренду на зиму
      const rent = WINTER_RENT[pack.key] + (pack.extraKwh / EXTRA_BATTERY.kwh) * WINTER_EXTRA_BATTERY_RENT;
      rentEl.textContent = fillTemplate(d.rent, { rent: formatNumber(rent) });
      rentEl.hidden = false;
    }
    // Что отметил человек — уходит в заявку, чтобы инженер видел расчет
    const nowText = rowNow.querySelector('.meter__text span').textContent;
    leadEl.dataset.wa = fillTemplate(d.wa, { load: num(load), limit: limit });
    leadEl.dataset.leadPackage = pack ? pack.key : '';
    leadEl.dataset.leadSummary = pack ? needEl.textContent + ' ' + priceEl.textContent : '';
    leadEl.dataset.leadDetails = [nowText, needEl.textContent, priceEl.textContent, rentEl.hidden ? '' : rentEl.textContent]
      .filter(Boolean)
      .join('\n');
    if (window.lucide) lucide.createIcons();
  }

  root.addEventListener('change', update);
  update();
})();

/* ---------- 9. Переключатель темы ---------- */

// Выбор запоминается в браузере; при первом заходе берется тема системы (см. скрипт в <head>)
// Смена темы — короткое перетекание всей страницы (View Transitions), без резкой вспышки.
// Где браузер так не умеет — тема меняется сразу
function setTheme(next) {
  const html = document.documentElement;
  html.classList.add('theme-switching'); // цвета меняются разом, без отдельных анимаций кнопок
  html.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) { /* без запоминания */ }
  syncThemeColor();
  void html.offsetWidth;
  html.classList.remove('theme-switching');
}

document.querySelectorAll('.theme-toggle').forEach((button) => {
  button.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    if (document.startViewTransition) {
      document.startViewTransition(() => setTheme(next));
    } else {
      setTheme(next);
    }
  });
});

/* ---------- 10. Шапка при прокрутке ---------- */

// После прокрутки у шапки появляется тонкая линия снизу.
// Цвет строки состояния телефона (theme-color) совпадает с фоном страницы и темой.
const header = document.querySelector('.header');
const themeColorMetas = document.querySelectorAll('meta[name="theme-color"]');

function syncThemeColor() {
  const dark = document.documentElement.dataset.theme === 'dark';
  // Цвета совпадают с --bg в css/style.css
  const color = dark ? '#0f0f10' : '#f1f4f8';
  themeColorMetas.forEach((meta) => { meta.content = color; });
}

if (header) {
  const onScroll = () => {
    const scrolled = window.scrollY > 8;
    if (scrolled !== header.classList.contains('is-scrolled')) {
      header.classList.toggle('is-scrolled', scrolled);
      syncThemeColor();
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  syncThemeColor();
  if (menuButton) menuButton.addEventListener('click', syncThemeColor);
}

/* ---------- 11. Плавное появление блоков ---------- */

// Блоки ниже первого экрана мягко поднимаются на 16px, когда до них доходит прокрутка.
// Анимируем группы целиком (заголовок, сетку карточек), а не каждую карточку —
// так движения меньше и страница читается спокойнее. Соседние группы идут с шагом 60 мс.
// Что уже видно при загрузке — не трогаем, чтобы ничего не мигало.
const REVEAL = [
  '.section__head', '.pains', '.sim', '.winter__side', '.day', '.quiz',
  '.packages', '.smog__points', '.ev', '.wind__body', '.teaser__list', '.steps',
  '.faq__list', '.final__box', '.products', '.catalog-hint',
].join(',');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    let order = 0;
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const delay = Math.min(order, 3) * 60;
      el.style.transitionDelay = delay + 'ms';
      el.classList.add('is-visible');
      order++;
      observer.unobserve(el);
      // После появления (700 мс + задержка) возвращаем блоку его обычные эффекты (наведение и т.п.)
      setTimeout(() => {
        el.classList.remove('reveal', 'is-visible');
        el.style.transitionDelay = '';
      }, 700 + delay + 50);
    });
  }, { rootMargin: '0px 0px -10% 0px' });

  document.querySelectorAll(REVEAL).forEach((el) => {
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add('reveal');
    observer.observe(el);
  });
}

/* ---------- 12. Плавная прокрутка колесом мыши ---------- */

// Только колесо мыши на компьютере. Тачпад, телефон, клавиши, ползунок и ссылки-якоря
// прокручивают страницу как обычно, а при «Уменьшить движение» в системе всё выключено.
//
// Как устроено: каждый щелчок колеса двигает цель на свой шаг, а страница едет к цели
// и тормозит за DURATION мс. Скорость передается от щелчка к щелчку без скачков
// (кривая Эрмита: старт с текущей скоростью, финиш с нулевой), поэтому при быстром
// вращении страница разгоняется плавно, без рывков. Торможение заканчивается за конечное
// время, а не «бесконечно» (как у затухающих lerp), поэтому в конце страница не ползет
// по пикселю. Позиция округляется до пикселя экрана — текст при движении остается четким.
(function () {
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const html = document.documentElement;
  const DURATION = 440; // мс: дольше — «плывет», короче — почти как без сглаживания

  let animating = false;
  let moving = false; // кривая уже построена (после первого кадра)
  let pending = 0; // щелчки, пришедшие между кадрами, px
  let p0 = 0; // откуда едем, px
  let v0 = 0; // с какой скоростью стартовали, px/мс
  let p1 = 0; // куда едем, px
  let t0 = 0; // когда стартовали (время кадра)
  let dur = DURATION; // за сколько мс доедем (короче, если цель близко, а скорость большая)
  let lastSet = 0; // куда мы сами прокрутили в прошлом кадре
  let trackpadUntil = 0;

  // Позиция и скорость на момент now: кубическая кривая Эрмита
  function sample(now) {
    const s = Math.min(1, Math.max(0, (now - t0) / dur));
    const d = p1 - p0;
    const p = p0 + v0 * dur * (s - 2 * s * s + s * s * s) + d * (3 * s * s - 2 * s * s * s);
    const v = v0 * (1 - 4 * s + 3 * s * s) + (d / dur) * (6 * s - 6 * s * s);
    return { p: p, v: v, done: s >= 1 };
  }

  function stop() {
    pending = 0;
    if (!animating) return;
    animating = false;
    moving = false;
    html.style.scrollBehavior = '';
  }

  // Новые щелчки встраиваются в движение в начале кадра — по часам кадра, без скачка
  function retarget(now) {
    const max = html.scrollHeight - window.innerHeight;
    const state = moving ? sample(now) : { p: window.scrollY, v: 0 };
    const target = Math.max(0, Math.min(max, (moving ? p1 : state.p) + pending));
    const dist = target - state.p;
    pending = 0;

    // Первый щелчок или поворот колеса в обратную сторону — сразу в движение с ровным торможением.
    // Иначе продолжаем с текущей скоростью; если цель близко, тормозим быстрее, а не срезаем скорость.
    // Так в конце всегда ровное торможение до нуля, без перелета и без «ползания» по пикселю
    let v = state.v;
    dur = DURATION;
    const fresh = !moving || v * dist <= 0;
    if (fresh) v = (2 * dist) / DURATION;
    else if (Math.abs(v) * DURATION > 2 * Math.abs(dist)) {
      dur = (2 * dist) / v;
      if (dur < 60) {
        dur = 60;
        v = (2 * dist) / dur;
      }
    }

    // Первый щелчок считаем начатым кадр назад — страница трогается в этом же кадре
    t0 = moving ? now : now - 16;
    p0 = state.p;
    v0 = v;
    p1 = target;
    moving = true;
  }

  // Колесо дает крупные целые шаги по вертикали, тачпад — мелкие и дробные, часто вбок
  function isMouseWheel(e) {
    if (e.deltaMode !== 0) return true; // строки или страницы — так присылает колесо Firefox
    if (e.deltaX !== 0) return false;
    const d = Math.abs(e.deltaY);
    return d >= 40 && (Number.isInteger(d) || (e.wheelDeltaY && e.wheelDeltaY % 120 === 0));
  }

  // Можно ли прокрутить вложенный блок в эту сторону — тогда он крутится сам, как обычно
  function scrollsInside(el, dy) {
    for (; el && el !== document.body && el !== html; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      const overflow = getComputedStyle(el).overflowY;
      if (overflow !== 'auto' && overflow !== 'scroll') continue;
      if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
    }
    return false;
  }

  function frame(now) {
    if (!animating) return;
    // Страницу прокрутил кто-то другой (ползунок, клавиши, поиск по странице) — уступаем
    if (Math.abs(window.scrollY - lastSet) > 2) {
      stop();
      return;
    }
    if (pending !== 0) retarget(now);
    if (!moving) {
      stop();
      return;
    }
    const state = sample(now);
    const dpr = window.devicePixelRatio || 1;
    window.scrollTo(0, state.done ? p1 : Math.round(state.p * dpr) / dpr);
    lastSet = window.scrollY;
    if (state.done) {
      stop();
      return;
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('wheel', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // масштаб, прокрутка вбок
    // Открыто меню или окно заявки — страницу под ними не крутим
    if (!finePointer.matches || reduceMotion.matches || document.body.classList.contains('menu-open') || html.classList.contains('has-dialog')) {
      stop();
      return;
    }
    const now = performance.now();
    if (!isMouseWheel(e)) {
      trackpadUntil = now + 300; // тачпад: и его инерцию тоже не трогаем
      stop();
      return;
    }
    if (now < trackpadUntil) {
      stop();
      return;
    }

    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 40;
    else if (e.deltaMode === 2) dy *= window.innerHeight * 0.9;
    if (scrollsInside(e.target, dy)) {
      stop();
      return;
    }

    e.preventDefault();
    if (!animating) {
      const max = html.scrollHeight - window.innerHeight;
      const y = window.scrollY;
      if ((dy < 0 && y <= 0) || (dy > 0 && y >= max - 0.5)) return; // уже у края страницы
      animating = true;
      moving = false;
      lastSet = y;
      html.style.scrollBehavior = 'auto'; // наша анимация вместо встроенной
      requestAnimationFrame(frame);
    }
    pending += dy;
  }, { passive: false });

  // Любое другое действие пользователя сразу останавливает плавную прокрутку
  ['keydown', 'pointerdown', 'touchstart'].forEach((type) => {
    window.addEventListener(type, stop, { capture: true, passive: true });
  });
})();

/* ---------- 7. Иконки ---------- */

// <i data-lucide="sun"></i> превращается в иконку. Все иконки: https://lucide.dev/icons
if (window.lucide) {
  lucide.createIcons();
}

// Страница готова: с этого момента иконки и карточки, которые появляются, делают это плавно
// (до этого класса при загрузке ничего не анимируется — css/style.css, раздел 18)
requestAnimationFrame(() => {
  requestAnimationFrame(() => document.documentElement.classList.add('ui-ready'));
});
