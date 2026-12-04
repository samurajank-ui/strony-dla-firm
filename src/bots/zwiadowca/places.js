// Klient Google Places API (New) – Text Search.
// Zgodnie z regulaminem Google Maps Platform: na stałe przechowujemy tylko place_id,
// pozostałe pola maks. 30 dni (patrz bots/porzadki.js). Bez zdjęć i treści opinii.
import { KRAKOW_BBOX, dzielnicaZAdresu } from '../../copy/krakow.js';
import { zuzyj, licznik } from '../../lib/db.js';
import { dzis } from '../../lib/czas.js';

const POLA = [
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.addressComponents', 'places.location',
  'places.rating', 'places.userRatingCount', 'places.websiteUri', 'places.businessStatus',
  'places.nationalPhoneNumber', 'places.googleMapsUri', 'nextPageToken',
].join(',');

export class LimitPrzekroczony extends Error {}

export async function limitOk(env, ust) {
  const d = dzis();
  return (await licznik(env, `places:${d}`)) < Number(ust.limit_places_dzien)
    && (await licznik(env, `places:${d.slice(0, 7)}`)) < Number(ust.limit_places_miesiac);
}

// Jedno zapytanie = jedna strona wyników (maks. 20). Zwraca { firmy, nastepna }.
export async function szukaj(env, ust, { zapytanie, typ, pageToken }) {
  if (!env.GOOGLE_PLACES_KEY) throw new Error('Brak sekretu GOOGLE_PLACES_KEY');
  if (!(await limitOk(env, ust))) throw new LimitPrzekroczony('Dzienny lub miesięczny limit zapytań Google wyczerpany');
  const d = dzis();
  await zuzyj(env, `places:${d}`, Number(ust.limit_places_dzien));
  await zuzyj(env, `places:${d.slice(0, 7)}`, Number(ust.limit_places_miesiac));

  const body = {
    textQuery: zapytanie,
    languageCode: 'pl',
    regionCode: 'PL',
    pageSize: 20,
    locationRestriction: { rectangle: KRAKOW_BBOX },
  };
  if (typ) body.includedType = typ;
  if (pageToken) body.pageToken = pageToken;

  const fetchFn = env.fetch ?? fetch;
  const r = await fetchFn('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY, 'X-Goog-FieldMask': POLA },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const tekst = await r.text();
    throw new Error(`Places API ${r.status}: ${tekst.slice(0, 200)}`);
  }
  const j = await r.json();
  return { firmy: (j.places ?? []).map(zPlace), nastepna: j.nextPageToken ?? null };
}

export function zPlace(p) {
  const komp = p.addressComponents ?? [];
  const typy = (t) => komp.find((c) => c.types?.includes(t))?.longText;
  const dzielnica = typy('sublocality_level_1') ?? typy('neighborhood') ?? dzielnicaZAdresu(p.formattedAddress);
  return {
    place_id: p.id,
    nazwa: p.displayName?.text ?? '',
    adres: p.formattedAddress ?? null,
    miasto: typy('locality') ?? null,
    dzielnica: dzielnica ?? null,
    lat: p.location?.latitude,
    lng: p.location?.longitude,
    ocena: p.rating ?? null,
    opinie: p.userRatingCount ?? 0,
    www: p.websiteUri ?? null,
    businessStatus: p.businessStatus ?? null,
    telefon: p.nationalPhoneNumber ?? null,
    maps_url: p.googleMapsUri ?? null,
  };
}

export function wKrakowie(f) {
  if (f.lat == null) return true;
  return f.lat >= KRAKOW_BBOX.low.latitude && f.lat <= KRAKOW_BBOX.high.latitude
    && f.lng >= KRAKOW_BBOX.low.longitude && f.lng <= KRAKOW_BBOX.high.longitude;
}
