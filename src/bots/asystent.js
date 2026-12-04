// Asystent kontaktu: przygotowuje wiadomości i pilnuje statusów oraz follow-upów.
// NIGDY nic nie wysyła. Zwraca teksty i linki, które otwierają aplikację na telefonie – wysyłasz Ty.
import { pick } from '../lib/html.js';
import { gdzie } from '../copy/krakow.js';
import { BRANZE } from '../copy/branze.js';
import { first, run, dziennik } from '../lib/db.js';
import { DZIEN_MS, dataKrotko } from '../lib/czas.js';
import { przedluzDemo } from './projektant.js';
import { zl } from '../lib/kwota.js';

export const STATUSY = {
  nowy: 'Nowy',
  zapytany: 'Zapytany o zgodę',
  zgoda: 'Zgoda',
  demo_wyslane: 'Demo wysłane',
  klient: 'Klient',
  odmowa: 'Odmowa',
};

// Dozwolone przejścia – chroni przed pomyłką (np. wysłanie demo bez zgody).
export const PRZEJSCIA = {
  nowy: ['zapytany', 'zgoda', 'odmowa'],
  zapytany: ['zgoda', 'odmowa'],
  zgoda: ['demo_wyslane', 'klient', 'odmowa'],
  demo_wyslane: ['klient', 'odmowa'],
  klient: [],
  odmowa: [],
};

export const FOLLOWUP_PO_ZAPYTANIU = 4;
export const FOLLOWUP_PO_DEMO = 5;

// ---------- Teksty ----------

function forma(ust, m, k) {
  return ust.plec === 'k' ? k : m;
}

function haczyk(f) {
  const serwis = (JSON.parse(f.powody ?? '[]').find((p) => p.startsWith('serwis: ')) ?? '').replace('serwis: ', '');
  switch (f.www_status) {
    case 'nie_dziala': return 'link do strony w Państwa wizytówce Google nie działa';
    case 'bez_https': return 'Państwa strona wyświetla w przeglądarce ostrzeżenie „Niezabezpieczona”';
    case 'social': return `w wizytówce Google link prowadzi tylko do ${serwis || 'profilu w mediach społecznościowych'}`;
    case 'rezerwacje': return `w wizytówce Google jest tylko link do ${serwis || 'systemu rezerwacji'}, bez własnej strony`;
    default: return 'w wizytówce Google nie ma linku do Państwa strony internetowej';
  }
}

function klauzula(ust, panelUrl) {
  const kontakt = ust.email_kontakt ? ` (${ust.email_kontakt})` : '';
  const link = panelUrl ? ` Więcej: ${panelUrl}/prywatnosc` : '';
  return `Państwa dane kontaktowe mam z publicznej wizytówki Google. Jeśli nie odpiszą Państwo w ciągu 30 dni, usunę je. Administrator: ${ust.imie || '[Twoje imię i nazwisko]'}${kontakt}.${link}`;
}

// Pierwsza wiadomość – WYŁĄCZNIE prośba o zgodę. Bez ceny, bez oferty, bez linku do demo.
export function prosbaOZgode(f, ust, { kanal = 'messenger', bazaUrl } = {}) {
  const imie = ust.imie || '[Twoje imię]';
  const b = BRANZE[f.branza];
  const rodzaj = b ? b.etykieta.toLowerCase() : 'firmę';
  const gdz = gdzie(f.dzielnica);
  const h = haczyk(f);
  const opinie = f.opinie >= 20 && f.ocena >= 4.5 ? ` Widzę ${f.opinie} opinii ze średnią ${String(f.ocena.toFixed(1)).replace('.', ',')}. Klienci wyraźnie Państwa polecają.` : '';
  const seed = f.place_id ?? f.nazwa;
  const wstep = pick([
    `Dzień dobry, nazywam się ${imie} i robię proste strony internetowe dla lokalnych firm w Krakowie.`,
    `Dzień dobry, tu ${imie}. Zajmuję się stronami internetowymi dla małych firm z Krakowa.`,
  ], seed, 'wstep');
  const srodek = pick([
    `Szukając w Google ${rodzajDopelniacz(f.branza)} ${gdz}, ${forma(ust, 'trafiłem', 'trafiłam')} na ${f.nazwa}, ale ${h}.`,
    `${forma(ust, 'Trafiłem', 'Trafiłam')} na ${f.nazwa} w Mapach Google i zauważył${forma(ust, 'em', 'am')}, że ${h}.`,
  ], seed, 'srodek');
  const pytanie = pick([
    'Czy mogę przesłać krótką propozycję, jak mogłaby wyglądać Państwa strona? To jedna wiadomość, bez zobowiązań.',
    'Czy wyrażają Państwo zgodę na przesłanie jednej wiadomości z propozycją strony? Bez zobowiązań.',
  ], seed, 'pytanie');
  const koniec = 'Jeśli nie, wystarczy odpisać „nie”. Więcej się nie odezwę.';
  const tresc = `${wstep} ${srodek}${opinie}\n\n${pytanie} ${koniec}\n\n${klauzula(ust, bazaUrl)}`;
  if (kanal === 'email') return { temat: `Pytanie dot. ${f.nazwa}`, tresc };
  return { tresc };
}

