// Punkt wejścia Workera: obsługa adresów (strony, dema, panel, formularze, zdjęcia)
// i zadania cykliczne (Cron): co 10 min oraz codziennie rano.
import { trasa, adresy } from './adresy.js';
import { first, dziennik, ustawienia } from './lib/db.js';
import { renderStrona, renderPolityka } from './templates/render.js';
import { obsluzPanel } from './panel/index.js';
import { obsluzFormularz } from './formularze.js';
import { html, raw } from './lib/html.js';
import { JS } from './templates/klient.js';
import { dzis, dataKrotko, dzienTygodnia } from './lib/czas.js';
import { krokZwiadowcy, zaplanujSkan } from './bots/zwiadowca/index.js';
import { rundaStraznika, sprawdzDomeny } from './bots/straznik.js';
import { rundaKsiegowego } from './bots/ksiegowy.js';
import { porzadki, podsumowanieDnia } from './bots/porzadki.js';
import { push } from './lib/ntfy.js';

let hashSkryptu;
async function cspStrony() {
  if (!hashSkryptu) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JS));
    hashSkryptu = btoa(String.fromCharCode(...new Uint8Array(d)));
  }
  return `default-src 'none'; script-src 'sha256-${hashSkryptu}'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; frame-src https://www.google.com; base-uri 'none'; form-action 'self'; frame-ancestors 'self'`;
}

async function odpStrony(body, { demo = false, status = 200 } = {}) {
  const h = {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': await cspStrony(),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
    'Strict-Transport-Security': 'max-age=31536000',
    'Cache-Control': demo ? 'no-store' : 'public, max-age=60',
  };
  if (demo) h['X-Robots-Tag'] = 'noindex, nofollow';
  return new Response(body, { status, headers: h });
}

const nieMa = (tekst = 'Nie znaleziono strony.') => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><body style="font:18px system-ui;padding:40px;text-align:center"><h1>404</h1><p>' + tekst + '</p>', { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

async function stronaPoSlugu(env, slug, typ) {
  return first(env.DB, 'SELECT * FROM strony WHERE slug = ? AND typ = ?', slug, typ);
}

async function obsluzStrone(s, env, t, demo) {
  const dane = JSON.parse(s.dane);
  const base = t.prefiks ?? '';
  const ctx = { base, demo, mapsKey: env.GOOGLE_MAPS_EMBED_KEY, marka: env.MARKA ?? 'Strony dla firm', markaUrl: env.DOMENA ? `https://${env.DOMENA}` : undefined };
  if (demo) ctx.wygasa = s.wygasa ? dataKrotko(dzis(new Date(s.wygasa))) : null;
  if (!demo) ctx.url = s.domena ? `https://${s.domena}/` : env.DOMENA ? `https://${s.slug}.${env.DOMENA}/` : undefined;
  const r = (t.reszta ?? '/').replace(/\/+$/, '') || '/';
  if (r === '/') return odpStrony(String(renderStrona(dane, ctx)), { demo });
  if (r === '/polityka-prywatnosci') return odpStrony(String(renderPolityka(dane, ctx)), { demo });
  if (r === '/robots.txt') return new Response(demo ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n${ctx.url ? `Sitemap: ${ctx.url}sitemap.xml\n` : ''}`, { headers: { 'Content-Type': 'text/plain' } });
  if (r === '/sitemap.xml' && ctx.url) return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${ctx.url}</loc><lastmod>${new Date(s.zmieniono).toISOString().slice(0, 10)}</lastmod></url></urlset>`, { headers: { 'Content-Type': 'application/xml' } });
  return nieMa();
}

