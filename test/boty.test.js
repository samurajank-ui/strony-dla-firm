import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeD1, fakeFetch } from './d1.js';
import { klasyfikujWww, ocenFirme, znajdzSieci } from '../src/bots/zwiadowca/ocena.js';
import { sprawdzStrone } from '../src/bots/zwiadowca/kontrola.js';
import { zaplanujSkan, krokZwiadowcy } from '../src/bots/zwiadowca/index.js';
import { prosbaOZgode, sprawdzZgode, followUp, poZgodzie, zmienStatus, linkiWysylki, scenariuszOsobiscie } from '../src/bots/asystent.js';
import { DOMYSLNE_USTAWIENIA, zapiszUstawienie, first, all } from '../src/lib/db.js';
import { porzadki } from '../src/bots/porzadki.js';

function placesOdp(places, nextPageToken) {
  return { body: { places, nextPageToken } };
}
const P = (id, o = {}) => ({
  id, displayName: { text: o.nazwa ?? `Salon ${id}` }, formattedAddress: 'ul. Testowa 1, 30-001 Kraków',
  addressComponents: [{ longText: 'Podgórze', types: ['sublocality_level_1'] }, { longText: 'Kraków', types: ['locality'] }],
  location: { latitude: 50.04, longitude: 19.95 }, rating: o.rating ?? 4.7, userRatingCount: o.opinie ?? 85,
  websiteUri: o.www, businessStatus: o.status ?? 'OPERATIONAL', nationalPhoneNumber: '512 000 111', googleMapsUri: 'https://maps.google.com/?cid=1',
});

test('klasyfikacja adresów www', () => {
  assert.equal(klasyfikujWww(null).status, 'brak');
  assert.equal(klasyfikujWww('https://www.facebook.com/salonX').status, 'social');
  assert.equal(klasyfikujWww('https://booksy.com/pl-pl/123').status, 'rezerwacje');
  assert.equal(klasyfikujWww('https://salonx.business.site/').status, 'nie_dziala');
  assert.equal(klasyfikujWww('https://salonx.pl').status, 'do_sprawdzenia');
});

test('ocena: odrzuca słabe, punktuje dobre', () => {
  assert.ok(ocenFirme({ opinie: 5, ocena: 4.9, www_status: 'brak' }).odrzuc);
  assert.ok(ocenFirme({ opinie: 50, ocena: 3.9, www_status: 'brak' }).odrzuc);
  assert.ok(ocenFirme({ opinie: 50, ocena: 4.5, www_status: 'brak', businessStatus: 'CLOSED_TEMPORARILY' }).odrzuc);
  const a = ocenFirme({ opinie: 120, ocena: 4.8, www_status: 'brak', social_url: 'x', telefon: '1' });
  const b = ocenFirme({ opinie: 12, ocena: 4.1, www_status: 'rezerwacje' });
  assert.ok(a.wynik > b.wynik && a.wynik <= 100);
  assert.ok(a.powody.length >= 3);
});

test('wykrywa sieciówki', () => {
  const s = znajdzSieci([{ nazwa: 'Sieć A' }, { nazwa: 'sieć a' }, { nazwa: 'SIEC A' }, { nazwa: 'Inny' }]);
  assert.equal(s.size, 1);
});

test('kontrola strony: zaparkowana, błąd, działa, http', async () => {
  const f = fakeFetch([
    ['https://parked.pl', { body: '<html>Ta domena jest na sprzedaż</html>', headers: { 'content-type': 'text/html' } }],
    ['https://err.pl', { status: 500, body: 'x' }],
    ['https://down.pl', new Error('dns')],
    ['https://ok.pl', { body: '<html>' + 'Salon fryzjerski, cennik, godziny otwarcia. '.repeat(5) + '</html>' }],
  ]);
  assert.equal((await sprawdzStrone('https://parked.pl', f)).status, 'nie_dziala');
  assert.equal((await sprawdzStrone('https://err.pl', f)).status, 'nie_dziala');
  assert.equal((await sprawdzStrone('https://down.pl', f)).status, 'nie_dziala');
  assert.equal((await sprawdzStrone('https://ok.pl', f)).status, 'wlasna');
});

