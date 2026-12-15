/* Проверка сервера — адрес /api/health
   Показывает, что сервер отвечает, база подключена и сколько в ней заявок.
   Личных данных здесь нет: только число. Удобно открыть на защите проекта. */

import { getSql, ensureSchema } from './_lib/db.js';
import { send } from './_lib/http.js';

export default async function handler(req, res) {
  const status = {
    ok: true,
    server: 'ok',
    database: 'ok',
    leads: null,
    admin: process.env.ADMIN_PASSWORD ? 'configured' : 'not_configured',
    time: new Date().toISOString(),
  };

  try {
    const sql = getSql();
    await ensureSchema(sql);
    const rows = await sql`SELECT count(*)::int AS total FROM leads`;
    status.leads = rows[0].total;
  } catch (error) {
    status.ok = false;
    status.database = error.code === 'NO_DB' ? 'not_configured' : 'error';
    if (error.code !== 'NO_DB') console.error('[api/health]', error);
  }

  return send(res, status.ok ? 200 : 503, status);
}
