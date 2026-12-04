// Projektant: tworzy stronę demo dla znalezionej firmy i sprawdza jej jakość przed zapisem.
// Demo zawiera tylko: nazwę, branżę, miasto i dzielnicę. Bez zdjęć, opinii i danych kontaktowych z Google.
import { slugify } from '../lib/slug.js';
import { first, run, dziennik } from '../lib/db.js';
import { renderStrona } from '../templates/render.js';
import { DZIEN_MS } from '../lib/czas.js';

export const DEMO_DNI = 30;
export const BUDZET_BAJTOW = 100 * 1024;

const ZAREZERWOWANE = /^(demo-|panel$|www$|api$|mail$)/;

export async function wolnySlug(env, baza) {
  let s0 = slugify(baza);
  if (ZAREZERWOWANE.test(s0)) s0 = `firma-${s0}`;
  for (let i = 0; i < 50; i++) {
    const s = i === 0 ? s0 : `${s0}-${i + 1}`;
    if (!(await first(env.DB, 'SELECT 1 FROM strony WHERE slug = ?', s)) && !(await first(env.DB, 'SELECT 1 FROM firmy WHERE slug = ?', s))) return s;
  }
  return `${s0}-${Date.now().toString(36)}`;
}

// Kontrola jakości: rozmiar, brak „undefined/null/NaN” w treści, poprawne tagi meta.
export function kontrolaJakosci(htmlStr, { demo }) {
  const bledy = [];
  const bajty = new TextEncoder().encode(htmlStr).length;
  if (bajty > BUDZET_BAJTOW) bledy.push(`strona za ciężka: ${Math.round(bajty / 1024)} KB`);
  const tekst = htmlStr.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  if (/\b(undefined|NaN|\[object Object\])\b/.test(tekst)) bledy.push('w treści jest „undefined/NaN”');
  if (/>\s*null\s*</.test(htmlStr)) bledy.push('w treści jest „null”');
  if (!/<meta name="viewport"/.test(htmlStr)) bledy.push('brak meta viewport');
  if (demo && !/noindex/.test(htmlStr)) bledy.push('demo bez noindex');
  if (!/application\/ld\+json/.test(htmlStr)) bledy.push('brak danych strukturalnych');
  if (!/<h1[\s>]/.test(htmlStr)) bledy.push('brak nagłówka h1');
  return { ok: bledy.length === 0, bledy, bajty };
}

export function daneDemo(firma) {
  return {
    branza: firma.branza,
    nazwa: firma.nazwa,
    miasto: 'Kraków',
    dzielnica: firma.dzielnica ?? null,
  };
}

export async function utworzDemo(env, firma, teraz = Date.now()) {
  const istnieje = await first(env.DB, 'SELECT id, slug FROM strony WHERE firma_id = ?', firma.id);
  if (istnieje) return istnieje;
  const slug = firma.slug ?? (await wolnySlug(env, firma.nazwa));
  const dane = { ...daneDemo(firma), slug };
  const kontrola = kontrolaJakosci(String(renderStrona(dane, { demo: true })), { demo: true });
  if (!kontrola.ok) {
    await dziennik(env, 'Projektant', `Demo „${firma.nazwa}” nie przeszło kontroli: ${kontrola.bledy.join(', ')}`, 'blad');
    return null;
  }
  const r = await run(env.DB,
    'INSERT INTO strony (slug, firma_id, typ, dane, wygasa, utworzono, zmieniono) VALUES (?, ?, \'demo\', ?, ?, ?, ?)',
    slug, firma.id, JSON.stringify(dane), teraz + DEMO_DNI * DZIEN_MS, teraz, teraz);
  await run(env.DB, 'UPDATE firmy SET slug = ? WHERE id = ?', slug, firma.id);
  return { id: r.meta.last_row_id, slug };
}

// Przedłuża demo o 30 dni od teraz (np. po zgodzie firmy).
export async function przedluzDemo(env, firmaId, teraz = Date.now()) {
  await run(env.DB, "UPDATE strony SET wygasa = ? WHERE firma_id = ? AND typ = 'demo'", teraz + DEMO_DNI * DZIEN_MS, firmaId);
}
