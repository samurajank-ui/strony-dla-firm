// Zwiadowca: planuje skan (branża × dzielnica), a potem w małych porcjach (co 10 min)
// pyta Google, sprawdza strony firm, ocenia i zapisuje najlepsze leady. Tworzy też dema.
import { all, first, run, dziennik, ustawienia } from '../../lib/db.js';
import { DZIELNICE_ADM } from '../../copy/krakow.js';
import { BRANZE } from '../../copy/branze.js';
import { szukaj, wKrakowie, LimitPrzekroczony } from './places.js';
import { klasyfikujWww, ocenFirme, znajdzSieci, normalizujNazwe } from './ocena.js';
import { sprawdzStrone } from './kontrola.js';
import { utworzDemo } from '../projektant.js';
import { push } from '../../lib/ntfy.js';

const MAKS_STRON_WYNIKOW = 3; // Google daje maks. 60 wyników (3 × 20) na zapytanie

export async function zaplanujSkan(env, branze = null) {
  const ust = await ustawienia(env);
  const lista = (branze ?? ust.branze.split(',')).map((b) => b.trim()).filter((b) => BRANZE[b]);
  if (await first(env.DB, "SELECT 1 FROM kolejka WHERE bot = 'zwiadowca'")) {
    return { zaplanowano: 0, powod: 'poprzedni skan jeszcze trwa' };
  }
  const teraz = Date.now();
  const zadania = [];
  for (const b of lista) {
    for (const dz of DZIELNICE_ADM) {
      zadania.push(env.DB.prepare('INSERT INTO kolejka (bot, zadanie, utworzono) VALUES (?, ?, ?)')
        .bind('zwiadowca', JSON.stringify({ typ: 'szukaj', branza: b, dzielnica: dz, strona: 1 }), teraz));
    }
  }
  if (zadania.length) await env.DB.batch(zadania);
  await dziennik(env, 'Zwiadowca', `Zaplanowano skan: ${lista.join(', ')} × ${DZIELNICE_ADM.length} dzielnic`);
  return { zaplanowano: zadania.length };
}

// Jeden krok: limit wywołań sieciowych na krok, żeby zmieścić się w darmowym planie (50 subrequestów).
export async function krokZwiadowcy(env, { maksSzukan = 3, maksKontroli = 20 } = {}) {
  const ust = await ustawienia(env);
  const stat = { szukania: 0, kontrole: 0, nowe: 0, odrzucone: 0 };
  const zadania = await all(env.DB, "SELECT * FROM kolejka WHERE bot IN ('zwiadowca','kontrola') ORDER BY bot DESC, id LIMIT ?", maksSzukan + maksKontroli);

  for (const z of zadania) {
    const d = JSON.parse(z.zadanie);
    try {
      if (d.typ === 'szukaj') {
        if (stat.szukania >= maksSzukan) continue;
        stat.szukania++;
        await krokSzukaj(env, ust, d, stat);
      } else if (d.typ === 'kontrola') {
        if (stat.kontrole >= maksKontroli) continue;
        stat.kontrole++;
        await krokKontrola(env, ust, d, stat);
      }
      await run(env.DB, 'DELETE FROM kolejka WHERE id = ?', z.id);
    } catch (e) {
      if (e instanceof LimitPrzekroczony) {
        await dziennik(env, 'Zwiadowca', 'Limit zapytań Google na dziś wyczerpany – wznowię jutro.', 'uwaga');
        break;
      }
      const proby = z.proby + 1;
      if (proby >= 3) {
        await run(env.DB, 'DELETE FROM kolejka WHERE id = ?', z.id);
        await dziennik(env, 'Zwiadowca', `Porzucono zadanie po 3 próbach: ${e.message}`, 'blad');
      } else {
        await run(env.DB, 'UPDATE kolejka SET proby = ? WHERE id = ?', proby, z.id);
      }
    }
  }

  const zostalo = (await first(env.DB, "SELECT COUNT(*) n FROM kolejka WHERE bot IN ('zwiadowca','kontrola')")).n;
  if (zadania.length && zostalo === 0) await podsumujSkan(env);
  return { ...stat, zostalo };
}

