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
   12. Ползунок «смог / чистый воздух»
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
document.querySelectorAll('[data-wa]').forEach((link) => {
  link.href = whatsappLink(link.dataset.wa);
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

  function setMode(mode) {
    section.dataset.mode = mode;
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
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
    progressBar.style.width = ((index + 1) / steps.length) * 100 + '%';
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
    const chips = document.getElementById('result-chips');
    chips.innerHTML = '';
    applianceInputs.forEach((input) => {
      const item = document.createElement('li');
      item.textContent = optionName(input);
      chips.append(item);
    });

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

    // Сообщение в WhatsApp: вопросы и ответы, как на странице
    const question = (i) => steps[i].querySelector('.quiz__title').textContent.trim();
    const waButton = document.getElementById('result-wa');
    const message = [
      waButton.dataset.intro,
      question(0) + ' — ' + optionName(placeInput),
      question(1) + ' — ' + applianceInputs.map(optionName).join(', '),
      question(2) + ' — ' + optionName(backupInput),
      title.textContent + ': ' + price.textContent,
    ];
    waButton.href = whatsappLink(message.join('\n'));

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
  const pct = (kw) => Math.min(100, (kw / SCALE_KW) * 100) + '%';

  const boxes = root.querySelectorAll('input[data-kw]');
  const rowNow = document.getElementById('row-now');
  const rowSolar = document.getElementById('row-solar');
  const needEl = document.getElementById('sim-need');
  const priceEl = document.getElementById('sim-price');
  const rentEl = document.getElementById('sim-rent');
  const waEl = document.getElementById('sim-wa');

  function setRow(row, parts, limit, text, icon) {
    row.querySelectorAll('.meter__fill').forEach((fill, i) => {
      fill.style.left = pct(parts[i][0]);
      fill.style.width = pct(parts[i][1]);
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
    const limit = Number(root.querySelector('input[name="limit"]:checked').value);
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
    waEl.href = whatsappLink(fillTemplate(d.wa, { load: num(load), limit: limit }));
    if (window.lucide) lucide.createIcons();
  }

  root.addEventListener('change', update);
  update();
})();

/* ---------- 9. Переключатель темы ---------- */

// Выбор запоминается в браузере; при первом заходе берется тема системы (см. скрипт в <head>)
document.querySelectorAll('.theme-toggle').forEach((button) => {
  button.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* без запоминания */ }
    syncThemeColor();
  });
});

/* ---------- 10. Шапка при прокрутке ---------- */

// Над темным первым экраном шапка прозрачная, после прокрутки — со своим фоном.
// Цвет строки состояния телефона (theme-color) меняется вместе с шапкой.
const header = document.querySelector('.header');
const hasDarkTop = Boolean(document.querySelector('.hero, .page-head'));
const themeColorMetas = document.querySelectorAll('meta[name="theme-color"]');

function syncThemeColor() {
  const solid = !hasDarkTop || header.classList.contains('is-scrolled') || document.body.classList.contains('menu-open');
  const dark = document.documentElement.dataset.theme === 'dark';
  // Цвета совпадают с верхом первого экрана и фоном шапки (css/style.css)
  const color = !solid ? (dark ? '#04140e' : '#e2f4eb') : dark ? '#0a130f' : '#ffffff';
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

// Блоки ниже первого экрана плавно поднимаются, когда до них доходит прокрутка.
// Карточки, которые появляются вместе, идут друг за другом с шагом 70 мс.
// Что уже видно при загрузке — не трогаем, чтобы ничего не мигало.
const REVEAL = [
  '.section__head', '.pain', '.sim', '.quiz', '.package', '.packages__hint',
  '.compare', '.smog__points li', '.wind__pros li', '.wind__cons',
  '.teaser__item', '.steps li', '.faq__list details', '.final__box',
  '.product', '.catalog-hint',
].join(',');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    let order = 0;
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const delay = Math.min(order, 5) * 70;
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
  }, { rootMargin: '0px 0px -8% 0px' });

  document.querySelectorAll(REVEAL).forEach((el) => {
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add('reveal');
    observer.observe(el);
  });
}

/* ---------- 12. Ползунок «смог / чистый воздух» ---------- */

// Мышью — нажать и тянуть (или просто щелкнуть). Пальцем — вести по фото влево-вправо,
// вертикальное движение листает страницу. С клавиатуры — стрелками (это обычный input range).
// Когда блок впервые появляется на экране, ползунок один раз слегка «качается» — подсказка, что его можно двигать.
document.querySelectorAll('[data-compare]').forEach((box) => {
  const smog = box.querySelector('.compare__smog');
  const handle = box.querySelector('.compare__handle');
  const range = box.querySelector('.compare__range');
  let dragging = false;
  let hintFrame = 0;

  function setPosition(percent) {
    const p = Math.min(100, Math.max(0, percent));
    smog.style.clipPath = 'inset(0 ' + (100 - p) + '% 0 0)';
    handle.style.transform = 'translateX(' + p + '%)';
    range.value = Math.round(p);
  }

  function moveTo(clientX) {
    const rect = box.getBoundingClientRect();
    setPosition(((clientX - rect.left) / rect.width) * 100);
  }

  function stopHint() {
    cancelAnimationFrame(hintFrame);
    hintFrame = 0;
  }

  box.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopHint();
    dragging = true;
    box.classList.add('is-dragging');
    box.setPointerCapture(event.pointerId);
    // Мышь — сразу к месту щелчка. Палец — только когда поведет вбок: иначе ползунок прыгал бы при прокрутке
    if (event.pointerType === 'mouse') moveTo(event.clientX);
  });

  box.addEventListener('pointermove', (event) => {
    if (dragging) moveTo(event.clientX);
  });

  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
    box.addEventListener(type, () => {
      dragging = false;
      box.classList.remove('is-dragging');
    });
  });

  range.addEventListener('input', () => {
    stopHint();
    setPosition(Number(range.value));
  });

  setPosition(50);

  // Подсказка: 50 → 35 → 65 → 50 за 1,6 с, плавно. При «меньше движения» в системе — без нее
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const KEYS = [50, 35, 65, 50];
  const hintObserver = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    hintObserver.disconnect();
    setTimeout(() => {
      if (dragging || Number(range.value) !== 50) return; // человек уже двигает сам
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / 1600);
        const part = Math.min(KEYS.length - 2, Math.floor(t * (KEYS.length - 1)));
        const local = t * (KEYS.length - 1) - part;
        setPosition(KEYS[part] + (KEYS[part + 1] - KEYS[part]) * easeInOut(local));
        if (t < 1) hintFrame = requestAnimationFrame(step);
      };
      hintFrame = requestAnimationFrame(step);
    }, 900);
  }, { threshold: 0.6 });
  hintObserver.observe(box);
});

/* ---------- 7. Иконки ---------- */

// <i data-lucide="sun"></i> превращается в иконку. Все иконки: https://lucide.dev/icons
if (window.lucide) {
  lucide.createIcons();
}
