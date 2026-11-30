// A fingerprint is SHA-256 of the work in a fixed form (keys sorted), so the same content always gives
// the same 64 hex characters and any change, even one letter, gives different ones.
export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().filter(k => value[k] !== undefined)
      .map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  }
  return JSON.stringify(value ?? null);
}

export async function sha256(bytes) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export const fingerprint = value => sha256(new TextEncoder().encode(canonical(value)));

// Random, not a counter: numbers must not be guessable one after another.
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const certificateNumber = () => 'FI-' + [...globalThis.crypto.getRandomValues(new Uint8Array(8))].map(b => alphabet[b % alphabet.length]).join('');
