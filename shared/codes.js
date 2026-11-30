// Class codes and nicknames. No I/O/0/1 in codes: children copy them from a board.
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function random(length) {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map(b => alphabet[b % alphabet.length]).join('');
}

export const joinCode = () => random(6);
export const loginName = () => random(5).toLowerCase();

export function validNickname(value) {
  if (typeof value !== 'string') return null;
  const nick = value.normalize('NFC').trim().replace(/\s+/g, ' ');
  return /^[\p{L}\p{M}\p{N} _-]{2,24}$/u.test(nick) ? nick : null;
}

export const nicknameKey = value => validNickname(value)?.toLowerCase() ?? null;
