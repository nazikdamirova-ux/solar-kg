-- =========================================================
-- База данных Kun Solar (PostgreSQL)
-- Сервер создает эту таблицу сам при первой заявке (api/_lib/db.js),
-- поэтому вручную запускать файл не нужно. Он здесь, чтобы схему было видно.
-- =========================================================

CREATE TABLE IF NOT EXISTS leads (
  id          SERIAL PRIMARY KEY,                 -- номер заявки: 1, 2, 3…
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(), -- когда пришла
  name        TEXT NOT NULL,                      -- имя клиента
  phone       TEXT NOT NULL,                      -- телефон в виде +996XXXXXXXXX
  interest    TEXT NOT NULL                       -- что нужно:
              CHECK (interest IN ('station',      --   станция под ключ
                                  'winter',       --   аккумулятор на зиму
                                  'ev',           --   зарядка электромобиля
                                  'product',      --   товар из каталога
                                  'consult')),    --   консультация
  package     TEXT                                -- пакет, если выбран
              CHECK (package IN ('antiblackout', 'comfort', 'clean', 'farmer')),
  note        TEXT,                               -- комментарий клиента
  details     TEXT,                               -- расчет с сайта: ответы квиза, симулятор, товар
  source      TEXT NOT NULL DEFAULT 'other',      -- где нажали кнопку: packages, quiz, sim, winter, ev, final, catalog
  lang        TEXT NOT NULL DEFAULT 'ru',         -- язык страницы: ru, ky, en
  status      TEXT NOT NULL DEFAULT 'new'         -- статус в панели администратора:
              CHECK (status IN ('new',            --   новая
                                'work',           --   в работе
                                'done',           --   готово
                                'spam'))          --   спам
);

-- Список заявок показываем от новых к старым
CREATE INDEX IF NOT EXISTS leads_created_at_idx ON leads (created_at DESC);

-- Поиск повторной заявки с тем же телефоном
CREATE INDEX IF NOT EXISTS leads_phone_idx ON leads (phone);

-- Полезные запросы
-- Новые заявки:            SELECT * FROM leads WHERE status = 'new' ORDER BY created_at DESC;
-- Сколько заявок по темам: SELECT interest, count(*) FROM leads GROUP BY interest;
-- Заявки за неделю:        SELECT * FROM leads WHERE created_at > now() - interval '7 days';
