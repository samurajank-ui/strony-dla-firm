import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeD1, fakeFetch } from './d1.js';
import { parsujUslugi, zFormularza, klasyfikuj, bezpiecznySzlif, przyjmijZgloszenie, zatwierdzZmiane } from '../src/bots/redaktor.js';
import { kwartal, wystawNaleznosc, rundaKsiegowego, stanLimitu, okresyDoWystawienia, ewidencjaCSV } from '../src/bots/ksiegowy.js';
import { rundaStraznika } from '../src/bots/straznik.js';
import { hashHasla, sprawdzHaslo, utworzSesje, sprawdzSesje } from '../src/lib/auth.js';
import { kwotaSlownie, zl, naGrosze } from '../src/lib/kwota.js';
import { statusOtwarcia, walidujGodziny, zGooglePeriods } from '../src/lib/godziny.js';
import { trasa } from '../src/adresy.js';
import { renderStrona } from '../src/templates/render.js';
import { kontrolaJakosci } from '../src/bots/projektant.js';
import { esc } from '../src/lib/html.js';
import { slugify } from '../src/lib/slug.js';
import { KLIENT_FRYZJER, DEMO_FRYZJER, DEMO_MECHANIK, DEMO_GABINET, DEMO_GASTRO } from './dane.js';
import { all, first, zapiszUstawienie } from '../src/lib/db.js';
import { renderRachunek } from '../src/panel/rachunek.js';

test('render: wszystkie szablony przechodzą kontrolę jakości i budżet', () => {
  for (const [s, demo] of [[KLIENT_FRYZJER, false], [DEMO_FRYZJER, true], [DEMO_MECHANIK, true], [DEMO_GABINET, true], [DEMO_GASTRO, true]]) {
    const h = String(renderStrona(s, { demo }));
    const k = kontrolaJakosci(h, { demo });
    assert.ok(k.ok, `${s.slug}: ${k.bledy}`);
    assert.ok(k.bajty < 30 * 1024, `${s.slug} ${k.bajty} B`);
    assert.match(h, /maps\/dir\/\?api=1/);
  }
  const k = String(renderStrona(KLIENT_FRYZJER, {}));
  assert.match(k, /tel:\+48512345678/);
  assert.match(k, /"@type":"HairSalon"/);
  assert.doesNotMatch(k, /noindex/);
});

