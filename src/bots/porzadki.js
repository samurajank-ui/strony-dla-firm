// Porządki (RODO + regulamin Google): codzienne usuwanie danych, które nie są już potrzebne,
// oraz poranne podsumowanie na telefon.
import { all, first, run, dziennik } from '../lib/db.js';
import { DZIEN_MS } from '../lib/czas.js';
import { push } from '../lib/ntfy.js';
import { usunFirme } from './asystent.js';

export const DNI_RETENCJI = 30;

export async function porzadki(env, teraz = Date.now()) {
  const granica = teraz - DNI_RETENCJI * DZIEN_MS;
  const raport = { usunieteFirmy: 0, wyczyszczoneGoogle: 0, wygasleDema: 0 };

  // 1. Firmy bez odpowiedzi / niekontaktowane / bez decyzji po demo – 30 dni od ostatniej zmiany statusu.
  const stare = await all(env.DB, "SELECT * FROM firmy WHERE status IN ('nowy', 'zapytany', 'demo_wyslane') AND status_od < ?", granica);
  for (const f of stare) {
    if (f.status === 'nowy') {
      // Nigdy nie kontaktowana – usuwamy bez blokady (może wrócić w kolejnym skanie).
      await env.DB.batch([
        env.DB.prepare("DELETE FROM strony WHERE firma_id = ? AND typ = 'demo'").bind(f.id),
        env.DB.prepare('DELETE FROM firmy WHERE id = ?').bind(f.id),
      ]);
    } else {
      await usunFirme(env, f, 'brak odpowiedzi przez 30 dni');
    }
    raport.usunieteFirmy++;
  }

  // 2. Dane z Google starsze niż 30 dni u firm, które zostają (zgoda, klient): kasujemy pola z Google.
  const r2 = await run(env.DB,
    'UPDATE firmy SET ocena = NULL, opinie = NULL, maps_url = NULL, adres = NULL, google_pobrano = NULL WHERE google_pobrano IS NOT NULL AND google_pobrano < ?', granica);
  raport.wyczyszczoneGoogle = r2.meta.changes;

  // 3. Wygasłe dema.
  const r3 = await run(env.DB, "DELETE FROM strony WHERE typ = 'demo' AND wygasa < ?", teraz);
  raport.wygasleDema = r3.meta.changes;

  // 4. Stare wpisy techniczne.
  await run(env.DB, 'DELETE FROM dziennik WHERE czas < ?', teraz - 90 * DZIEN_MS);
  await run(env.DB, 'DELETE FROM logowania WHERE czas < ?', teraz - DZIEN_MS);
  await run(env.DB, "DELETE FROM liczniki WHERE klucz LIKE 'places:____-__-__' AND klucz < ?", `places:${new Date(teraz - 40 * DZIEN_MS).toISOString().slice(0, 10)}`);

  if (raport.usunieteFirmy || raport.wyczyszczoneGoogle || raport.wygasleDema) {
    await dziennik(env, 'Porządki', `Usunięto firm: ${raport.usunieteFirmy}, wyczyszczono dane Google: ${raport.wyczyszczoneGoogle}, wygasłe dema: ${raport.wygasleDema}.`);
  }
  return raport;
}

// Poranne podsumowanie: co dziś zrobić (jedno powiadomienie zamiast wielu).
export async function podsumowanieDnia(env, teraz = Date.now()) {
  const fu = (await first(env.DB, 'SELECT COUNT(*) n FROM firmy WHERE followup_na IS NOT NULL AND followup_na <= ?', teraz)).n;
  const nowe = (await first(env.DB, "SELECT COUNT(*) n FROM firmy WHERE status = 'nowy'")).n;
  const zmiany = (await first(env.DB, "SELECT COUNT(*) n FROM zmiany WHERE status = 'czeka'")).n;
  const zaleg = (await first(env.DB, "SELECT COUNT(*) n FROM platnosci WHERE zaplacono IS NULL AND termin < date('now')")).n;
  const awarie = (await first(env.DB, 'SELECT COUNT(*) n FROM monitoring WHERE ok = 0')).n;
  const punkty = [];
  if (fu) punkty.push(`${fu} follow-up`);
  if (zmiany) punkty.push(`${zmiany} zmian do zatwierdzenia`);
  if (zaleg) punkty.push(`${zaleg} płatności po terminie`);
  if (awarie) punkty.push(`${awarie} stron nie działa`);
  if (nowe) punkty.push(`${nowe} firm czeka na kontakt`);
  if (!punkty.length) return null;
  const tresc = 'Dziś: ' + punkty.join(', ') + '.';
  await push(env, 'Plan na dziś', tresc, { tagi: ['clipboard'], priorytet: awarie ? 4 : 3, link: env.PANEL_URL ? `${env.PANEL_URL}/panel` : undefined });
  return tresc;
}
