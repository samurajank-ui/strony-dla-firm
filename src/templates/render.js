import { html, raw, jsonForScript, pick } from '../lib/html.js';
import { wierszeGodzin, schemaGodziny } from '../lib/godziny.js';
import { branza, WARIANTY_BRANZY } from '../copy/branze.js';
import { gdzie } from '../copy/krakow.js';
import { CSS, zmienneWariantu } from './css.js';
import { JS } from './klient.js';

const IKONY = {
  tel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  trasa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  kal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 6h14M5 12h14M5 18h9"/></svg>',
};

export function telHref(t) {
  const n = String(t ?? '').replace(/[^\d+]/g, '');
  if (!n) return null;
  return 'tel:' + (n.startsWith('+') ? n : n.length === 9 ? '+48' + n : n);
}

export function adresTekst(s) {
  const a = s.adres ?? {};
  return [a.ulica, [a.kod, a.miasto ?? s.miasto].filter(Boolean).join(' ')].filter(Boolean).join(', ');
}

export function trasaHref(s) {
  const cel = adresTekst(s) || `${s.nazwa}, ${s.miasto ?? 'Kraków'}`;
  let u = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(s.adres?.ulica ? `${s.nazwa}, ${cel}` : cel);
  if (s.placeId) u += '&destination_place_id=' + encodeURIComponent(s.placeId);
  return u;
}

function mapaEmbed(s, klucz) {
  if (!klucz) return null;
  const q = s.placeId ? `place_id:${s.placeId}` : adresTekst(s) || `${s.nazwa}, ${s.miasto ?? 'Kraków'}`;
  return `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(klucz)}&q=${encodeURIComponent(q)}&language=pl`;
}

export function wariantStrony(s) {
  const b = branza(s.branza);
  return s.wariant ?? pick(WARIANTY_BRANZY[b.szablon], s.slug ?? s.nazwa, 'wariant');
}

export function leadStrony(s) {
  if (s.haslo) return s.haslo;
  const b = branza(s.branza);
  return pick(b.leady, s.slug ?? s.nazwa, 'lead').replace('{gdzie}', gdzie(s.dzielnica, s.miasto));
}

export function schemaOrg(s, url) {
  const b = branza(s.branza);
  const o = { '@context': 'https://schema.org', '@type': b.schemaType, name: s.nazwa };
  if (url) o.url = url;
  if (s.telefon) o.telephone = s.telefon;
  if (s.adres?.ulica) {
    o.address = { '@type': 'PostalAddress', streetAddress: s.adres.ulica, postalCode: s.adres.kod, addressLocality: s.adres.miasto ?? s.miasto, addressCountry: 'PL' };
  }
  if (s.geo) o.geo = { '@type': 'GeoCoordinates', latitude: s.geo.lat, longitude: s.geo.lng };
  if (s.godziny) o.openingHoursSpecification = schemaGodziny(s.godziny);
  if (s.logo) o.logo = url ? new URL(`img/${s.logo}`, url).href : undefined;
  const same = [s.social?.facebook, s.social?.instagram].filter(Boolean);
  if (same.length) o.sameAs = same;
  return o;
}

