// The Supabase migration on a real Postgres (PGlite, in memory) with a small stand-in for what Supabase
// provides: auth.users, auth.uid(), the anon/authenticated roles and the pgcrypto extension.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';

// Every kids migration, in the order Supabase runs them.
const dir = new URL('../../supabase/migrations/', import.meta.url);
const migrations = readdirSync(dir).filter(f => /_kids.*\.sql$/.test(f)).sort().map(f => readFileSync(new URL(f, dir), 'utf8'));

export async function makeDb() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`create role anon; create role authenticated; create schema extensions; create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;`);
  for (const migration of migrations) await db.exec(migration);
  return db;
}

// call(uid, 'save_work', { p_token, ... }) runs public.kids_save_work as that adult (uid) or anonymously (null).
// Returns the jsonb result; a refusal throws Error(<error key>), just like the site sees it.
export function caller(db) {
  return async (uid, name, args = {}) => {
    await db.query(`select set_config('test.uid', $1, false)`, [uid ?? '']);
    const keys = Object.keys(args);
    const sql = `select public.kids_${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
    const values = keys.map(k => args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]);
    try { return (await db.query(sql, values)).rows[0].r; } catch (error) { throw new Error(error.message); }
  };
}

export async function addAuthUser(db, email) {
  const { rows } = await db.query('insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id', [email]);
  return rows[0].id;
}
