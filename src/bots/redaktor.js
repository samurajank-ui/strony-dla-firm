// Redaktor: zamienia odpowiedzi klienta z formularza w dane strony i decyduje,
// czy zmiana wchodzi automatycznie (drobna), czy czeka na Twoje zatwierdzenie (większa).
import { DNI, walidujGodziny } from '../lib/godziny.js';
import { first, run, dziennik } from '../lib/db.js';
import { push } from '../lib/ntfy.js';
import { renderStrona } from '../templates/render.js';
import { kontrolaJakosci } from './projektant.js';

const MAKS = { nazwa: 80, opis: 1500, pozycja: 90, cena: 30, czas: 20, wyroznik: 90, kategoria: 40 };
export const MAKS_ZDJEC = 12;

const czysc = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max);

function url(s) {
  const t = czysc(s, 300);
  if (!t) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

function telefon(s) {
  const t = czysc(s, 30);
  if (!t) return null;
  const cyfry = t.replace(/[^\d]/g, '');
  if (cyfry.length < 9 || cyfry.length > 12) return null;
  return t.replace(/[^\d+ ]/g, '');
}

// Cennik wpisywany z telefonu, w prostym formacie:
//   Strzyżenie:               ← kategoria (linia kończy się dwukropkiem)
//   Damskie | 60 min | od 130 zł
//   Męskie - 70 zł            ← też działa: ostatnia część z cyfrą/„zł” = cena
export function parsujUslugi(tekst) {
  const kategorie = [];
  let akt = null;
  for (const linia0 of String(tekst ?? '').split(/\r?\n/)) {
    const linia = linia0.trim().replace(/^[-•*]\s*/, '');
    if (!linia) continue;
    if (/:$/.test(linia)) {
      akt = { kategoria: czysc(linia.slice(0, -1), MAKS.kategoria), pozycje: [] };
      kategorie.push(akt);
      continue;
    }
    let czesci = linia.split('|').map((x) => x.trim()).filter(Boolean);
    if (czesci.length === 1) {
      const m = linia.match(/^(.*?)\s+[-–—]\s+(.+)$/);
      if (m) czesci = [m[1], m[2]];
    }
    const poz = { nazwa: czysc(czesci[0], MAKS.pozycja) };
    for (const c of czesci.slice(1)) {
      if (/\d\s*(min|h|godz)/i.test(c) && !/zł/i.test(c)) poz.czas = czysc(c, MAKS.czas);
      else poz.cena = czysc(/\d$/.test(c) ? `${c} zł` : c, MAKS.cena);
    }
    if (!poz.nazwa) continue;
    if (!akt) { akt = { kategoria: '', pozycje: [] }; kategorie.push(akt); }
    akt.pozycje.push(poz);
  }
  return kategorie.filter((k) => k.pozycje.length).slice(0, 12).map((k) => ({ ...k, pozycje: k.pozycje.slice(0, 40) }));
}

export function uslugiNaTekst(uslugi) {
  return (uslugi ?? []).map((k) => [k.kategoria ? `${k.kategoria}:` : null, ...k.pozycje.map((p) => [p.nazwa, p.czas, p.cena].filter(Boolean).join(' | '))].filter(Boolean).join('\n')).join('\n\n');
}

// Formularz (pola z FormData jako obiekt) → częściowe dane strony.
export function zFormularza(f) {
  const out = {};
  const bledy = [];
  if ('nazwa' in f) { const n = czysc(f.nazwa, MAKS.nazwa); if (n) out.nazwa = n; else bledy.push('Podaj nazwę firmy.'); }
  if ('telefon' in f) { const t = telefon(f.telefon); if (t || !f.telefon) out.telefon = t; else bledy.push('Numer telefonu wygląda na niepoprawny.'); }
  if ('email' in f) { const e = czysc(f.email, 120); out.email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? e : null; if (e && !out.email) bledy.push('Adres e-mail wygląda na niepoprawny.'); }
  if ('rezerwacja' in f) out.rezerwacja = url(f.rezerwacja);
  if ('facebook' in f || 'instagram' in f) out.social = { facebook: url(f.facebook), instagram: url(f.instagram) };
  if ('ulica' in f) {
    out.adres = { ulica: czysc(f.ulica, 100) || null, kod: /^\d{2}-\d{3}$/.test(czysc(f.kod, 6)) ? czysc(f.kod, 6) : null, miasto: czysc(f.miasto, 60) || 'Kraków' };
    out.dzielnica = czysc(f.dzielnica, 40) || null;
  }
  if ('nip' in f) { const n = czysc(f.nip, 13).replace(/[^\d]/g, ''); out.nip = n.length === 10 ? n : null; }
  if ('opis' in f) out.opis = czysc(String(f.opis ?? '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').replace(/[ \t]+/g, ' '), MAKS.opis) || null;
  if ('uslugi' in f) out.uslugi = parsujUslugi(f.uslugi);
  if ('wyr1' in f) out.wyrozniki = [f.wyr1, f.wyr2, f.wyr3].map((w) => czysc(w, MAKS.wyroznik)).filter(Boolean);
  if (DNI.some((d) => `${d}_od` in f)) {
    const g = {};
    for (const d of DNI) {
      const od = czysc(f[`${d}_od`], 5), dd = czysc(f[`${d}_do`], 5);
      g[d] = f[`${d}_zam`] || !od || !dd ? [] : [[od, dd]];
    }
    const bg = walidujGodziny(g);
    if (bg.length) bledy.push('Sprawdź godziny otwarcia (format 09:00, zamknięcie po otwarciu).'); else out.godziny = g;
  }
  if (out.opis && /https?:\/\/|www\./i.test(out.opis)) bledy.push('W opisie nie wstawiaj linków. Do tego są osobne pola.');
  return { dane: out, bledy };
}

const DROBNE = new Set(['telefon', 'email', 'rezerwacja', 'social', 'godziny', 'uslugi', 'zdjecia', 'wyrozniki', 'adres', 'dzielnica', 'nip']);

// Klasyfikacja zmiany: auto (drobna) czy do zatwierdzenia.
export function klasyfikuj(stare, nowe) {
  const powody = [];
  for (const k of Object.keys(nowe)) {
    if (JSON.stringify(stare[k] ?? null) === JSON.stringify(nowe[k] ?? null)) continue;
    if (!DROBNE.has(k) && k !== 'opis') powody.push(`zmiana pola „${k}”`);
  }
  if ('opis' in nowe && (nowe.opis ?? '') !== (stare.opis ?? '')) {
    const a = stare.opis ?? '', b = nowe.opis ?? '';
    if (!a || Math.abs(b.length - a.length) > Math.max(200, a.length * 0.4)) powody.push('duża zmiana opisu');
  }
  if ('uslugi' in nowe) {
    const ile = (u) => (u ?? []).reduce((n, k) => n + k.pozycje.length, 0);
    const a = ile(stare.uslugi), b = ile(nowe.uslugi);
    if (b === 0 && a > 0) powody.push('usunięto cały cennik');
    else if (Math.abs(b - a) > 6) powody.push(`duża zmiana cennika (${a} → ${b} pozycji)`);
  }
  if ('zdjecia' in nowe && (nowe.zdjecia?.length ?? 0) < (stare.zdjecia?.length ?? 0) - 3) powody.push('usunięto wiele zdjęć');
  return { auto: powody.length === 0, powody };
}

// Szlif tekstu przez Workers AI: tylko literówki i interpunkcja. Odrzuca wynik, jeśli model coś dodał.
export async function szlifuj(env, tekst) {
  if (!env.AI || !tekst || tekst.length < 40) return null;
  try {
    const r = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
      messages: [
        { role: 'system', content: 'Jesteś korektorem języka polskiego. Popraw WYŁĄCZNIE literówki, interpunkcję i oczywiste błędy gramatyczne. Nie dodawaj, nie usuwaj i nie zmieniaj faktów, liczb ani stylu. Odpowiedz samym poprawionym tekstem.' },
        { role: 'user', content: tekst },
      ],
      max_tokens: 800,
    });
    const wynik = String(r?.response ?? '').trim();
    return bezpiecznySzlif(tekst, wynik) ? wynik : null;
  } catch {
    return null;
  }
}