// Główna funkcja: dane strony (JSON) → kompletny dokument HTML.
// ctx: { base, url, demo, mapsKey, marka, markaUrl, wygasa }
export function renderStrona(s, ctx = {}) {
  const b = branza(s.branza);
  const sz = b.szablon;
  const base = ctx.base ?? '';
  const demo = !!ctx.demo;
  const tel = telHref(s.telefon);
  const rez = s.rezerwacja || null;
  const trasa = trasaHref(s);
  const lead = leadStrony(s);
  const uslugi = s.uslugi?.length ? s.uslugi : demo ? b.przykladUslug : [];
  const godziny = s.godziny ?? (demo ? b.przykladGodzin : null);
  const przykladoweUslugi = demo && !s.uslugi?.length;
  const przykladoweGodziny = demo && !s.godziny;
  const img = (id) => `${base}/img/${encodeURIComponent(id)}`;
  const demoHref = '#demo-info';

  const telLink = tel ?? (demo ? demoHref : null);
  const glowny = b.cel === 'rezerwacja' && (rez || demo)
    ? { href: rez ?? demoHref, tekst: 'Umów wizytę', ik: IKONY.kal, zew: !!rez }
    : telLink ? { href: telLink, tekst: 'Zadzwoń', ik: IKONY.tel } : { href: trasa, tekst: 'Wyznacz trasę', ik: IKONY.trasa, zew: true };

  const sekcje = [];
  let nr = 0;
  const naglowek = (id, tytul) => { nr++; return html`<div class="sh"><span class="n">${String(nr).padStart(2, '0')}</span><h2 class="d" id="${id}-t">${tytul}</h2></div>`; };

  // Usługi / cennik / menu
  if (uslugi.length) {
    const kats = uslugi.map((k) => html`<div class="kat">${k.kategoria ? html`<h3>${k.kategoria}</h3>` : ''}<ul class="cennik">${k.pozycje.map((p) => html`<li><span class="nz">${p.nazwa}${p.czas ? html` <span class="cz">· ${p.czas}</span>` : ''}</span><span class="c">${p.cena ?? ''}</span>${p.opis ? html`<span class="op">${p.opis}</span>` : ''}</li>`)}</ul></div>`);
    sekcje.push(html`<section class="s" id="uslugi" aria-labelledby="uslugi-t"><div class="w dzial">${naglowek('uslugi', s.sekcjaUslug ?? b.sekcjaUslug)}<div>${przykladoweUslugi ? html`<p class="przyk">Przykładowy cennik. W wersji docelowej pojawią się Państwa usługi i ceny.</p>` : ''}<div class="${uslugi.length > 1 ? 'uk' : ''}">${kats}</div><p class="nota">${s.notaCen ?? b.notaCen}</p></div></div></section>`);
  }

  // Formularz zgłoszenia usterki – tylko warsztat, tylko gdy jest numer (SMS z telefonu klienta, bez serwera).
  if (sz === 'warsztat' && tel) {
    sekcje.push(html`<section class="s" id="zgloszenie" aria-labelledby="zgloszenie-t"><div class="w dzial">${naglowek('zgloszenie', 'Opisz usterkę')}<form class="zgl" id="zgl" data-tel="${tel.slice(4)}"><label>Marka, model i rocznik<input name="auto" autocomplete="off" placeholder="np. Skoda Octavia 2016"></label><label>Co się dzieje?<textarea name="opis" placeholder="np. stuki z przodu przy skręcaniu"></textarea></label><button class="btn p" type="submit">Wyślij SMS</button><p class="nota">Otworzy się aplikacja SMS z gotową wiadomością. Nic nie wysyłamy za Ciebie.</p></form></div></section>`);
  }

  // O nas
  const oNas = s.opis
    ? html`<div class="opis">${s.opis.split(/\n{2,}/).map((p) => html`<p>${p}</p>`)}</div>${s.wyrozniki?.length ? html`<ul class="wyr">${s.wyrozniki.map((w) => html`<li>${w}</li>`)}</ul>` : ''}`
    : demo ? html`<div class="puste"><p style="margin:0 0 8px"><b>Tu pojawi się kilka zdań o ${s.nazwa}.</b></p><p style="margin:0">Od kiedy działacie, kto pracuje i w czym się specjalizujecie. Uzupełnimy to razem w krótkim formularzu. Bez gotowych formułek.</p></div>` : null;
  if (oNas) sekcje.push(html`<section class="s" id="o-nas" aria-labelledby="o-nas-t"><div class="w dzial">${naglowek('o-nas', sz === 'gastro' ? 'O lokalu' : sz === 'gabinet' ? 'O gabinecie' : sz === 'warsztat' ? 'O warsztacie' : 'O salonie')}<div>${oNas}${sz === 'gabinet' ? html`<div class="info" style="margin-top:24px"><h3>Przed pierwszą wizytą</h3><ul><li>zabierz dokumentację i wyniki badań, jeśli je masz,</li><li>ubierz się wygodnie,</li><li>przyjdź 5 minut wcześniej.</li></ul></div>` : ''}</div></div></section>`);

  // Galeria – tylko zdjęcia klienta. Nigdy zdjęć z Google ani stockowych.
  if (s.zdjecia?.length) {
    sekcje.push(html`<section class="s" id="galeria" aria-labelledby="galeria-t"><div class="w">${naglowek('galeria', 'Zdjęcia')}<div class="gal">${s.zdjecia.map((z, i) => html`<img src="${img(z.id)}" alt="${z.alt ?? ''}" width="${z.w ?? 800}" height="${z.h ?? 1000}" ${raw(i > 1 ? 'loading="lazy"' : '')} decoding="async">`)}</div></div></section>`);
  }

  // Godziny
  if (godziny) {
    sekcje.push(html`<section class="s" id="godziny" aria-labelledby="godziny-t"><div class="w dzial">${naglowek('godziny', 'Godziny')}<div>${przykladoweGodziny ? html`<p class="przyk">Przykładowe godziny.</p>` : ''}<table class="godz"><caption class="sr">Godziny otwarcia</caption><tbody>${wierszeGodzin(godziny).map((w) => html`<tr data-dni="${w.dni.join(',')}"><th scope="row">${w.etykieta}</th><td>${w.opis}</td></tr>`)}</tbody></table></div></div></section>`);
  }

  // Dojazd
  const embed = mapaEmbed(s, ctx.mapsKey);
  const adr = adresTekst(s);
  sekcje.push(html`<section class="s" id="dojazd" aria-labelledby="dojazd-t"><div class="w dzial">${naglowek('dojazd', 'Dojazd')}<div><address class="adres">${adr || `${s.nazwa}, ${s.miasto ?? 'Kraków'}`}</address><div class="cta" style="margin-top:0"><a class="btn p" href="${trasa}" target="_blank" rel="noopener">${raw(IKONY.trasa)}Wyznacz trasę</a>${telLink ? html`<a class="btn" href="${telLink}">${raw(IKONY.tel)}Zadzwoń</a>` : ''}</div>${embed ? html`<div class="mapa"><div><p>Mapa Google ładuje się dopiero po kliknięciu.</p><button class="btn" type="button" data-mapa="${embed}">Pokaż mapę</button></div></div>` : ''}</div></div></section>`);

  if (demo) {
    sekcje.push(html`<section class="s" id="demo-info"><div class="w"><div class="info"><h3>To jest projekt demonstracyjny</h3><p style="margin:0">${b.cel === 'rezerwacja' ? 'Przyciski „Zadzwoń” i „Umów wizytę” w gotowej stronie prowadzą do Państwa numeru i systemu rezerwacji.' : 'Przyciski w gotowej stronie prowadzą bezpośrednio do Państwa numeru telefonu.'} Treści, ceny i zdjęcia uzupełniamy razem z Państwem. Ta strona nie jest widoczna w Google${ctx.wygasa ? html` i zniknie ${ctx.wygasa}` : ''}.</p></div></div></section>`);
  }

  const wariant = wariantStrony(s);
  const tytul = `${s.nazwa} · ${b.etykieta} ${gdzie(s.dzielnica, s.miasto)}`;
  const opisMeta = lead.length > 155 ? lead.slice(0, 152) + '…' : lead;
  const navLinks = [uslugi.length && ['#uslugi', s.sekcjaUslug ?? b.sekcjaUslug], oNas && ['#o-nas', 'O nas'], godziny && ['#godziny', 'Godziny'], ['#dojazd', 'Dojazd']].filter(Boolean);
  const eyebrow = `${b.etykieta} · ${s.miasto ?? 'Kraków'}${s.dzielnica ? ', ' + s.dzielnica : ''}`;

  const dock3 = b.cel === 'rezerwacja'
    ? [[telLink, 'Zadzwoń', IKONY.tel, false], [glowny.href, 'Umów', IKONY.kal, true, glowny.zew], [trasa, 'Trasa', IKONY.trasa, false, true]]
    : sz === 'gastro'
      ? [[telLink, 'Zadzwoń', IKONY.tel, false], ['#uslugi', 'Menu', IKONY.menu, false], [trasa, 'Trasa', IKONY.trasa, true, true]]
      : [[telLink, 'Zadzwoń', IKONY.tel, true], [sz === 'warsztat' && tel ? '#zgloszenie' : '#uslugi', sz === 'warsztat' && tel ? 'Usterka' : 'Usługi', IKONY.menu, false], [trasa, 'Trasa', IKONY.trasa, false, true]];

  return '<!doctype html>' + html`<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${tytul}</title><meta name="description" content="${opisMeta}">${demo ? raw('<meta name="robots" content="noindex,nofollow">') : ''}${ctx.url ? html`<link rel="canonical" href="${ctx.url}">` : ''}<meta name="theme-color" content="${raw(zmienneWariantu(wariant).match(/--tlo:([^;]+)/)[1])}"><meta property="og:title" content="${s.nazwa}"><meta property="og:description" content="${opisMeta}"><meta property="og:type" content="website"><link rel="preload" href="/fonts/instrument-serif-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin><style>:root{${raw(zmienneWariantu(wariant))}}${raw(CSS)}</style><script type="application/ld+json">${raw(jsonForScript(schemaOrg(s, ctx.url)))}</script></head>
<body class="sz-${sz}" data-sdf="1">${demo ? html`<div class="demo">Projekt demonstracyjny dla <b>${s.nazwa}</b>. ${przykladoweUslugi ? 'Ceny i godziny są przykładowe.' : ''}</div>` : ''}
<header class="top"><div class="w"><a class="logo d" href="#">${s.logo ? html`<img src="${img(s.logo)}" alt="${s.nazwa}" height="40">` : s.nazwa}</a><nav aria-label="Sekcje">${navLinks.map(([h, t]) => html`<a href="${h}">${t}</a>`)}</nav>${telLink ? html`<a class="pill" href="${telLink}">${raw(IKONY.tel)}<span>${tel ? s.telefon : 'Zadzwoń'}</span></a>` : ''}</div></header>
<main><section class="hero"><div class="w"><p class="eyebrow">${eyebrow}</p><h1 class="d">${s.nazwa}</h1><p class="lead">${lead}</p>${godziny ? raw('<p class="status" data-status hidden></p>') : ''}${sz === 'warsztat' && tel ? html`<a class="tel-big" href="${tel}">${s.telefon}</a>` : ''}<div class="cta"><a class="btn p" href="${glowny.href}"${glowny.zew ? raw(' target="_blank" rel="noopener"') : ''}>${raw(glowny.ik)}${glowny.tekst}</a><a class="btn" href="${trasa}" target="_blank" rel="noopener">${raw(IKONY.trasa)}Wyznacz trasę</a></div></div></section>
${sekcje}</main>
<footer><div class="w"><div><b>${s.nazwa}</b>${adr ? html` · ${adr}` : ''}${s.telefon ? html` · ${s.telefon}` : ''}</div>${s.nip ? html`<div>NIP ${s.nip}</div>` : ''}<div><a href="${base}/polityka-prywatnosci">Polityka prywatności</a> · Strona nie używa cookies śledzących.</div>${ctx.marka ? html`<div>Strona: ${ctx.markaUrl ? html`<a href="${ctx.markaUrl}">${ctx.marka}</a>` : ctx.marka}</div>` : ''}</div></footer>
<nav class="dock" aria-label="Szybkie akcje">${dock3.filter(([h]) => h).map(([h, t, ik, p, zew]) => html`<a href="${h}" class="${p ? 'p' : ''}"${zew ? raw(' target="_blank" rel="noopener"') : ''}>${raw(ik)}${t}</a>`)}</nav>
${godziny ? html`<script type="application/json" id="h">${raw(jsonForScript(godziny))}</script>` : ''}<script>${raw(JS)}</script></body></html>`;
}