async function zdjecie(env, id) {
  if (!/^[a-z0-9-]+-[A-Za-z0-9_-]{8}$/.test(id)) return nieMa();
  const { value, metadata } = await env.IMG.getWithMetadata(`img:${id}`, 'arrayBuffer');
  if (!value) return nieMa();
  return new Response(value, { headers: { 'Content-Type': metadata?.typ ?? 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
}

function glowna(env, A) {
  const marka = env.MARKA ?? 'Strony dla firm';
  return '<!doctype html>' + html`<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${marka}: strony www dla firm z Krakowa</title><meta name="description" content="Szybkie strony internetowe dla lokalnych firm z Krakowa: wdrożenie i stała opieka."><style>body{margin:0;font:18px/1.55 system-ui,Arial,sans-serif;background:#f6f1ea;color:#1f1b17}main{max-width:680px;margin:0 auto;padding:56px 22px}h1{font-size:40px;line-height:1.1;margin:0 0 16px}a{color:#a4492a}li{margin:6px 0}</style></head><body><main><h1>${marka}</h1><p>Proste, szybkie strony internetowe dla lokalnych firm z Krakowa: fryzjerów, salonów kosmetycznych, warsztatów, gabinetów i lokali gastronomicznych.</p><ul><li>przyciski „Zadzwoń” i „Wyznacz trasę”, cennik, godziny, mapa,</li><li>szybkie na telefonie, bez cookies śledzących,</li><li>hosting, certyfikat SSL, zmiany treści i nadzór w abonamencie.</li></ul><p><a href="${A.prywatnosc}">Informacja o przetwarzaniu danych</a></p></main></body></html>`;
}

async function prywatnosc(env) {
  const ust = await ustawienia(env);
  const marka = env.MARKA ?? 'Strony dla firm';
  return '<!doctype html>' + html`<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Informacja o danych · ${marka}</title><style>body{margin:0;font:17px/1.6 system-ui,Arial,sans-serif;background:#fff;color:#1b1b1a}main{max-width:720px;margin:0 auto;padding:40px 20px}h2{font-size:19px;margin-top:28px}</style></head><body><main><h1>Informacja o przetwarzaniu danych (art. 14 RODO)</h1>
<h2>Administrator</h2><p>${ust.imie || '[imię i nazwisko]'}${ust.adres_sprzedawcy ? `, ${ust.adres_sprzedawcy}` : ''}. Kontakt: ${ust.email_kontakt || '[e-mail]'}.</p>
<h2>Skąd mam dane i jakie</h2><p>Z publicznych wizytówek firm w Mapach Google: nazwa firmy, adres, telefon, link do strony lub profilu, ocena i liczba opinii. Nie pobieram zdjęć ani treści opinii.</p>
<h2>Cel i podstawa</h2><p>Jednorazowe zapytanie firmy, czy wyraża zgodę na przesłanie propozycji strony internetowej, a po wyrażeniu zgody przedstawienie propozycji. Podstawa: prawnie uzasadniony interes administratora (art. 6 ust. 1 lit. f RODO). Propozycję handlową przesyłam wyłącznie po uzyskaniu zgody.</p>
<h2>Jak długo</h2><p>Jeśli firma nie odpowie, dane usuwam automatycznie po 30 dniach. Przy odmowie usuwam dane od razu i zachowuję tylko identyfikator miejsca w Google, żeby nie kontaktować się ponownie. Dane klientów przechowuję przez czas umowy i okres wymagany przepisami podatkowymi.</p>
<h2>Odbiorcy</h2><p>Dostawcy usług technicznych: Cloudflare, Inc. (hosting i baza danych) oraz Google (wyszukiwanie wizytówek).</p>
<h2>Twoje prawa</h2><p>Dostęp do danych, sprostowanie, usunięcie, ograniczenie przetwarzania, sprzeciw (wystarczy odpisać „nie” lub napisać na adres powyżej) oraz skarga do Prezesa UODO.</p></main></body></html>`;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const t = trasa(url, env);
    const A = adresy(env, url.origin);
    try {
      switch (t.rodzaj) {
        case 'panel': return await obsluzPanel(req, env, ctx);
        case 'formularz': return await obsluzFormularz(req, env, t);
        case 'img': return await zdjecie(env, t.id);
        case 'prywatnosc': return new Response(await prywatnosc(env), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        case 'demo': {
          const s = await stronaPoSlugu(env, t.slug, 'demo');
          if (!s || (s.wygasa && s.wygasa < Date.now())) return nieMa('To demo wygasło lub nie istnieje.');
          return await obsluzStrone(s, env, t, true);
        }
        case 'strona': {
          const s = await stronaPoSlugu(env, t.slug, 'klient');
          if (!s || !s.opublikowana) return nieMa();
          return await obsluzStrone(s, env, t, false);
        }
        case 'domena': {
          const s = await first(env.DB, "SELECT * FROM strony WHERE domena = ? AND typ = 'klient' AND opublikowana = 1", t.host);
          if (!s) return nieMa();
          if (url.hostname.startsWith('www.')) return Response.redirect(`https://${t.host}${url.pathname}`, 301);
          return await obsluzStrone(s, env, t, false);
        }
        default:
          if (url.pathname === '/') return new Response(glowna(env, A), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
          if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /panel\nDisallow: /f/\nDisallow: /d/\n', { headers: { 'Content-Type': 'text/plain' } });
          return nieMa();
      }
    } catch (e) {
      console.error(e);
      ctx?.waitUntil?.(dziennik(env, 'System', `Błąd ${url.pathname}: ${e.message}`, 'blad').catch(() => {}));
      return new Response('Wystąpił błąd. Spróbuj za chwilę.', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(cron(event.cron, env, new Date(event.scheduledTime)));
  },
};

// Dwa harmonogramy (wrangler.jsonc): "*/10 * * * *" i "15 6 * * *" (UTC ≈ 7:15/8:15 w Polsce).
export async function cron(wyrazenie, env, kiedy = new Date()) {
  const zadania = [];
  const bezpiecznie = (nazwa, fn) => zadania.push(fn().catch(async (e) => {
    console.error(nazwa, e);
    await dziennik(env, nazwa, `Błąd: ${e.message}`, 'blad').catch(() => {});
    await push(env, `Błąd bota: ${nazwa}`, e.message.slice(0, 200), { priorytet: 4, tagi: ['warning'] });
  }));

  if (wyrazenie === '*/10 * * * *') {
    // Sekwencyjnie, by nie przekroczyć limitu 50 zapytań sieciowych na wywołanie.
    bezpiecznie('Strażnik', () => rundaStraznika(env, { maks: 20 }));
    await Promise.all(zadania.splice(0));
    if (env.GOOGLE_PLACES_KEY) bezpiecznie('Zwiadowca', () => krokZwiadowcy(env, { maksSzukan: 3, maksKontroli: 20 }));
  } else {
    const ust = await ustawienia(env);
    const d = dzis(kiedy);
    const dzienT = dzienTygodnia(d) || 7;
    bezpiecznie('Porządki', () => porzadki(env, kiedy.getTime()));
    bezpiecznie('Księgowy', () => rundaKsiegowego(env, kiedy.getTime()));
    if (env.GOOGLE_PLACES_KEY && Number(ust.zwiadowca_dzien) === dzienT) bezpiecznie('Zwiadowca', () => zaplanujSkan(env));
    if (dzienT === 7) bezpiecznie('Strażnik', () => sprawdzDomeny(env, kiedy));
    await Promise.all(zadania.splice(0));
    bezpiecznie('Podsumowanie', () => podsumowanieDnia(env, kiedy.getTime()));
  }
  await Promise.all(zadania);
}
