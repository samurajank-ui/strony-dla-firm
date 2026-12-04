-- Baza systemu (Cloudflare D1 / SQLite). Czasy w ms od epoki (Date.now()).

-- Firmy znalezione przez Zwiadowcę (leady). Dane z Google trzymamy maks. 30 dni (google_pobrano).
CREATE TABLE firmy (
  id INTEGER PRIMARY KEY,
  place_id TEXT UNIQUE,
  nazwa TEXT NOT NULL,
  branza TEXT NOT NULL,
  dzielnica TEXT,
  adres TEXT,
  telefon TEXT,
  www TEXT,
  www_status TEXT,            -- brak | social | rezerwacje | nie_dziala | bez_https | wlasna
  social_url TEXT,
  ocena REAL,
  opinie INTEGER,
  maps_url TEXT,
  wynik INTEGER DEFAULT 0,
  powody TEXT,                -- JSON: lista powodów oceny
  status TEXT NOT NULL DEFAULT 'nowy',  -- nowy | zapytany | zgoda | demo_wyslane | klient | odmowa
  kanal TEXT,                 -- osobiscie | messenger | instagram | email | sms
  email TEXT,
  notatka TEXT,
  slug TEXT UNIQUE,
  followup_na INTEGER,
  followupy INTEGER DEFAULT 0,
  dodano INTEGER NOT NULL,
  zmieniono INTEGER NOT NULL,
  status_od INTEGER NOT NULL,
  google_pobrano INTEGER
);
CREATE INDEX firmy_status ON firmy(status, wynik DESC);
CREATE INDEX firmy_followup ON firmy(followup_na);

-- Firmy, które odmówiły albo prosiły o usunięcie: tylko place_id (żeby nigdy nie pisać ponownie).
CREATE TABLE zablokowane (place_id TEXT PRIMARY KEY, kiedy INTEGER NOT NULL);

-- Strony: demo i klientów. Treść strony = JSON w kolumnie dane.
CREATE TABLE strony (
  id INTEGER PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  firma_id INTEGER REFERENCES firmy(id) ON DELETE SET NULL,
  klient_id INTEGER REFERENCES klienci(id) ON DELETE SET NULL,
  typ TEXT NOT NULL,          -- demo | klient
  dane TEXT NOT NULL,
  opublikowana INTEGER DEFAULT 0,
  domena TEXT UNIQUE,
  token TEXT UNIQUE,          -- tajny link do formularzy klienta
  wygasa INTEGER,
  utworzono INTEGER NOT NULL,
  zmieniono INTEGER NOT NULL
);

CREATE TABLE klienci (
  id INTEGER PRIMARY KEY,
  firma_id INTEGER,
  nazwa TEXT NOT NULL,
  nip TEXT,
  adres TEXT,
  email TEXT,
  osoba TEXT,
  wdrozenie_gr INTEGER NOT NULL DEFAULT 39900,
  abonament_gr INTEGER NOT NULL DEFAULT 4900,
  gratis_wdrozenie INTEGER DEFAULT 0,
  dzien_platnosci INTEGER DEFAULT 10,
  start TEXT NOT NULL,        -- YYYY-MM-DD
  aktywny INTEGER DEFAULT 1,
  utworzono INTEGER NOT NULL
);

-- Należności i wpłaty. Rachunek ma numer dopiero po wystawieniu.
CREATE TABLE platnosci (
  id INTEGER PRIMARY KEY,
  klient_id INTEGER NOT NULL REFERENCES klienci(id),
  tytul TEXT NOT NULL,
  okres TEXT,                 -- YYYY-MM dla abonamentu
  kwota_gr INTEGER NOT NULL,
  termin TEXT NOT NULL,       -- YYYY-MM-DD
  wystawiono TEXT NOT NULL,   -- YYYY-MM-DD (data wystawienia = data przychodu należnego)
  zaplacono TEXT,             -- YYYY-MM-DD
  numer TEXT UNIQUE,          -- np. R/2026/12/001
  przypomnienia INTEGER DEFAULT 0,
  ostatnie_przypomnienie INTEGER,
  utworzono INTEGER NOT NULL,
  UNIQUE (klient_id, okres)
);

-- Zgłoszenia zmian od klientów (Redaktor).
CREATE TABLE zmiany (
  id INTEGER PRIMARY KEY,
  strona_id INTEGER NOT NULL REFERENCES strony(id) ON DELETE CASCADE,
  rodzaj TEXT NOT NULL,       -- wdrozenie | zmiana
  dane TEXT NOT NULL,         -- JSON: proponowane dane
  ocena TEXT,                 -- JSON: wynik klasyfikacji Redaktora
  status TEXT NOT NULL,       -- auto | czeka | zatwierdzona | odrzucona
  utworzono INTEGER NOT NULL,
  rozpatrzono INTEGER
);

-- Monitoring (Strażnik): ostatni stan każdego adresu + historia incydentów.
CREATE TABLE monitoring (
  host TEXT PRIMARY KEY,
  strona_id INTEGER,
  ok INTEGER,
  kod INTEGER,
  ms INTEGER,
  bajty INTEGER,
  blad TEXT,
  sprawdzono INTEGER,
  zmiana_od INTEGER,
  domena_wygasa TEXT
);

-- Kolejka zadań botów (żeby mieścić się w limitach darmowego planu: małe porcje co 10 min).
CREATE TABLE kolejka (
  id INTEGER PRIMARY KEY,
  bot TEXT NOT NULL,
  zadanie TEXT NOT NULL,      -- JSON
  proby INTEGER DEFAULT 0,
  utworzono INTEGER NOT NULL
);

-- Licznik zapytań do płatnych API (twardy limit dzienny/miesięczny).
CREATE TABLE liczniki (klucz TEXT PRIMARY KEY, wartosc INTEGER NOT NULL);

CREATE TABLE ustawienia (klucz TEXT PRIMARY KEY, wartosc TEXT);

-- Dziennik zdarzeń (co zrobił który bot) – widoczny w panelu.
CREATE TABLE dziennik (
  id INTEGER PRIMARY KEY,
  czas INTEGER NOT NULL,
  zrodlo TEXT NOT NULL,
  tresc TEXT NOT NULL,
  waznosc TEXT DEFAULT 'info'
);
CREATE INDEX dziennik_czas ON dziennik(czas DESC);

-- Nieudane logowania (ochrona przed zgadywaniem hasła).
CREATE TABLE logowania (ip TEXT NOT NULL, czas INTEGER NOT NULL);
CREATE INDEX logowania_ip ON logowania(ip, czas);
