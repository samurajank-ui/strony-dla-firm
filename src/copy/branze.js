// Konfiguracja branż i bank tekstów pisany ręcznie.
// Zasada: teksty NIE wymyślają faktów (nagród, lat doświadczenia, marek kosmetyków).
// Fakty pochodzą wyłącznie z formularza klienta. W demo wszystko, co przykładowe, jest oznaczone.

export const BRANZE = {
  fryzjer: {
    etykieta: 'Salon fryzjerski',
    szablon: 'uroda',
    schemaType: 'HairSalon',
    placesType: 'hair_salon',
    zapytanie: 'salon fryzjerski',
    cel: 'rezerwacja',
    leady: [
      'Strzyżenie, koloryzacja i pielęgnacja włosów {gdzie}. Sprawdź cennik i wybierz termin, który Ci pasuje.',
      'Salon fryzjerski {gdzie}. Cennik, godziny i dojazd masz pod ręką, a wizytę umówisz jednym kliknięciem.',
      'Cięcie, kolor i stylizacja {gdzie}. Zadzwoń albo zarezerwuj wizytę online.',
    ],
    sekcjaUslug: 'Cennik',
    notaCen: 'Ostateczna cena zależy od długości i gęstości włosów. Dokładną kwotę podamy przed rozpoczęciem usługi.',
    przykladUslug: [
      { kategoria: 'Strzyżenie', pozycje: [
        { nazwa: 'Strzyżenie damskie, włosy krótkie', czas: '45 min', cena: 'od 110 zł' },
        { nazwa: 'Strzyżenie damskie, włosy długie', czas: '60 min', cena: 'od 150 zł' },
        { nazwa: 'Strzyżenie męskie', czas: '30 min', cena: '70 zł' },
        { nazwa: 'Strzyżenie dziecięce (do 12 lat)', czas: '30 min', cena: '50 zł' },
      ] },
      { kategoria: 'Koloryzacja', pozycje: [
        { nazwa: 'Koloryzacja jednolita', czas: '2 h', cena: 'od 220 zł' },
        { nazwa: 'Odrost', czas: '1,5 h', cena: 'od 190 zł' },
        { nazwa: 'Balayage / refleksy', czas: '3–4 h', cena: 'od 420 zł' },
        { nazwa: 'Tonowanie', czas: '45 min', cena: 'od 120 zł' },
      ] },
      { kategoria: 'Pielęgnacja i stylizacja', pozycje: [
        { nazwa: 'Modelowanie', czas: '45 min', cena: 'od 90 zł' },
        { nazwa: 'Upięcie okolicznościowe', czas: '1 h', cena: 'od 180 zł' },
        { nazwa: 'Rytuał regenerujący', czas: '45 min', cena: 'od 150 zł' },
      ] },
    ],
    przykladGodzin: { pn: [['10:00', '19:00']], wt: [['09:00', '19:00']], sr: [['09:00', '19:00']], cz: [['09:00', '20:00']], pt: [['09:00', '19:00']], so: [['08:00', '15:00']], nd: [] },
  },

  kosmetyczka: {
    etykieta: 'Salon kosmetyczny',
    szablon: 'uroda',
    schemaType: 'BeautySalon',
    placesType: 'beauty_salon',
    zapytanie: 'salon kosmetyczny',
    cel: 'rezerwacja',
    leady: [
      'Zabiegi na twarz, dłonie i stopy {gdzie}. Zobacz cennik i zarezerwuj termin.',
      'Salon kosmetyczny {gdzie}. Wszystkie zabiegi i ceny w jednym miejscu, a wizytę umówisz w minutę.',
      'Pielęgnacja twarzy i ciała {gdzie}. Zadzwoń albo zarezerwuj wizytę online.',
    ],
    sekcjaUslug: 'Cennik',
    notaCen: 'Przed pierwszym zabiegiem krótko omawiamy przeciwwskazania i oczekiwany efekt.',
    przykladUslug: [
      { kategoria: 'Twarz', pozycje: [
        { nazwa: 'Oczyszczanie manualne', czas: '75 min', cena: '200 zł' },
        { nazwa: 'Peeling kawitacyjny', czas: '30 min', cena: '120 zł' },
        { nazwa: 'Henna i regulacja brwi', czas: '30 min', cena: '60 zł' },
      ] },
      { kategoria: 'Dłonie i stopy', pozycje: [
        { nazwa: 'Manicure hybrydowy', czas: '75 min', cena: '130 zł' },
        { nazwa: 'Pedicure klasyczny', czas: '60 min', cena: '140 zł' },
        { nazwa: 'Usunięcie hybrydy', czas: '20 min', cena: '30 zł' },
      ] },
    ],
    przykladGodzin: { pn: [['09:00', '19:00']], wt: [['09:00', '19:00']], sr: [['09:00', '19:00']], cz: [['09:00', '19:00']], pt: [['09:00', '19:00']], so: [['09:00', '14:00']], nd: [] },
  },

  mechanik: {
    etykieta: 'Warsztat samochodowy',
    szablon: 'warsztat',
    schemaType: 'AutoRepair',
    placesType: 'car_repair',
    zapytanie: 'mechanik samochodowy',
    cel: 'telefon',
    leady: [
      'Naprawy mechaniczne, diagnostyka i serwis {gdzie}. Zadzwoń i umów termin albo opisz usterkę w wiadomości.',
      'Warsztat samochodowy {gdzie}. Powiedz, co się dzieje z autem, a oddzwonimy z terminem.',
      'Serwis i naprawy samochodów {gdzie}. Szybki kontakt, jasne zasady, dojazd bez szukania.',
    ],
    sekcjaUslug: 'Zakres usług',
    notaCen: 'Koszt naprawy podajemy po diagnozie, zanim zaczniemy pracę.',
    przykladUslug: [
      { kategoria: 'Mechanika', pozycje: [
        { nazwa: 'Wymiana oleju i filtrów', cena: 'od 120 zł' },
        { nazwa: 'Klocki i tarcze hamulcowe', cena: 'od 180 zł' },
        { nazwa: 'Rozrząd', cena: 'wycena po diagnozie' },
        { nazwa: 'Zawieszenie', cena: 'wycena po diagnozie' },
      ] },
      { kategoria: 'Diagnostyka i sezon', pozycje: [
        { nazwa: 'Diagnostyka komputerowa', cena: '120 zł' },
        { nazwa: 'Wymiana opon z wyważeniem', cena: 'od 100 zł' },
        { nazwa: 'Serwis klimatyzacji', cena: 'od 180 zł' },
      ] },
    ],
    przykladGodzin: { pn: [['08:00', '17:00']], wt: [['08:00', '17:00']], sr: [['08:00', '17:00']], cz: [['08:00', '17:00']], pt: [['08:00', '17:00']], so: [['08:00', '13:00']], nd: [] },
  },

  gabinet: {
    etykieta: 'Gabinet',
    szablon: 'gabinet',
    schemaType: 'MedicalBusiness',
    placesType: 'physiotherapist',
    zapytanie: 'gabinet fizjoterapii',
    cel: 'telefon',
    leady: [
      'Gabinet {gdzie}. Sprawdź zakres wizyt, ceny i godziny przyjęć, a potem umów się telefonicznie lub online.',
      'Wizyty {gdzie} bez długiego czekania. Zadzwoń albo zarezerwuj termin online.',
      'Konsultacje i terapia {gdzie}. Wszystkie informacje przed pierwszą wizytą w jednym miejscu.',
    ],
    sekcjaUslug: 'Wizyty i ceny',
    notaCen: 'Na pierwszą wizytę warto zabrać dotychczasową dokumentację medyczną.',
    przykladUslug: [
      { kategoria: 'Wizyty', pozycje: [
        { nazwa: 'Konsultacja z badaniem', czas: '60 min', cena: '200 zł' },
        { nazwa: 'Terapia manualna', czas: '45 min', cena: '180 zł' },
        { nazwa: 'Masaż leczniczy', czas: '45 min', cena: '160 zł' },
        { nazwa: 'Wizyta kontrolna', czas: '30 min', cena: '130 zł' },
      ] },
    ],
    przykladGodzin: { pn: [['08:00', '20:00']], wt: [['08:00', '20:00']], sr: [['12:00', '20:00']], cz: [['08:00', '20:00']], pt: [['08:00', '16:00']], so: [], nd: [] },
  },

  gastronomia: {
    etykieta: 'Restauracja',
    szablon: 'gastro',
    schemaType: 'Restaurant',
    placesType: 'restaurant',
    zapytanie: 'restauracja',
    cel: 'trasa',
    leady: [
      'Kuchnia {gdzie}. Menu, godziny i dojazd w jednym miejscu.',
      'Zajrzyj do nas {gdzie}. Sprawdź menu i zarezerwuj stolik telefonicznie.',
      'Lokal {gdzie} z menu, które możesz przejrzeć przed wizytą.',
    ],
    sekcjaUslug: 'Menu',
    notaCen: 'O alergeny w daniach zapytaj obsługę.',
    przykladUslug: [
      { kategoria: 'Na początek', pozycje: [
        { nazwa: 'Zupa dnia', cena: '18 zł' },
        { nazwa: 'Pierogi z kaszą i twarogiem (6 szt.)', cena: '29 zł' },
      ] },
      { kategoria: 'Dania główne', pozycje: [
        { nazwa: 'Schab z ziemniakami i surówką', cena: '42 zł' },
        { nazwa: 'Placki ziemniaczane z gulaszem', cena: '39 zł' },
        { nazwa: 'Danie wegetariańskie dnia', cena: '35 zł' },
      ] },
    ],
    przykladGodzin: { pn: [], wt: [['12:00', '21:00']], sr: [['12:00', '21:00']], cz: [['12:00', '21:00']], pt: [['12:00', '22:00']], so: [['12:00', '22:00']], nd: [['12:00', '20:00']] },
  },
};