// Polityka prywatności strony klienta (wzór – patrz docs/prawne/polityka-prywatnosci.md).
export function renderPolityka(s, ctx = {}) {
  const b = branza(s.branza);
  const admin = s.wlasciciel?.nazwa ?? s.nazwa;
  const adr = s.wlasciciel?.adres ?? adresTekst(s);
  const kontakt = [s.email, s.telefon].filter(Boolean).join(', ');
  return '<!doctype html>' + html`<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Polityka prywatności · ${s.nazwa}</title>${ctx.demo ? raw('<meta name="robots" content="noindex">') : ''}<style>:root{${raw(zmienneWariantu(wariantStrony(s)))}}${raw(CSS)}</style></head><body class="sz-${b.szablon}" style="padding-bottom:0"><main class="w doc"><p><a href="${ctx.base ?? ''}/">← ${s.nazwa}</a></p><h1 class="d">Polityka prywatności</h1>
<h2>Administrator</h2><p>Administratorem danych jest ${admin}${adr ? `, ${adr}` : ''}${s.nip ? `, NIP ${s.nip}` : ''}. Kontakt: ${kontakt || 'dane kontaktowe na stronie głównej'}.</p>
<h2>Jakie dane i po co</h2><p>Strona nie zbiera danych przez formularze na serwerze. Jeśli dzwonisz, piszesz SMS lub e-mail albo rezerwujesz wizytę, przetwarzamy dane, które sam podasz (np. imię, numer telefonu), wyłącznie w celu obsługi Twojego zapytania lub wizyty (art. 6 ust. 1 lit. b i f RODO).</p>
<h2>Cookies i statystyki</h2><p>Strona nie używa cookies śledzących ani reklamowych. Serwer (Cloudflare) zapisuje techniczne logi niezbędne do bezpieczeństwa i działania strony. Mapa Google ładuje się dopiero po kliknięciu „Pokaż mapę”. Od tego momentu obowiązuje polityka prywatności Google.</p>
<h2>Odbiorcy</h2><p>Dostawca hostingu (Cloudflare, Inc.) oraz, przy rezerwacji online, operator systemu rezerwacji.</p>
<h2>Twoje prawa</h2><p>Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, sprzeciwu oraz skargi do Prezesa UODO (ul. Stawki 2, 00-193 Warszawa).</p>
<h2>Okres przechowywania</h2><p>Dane z zapytań przechowujemy do czasu ich obsługi, a dane związane z usługą przez okres wymagany przepisami.</p></main></body></html>`;
}