function rodzajDopelniacz(branza) {
  return { fryzjer: 'fryzjera', kosmetyczka: 'kosmetyczki', mechanik: 'mechanika', gabinet: 'gabinetu', gastronomia: 'restauracji' }[branza] ?? 'firmy';
}

export function followUp(f, ust, { dataZapytania } = {}) {
  const kiedy = dataZapytania ? ` z ${dataKrotko(dataZapytania)}` : '';
  return {
    tresc: `Dzień dobry, wracam jeszcze tylko raz do mojego pytania${kiedy}: czy mogę przesłać propozycję strony dla ${f.nazwa}? Jeśli nie, rozumiem i nie będę więcej ${forma(ust, 'pisał', 'pisała')}.\n\n${ust.imie || '[Twoje imię]'}`,
  };
}

// Dopiero PO zgodzie: link do demo + cena.
export function poZgodzie(f, ust, { demoUrl, gratis = false } = {}) {
  const wdrozenie = Number(ust.cena_wdrozenia_gr);
  const abonament = Number(ust.cena_abonamentu_gr);
  const cena = gratis
    ? `Dla pierwszych firm robię wdrożenie za darmo w zamian za opinię i zgodę na pokazanie strony w portfolio. Potem ${zl(abonament)} miesięcznie.`
    : `Koszt: ${zl(wdrozenie)} jednorazowo za przygotowanie strony i ${zl(abonament)} miesięcznie za utrzymanie.`;
  return {
    temat: `Projekt strony dla ${f.nazwa}`,
    tresc: `Dziękuję za odpowiedź! ${forma(ust, 'Przygotowałem', 'Przygotowałam')} wstępny projekt strony ${f.nazwa}:\n${demoUrl}\n\nTo wersja robocza: ceny i godziny są przykładowe, a zdjęcia i opis uzupełnimy razem w krótkim formularzu. Gotowa strona ma przyciski „Zadzwoń” i „Wyznacz trasę”, działa szybko na telefonie i nie używa cookies śledzących.\n\n${cena} W abonamencie: hosting, certyfikat SSL, zmiany treści (godziny, cennik, zdjęcia) i stały nadzór nad działaniem strony. Umowę można wypowiedzieć z miesięcznym wyprzedzeniem.\n\nJeśli coś Państwu nie pasuje w projekcie, proszę napisać. Poprawię.\n\n${ust.imie || '[Twoje imię]'}${ust.telefon_kontakt ? `\n${ust.telefon_kontakt}` : ''}`,
  };
}

export function scenariuszOsobiscie(f, ust) {
  return {
    tresc: [
      `1. Przedstaw się: „Dzień dobry, ${ust.imie || '[imię]'}, robię strony dla firm z okolicy”.`,
      `2. Konkret: „${haczyk(f).replace(/^./, (c) => c.toUpperCase())}”.`,
      '3. Zapytaj: „Czy mogę pokazać na telefonie, jak mogłaby wyglądać Państwa strona? Minuta”.',
      '4. Jeśli tak: pokaż demo (przycisk „Podgląd demo” w panelu), powiedz cenę, zostaw kontakt.',
      '5. Jeśli nie albo brak czasu: podziękuj, oznacz „Odmowa” albo „Zapytany” i nie naciskaj.',
      'Nie wchodź, gdy w salonie jest klient na fotelu i trwa rozmowa. Przyjdź w spokojniejszej porze (zwykle wt–czw przed południem).',
    ].join('\n'),
  };
}

