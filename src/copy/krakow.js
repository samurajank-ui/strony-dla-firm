// Dzielnice i osiedla Krakowa z poprawną formą „gdzie?” (w/na + miejscownik).
// Używane w tekstach stron i wiadomości ("fryzjer na Podgórzu", "w Bronowicach").
export const DZIELNICE = {
  'Stare Miasto': 'na Starym Mieście',
  'Kazimierz': 'na Kazimierzu',
  'Grzegórzki': 'w Grzegórzkach',
  'Prądnik Czerwony': 'na Prądniku Czerwonym',
  'Prądnik Biały': 'na Prądniku Białym',
  'Krowodrza': 'na Krowodrzy',
  'Bronowice': 'w Bronowicach',
  'Zwierzyniec': 'na Zwierzyńcu',
  'Dębniki': 'na Dębnikach',
  'Łagiewniki-Borek Fałęcki': 'w Łagiewnikach',
  'Łagiewniki': 'w Łagiewnikach',
  'Borek Fałęcki': 'na Borku Fałęckim',
  'Swoszowice': 'w Swoszowicach',
  'Podgórze Duchackie': 'na Podgórzu Duchackim',
  'Bieżanów-Prokocim': 'na Bieżanowie',
  'Bieżanów': 'na Bieżanowie',
  'Prokocim': 'na Prokocimiu',
  'Podgórze': 'na Podgórzu',
  'Czyżyny': 'w Czyżynach',
  'Mistrzejowice': 'w Mistrzejowicach',
  'Bieńczyce': 'w Bieńczycach',
  'Wzgórza Krzesławickie': 'na Wzgórzach Krzesławickich',
  'Nowa Huta': 'w Nowej Hucie',
  'Ruczaj': 'na Ruczaju',
  'Kurdwanów': 'na Kurdwanowie',
  'Azory': 'na Azorach',
  'Salwator': 'na Salwatorze',
  'Zabłocie': 'na Zabłociu',
  'Olsza': 'na Olszy',
  'Wola Duchacka': 'na Woli Duchackiej',
  'Kliny': 'na Klinach',
  'Ugorek': 'na Ugorku',
};

// 18 dzielnic administracyjnych – Zwiadowca przeszukuje każdą osobno,
// bo Google zwraca maks. 60 wyników na jedno zapytanie.
export const DZIELNICE_ADM = [
  'Stare Miasto', 'Grzegórzki', 'Prądnik Czerwony', 'Prądnik Biały', 'Krowodrza', 'Bronowice',
  'Zwierzyniec', 'Dębniki', 'Łagiewniki-Borek Fałęcki', 'Swoszowice', 'Podgórze Duchackie',
  'Bieżanów-Prokocim', 'Podgórze', 'Czyżyny', 'Mistrzejowice', 'Bieńczyce',
  'Wzgórza Krzesławickie', 'Nowa Huta',
];

// Prostokąt obejmujący Kraków – wyniki spoza niego odrzucamy.
export const KRAKOW_BBOX = {
  low: { latitude: 49.967, longitude: 19.792 },
  high: { latitude: 50.126, longitude: 20.217 },
};

export function gdzie(dzielnica, miasto = 'Kraków') {
  if (dzielnica && DZIELNICE[dzielnica]) return DZIELNICE[dzielnica];
  if (miasto === 'Kraków') return 'w Krakowie';
  return `w miejscowości ${miasto}`;
}

// Próbuje wyłuskać dzielnicę z adresu Google (np. "Podgórze, Kraków").
export function dzielnicaZAdresu(tekst) {
  if (!tekst) return null;
  const nazwy = Object.keys(DZIELNICE).sort((a, b) => b.length - a.length);
  return nazwy.find((n) => tekst.includes(n)) ?? null;
}