async function krokSzukaj(env, ust, d, stat) {
  const b = BRANZE[d.branza];
  const { firmy, nastepna } = await szukaj(env, ust, {
    zapytanie: `${b.zapytanie} ${d.dzielnica} Kraków`,
    typ: b.placesType,
    pageToken: d.token,
  });
  if (nastepna && d.strona < MAKS_STRON_WYNIKOW) {
    await run(env.DB, 'INSERT INTO kolejka (bot, zadanie, utworzono) VALUES (?, ?, ?)', 'zwiadowca',
      JSON.stringify({ ...d, strona: d.strona + 1, token: nastepna }), Date.now());
  }

  const sieci = znajdzSieci(firmy);
  for (const f of firmy) {
    if (!f.place_id || !wKrakowie(f)) { stat.odrzucone++; continue; }
    if (sieci.has(normalizujNazwe(f.nazwa))) { stat.odrzucone++; continue; }
    if (await first(env.DB, 'SELECT 1 FROM zablokowane WHERE place_id = ?', f.place_id)) continue;
    if (await first(env.DB, 'SELECT 1 FROM firmy WHERE place_id = ?', f.place_id)) continue;

    // Wstępny filtr bez sieci (opinie, ocena, status) – oszczędza zapytania do stron.
    const wstepna = ocenFirme({ ...f, www_status: 'brak' }, { minOpinie: Number(ust.min_opinie), minOcena: Number(ust.min_ocena) });
    if (wstepna.odrzuc) { stat.odrzucone++; continue; }

    const www = klasyfikujWww(f.www);
    if (www.status === 'do_sprawdzenia') {
      await run(env.DB, 'INSERT INTO kolejka (bot, zadanie, utworzono) VALUES (?, ?, ?)', 'kontrola',
        JSON.stringify({ typ: 'kontrola', branza: d.branza, firma: f }), Date.now());
      continue;
    }
    await zapiszFirme(env, ust, d.branza, f, www, stat);
  }
}

async function krokKontrola(env, ust, d, stat) {
  const f = d.firma;
  if (await first(env.DB, 'SELECT 1 FROM firmy WHERE place_id = ?', f.place_id)) return;
  const wynik = await sprawdzStrone(f.www, env.fetch ?? fetch);
  if (wynik.status === 'wlasna') { stat.odrzucone++; return; }
  await zapiszFirme(env, ust, d.branza, f, wynik, stat);
}

async function zapiszFirme(env, ust, branza, f, www, stat) {
  const rekord = {
    ...f,
    www_status: www.status,
    social_url: www.social ?? null,
  };
  const o = ocenFirme(rekord, { minOpinie: Number(ust.min_opinie), minOcena: Number(ust.min_ocena) });
  if (o.odrzuc || o.wynik < Number(ust.wynik_min)) { stat.odrzucone++; return; }
  const powody = [...o.powody];
  if (www.powod) powody.unshift(`szczegół: ${www.powod}`);
  if (www.serwis) powody.unshift(`serwis: ${www.serwis}`);
  const teraz = Date.now();
  const r = await run(env.DB,
    `INSERT INTO firmy (place_id, nazwa, branza, dzielnica, adres, telefon, www, www_status, social_url, ocena, opinie, maps_url, wynik, powody, dodano, zmieniono, status_od, google_pobrano)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(place_id) DO NOTHING`,
    f.place_id, f.nazwa, branza, f.dzielnica, f.adres, f.telefon, f.www, www.status, rekord.social_url,
    f.ocena, f.opinie, f.maps_url, o.wynik, JSON.stringify(powody), teraz, teraz, teraz, teraz);
  if (!r.meta.changes) return;
  stat.nowe++;
  const firma = await first(env.DB, 'SELECT * FROM firmy WHERE id = ?', r.meta.last_row_id);
  await utworzDemo(env, firma);
}

async function podsumujSkan(env) {
  const dzien = Date.now() - 86400000 * 2;
  const n = (await first(env.DB, 'SELECT COUNT(*) n FROM firmy WHERE dodano > ?', dzien)).n;
  const top = await all(env.DB, "SELECT nazwa, wynik FROM firmy WHERE status = 'nowy' AND dodano > ? ORDER BY wynik DESC LIMIT 3", dzien);
  const tresc = n ? `Nowych firm: ${n}. Najlepsze: ${top.map((t) => `${t.nazwa} (${t.wynik})`).join(', ')}` : 'Brak nowych firm w tym skanie.';
  await dziennik(env, 'Zwiadowca', `Skan zakończony. ${tresc}`);
  await push(env, 'Zwiadowca: skan zakończony', tresc, { tagi: ['mag'], link: env.PANEL_URL ? `${env.PANEL_URL}/panel/firmy` : undefined });
}
