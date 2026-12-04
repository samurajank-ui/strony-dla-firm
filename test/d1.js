// Atrapa Cloudflare D1 oparta na node:sqlite – testy wykonują prawdziwe zapytania SQL.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';

class Stmt {
  constructor(db, sql, params = []) { this.db = db; this.sql = sql; this.params = params; }
  bind(...p) { return new Stmt(this.db, this.sql, p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v))); }
  async all() { return { results: this.db.prepare(this.sql).all(...this.params).map((r) => ({ ...r })), success: true }; }
  async first(col) { const r = this.db.prepare(this.sql).get(...this.params); if (!r) return null; return col ? r[col] : { ...r }; }
  async run() { const i = this.db.prepare(this.sql).run(...this.params); return { success: true, meta: { changes: Number(i.changes), last_row_id: Number(i.lastInsertRowid) } }; }
}

export function fakeD1() {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync('migrations').sort()) db.exec(readFileSync('migrations/' + f, 'utf8'));
  return {
    prepare: (sql) => new Stmt(db, sql),
    batch: async (stmts) => { const out = []; db.exec('BEGIN'); try { for (const s of stmts) out.push(await s.run()); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } return out; },
    exec: async (sql) => db.exec(sql),
    _raw: db,
  };
}

export function fakeKV() {
  const m = new Map();
  return {
    get: async (k, t) => { const v = m.get(k); if (v == null) return null; return t === 'arrayBuffer' ? v.data : t === 'json' ? JSON.parse(v.data) : v.data; },
    getWithMetadata: async (k, t) => { const v = m.get(k); return v ? { value: v.data, metadata: v.meta } : { value: null, metadata: null }; },
    put: async (k, data, o = {}) => { m.set(k, { data, meta: o.metadata }); },
    delete: async (k) => { m.delete(k); },
    list: async ({ prefix = '' } = {}) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
    _m: m,
  };
}

// Atrapa fetch: lista [warunek(url, init) => odpowiedź]. Zapisuje wszystkie wywołania.
export function fakeFetch(handlers) {
  const calls = [];
  const f = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, init });
    for (const [test, odp] of handlers) {
      if (typeof test === 'string' ? u.startsWith(test) : test(u, init)) {
        const r = typeof odp === 'function' ? await odp(u, init) : odp;
        if (r instanceof Error) throw r;
        if (r instanceof Response) return r;
        return new Response(typeof r.body === 'string' ? r.body : JSON.stringify(r.body ?? {}), { status: r.status ?? 200, headers: r.headers ?? { 'content-type': 'application/json' } });
      }
    }
    throw new Error('fakeFetch: brak obsługi dla ' + u);
  };
  f.calls = calls;
  return f;
}