export function bezpiecznySzlif(przed, po) {
  if (!po || po === przed) return false;
  if (Math.abs(po.length - przed.length) > przed.length * 0.15) return false;
  const liczby = (s) => (s.match(/\d+/g) ?? []).sort().join(',');
  if (liczby(przed) !== liczby(po)) return false;
  if (/https?:|www\.|<|>/.test(po) && !/https?:|www\.|<|>/.test(przed)) return false;
  return true;
}

// Przyjmuje zgłoszenie z formularza klienta.
export async function przyjmijZgloszenie(env, strona, rodzaj, noweDane, teraz = Date.now()) {
  const stare = JSON.parse(strona.dane);
  const ocena = rodzaj === 'wdrozenie' ? { auto: false, powody: ['pierwsze wdrożenie – zawsze sprawdzasz Ty'] } : klasyfikuj(stare, noweDane);
  const sugestia = noweDane.opis ? await szlifuj(env, noweDane.opis) : null;
  if (sugestia) ocena.sugestiaOpisu = sugestia;

  const scalone = { ...stare, ...noweDane };
  const kontrola = kontrolaJakosci(String(renderStrona(scalone, {})), { demo: false });
  if (!kontrola.ok) { ocena.auto = false; ocena.powody.push(...kontrola.bledy); }

  const status = ocena.auto ? 'auto' : 'czeka';
  const r = await run(env.DB, 'INSERT INTO zmiany (strona_id, rodzaj, dane, ocena, status, utworzono) VALUES (?, ?, ?, ?, ?, ?)',
    strona.id, rodzaj, JSON.stringify(noweDane), JSON.stringify(ocena), status, teraz);
  if (ocena.auto) {
    await run(env.DB, 'UPDATE strony SET dane = ?, zmieniono = ? WHERE id = ?', JSON.stringify(scalone), teraz, strona.id);
    await dziennik(env, 'Redaktor', `Automatycznie wprowadzono zmianę na stronie ${stare.nazwa}.`);
  } else {
    await dziennik(env, 'Redaktor', `${stare.nazwa}: zmiana czeka na zatwierdzenie (${ocena.powody.join('; ')}).`, 'uwaga');
    await push(env, `Do zatwierdzenia: ${stare.nazwa}`, ocena.powody.join('; '), { tagi: ['memo'], link: env.PANEL_URL ? `${env.PANEL_URL}/panel/zmiany` : undefined });
  }
  return { id: r.meta.last_row_id, status, ocena };
}

