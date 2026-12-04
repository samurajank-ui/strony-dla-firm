// Krótkie pomocniki do D1.
export const all = async (db, sql, ...p) => (await db.prepare(sql).bind(...p).all()).results;
export const first = (db, sql, ...p) => db.prepare(sql).bind(...p).first();
export const run = (db, sql, ...p) => db.prepare(sql).bind(...p).run();

export async function dziennik(env, zrodlo, tresc, waznosc = 'info') {
  await run(env.DB, 'INSERT INTO dziennik (czas, zrodlo, tresc, waznosc) VALUES (?, ?, ?, ?)', Date.now(), zrodlo, tresc, waznosc);
}

export async function ustawienie(env, klucz, domyslnie = null) {
  const r = await first(env.DB, 'SELECT wartosc FROM ustawienia WHERE klucz = ?', klucz);
  return r?.wartosc ?? domyslnie;
}

export async function ustawienia(env) {
  const rows = await all(env.DB, 'SELECT klucz, wartosc FROM ustawienia');
  return { ...DOMYSLNE_USTAWIENIA, ...Object.fromEntries(rows.map((r) => [r.klucz, r.wartosc])) };
}

export async function zapiszUstawienie(env, klucz, wartosc) {
  await run(env.DB, 'INSERT INTO ustawienia (klucz, wartosc) VALUES (?, ?) ON CONFLICT(klucz) DO UPDATE SET wartosc = excluded.wartosc', klucz, wartosc);
}

// Ustawienia edytowane w panelu (Ustawienia). Wartości tekstowe.
export const DOMYSLNE_USTAWIENIA = {
  imie: '',                   // Twoje imię i nazwisko – podpis w wiadomościach i na rachunkach
  plec: 'm',                  // m | k – odmiana w wiadomościach ("trafiłem/trafiłam")
  adres_sprzedawcy: '',       // na rachunek
  email_kontakt: '',          // Twój e-mail – w wiadomościach i jako odpowiedź na przypomnienia
  telefon_kontakt: '',
  konto: '',                  // numer rachunku bankowego do przelewów
  marka: 'Strony dla firm',
  branze: 'fryzjer',          // branże Zwiadowcy, po przecinku
  min_opinie: '10',
  min_ocena: '4.0',
  limit_places_dzien: '60',   // twardy limit zapytań do Google dziennie
  limit_places_miesiac: '900',
  limit_przychodu_gr: '360450', // 75% min. wynagrodzenia (2026: 4806 zł). SPRAWDŹ na nowy rok!
  cena_wdrozenia_gr: '39900',
  cena_abonamentu_gr: '4900',
  zwiadowca_dzien: '1',       // 1 = poniedziałek
  wynik_min: '40',            // poniżej tego wyniku firma nie trafia na listę
};

// Licznik z limitem: zwraca false, gdy limit przekroczony (wtedy NIE wolno wywołać API).
export async function zuzyj(env, klucz, limit) {
  const r = await first(env.DB,
    'INSERT INTO liczniki (klucz, wartosc) VALUES (?, 1) ON CONFLICT(klucz) DO UPDATE SET wartosc = wartosc + 1 WHERE wartosc < ? RETURNING wartosc',
    klucz, limit);
  return !!r;
}
export async function licznik(env, klucz) {
  return (await first(env.DB, 'SELECT wartosc FROM liczniki WHERE klucz = ?', klucz))?.wartosc ?? 0;
}