test('Zwiadowca: pełny skan z kolejką, limitami, demo i blokadą', async () => {
  const DB = fakeD1();
  let wywolania = 0;
  const fetch = fakeFetch([
    ['https://places.googleapis.com', (u, init) => {
      wywolania++;
      const body = JSON.parse(init.body);
      assert.equal(init.headers['X-Goog-Api-Key'], 'k');
      assert.ok(init.headers['X-Goog-FieldMask'].includes('places.websiteUri'));
      if (body.textQuery === 'salon fryzjerski Podgórze Kraków' && !body.pageToken) {
        return placesOdp([P('a'), P('b', { www: 'https://facebook.com/salonb' }), P('c', { www: 'https://salonc.pl' }), P('d', { opinie: 3 }), P('e', { www: 'https://salone.pl' }), P('zablok')], 'TOKEN2');
      }
      if (body.pageToken === 'TOKEN2') return placesOdp([P('f', { rating: 4.0, opinie: 10, www: 'https://booksy.com/x' })]);
      return placesOdp([]);
    }],
    ['https://salonc.pl', { body: '<html>Domain parked by sedoparking</html>' }],
    ['https://salone.pl', { body: '<html>' + 'Prawdziwa strona salonu z cennikiem i opisem. '.repeat(5) + '</html>' }],
  ]);
  const env = { DB, GOOGLE_PLACES_KEY: 'k', fetch };
  await DB.prepare('INSERT INTO zablokowane (place_id, kiedy) VALUES (?, ?)').bind('zablok', 1).run();
  const plan = await zaplanujSkan(env);
  assert.equal(plan.zaplanowano, 18);
  assert.equal((await zaplanujSkan(env)).zaplanowano, 0, 'nie planuje drugi raz w trakcie');

  let krok, n = 0;
  do { krok = await krokZwiadowcy(env); n++; } while (krok.zostalo > 0 && n < 20);
  assert.equal(krok.zostalo, 0);
  assert.equal(wywolania, 19, '18 dzielnic + 1 strona wyników');

  const firmy = await all(DB, 'SELECT place_id, www_status, wynik, slug FROM firmy ORDER BY wynik DESC');
  assert.deepEqual(firmy.map((f) => f.place_id).sort(), ['a', 'b', 'c', 'f']);
  assert.equal(firmy.find((f) => f.place_id === 'c').www_status, 'nie_dziala');
  for (const f of firmy) assert.ok(f.slug, 'każda firma ma demo');
  const dema = await all(DB, "SELECT * FROM strony WHERE typ = 'demo'");
  assert.equal(dema.length, 4);
  const d = JSON.parse(dema[0].dane);
  assert.deepEqual(Object.keys(d).sort(), ['branza', 'dzielnica', 'miasto', 'nazwa', 'slug'], 'demo bez danych kontaktowych z Google');
});

test('Zwiadowca: twardy limit dzienny zapytań Google', async () => {
  const DB = fakeD1();
  const fetch = fakeFetch([['https://places.googleapis.com', placesOdp([])]]);
  const env = { DB, GOOGLE_PLACES_KEY: 'k', fetch };
  await zapiszUstawienie(env, 'limit_places_dzien', '5');
  await zaplanujSkan(env);
  for (let i = 0; i < 5; i++) await krokZwiadowcy(env);
  assert.equal(fetch.calls.length, 5);
  const k = await krokZwiadowcy(env);
  assert.equal(fetch.calls.length, 5, 'po limicie nie ma już zapytań');
  assert.ok(k.zostalo > 0);
});

const UST = { ...DOMYSLNE_USTAWIENIA, imie: 'Jan Kowalski', email_kontakt: 'jan@example.com' };
const FIRMA = { id: 1, place_id: 'p1', nazwa: 'Salon Anna', branza: 'fryzjer', dzielnica: 'Bronowice', www_status: 'social', social_url: 'https://www.facebook.com/salonanna', powody: JSON.stringify(['serwis: Facebooka']), opinie: 140, ocena: 4.8, telefon: '512 000 111' };

