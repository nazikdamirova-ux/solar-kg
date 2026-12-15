/* Вход администратора.
   Пароль хранится только в настройках Vercel (переменная ADMIN_PASSWORD), в коде его нет.
   Страница admin/ присылает пароль в заголовке: Authorization: Bearer <пароль> */

import { httpError } from './http.js';

// SHA-256 строки. Сравниваем отпечатки одинаковой длины — так время сравнения не выдает пароль
async function digest(text) {
  const bytes = new TextEncoder().encode(text);
  return new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
}

function sameBytes(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length && i < b.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Пропускает дальше только администратора, иначе бросает ошибку 401 или 503 */
export async function requireAdmin(req) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw httpError(503, 'admin_not_configured');

  const header = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  const given = header.startsWith('Bearer ') ? header.slice(7) : '';

  if (!given || !sameBytes(await digest(given), await digest(expected))) {
    await pause(500); // подбирать пароль перебором — медленно
    throw httpError(401, 'unauthorized');
  }
}
