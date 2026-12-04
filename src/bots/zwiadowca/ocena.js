// Ocena firmy znalezionej w Google: czy warto do niej pisać i dlaczego.
// Czyste funkcje – w pełni testowalne bez sieci.

const SOCIAL = ['facebook.com', 'fb.com', 'fb.me', 'instagram.com', 'instagr.am', 'tiktok.com', 'linktr.ee', 'wa.me', 'sites.google.com', 'youtube.com', 'x.com', 'twitter.com'];
const REZERWACJE = ['booksy.com', 'fresha.com', 'treatwell.pl', 'moment.pl', 'momentpro.pl', 'versum.com', 'versum.pl', 'znanylekarz.pl', 'docplanner.com', 'pyszne.pl', 'glovoapp.com', 'wolt.com', 'ubereats.com', 'restaurantguru.com', 'oponeo.pl', 'motointegrator.com', 'autocentrum.pl', 'calendly.com', 'bookero.pl', 'salonized.com'];
// Strony Google „business.site” zostały wyłączone w 2024 r. – link prowadzi donikąd.
const MARTWE = ['business.site'];

function host(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\.|^m\./, '');
  } catch {
    return null;
  }
}

const pasuje = (h, lista) => lista.some((d) => h === d || h.endsWith('.' + d));

// Zwraca { status, social }:
// brak | social | rezerwacje | nie_dziala | do_sprawdzenia (własna domena – sprawdzi kontrola.js)
export function klasyfikujWww(url) {
  if (!url) return { status: 'brak' };
  const h = host(url);
  if (!h) return { status: 'brak' };
  if (pasuje(h, MARTWE)) return { status: 'nie_dziala', powod: 'strona Google business.site (wyłączona w 2024)' };
  if (pasuje(h, SOCIAL)) return { status: 'social', social: url, serwis: nazwaSerwisu(h) };
  if (pasuje(h, REZERWACJE)) return { status: 'rezerwacje', serwis: nazwaSerwisu(h) };
  return { status: 'do_sprawdzenia' };
}

export function nazwaSerwisu(h) {
  if (h.includes('facebook') || h.startsWith('fb.')) return 'Facebooka';
  if (h.includes('instagr')) return 'Instagrama';
  if (h.includes('booksy')) return 'Booksy';
  if (h.includes('tiktok')) return 'TikToka';
  if (h.includes('znanylekarz')) return 'ZnanegoLekarza';
  if (h.includes('linktr')) return 'Linktree';
  if (h.includes('sites.google')) return 'Google Sites';
  if (h.includes('fresha')) return 'Fresha';
  if (h.includes('pyszne')) return 'Pyszne.pl';
  if (h.includes('wolt')) return 'Wolta';
  if (h.includes('glovo')) return 'Glovo';
  return h;
}

const PUNKTY_WWW = { brak: 40, nie_dziala: 45, social: 32, rezerwacje: 28, bez_https: 22 };
const OPIS_WWW = {
  brak: 'brak strony www',
  nie_dziala: 'link do strony nie działa',
  social: 'zamiast strony tylko profil społecznościowy',
  rezerwacje: 'zamiast strony tylko system rezerwacji',
  bez_https: 'strona bez HTTPS (ostrzeżenie w przeglądarce)',
};

// Ocena 0–100. odrzuc = powód odrzucenia (wtedy firma nie trafia na listę).
export function ocenFirme(f, { minOpinie = 10, minOcena = 4.0 } = {}) {
  if (f.businessStatus && f.businessStatus !== 'OPERATIONAL') return { odrzuc: 'firma nie działa (wg Google)' };
  if ((f.opinie ?? 0) < minOpinie) return { odrzuc: `za mało opinii (${f.opinie ?? 0})` };
  if ((f.ocena ?? 0) < minOcena) return { odrzuc: `ocena poniżej ${minOcena} (${f.ocena})` };
  if (f.www_status === 'wlasna') return { odrzuc: 'ma działającą stronę' };
  if (!(f.www_status in PUNKTY_WWW)) return { odrzuc: 'nieznany stan strony' };

  const powody = [];
  let w = PUNKTY_WWW[f.www_status];
  powody.push(`${OPIS_WWW[f.www_status]} (+${w})`);

  const pOpinie = Math.min(25, Math.round(Math.log10(f.opinie) * 12));
  w += pOpinie;
  powody.push(`${f.opinie} opinii – firma z klientami (+${pOpinie})`);

  const pOcena = Math.max(0, Math.min(15, Math.round((f.ocena - 4) * 15)));
  if (pOcena) { w += pOcena; powody.push(`ocena ${f.ocena.toFixed(1)} (+${pOcena})`); }

  if (f.social_url) { w += 10; powody.push('można napisać przez Messengera/Instagram (+10)'); }
  if (f.telefon) { w += 3; powody.push('ma numer telefonu w wizytówce (+3)'); }

  return { wynik: Math.min(100, w), powody };
}

// Sieciówki: ta sama nazwa ≥ 3 razy w wynikach → to nie mała lokalna firma.
export function znajdzSieci(firmy, prog = 3) {
  const licz = new Map();
  for (const f of firmy) {
    const k = normalizujNazwe(f.nazwa);
    licz.set(k, (licz.get(k) ?? 0) + 1);
  }
  return new Set([...licz].filter(([, n]) => n >= prog).map(([k]) => k));
}

export function normalizujNazwe(n) {
  return String(n ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, ' ').trim();
}