test('render: XSS z formularza klienta jest neutralizowany', () => {
  const zly = { ...KLIENT_FRYZJER, nazwa: '<script>alert(1)</script>', opis: '"><img src=x onerror=alert(1)>' };
  const h = String(renderStrona(zly, {}));
  assert.doesNotMatch(h, /<script>alert/);
  assert.doesNotMatch(h, /<img src=x/);
  assert.equal(esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');
});

test('godziny: status otwarcia w strefie Warszawy', () => {
  const g = { pn: [['09:00', '17:00']], wt: [['09:00', '17:00']], sr: [], cz: [], pt: [], so: [], nd: [] };
  assert.equal(statusOtwarcia(g, new Date('2026-12-07T10:00:00Z')).tekst, 'Otwarte do 17:00'); // pn 11:00 PL
  assert.equal(statusOtwarcia(g, new Date('2026-12-07T06:00:00Z')).tekst, 'Dziś otwieramy o 09:00');
  assert.equal(statusOtwarcia(g, new Date('2026-12-07T17:00:00Z')).tekst, 'Zamknięte · otwieramy jutro o 09:00');
  assert.equal(statusOtwarcia(g, new Date('2026-12-08T17:00:00Z')).tekst, 'Zamknięte · otwieramy w poniedziałek o 09:00');
  assert.equal(walidujGodziny({ pn: [['18:00', '09:00']] }).length, 1);
  assert.deepEqual(zGooglePeriods([{ open: { day: 1, hour: 9, minute: 0 }, close: { day: 1, hour: 17, minute: 30 } }]).pn, [['09:00', '17:30']]);
});

test('redaktor: cennik z telefonu w kilku formatach', () => {
  const u = parsujUslugi('Strzyżenie:\nDamskie | 60 min | od 130 zł\n- Męskie - 70\n\nKolor:\nOdrost | 1,5 h | 190 zł\n');
  assert.equal(u.length, 2);
  assert.deepEqual(u[0].pozycje[0], { nazwa: 'Damskie', czas: '60 min', cena: 'od 130 zł' });
  assert.deepEqual(u[0].pozycje[1], { nazwa: 'Męskie', cena: '70 zł' });
  assert.equal(u[1].pozycje[0].czas, '1,5 h');
});

test('redaktor: walidacja formularza', () => {
  const { dane, bledy } = zFormularza({ telefon: '12', email: 'zly', opis: 'Zobacz www.x.pl', pn_od: '18:00', pn_do: '09:00' });
  assert.equal(bledy.length, 4);
  const ok = zFormularza({ telefon: '512 345 678', rezerwacja: 'booksy.com/x', facebook: 'javascript:alert(1)', instagram: '' });
  assert.equal(ok.bledy.length, 0);
  assert.equal(ok.dane.rezerwacja, 'https://booksy.com/x');
  assert.equal(ok.dane.social.facebook, null, 'javascript: odrzucony');
});

test('redaktor: drobne zmiany automatycznie, duże do Ciebie', () => {
  const s = { opis: 'a'.repeat(300), uslugi: [{ kategoria: 'A', pozycje: [{ nazwa: 'x' }, { nazwa: 'y' }] }] };
  assert.ok(klasyfikuj(s, { telefon: '1', godziny: {} }).auto);
  assert.ok(klasyfikuj(s, { opis: 'a'.repeat(320) }).auto);
  assert.ok(!klasyfikuj(s, { nazwa: 'Nowa' }).auto);
  assert.ok(!klasyfikuj(s, { opis: 'b' }).auto);
  assert.ok(!klasyfikuj(s, { uslugi: [] }).auto);
});

test('redaktor: AI nie może dodać faktów', () => {
  assert.ok(bezpiecznySzlif('Dziłamy od 2012 roku w Krakowie, zapraszamy.', 'Działamy od 2012 roku w Krakowie, zapraszamy.'));
  assert.ok(!bezpiecznySzlif('Działamy od 2012 roku w Krakowie.', 'Działamy od 2010 roku w Krakowie.'));
  assert.ok(!bezpiecznySzlif('Działamy w Krakowie od lat.', 'Działamy w Krakowie od lat. Mamy nagrody i 5 gwiazdek od klientów z całej Polski!'));
});

test('redaktor: zgłoszenie → auto albo czeka → publikacja', async () => {
  const DB = fakeD1(); const env = { DB };
  const t = Date.now();
  await DB.prepare("INSERT INTO strony (slug, typ, dane, utworzono, zmieniono) VALUES ('studio-lila','klient',?,?,?)").bind(JSON.stringify(KLIENT_FRYZJER), t, t).run();
  const s = await first(DB, 'SELECT * FROM strony WHERE id = 1');
  const w = await przyjmijZgloszenie(env, s, 'wdrozenie', { telefon: '600 600 600' });
  assert.equal(w.status, 'czeka');
  await zatwierdzZmiane(env, w.id);
  const po = await first(DB, 'SELECT * FROM strony WHERE id = 1');
  assert.equal(po.opublikowana, 1);
  assert.equal(JSON.parse(po.dane).telefon, '600 600 600');
  const z = await przyjmijZgloszenie(env, po, 'zmiana', { godziny: { ...KLIENT_FRYZJER.godziny, nd: [['10:00', '14:00']] } });
  assert.equal(z.status, 'auto');
  assert.deepEqual(JSON.parse((await first(DB, 'SELECT dane FROM strony WHERE id = 1')).dane).godziny.nd, [['10:00', '14:00']]);
});

async function zKlientem() {
  const DB = fakeD1(); const fetch = fakeFetch([['https://api.resend.com', { body: { id: 'x' } }], ['https://ntfy.sh', { body: 'ok' }]]);
  const env = { DB, fetch, RESEND_KEY: 'r', EMAIL_OD: 'a@b.pl', NTFY_TOPIC: 't' };
  await DB.prepare("INSERT INTO klienci (nazwa, email, start, dzien_platnosci, utworzono) VALUES ('Salon', 's@x.pl', '2026-11-20', 10, 1)").run();
  return { env, DB, fetch };
}

test('księgowy: kwartały, limit, numeracja', async () => {
  assert.deepEqual(kwartal('2026-12-04'), { rok: 2026, nr: 4, od: '2026-10-01', do: '2026-12-31' });
  assert.equal(kwartal('2027-02-28').do, '2027-03-31');
  const { env } = await zKlientem();
  const a = await wystawNaleznosc(env, { klientId: 1, tytul: 'Wdrożenie', kwotaGr: 39900, termin: '2026-12-11' }, Date.parse('2026-12-04T10:00:00Z'));
  const b = await wystawNaleznosc(env, { klientId: 1, tytul: 'Coś', okres: 'x', kwotaGr: 4900, termin: '2026-12-11' }, Date.parse('2026-12-05T10:00:00Z'));
  assert.equal(a.numer, 'R/2026/12/001');
  assert.equal(b.numer, 'R/2026/12/002');
  await zapiszUstawienie(env, 'limit_kwartal_2026_gr', '50000');
  const c = await wystawNaleznosc(env, { klientId: 1, tytul: 'Za dużo', okres: 'y', kwotaGr: 10000, termin: '2026-12-11' }, Date.parse('2026-12-06T10:00:00Z'));
  assert.equal(c.wystawiono, false);
  assert.equal(c.powod, 'limit');
  const ntfy = env.fetch.calls.filter((x) => x.url.startsWith('https://ntfy.sh'));
  assert.ok(ntfy.some((x) => /limit/i.test(x.init.body)));
});

test('księgowy: abonament, przypomnienia (maks. 3 e-maile) i alarm po 14 dniach', async () => {
  const { env, DB, fetch } = await zKlientem();
  assert.deepEqual(okresyDoWystawienia({ start: '2026-11-20', dzien_platnosci: 10 }, '2026-11-30'), []);
  assert.deepEqual(okresyDoWystawienia({ start: '2026-11-20', dzien_platnosci: 10 }, '2026-12-04'), [{ okres: '2026-12', termin: '2026-12-10' }]);
  const dzien = (d) => Date.parse(d + 'T07:00:00Z');
  await rundaKsiegowego(env, dzien('2026-12-04'));
  await rundaKsiegowego(env, dzien('2026-12-04'));
  const p = await all(DB, 'SELECT * FROM platnosci');
  assert.equal(p.length, 1, 'bez duplikatów');
  for (const d of ['2026-12-11', '2026-12-13', '2026-12-20', '2026-12-24', '2027-01-15']) await rundaKsiegowego(env, dzien(d));
  const maile = fetch.calls.filter((c) => c.url.startsWith('https://api.resend.com') && JSON.parse(c.init.body).subject.includes('R/2026/12/001'));
  assert.equal(maile.length, 3, 'maks. 3 e-maile na jedną płatność');
  assert.equal((await all(DB, 'SELECT * FROM platnosci')).length, 2, 'w styczniu nowy abonament');
  assert.match(JSON.parse(maile[0].init.body).text, /49,00/);
  assert.ok(fetch.calls.some((c) => c.url.startsWith('https://ntfy.sh') && /14 dni/.test(c.init.body)));
  const csv = await ewidencjaCSV(env, 2026);
  assert.match(csv, /R\/2026\/12\/001/);
  assert.ok((await stanLimitu(env, { limit_kwartal_2026_gr: '' }, '2026-12-04')).przychod >= 4900);
});

test('rachunek: kwota słownie i podstawa zwolnienia', () => {
  assert.equal(kwotaSlownie(39900), 'trzysta dziewięćdziesiąt dziewięć złotych 00/100');
  assert.equal(kwotaSlownie(4900), 'czterdzieści dziewięć złotych 00/100');
  assert.equal(kwotaSlownie(122150), 'jeden tysiąc dwieście dwadzieścia jeden złotych 50/100');
  assert.equal(kwotaSlownie(200), 'dwa złote 00/100');
  assert.equal(zl(108135000), '1 081 350,00 zł');
  assert.equal(naGrosze('49,99 zł'), 4999);
  const h = String(renderRachunek({ numer: 'R/1', wystawiono: '2026-12-04', termin: '2026-12-11', tytul: 'X', kwota_gr: 39900 }, { nazwa: 'Salon' }, { imie: 'Jan' }));
  assert.match(h, /art\. 5 ust\. 1/);
  assert.match(h, /art\. 113 ust\. 1/);
});

test('strażnik: alarm dopiero po 2 błędach, informacja o powrocie', async () => {
  const DB = fakeD1();
  let dziala = true;
  const fetch = fakeFetch([
    ['https://salon.pl/', () => (dziala ? { body: '<body data-sdf="1">ok</body>', headers: { 'content-type': 'text/html' } } : new Error('x'))],
    ['https://ntfy.sh', { body: 'ok' }],
  ]);
  const env = { DB, fetch, NTFY_TOPIC: 't' };
  await DB.prepare("INSERT INTO strony (slug, typ, dane, opublikowana, domena, utworzono, zmieniono) VALUES ('s','klient',?,1,'salon.pl',1,1)").bind(JSON.stringify({ nazwa: 'Salon' })).run();
  const pushe = () => fetch.calls.filter((c) => c.url.startsWith('https://ntfy.sh')).length;
  await rundaStraznika(env);
  dziala = false;
  await rundaStraznika(env); assert.equal(pushe(), 0, 'pierwszy błąd bez alarmu');
  await rundaStraznika(env); assert.equal(pushe(), 1, 'drugi błąd = alarm');
  await rundaStraznika(env); assert.equal(pushe(), 1, 'bez powtarzania');
  dziala = true;
  await rundaStraznika(env); assert.equal(pushe(), 2, 'informacja o powrocie');
});

test('auth: hasło i sesja', async () => {
  const h = await hashHasla('bardzo-dlugie-haslo', 1000);
  assert.ok(await sprawdzHaslo('bardzo-dlugie-haslo', h));
  assert.ok(!(await sprawdzHaslo('inne', h)));
  const s = await utworzSesje('sekret', 1000);
  assert.ok(await sprawdzSesje('sekret', s, 2000));
  assert.ok(!(await sprawdzSesje('inny', s, 2000)));
  assert.ok(!(await sprawdzSesje('sekret', s, 1000 + 31 * 86400000)), 'wygasa');
  assert.ok(!(await sprawdzSesje('sekret', s.replace(/.$/, 'x'), 2000)), 'podrobiona');
});

test('adresy: subdomeny, ścieżki i domeny klientów', () => {
  const env = { DOMENA: 'x.pl' };
  const t = (u, e = env) => trasa(new URL(u), e);
  assert.deepEqual([t('https://demo-anna.x.pl/').rodzaj, t('https://demo-anna.x.pl/').slug], ['demo', 'anna']);
  assert.deepEqual([t('https://anna.x.pl/').rodzaj, t('https://anna.x.pl/').slug], ['strona', 'anna']);
  assert.equal(t('https://panel.x.pl/panel/firmy').rodzaj, 'panel');
  assert.equal(t('https://salonanna.pl/').rodzaj, 'domena');
  assert.equal(t('https://a.workers.dev/d/anna', {}).rodzaj, 'demo');
  assert.equal(t('https://a.workers.dev/f/abc', {}).rodzaj, 'glowna', 'krótki token odrzucony');
  assert.equal(t('https://anna.x.pl/img/anna-12345678').rodzaj, 'img');
  assert.equal(slugify('Salon Fryzjerski „Łucja” & Syn'), 'salon-fryzjerski-lucja-i-syn');
});
