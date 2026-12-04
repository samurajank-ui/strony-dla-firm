// Księgowy: należności, rachunki, przypomnienia o płatnościach, ewidencja sprzedaży
// i pilnowanie kwartalnego limitu działalności nierejestrowanej.
import { all, first, run, dziennik, ustawienia } from '../lib/db.js';
import { dzis, roznicaDni, dataPL } from '../lib/czas.js';
import { zl } from '../lib/kwota.js';
import { push } from '../lib/ntfy.js';
import { wyslijDoKlienta } from '../lib/email.js';

// Limit przychodu NALEŻNEGO na kwartał: 225% minimalnego wynagrodzenia (od 2026 r.).
// 2026: 4806 zł → 10 813,50 zł. 2027: 4950 zł → 11 137,50 zł (sprawdź po ogłoszeniu w Monitorze Polskim).
export const LIMITY_KWARTALNE_GR = { 2026: 1081350, 2027: 1113750 };

export function limitKwartalu(ust, rok) {
  const z = Number(ust[`limit_kwartal_${rok}_gr`]);
  return z > 0 ? z : LIMITY_KWARTALNE_GR[rok] ?? LIMITY_KWARTALNE_GR[Math.max(...Object.keys(LIMITY_KWARTALNE_GR).map(Number))];
}

export function kwartal(ymd) {
  const [y, m] = ymd.split('-').map(Number);
  const q = Math.floor((m - 1) / 3);
  const od = `${y}-${String(q * 3 + 1).padStart(2, '0')}-01`;
  const doM = q * 3 + 3;
  const ostatni = new Date(Date.UTC(y, doM, 0)).getUTCDate();
  return { rok: y, nr: q + 1, od, do: `${y}-${String(doM).padStart(2, '0')}-${ostatni}` };
}

// Przychód należny = rachunki wystawione w kwartale (niezależnie od tego, czy już zapłacone).
export async function przychodKwartalu(env, ymd = dzis()) {
  const k = kwartal(ymd);
  const r = await first(env.DB, 'SELECT COALESCE(SUM(kwota_gr), 0) s FROM platnosci WHERE wystawiono BETWEEN ? AND ?', k.od, k.do);
  return { ...k, przychod: r.s };
}

export async function stanLimitu(env, ust, ymd = dzis()) {
  const p = await przychodKwartalu(env, ymd);
  const limit = limitKwartalu(ust, p.rok);
  return { ...p, limit, procent: Math.round((p.przychod / limit) * 100), zostalo: limit - p.przychod };
}

// Sprawdza PRZED wystawieniem rachunku, czy nie przekroczy limitu.
export async function czyZmiesciSie(env, ust, kwotaGr, ymd = dzis()) {
  const s = await stanLimitu(env, ust, ymd);
  return { ok: s.przychod + kwotaGr <= s.limit, ...s };
}

async function nastepnyNumer(env, ymd) {
  const prefiks = `R/${ymd.slice(0, 4)}/${ymd.slice(5, 7)}/`;
  const r = await first(env.DB, 'SELECT numer FROM platnosci WHERE numer LIKE ? ORDER BY numer DESC LIMIT 1', prefiks + '%');
  const n = r ? Number(r.numer.split('/').pop()) + 1 : 1;
  return prefiks + String(n).padStart(3, '0');
}

export async function wystawNaleznosc(env, { klientId, tytul, okres = null, kwotaGr, termin }, teraz = Date.now()) {
  const ust = await ustawienia(env);
  const d = dzis(new Date(teraz));
  const lim = await czyZmiesciSie(env, ust, kwotaGr, d);
  if (!lim.ok) {
    await push(env, 'STOP: limit działalności nierejestrowanej', `Rachunek ${zl(kwotaGr)} przekroczyłby limit kwartału (${zl(lim.limit)}). Nie wystawiono. Zobacz instrukcję: „Limit przychodu”.`, { priorytet: 5, tagi: ['no_entry'] });
    await dziennik(env, 'Księgowy', `Wstrzymano rachunek ${zl(kwotaGr)}: przekroczyłby limit kwartału.`, 'blad');
    return { wystawiono: false, powod: 'limit', ...lim };
  }
  const numer = await nastepnyNumer(env, d);
  const r = await run(env.DB, 'INSERT INTO platnosci (klient_id, tytul, okres, kwota_gr, termin, wystawiono, numer, utworzono) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(klient_id, okres) DO NOTHING',
    klientId, tytul, okres, kwotaGr, termin, d, numer, teraz);
  if (!r.meta.changes) return { wystawiono: false, powod: 'już istnieje' };
  const po = lim.procent + Math.round((kwotaGr / lim.limit) * 100);
  if (po >= 80) await push(env, `Limit kwartału: ${po}%`, `Przychód w tym kwartale zbliża się do limitu (${zl(lim.przychod + kwotaGr)} z ${zl(lim.limit)}).`, { priorytet: 4, tagi: ['warning'] });
  await dziennik(env, 'Księgowy', `Wystawiono ${numer}: ${tytul}, ${zl(kwotaGr)}.`);
  return { wystawiono: true, id: r.meta.last_row_id, numer };
}

// Okres abonamentu: miesiące od miesiąca po starcie (wdrożenie obejmuje pierwszy miesiąc).
export function okresyDoWystawienia(klient, ymd) {
  const start = klient.start.slice(0, 7);
  const [sy, sm] = start.split('-').map(Number);
  const pierwszy = sm === 12 ? `${sy + 1}-01` : `${sy}-${String(sm + 1).padStart(2, '0')}`;
  const biezacy = ymd.slice(0, 7);
  if (biezacy < pierwszy) return [];
  // Wystawiamy rachunek 7 dni przed terminem płatności danego miesiąca.
  const termin = `${biezacy}-${String(Math.min(klient.dzien_platnosci, 28)).padStart(2, '0')}`;
  return roznicaDni(ymd, termin) <= 7 ? [{ okres: biezacy, termin }] : [];
}