// Strażnik prawny: pierwsza wiadomość nie może zawierać oferty handlowej.
// Uwaga: \b w JS nie rozpoznaje polskich liter, dlatego granice słów przez \p{L} (flaga u).
const SLOWO = (r) => new RegExp(`(?<!\\p{L})(${r})(?!\\p{L})`, 'iu');
const ZAKAZANE_W_ZGODZIE = [
  SLOWO('zł|zl|pln|złotych|złote'), SLOWO('cen(a|ą|y|ie|ę|ami|om)?'), SLOWO('koszt\\p{L}*'), SLOWO('rabat\\p{L}*'),
  SLOWO('promocj\\p{L}*'), SLOWO('ofert\\p{L}*'), SLOWO('gratis|za darmo|tanio'), /\d+\s*(zł|pln)/iu,
  /https?:\/\/(?!\S*\/prywatnosc)/i,
];
export function sprawdzZgode(tresc) {
  const bledy = ZAKAZANE_W_ZGODZIE.filter((re) => re.test(tresc)).map((re) => re.source);
  return { ok: bledy.length === 0, bledy };
}

// Linki „jednym kliknięciem” – otwierają aplikację z gotowym tekstem. Nic nie wysyłają same.
export function linkiWysylki(f, wiadomosc) {
  const t = encodeURIComponent(wiadomosc.tresc);
  const linki = {};
  if (f.email) linki.email = `mailto:${encodeURIComponent(f.email)}?subject=${encodeURIComponent(wiadomosc.temat ?? '')}&body=${t}`;
  if (f.telefon) linki.sms = `sms:${f.telefon.replace(/[^\d+]/g, '')}?&body=${t}`;
  if (f.social_url) {
    const m = f.social_url.match(/facebook\.com\/(?:profile\.php\?id=)?([^/?#]+)/i);
    if (m && m[1] !== 'pages') linki.messenger = `https://m.me/${m[1]}`;
    if (/instagram\.com/i.test(f.social_url)) linki.instagram = f.social_url;
  }
  return linki;
}

// ---------- Statusy ----------

export async function zmienStatus(env, id, nowy, { kanal, teraz = Date.now() } = {}) {
  const f = await first(env.DB, 'SELECT * FROM firmy WHERE id = ?', id);
  if (!f) throw new Error('Nie ma takiej firmy');
  if (f.status === nowy) return f;
  if (!PRZEJSCIA[f.status]?.includes(nowy)) throw new Error(`Nie można zmienić statusu z „${STATUSY[f.status]}” na „${STATUSY[nowy]}”`);

  if (nowy === 'odmowa') {
    await usunFirme(env, f, 'odmowa');
    return null;
  }
  let followup = null;
  if (nowy === 'zapytany') followup = teraz + FOLLOWUP_PO_ZAPYTANIU * DZIEN_MS;
  if (nowy === 'demo_wyslane') followup = teraz + FOLLOWUP_PO_DEMO * DZIEN_MS;
  if (nowy === 'zgoda' || nowy === 'demo_wyslane') await przedluzDemo(env, id, teraz);

  await run(env.DB, 'UPDATE firmy SET status = ?, kanal = COALESCE(?, kanal), followup_na = ?, followupy = 0, status_od = ?, zmieniono = ? WHERE id = ?',
    nowy, kanal ?? null, followup, teraz, teraz, id);
  await dziennik(env, 'Asystent', `${f.nazwa}: ${STATUSY[f.status]} → ${STATUSY[nowy]}`);
  return first(env.DB, 'SELECT * FROM firmy WHERE id = ?', id);
}

export async function oznaczFollowup(env, id, teraz = Date.now()) {
  await run(env.DB, 'UPDATE firmy SET followupy = followupy + 1, followup_na = NULL, zmieniono = ? WHERE id = ?', teraz, id);
}

// Usuwa firmę i jej demo. place_id trafia na listę „nie kontaktować” (to jedyne, co zostaje).
export async function usunFirme(env, f, powod) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM strony WHERE firma_id = ? AND typ = 'demo'").bind(f.id),
    env.DB.prepare('DELETE FROM firmy WHERE id = ?').bind(f.id),
    ...(f.place_id ? [env.DB.prepare('INSERT OR IGNORE INTO zablokowane (place_id, kiedy) VALUES (?, ?)').bind(f.place_id, Date.now())] : []),
  ]);
  await dziennik(env, 'Asystent', `Usunięto dane firmy (${powod}).`);
}
