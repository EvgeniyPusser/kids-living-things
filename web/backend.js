// The site talks to its data through one object, `backend`, with the same methods everywhere:
// on this computer (localhost:4300, `npm start`) the local server; anywhere else (GitHub Pages, our domain) Supabase.
// Every method throws Error(<error key>) on failure; the key is translated by the screen.
const where = globalThis.location;
export const local = !where || (['localhost', '127.0.0.1'].includes(where.hostname) && where.port === '4300');
export const backend = (await import(local ? './backend-local.js' : './backend-cloud.js')).backend;
