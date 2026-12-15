/* Подмена базы данных для тестов.
   Вместо настоящей базы Neon заявки лежат в массиве в памяти браузера.
   Понимает ровно те запросы, которые пишет api/leads.js и api/health.js. */

export const db = {
  rows: [],
  nextId: 1,
  queries: [],
  reset() {
    this.rows = [];
    this.nextId = 1;
    this.queries = [];
  },
};

function run(strings, values) {
  const text = strings.join('$').replace(/\s+/g, ' ').trim();
  db.queries.push(text);

  if (text.startsWith('CREATE')) return [];

  if (text.startsWith('SELECT id FROM leads WHERE phone')) {
    const [phone] = values;
    const since = Date.now() - 2 * 60 * 1000;
    return db.rows
      .filter((row) => row.phone === phone && row.created_at.getTime() > since)
      .sort((a, b) => b.id - a.id)
      .slice(0, 1)
      .map((row) => ({ id: row.id }));
  }

  if (text.startsWith('INSERT INTO leads')) {
    const [name, phone, interest, pack, note, details, source, lang] = values;
    const row = { id: db.nextId++, created_at: new Date(), name, phone, interest, package: pack, note, details, source, lang, status: 'new' };
    db.rows.push(row);
    return [{ id: row.id, created_at: row.created_at }];
  }

  if (text.startsWith('SELECT id, created_at, name')) {
    return db.rows
      .slice()
      .sort((a, b) => b.created_at - a.created_at || b.id - a.id)
      .map((row) => ({ ...row }));
  }

  if (text.startsWith('UPDATE leads SET status')) {
    const [status, id] = values;
    const row = db.rows.find((r) => r.id === id);
    if (!row) return [];
    row.status = status;
    return [{ id: row.id, status: row.status }];
  }

  if (text.startsWith('DELETE FROM leads')) {
    const [id] = values;
    const index = db.rows.findIndex((r) => r.id === id);
    if (index === -1) return [];
    db.rows.splice(index, 1);
    return [{ id }];
  }

  if (text.startsWith('SELECT count')) return [{ total: db.rows.length }];

  throw new Error('mock-neon: неизвестный запрос: ' + text);
}

export function neon() {
  return (strings, ...values) => Promise.resolve(run(strings, values));
}