test('prośba o zgodę: bez oferty, z klauzulą, spersonalizowana', () => {
  for (const kanal of ['messenger', 'email']) {
    const w = prosbaOZgode(FIRMA, UST, { kanal, bazaUrl: 'https://x.pl' });
    assert.ok(sprawdzZgode(w.tresc).ok, sprawdzZgode(w.tresc).bledy.join());
    assert.match(w.tresc, /Salon Anna/);
    assert.match(w.tresc, /Facebooka/);
    assert.match(w.tresc, /30 dni/);
    assert.match(w.tresc, /Jan Kowalski/);
    assert.match(w.tresc, /„nie”/);
  }
  for (const s of ['brak', 'nie_dziala', 'bez_https', 'rezerwacje']) {
    const w = prosbaOZgode({ ...FIRMA, www_status: s, opinie: 12, ocena: 4.1 }, { ...UST, plec: 'k' });
    assert.ok(sprawdzZgode(w.tresc).ok);
    assert.doesNotMatch(w.tresc, /undefined|null|\{/);
  }
  assert.ok(!sprawdzZgode('Strona za 399 zł').ok);
  assert.ok(!sprawdzZgode('Zobacz https://demo.pl/x').ok);
  assert.ok(sprawdzZgode(followUp(FIRMA, UST).tresc).ok);
});

test('po zgodzie: link do demo i cena; scenariusz osobiście', () => {
  const w = poZgodzie(FIRMA, UST, { demoUrl: 'https://salon-anna.demo.x.pl' });
  assert.match(w.tresc, /399,00/);
  assert.match(w.tresc, /49,00/);
  assert.match(w.tresc, /salon-anna\.demo/);
  assert.match(poZgodzie(FIRMA, UST, { demoUrl: 'u', gratis: true }).tresc, /za darmo/);
  assert.match(scenariuszOsobiscie(FIRMA, UST).tresc, /Facebooka/);
});

test('linki wysyłki nic nie wysyłają, tylko otwierają aplikacje', () => {
  const l = linkiWysylki({ ...FIRMA, email: 'a@b.pl' }, { tresc: 'Hej', temat: 'T' });
  assert.match(l.messenger, /^https:\/\/m\.me\/salonanna$/);
  assert.match(l.sms, /^sms:512000111/);
  assert.match(l.email, /^mailto:/);
});

test('statusy: przejścia, follow-up, odmowa = usunięcie + blokada', async () => {
  const DB = fakeD1();
  const env = { DB };
  const t = Date.now();
  await DB.prepare("INSERT INTO firmy (place_id, nazwa, branza, dodano, zmieniono, status_od) VALUES ('p1','A','fryzjer',?,?,?)").bind(t, t, t).run();
  await assert.rejects(zmienStatus(env, 1, 'klient'), /Nie można/);
  const f = await zmienStatus(env, 1, 'zapytany', { kanal: 'messenger' });
  assert.ok(f.followup_na > t);
  assert.equal(f.kanal, 'messenger');
  await zmienStatus(env, 1, 'odmowa');
  assert.equal(await first(DB, 'SELECT * FROM firmy WHERE id = 1'), null);
  assert.ok(await first(DB, "SELECT * FROM zablokowane WHERE place_id = 'p1'"));
});

test('porządki: 30 dni RODO, wygasłe dema, czyszczenie danych Google', async () => {
  const DB = fakeD1();
  const env = { DB };
  const teraz = Date.now();
  const stary = teraz - 31 * 86400000;
  const ins = (pid, status, od) => DB.prepare('INSERT INTO firmy (place_id, nazwa, branza, status, dodano, zmieniono, status_od, google_pobrano, ocena) VALUES (?,?,?,?,?,?,?,?,4.5)').bind(pid, pid, 'fryzjer', status, od, od, od, od).run();
  await ins('nowy-stary', 'nowy', stary);
  await ins('zapytany-stary', 'zapytany', stary);
  await ins('zapytany-swiezy', 'zapytany', teraz);
  await ins('zgoda-stara', 'zgoda', stary);
  await DB.prepare("INSERT INTO strony (slug, typ, dane, wygasa, utworzono, zmieniono) VALUES ('x','demo','{}',?,?,?)").bind(teraz - 1, stary, stary).run();
  const r = await porzadki(env, teraz);
  assert.equal(r.usunieteFirmy, 2);
  assert.equal(r.wygasleDema, 1);
  const zostaly = (await all(DB, 'SELECT place_id, ocena FROM firmy ORDER BY place_id'));
  assert.deepEqual(zostaly.map((f) => f.place_id), ['zapytany-swiezy', 'zgoda-stara']);
  assert.equal(zostaly.find((f) => f.place_id === 'zgoda-stara').ocena, null);
  assert.ok(await first(DB, "SELECT 1 FROM zablokowane WHERE place_id = 'zapytany-stary'"));
  assert.equal(await first(DB, "SELECT 1 FROM zablokowane WHERE place_id = 'nowy-stary'"), null);
});