function trescPrzypomnienia(p, k, ust, nr) {
  const konto = ust.konto ? `Numer konta: ${ust.konto}\nOdbiorca: ${ust.imie}\nTytuł przelewu: ${p.numer}` : '[uzupełnij numer konta w Ustawieniach]';
  const wstep = nr === 0
    ? `Dzień dobry,\n\nprzesyłam informację o płatności za ${p.tytul.toLowerCase()}.`
    : `Dzień dobry,\n\nuprzejmie przypominam o płatności za ${p.tytul.toLowerCase()}, której termin minął ${dataPL(p.termin)}. Jeśli przelew został już wysłany, proszę zignorować tę wiadomość.`;
  return `${wstep}\n\nKwota: ${zl(p.kwota_gr)}\nTermin: ${dataPL(p.termin)}\n${konto}\n\nRachunek ${p.numer} wyślę w PDF na prośbę.\n\nPozdrawiam\n${ust.imie}${ust.telefon_kontakt ? '\n' + ust.telefon_kontakt : ''}`;
}

// Harmonogram: informacja przy wystawieniu, przypomnienie po 3 i po 10 dniach, po 14 dniach – push do Ciebie.
export const PRZYPOMNIENIA_DNI = [null, 3, 10];

export async function rundaKsiegowego(env, teraz = Date.now()) {
  const ust = await ustawienia(env);
  const d = dzis(new Date(teraz));
  const raport = { wystawione: 0, przypomnienia: 0, alarmy: 0 };

  for (const k of await all(env.DB, 'SELECT * FROM klienci WHERE aktywny = 1')) {
    for (const { okres, termin } of okresyDoWystawienia(k, d)) {
      if (await first(env.DB, 'SELECT 1 FROM platnosci WHERE klient_id = ? AND okres = ?', k.id, okres)) continue;
      const w = await wystawNaleznosc(env, { klientId: k.id, tytul: `Abonament – utrzymanie strony ${okres}`, okres, kwotaGr: k.abonament_gr, termin }, teraz);
      if (w.wystawiono) raport.wystawione++;
    }
  }

  const otwarte = await all(env.DB, 'SELECT p.*, k.email, k.nazwa AS klient_nazwa, k.id AS kid FROM platnosci p JOIN klienci k ON k.id = p.klient_id WHERE p.zaplacono IS NULL');
  for (const p of otwarte) {
    const poTerminie = roznicaDni(p.termin, d);
    const nr = p.przypomnienia;
    const nalezy = nr === 0 || (nr < PRZYPOMNIENIA_DNI.length && poTerminie >= PRZYPOMNIENIA_DNI[nr]);
    if (nalezy) {
      const w = await wyslijDoKlienta(env, { id: p.kid, email: p.email }, {
        temat: nr === 0 ? `Płatność ${p.numer} – ${zl(p.kwota_gr)}` : `Przypomnienie o płatności ${p.numer}`,
        tekst: trescPrzypomnienia(p, { nazwa: p.klient_nazwa }, ust, nr),
        odpowiedzDo: ust.email_kontakt,
      }).catch((e) => ({ wyslano: false, powod: e.message }));
      await run(env.DB, 'UPDATE platnosci SET przypomnienia = przypomnienia + 1, ostatnie_przypomnienie = ? WHERE id = ?', teraz, p.id);
      raport.przypomnienia++;
      if (!w.wyslano) await dziennik(env, 'Księgowy', `Nie wysłano e-maila do ${p.klient_nazwa} (${w.powod}). Wyślij ręcznie z panelu.`, 'uwaga');
    }
    if (poTerminie === 14) {
      raport.alarmy++;
      await push(env, `Brak wpłaty: ${p.klient_nazwa}`, `${p.numer}, ${zl(p.kwota_gr)}, 14 dni po terminie. Napisz do klienta osobiście.`, { priorytet: 4, tagi: ['money_with_wings'] });
    }
  }
  return raport;
}

export async function oznaczZaplacone(env, id, data = dzis()) {
  await run(env.DB, 'UPDATE platnosci SET zaplacono = ? WHERE id = ?', data, id);
  await dziennik(env, 'Księgowy', `Wpłata zaksięgowana (płatność #${id}, ${data}).`);
}

// Ewidencja sprzedaży (uproszczona, dla działalności nierejestrowanej) – CSV do arkusza.
export async function ewidencjaCSV(env, rok) {
  const rows = await all(env.DB,
    `SELECT p.numer, p.wystawiono AS data, k.nazwa, p.tytul, p.kwota_gr, p.zaplacono
     FROM platnosci p JOIN klienci k ON k.id = p.klient_id WHERE substr(p.wystawiono, 1, 4) = ? ORDER BY p.wystawiono, p.id`, String(rok));
  const kw = (x) => (x / 100).toFixed(2).replace('.', ',');
  const lines = ['Lp.;Data;Numer rachunku;Nabywca;Tytuł;Kwota (zł);Narastająco w kwartale (zł);Data zapłaty'];
  let q = null, suma = 0;
  rows.forEach((r, i) => {
    const kq = kwartal(r.data).nr;
    if (kq !== q) { q = kq; suma = 0; }
    suma += r.kwota_gr;
    const pole = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    lines.push([i + 1, r.data, r.numer, pole(r.nazwa), pole(r.tytul), kw(r.kwota_gr), kw(suma), r.zaplacono ?? ''].join(';'));
  });
  return '﻿' + lines.join('\r\n') + '\r\n';
}

