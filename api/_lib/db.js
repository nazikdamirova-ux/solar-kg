/* Подключение к базе данных Postgres (Neon).
   Адрес базы Vercel кладет в переменную окружения DATABASE_URL сам,
   когда база подключена к проекту: Vercel → Storage.
   Файлы в папке api/_lib не становятся адресами сайта — это помощники для api/*.js */

import { neon } from '@neondatabase/serverless';

let sql = null;
let schemaReady = null;

/** Возвращает функцию для запросов к базе: await sql`SELECT ...` */
export function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    const error = new Error('DATABASE_URL is not set');
    error.code = 'NO_DB';
    throw error;
  }
  if (!sql) sql = neon(url);
  return sql;
}

/**
 * Создает таблицу заявок, если ее еще нет. Вызывается перед первым запросом,
 * поэтому вручную в базе ничего делать не нужно. Та же схема — в db/schema.sql.
 */
export function ensureSchema(db) {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db`
        CREATE TABLE IF NOT EXISTS leads (
          id          SERIAL PRIMARY KEY,
          created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
          name        TEXT NOT NULL,
          phone       TEXT NOT NULL,
          interest    TEXT NOT NULL CHECK (interest IN ('station', 'winter', 'ev', 'product', 'consult')),
          package     TEXT CHECK (package IN ('antiblackout', 'comfort', 'clean', 'farmer')),
          note        TEXT,
          details     TEXT,
          source      TEXT NOT NULL DEFAULT 'other',
          lang        TEXT NOT NULL DEFAULT 'ru',
          status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'work', 'done', 'spam'))
        )`;
      await db`CREATE INDEX IF NOT EXISTS leads_created_at_idx ON leads (created_at DESC)`;
      await db`CREATE INDEX IF NOT EXISTS leads_phone_idx ON leads (phone)`;
    })().catch((error) => {
      schemaReady = null; // в следующий раз попробуем снова
      throw error;
    });
  }
  return schemaReady;
}
