// Panel: logowanie, ochrona (sesja + sprawdzanie pochodzenia formularzy) i trasy.
import { sprawdzHaslo, utworzSesje, sprawdzSesje, ciasteczko, SESJA_DNI } from '../lib/auth.js';
import { first, run } from '../lib/db.js';
import { strona, MANIFEST, IKONA, SW } from './ui.js';
import { html } from '../lib/html.js';
import * as W from './widoki.js';

const NAZWA_C = 'sesja';
const MAKS_PROB = 8; // nieudanych logowań z jednego IP na godzinę

export const naglowkiBezpieczenstwa = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; frame-src 'self'; form-action 'self' mailto: sms:; base-uri 'none'; frame-ancestors 'self'",
};

export function odpHtml(body, status = 200, extra = {}) {
  return new Response(body, { status, headers: { ...naglowkiBezpieczenstwa, ...extra } });
}

export function przekieruj(gdzie, extra = {}) {
  return new Response(null, { status: 303, headers: { Location: gdzie, 'Cache-Control': 'no-store', ...extra } });
}

export async function obsluzPanel(req, env) {
  const url = new URL(req.url);
  const p = url.pathname.replace(/\/+$/, '') || '/panel';

  if (p === '/panel/manifest.webmanifest') return new Response(MANIFEST, { headers: { 'Content-Type': 'application/manifest+json' } });
  if (p === '/panel/ikona.svg') return new Response(IKONA, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' } });
  if (p === '/panel/sw.js') return new Response(SW, { headers: { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-cache' } });

  if (req.method === 'POST' && !zgodnePochodzenie(req, url)) return odpHtml('Odrzucono: formularz z innej strony.', 403);
  if (!env.SESJA_SEKRET || !env.PANEL_HASLO_HASH) return odpHtml(strona({ tytul: 'Konfiguracja', bezNawigacji: true, tresc: html`<div class="k"><h3>Panel nie jest jeszcze skonfigurowany</h3><p>Brakuje sekretów PANEL_HASLO_HASH i SESJA_SEKRET. Zobacz docs/INSTRUKCJA.md, krok „Pierwsze uruchomienie”.</p></div>` }), 503);

  if (p === '/panel/login') return logowanie(req, env, url);
  if (!(await sprawdzSesje(env.SESJA_SEKRET, ciasteczko(req, NAZWA_C)))) return przekieruj('/panel/login');
  if (p === '/panel/wyloguj' && req.method === 'POST') return przekieruj('/panel/login', { 'Set-Cookie': `${NAZWA_C}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` });

  try {
    const odp = await W.trasy(req, env, url, p);
    return odp ?? odpHtml(strona({ tytul: 'Nie znaleziono', tresc: html`<div class="k puste">Nie ma takiej strony.</div>` }), 404);
  } catch (e) {
    if (e.uzytkownika) return przekieruj(`${e.powrot ?? '/panel'}?blad=${encodeURIComponent(e.message)}`);
    console.error(e);
    return odpHtml(strona({ tytul: 'Błąd', tresc: html`<div class="k"><h3>Coś poszło nie tak</h3><p>${e.message}</p><a class="btn d" href="/panel">Wróć do pulpitu</a></div>` }), 500);
  }
}

function zgodnePochodzenie(req, url) {
  const o = req.headers.get('Origin');
  if (o) return o === url.origin;
  const r = req.headers.get('Referer');
  return !!r && r.startsWith(url.origin + '/');
}

async function logowanie(req, env, url) {
  const ip = req.headers.get('CF-Connecting-IP') ?? 'lokalnie';
  const formularz = (blad) => odpHtml(strona({
    tytul: 'Logowanie', bezNawigacji: true, flash: blad ? { tekst: blad, zle: true } : null,
    tresc: html`<form class="k" method="post" action="/panel/login"><h3>Panel</h3><label for="h">Hasło</label><input id="h" name="haslo" type="password" autocomplete="current-password" required autofocus><button class="btn">Zaloguj</button><p class="pom">Sesja trwa ${SESJA_DNI} dni na tym telefonie.</p></form>`,
  }), blad ? 401 : 200);

  if (req.method !== 'POST') return formularz();
  const proby = (await first(env.DB, 'SELECT COUNT(*) n FROM logowania WHERE ip = ? AND czas > ?', ip, Date.now() - 3600000)).n;
  if (proby >= MAKS_PROB) return formularz('Za dużo prób. Spróbuj za godzinę.');
  const f = await req.formData();
  if (!(await sprawdzHaslo(String(f.get('haslo') ?? ''), env.PANEL_HASLO_HASH))) {
    await run(env.DB, 'INSERT INTO logowania (ip, czas) VALUES (?, ?)', ip, Date.now());
    return formularz('Nieprawidłowe hasło.');
  }
  const s = await utworzSesje(env.SESJA_SEKRET);
  return przekieruj('/panel', { 'Set-Cookie': `${NAZWA_C}=${s}; Path=/; Max-Age=${SESJA_DNI * 86400}; HttpOnly; Secure; SameSite=Strict` });
}
