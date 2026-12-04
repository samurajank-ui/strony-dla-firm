// Strażnik: pilnuje, czy strony klientów działają, są szybkie i czy domeny nie wygasają.
// Alarm dopiero po 2 nieudanych sprawdzeniach z rzędu (bez fałszywych alarmów).
import { all, first, run, dziennik } from '../lib/db.js';
import { push } from '../lib/ntfy.js';
import { dzis, roznicaDni } from '../lib/czas.js';

export function hostStrony(s, env) {
  if (s.domena) return s.domena;
  if (env.DOMENA) return `${s.slug}.${env.DOMENA}`;
  return null;
}

export async function sprawdzJedna(url, fetchFn) {
  const start = Date.now();
  try {
    const r = await fetchFn(url, { redirect: 'follow', signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Straznik/1.0', 'Cache-Control': 'no-cache' } });
    const tekst = await r.text();
    const ms = Date.now() - start;
    const bajty = new TextEncoder().encode(tekst).length;
    if (r.status !== 200) return { ok: false, kod: r.status, ms, bajty, blad: `kod HTTP ${r.status}` };
    if (!tekst.includes('data-sdf')) return { ok: false, kod: r.status, ms, bajty, blad: 'strona nie zawiera naszej treści' };
    if (ms > 5000) return { ok: true, kod: 200, ms, bajty, blad: 'wolna odpowiedź' };
    return { ok: true, kod: 200, ms, bajty, blad: null };
  } catch (e) {
    return { ok: false, kod: 0, ms: Date.now() - start, bajty: 0, blad: e.name === 'TimeoutError' ? 'brak odpowiedzi w 10 s' : 'nie można połączyć (DNS/SSL)' };
  }
}

export async function rundaStraznika(env, { maks = 30, teraz = Date.now() } = {}) {
  const fetchFn = env.fetch ?? fetch;
  const strony = await all(env.DB, "SELECT s.id, s.slug, s.domena, s.dane FROM strony s WHERE s.typ = 'klient' AND s.opublikowana = 1 ORDER BY s.id LIMIT ?", maks);
  const wyniki = [];
  for (const s of strony) {
    const host = hostStrony(s, env);
    if (!host) continue;
    const w = await sprawdzJedna(`https://${host}/`, fetchFn);
    const pop = await first(env.DB, 'SELECT * FROM monitoring WHERE host = ?', host);
    // Stany: 1 = działa, -1 = podejrzenie awarii (1. błąd), 0 = awaria potwierdzona
    let ok = w.ok ? 1 : pop && pop.ok !== 1 ? 0 : -1;
    if (!pop && !w.ok) ok = -1;
    const zmiana = !pop || (pop.ok === 1) !== (ok === 1) ? teraz : pop.zmiana_od;
    await run(env.DB,
      `INSERT INTO monitoring (host, strona_id, ok, kod, ms, bajty, blad, sprawdzono, zmiana_od) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(host) DO UPDATE SET ok = excluded.ok, kod = excluded.kod, ms = excluded.ms, bajty = excluded.bajty, blad = excluded.blad, sprawdzono = excluded.sprawdzono, zmiana_od = excluded.zmiana_od`,
      host, s.id, ok, w.kod, w.ms, w.bajty, w.blad, teraz, zmiana);
    const nazwa = JSON.parse(s.dane).nazwa;
    if (ok === 0 && pop?.ok === -1) {
      await push(env, `AWARIA: ${nazwa}`, `${host}: ${w.blad}. Sprawdź instrukcję: „Strona nie działa”.`, { priorytet: 5, tagi: ['rotating_light'] });
      await dziennik(env, 'Strażnik', `Awaria ${host}: ${w.blad}`, 'blad');
    }
    if (ok === 1 && pop && pop.ok === 0) {
      await push(env, `Działa: ${nazwa}`, `${host} znów odpowiada (${w.ms} ms).`, { tagi: ['white_check_mark'] });
      await dziennik(env, 'Strażnik', `${host} znów działa.`);
    }
    wyniki.push({ host, ...w, stan: ok });
  }
  return wyniki;
}

// Raz w tygodniu: data wygaśnięcia domen klientów (RDAP). Alarm na 30 dni przed.
export async function sprawdzDomeny(env, teraz = new Date()) {
  const fetchFn = env.fetch ?? fetch;
  const domeny = await all(env.DB, "SELECT id, domena, dane FROM strony WHERE typ = 'klient' AND domena IS NOT NULL");
  const out = [];
  for (const s of domeny) {
    const glowna = s.domena.split('.').slice(-2).join('.');
    let wygasa = null;
    try {
      const r = await fetchFn(`https://rdap.org/domain/${glowna}`, { signal: AbortSignal.timeout(10000), headers: { Accept: 'application/rdap+json' } });
      if (r.ok) {
        const j = await r.json();
        wygasa = (j.events ?? []).find((e) => e.eventAction === 'expiration')?.eventDate?.slice(0, 10) ?? null;
      }
    } catch { /* RDAP bywa niedostępny – spróbujemy za tydzień */ }
    if (!wygasa) continue;
    await run(env.DB, 'UPDATE monitoring SET domena_wygasa = ? WHERE host = ?', wygasa, s.domena);
    const dni = roznicaDni(dzis(teraz), wygasa);
    if (dni <= 30) {
      await push(env, `Domena wygasa za ${dni} dni`, `${glowna} (${JSON.parse(s.dane).nazwa}) – opłać odnowienie.`, { priorytet: dni <= 7 ? 5 : 4, tagi: ['warning'] });
    }
    out.push({ domena: glowna, wygasa, dni });
  }
  return out;
}
