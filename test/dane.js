// Fikcyjne firmy do testów i podglądu. Nie są to prawdziwe firmy.
export const KLIENT_FRYZJER = {
  slug: 'studio-lila', branza: 'fryzjer', nazwa: 'Studio Lila', miasto: 'Kraków', dzielnica: 'Podgórze',
  adres: { ulica: 'ul. Przykładowa 12', kod: '30-500', miasto: 'Kraków' },
  telefon: '512 345 678', rezerwacja: 'https://booksy.com/pl-pl/', wariant: 'len',
  opis: 'Studio Lila to dwa stanowiska i dwie fryzjerki, które pracują razem od 2015 roku.\n\nNajwięcej czasu poświęcamy koloryzacji: przed każdą zmianą koloru robimy test pasma i mówimy wprost, co da się osiągnąć w jednej wizycie.',
  uslugi: [
    { kategoria: 'Strzyżenie', pozycje: [
      { nazwa: 'Strzyżenie damskie', czas: '60 min', cena: 'od 130 zł' },
      { nazwa: 'Strzyżenie męskie', czas: '30 min', cena: '75 zł' },
    ] },
    { kategoria: 'Koloryzacja', pozycje: [
      { nazwa: 'Koloryzacja z testem pasma', czas: '2 h', cena: 'od 240 zł', opis: 'Test pasma robimy na pierwszej wizycie, bez dopłaty.' },
      { nazwa: 'Balayage', czas: '3–4 h', cena: 'od 450 zł' },
    ] },
  ],
  wyrozniki: ['Test pasma przed każdą koloryzacją', 'Soboty od 8:00', '2 min od przystanku Rondo Mateczne'],
  godziny: { pn: [['10:00', '19:00']], wt: [['09:00', '19:00']], sr: [['09:00', '19:00']], cz: [['09:00', '20:00']], pt: [['09:00', '19:00']], so: [['08:00', '15:00']], nd: [] },
};
export const DEMO_FRYZJER = { slug: 'salon-anna', branza: 'fryzjer', nazwa: 'Salon Fryzjerski Anna', miasto: 'Kraków', dzielnica: 'Bronowice' };
export const DEMO_MECHANIK = { slug: 'auto-serwis-nowak', branza: 'mechanik', nazwa: 'Auto Serwis Nowak', miasto: 'Kraków', dzielnica: 'Nowa Huta', telefon: '600 100 200' };
export const DEMO_GABINET = { slug: 'fizjo-ruch', branza: 'gabinet', nazwa: 'Fizjo Ruch', miasto: 'Kraków', dzielnica: 'Krowodrza' };
export const DEMO_GASTRO = { slug: 'bistro-pod-lipa', branza: 'gastronomia', nazwa: 'Bistro pod Lipą', miasto: 'Kraków', dzielnica: 'Kazimierz' };

export const PRZYKLADY = {
  'fryzjer-klient': { strona: KLIENT_FRYZJER, ctx: { marka: 'Strony dla firm' } },
  'fryzjer-demo': { strona: DEMO_FRYZJER, ctx: { demo: true, wygasa: '2 stycznia' } },
  'mechanik-demo': { strona: DEMO_MECHANIK, ctx: { demo: true } },
  'gabinet-demo': { strona: DEMO_GABINET, ctx: { demo: true } },
  'gastro-demo': { strona: DEMO_GASTRO, ctx: { demo: true } },
};