export const WARIANTY = {
  len:      { tlo: '#f6f1ea', tlo2: '#ede5d9', tekst: '#1f1b17', tekst2: '#5d544b', akcent: '#a4492a', naAkcent: '#fff', linia: '#d9cebf' },
  szalwia:  { tlo: '#eef1ec', tlo2: '#e1e8df', tekst: '#18231e', tekst2: '#4b5a52', akcent: '#2f6450', naAkcent: '#fff', linia: '#c7d3c9' },
  pudrowy:  { tlo: '#f8efed', tlo2: '#f0e1de', tekst: '#2a1e21', tekst2: '#66525a', akcent: '#8e3b50', naAkcent: '#fff', linia: '#e1cbc8' },
  grafit:   { tlo: '#151515', tlo2: '#1f1f1e', tekst: '#efeae2', tekst2: '#b0a99f', akcent: '#d0a86e', naAkcent: '#151515', linia: '#363431' },
  granat:   { tlo: '#f2f3f5', tlo2: '#e4e7ec', tekst: '#121a2a', tekst2: '#4a5568', akcent: '#1d4ed8', naAkcent: '#fff', linia: '#cfd5df' },
  oliwka:   { tlo: '#f4f2ea', tlo2: '#e8e4d6', tekst: '#22231a', tekst2: '#5a5b4a', akcent: '#6b6a1f', naAkcent: '#fff', linia: '#d6d2bf' },
};

export const WARIANTY_BRANZY = {
  uroda: ['len', 'szalwia', 'pudrowy', 'grafit'],
  warsztat: ['grafit', 'granat'],
  gabinet: ['szalwia', 'granat', 'len'],
  gastro: ['len', 'oliwka', 'grafit'],
};

export function branza(klucz) {
  const b = BRANZE[klucz];
  if (!b) throw new Error(`Nieznana branża: ${klucz}`);
  return b;
}
