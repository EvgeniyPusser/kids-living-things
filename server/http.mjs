// Request helpers shared by the API modules.
export class Refusal extends Error {
  constructor(status, key) { super(key); this.status = status; this.key = key; }
}
export const fail = (status, key) => { throw new Refusal(status, key); };
export const require = (condition, status, key) => { if (!condition) fail(status, key); };

export async function readBody(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) fail(413, 'large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// JSON only: a page on another site cannot send application/json without the browser asking first,
// so this also protects against forged requests.
export async function readJson(req, limit = 256 * 1024) {
  require((req.headers['content-type'] || '').split(';')[0].trim() === 'application/json', 415, 'json');
  try {
    const value = JSON.parse((await readBody(req, limit)).toString('utf8') || '{}');
    require(value && typeof value === 'object' && !Array.isArray(value), 400, 'invalid');
    return value;
  } catch (error) {
    if (error instanceof Refusal) throw error;
    fail(400, 'invalid');
  }
}

export const text = value => (typeof value === 'string' ? value.trim() : '');

// A reply with a status other than 200: return status(201, body) from a handler.
export class Reply { constructor(code, body) { this.code = code; this.body = body; } }
export const status = (code, body) => new Reply(code, body);
