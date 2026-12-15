/* =========================================================
   API ЗАЯВОК — адрес /api/leads
   Это серверная функция Vercel: код выполняется на сервере, а не в браузере.

   POST   /api/leads          — новая заявка с сайта (может отправить любой посетитель)
   GET    /api/leads          — список заявок (только администратор)
   PATCH  /api/leads          — сменить статус: { "id": 5, "status": "work" } (только администратор)
   DELETE /api/leads?id=5     — удалить заявку (только администратор)

   Ответ всегда JSON: { "ok": true, ... } или { "ok": false, "error": "код_ошибки" }
   ========================================================= */

import { validateLead, STATUSES } from '../js/lead-rules.js';
import { getSql, ensureSchema } from './_lib/db.js';
import { requireAdmin } from './_lib/auth.js';
import { readJson, send, query, httpError } from './_lib/http.js';

// Повторное нажатие «Отправить» с тем же телефоном в течение 2 минут не создает вторую заявку
const DUPLICATE_WINDOW = '2 minutes';

export default async function handler(req, res) {
  try {
    switch (req.method) {
      case 'POST':
        return await createLead(req, res);
      case 'GET':
        return await listLeads(req, res);
      case 'PATCH':
        return await updateLead(req, res);
      case 'DELETE':
        return await deleteLead(req, res);
      default:
        res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
        return send(res, 405, { ok: false, error: 'method_not_allowed' });
    }
  } catch (error) {
    if (error.status) return send(res, error.status, { ok: false, error: error.code });
    if (error.code === 'NO_DB') return send(res, 503, { ok: false, error: 'db_not_configured' });
    console.error('[api/leads]', error);
    return send(res, 500, { ok: false, error: 'server_error' });
  }
}

// --- Новая заявка ---
async function createLead(req, res) {
  const body = await readJson(req);

  // Ловушка для ботов: скрытое поле «website» человек не видит и не заполняет
  if (body.website) return send(res, 201, { ok: true, id: 0 });

  const result = validateLead(body);
  if (!result.ok) return send(res, 400, { ok: false, error: 'invalid', fields: result.errors });
  const lead = result.lead;

  const sql = getSql();
  await ensureSchema(sql);

  const recent = await sql`
    SELECT id FROM leads
    WHERE phone = ${lead.phone} AND created_at > now() - ${DUPLICATE_WINDOW}::interval
    ORDER BY id DESC LIMIT 1`;
  if (recent.length) return send(res, 200, { ok: true, id: recent[0].id, duplicate: true });

  const rows = await sql`
    INSERT INTO leads (name, phone, interest, package, note, details, source, lang)
    VALUES (${lead.name}, ${lead.phone}, ${lead.interest}, ${lead.package}, ${lead.note}, ${lead.details}, ${lead.source}, ${lead.lang})
    RETURNING id, created_at`;
  return send(res, 201, { ok: true, id: rows[0].id });
}

// --- Список заявок для администратора ---
async function listLeads(req, res) {
  await requireAdmin(req);
  const sql = getSql();
  await ensureSchema(sql);
  const leads = await sql`
    SELECT id, created_at, name, phone, interest, package, note, details, source, lang, status
    FROM leads ORDER BY created_at DESC, id DESC LIMIT 500`;
  return send(res, 200, { ok: true, leads });
}

// --- Сменить статус ---
async function updateLead(req, res) {
  await requireAdmin(req);
  const body = await readJson(req);
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'bad_id');
  if (!STATUSES.includes(body.status)) throw httpError(400, 'bad_status');

  const sql = getSql();
  await ensureSchema(sql);
  const rows = await sql`UPDATE leads SET status = ${body.status} WHERE id = ${id} RETURNING id, status`;
  if (!rows.length) throw httpError(404, 'not_found');
  return send(res, 200, { ok: true, lead: rows[0] });
}

// --- Удалить заявку (например, тестовую) ---
async function deleteLead(req, res) {
  await requireAdmin(req);
  const id = Number(query(req, 'id'));
  if (!Number.isInteger(id) || id <= 0) throw httpError(400, 'bad_id');

  const sql = getSql();
  await ensureSchema(sql);
  const rows = await sql`DELETE FROM leads WHERE id = ${id} RETURNING id`;
  if (!rows.length) throw httpError(404, 'not_found');
  return send(res, 200, { ok: true, id });
}