export async function zatwierdzZmiane(env, id, { uzyjSugestii = false } = {}, teraz = Date.now()) {
  const z = await first(env.DB, "SELECT * FROM zmiany WHERE id = ? AND status = 'czeka'", id);
  if (!z) throw new Error('Nie ma takiej zmiany do zatwierdzenia');
  const s = await first(env.DB, 'SELECT * FROM strony WHERE id = ?', z.strona_id);
  const nowe = JSON.parse(z.dane);
  const ocena = JSON.parse(z.ocena ?? '{}');
  if (uzyjSugestii && ocena.sugestiaOpisu) nowe.opis = ocena.sugestiaOpisu;
  const scalone = { ...JSON.parse(s.dane), ...nowe };
  await env.DB.batch([
    env.DB.prepare('UPDATE strony SET dane = ?, zmieniono = ?, opublikowana = CASE WHEN typ = \'klient\' THEN 1 ELSE opublikowana END WHERE id = ?').bind(JSON.stringify(scalone), teraz, s.id),
    env.DB.prepare("UPDATE zmiany SET status = 'zatwierdzona', rozpatrzono = ? WHERE id = ?").bind(teraz, id),
  ]);
  await dziennik(env, 'Redaktor', `Zatwierdzono zmianę na stronie ${scalone.nazwa}.`);
}

export async function odrzucZmiane(env, id, teraz = Date.now()) {
  await run(env.DB, "UPDATE zmiany SET status = 'odrzucona', rozpatrzono = ? WHERE id = ? AND status = 'czeka'", teraz, id);
}
