/* Помощники для ответа сервера и чтения запроса */

const MAX_BODY = 10_000; // заявка весит меньше 10 КБ; больше — не принимаем

/** Ошибка с HTTP-кодом: throw httpError(400, 'bad_json') */
export function httpError(status, code) {
  const error = new Error(code);
  error.status = status;
  error.code = code;
  return error;
}

/** Отправляет JSON-ответ. Кэш выключен: список заявок всегда свежий */
export function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

/** Читает тело запроса как JSON-объект */
export async function readJson(req) {
  let body;
  try {
    body = req.body; // Vercel сам разбирает JSON и кладет его сюда
  } catch {
    throw httpError(400, 'bad_json'); // прислали не JSON
  }

  if (body === undefined) {
    // Нет помощника Vercel — читаем поток сами
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY) throw httpError(413, 'too_large');
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks).toString('utf8');
  }

  if (typeof body === 'string') {
    if (body.length > MAX_BODY) throw httpError(413, 'too_large');
    try {
      body = body ? JSON.parse(body) : {};
    } catch {
      throw httpError(400, 'bad_json');
    }
  } else if (body && JSON.stringify(body).length > MAX_BODY) {
    throw httpError(413, 'too_large');
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError(400, 'bad_json');
  return body;
}

/** Параметр из адреса: /api/leads?id=5 → query(req, 'id') === '5' */
export function query(req, name) {
  if (req.query && req.query[name] !== undefined) return String(req.query[name]);
  const url = new URL(req.url || '/', 'http://localhost');
  return url.searchParams.get(name);
}
