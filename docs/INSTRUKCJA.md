# Instrukcja obsługi

Instrukcja dzieli się na dwie części:
- **Część A:** jednorazowe uruchomienie. Zrobimy to razem.
- **Część B:** codzienna obsługa bez programowania.

---

## Część A. Pierwsze uruchomienie

### A1. Konto Cloudflare (darmowe)
1. Załóż konto na dash.cloudflare.com i potwierdź e-mail.
2. Otwórz **Workers & Pages** i wybierz darmowy plan (Free).
3. Utwórz token: **My Profile → API Tokens → Create Token → szablon „Edit Cloudflare Workers”**. Dodaj uprawnienia **D1: Edit** i **Workers KV Storage: Edit**. Token przekazujesz przez bezpieczny formularz (Claude go wyświetli), **nigdy w czacie**.
4. Zanotuj **Account ID** (prawa kolumna na stronie głównej konta). To nie jest sekret.

### A2. Zasoby (robi Claude albo Ty w terminalu)
```
npx wrangler d1 create strony-dla-firm        # → wpisz database_id do wrangler.jsonc
npx wrangler kv namespace create IMG           # → wpisz id do wrangler.jsonc
npx wrangler d1 migrations apply strony-dla-firm --remote
npx wrangler deploy
```

### A3. Sekrety (`npx wrangler secret put NAZWA`)

| Sekret | Skąd | Obowiązkowy |
|---|---|---|
| `PANEL_HASLO_HASH`, `SESJA_SEKRET` | `node scripts/haslo.mjs "twoje długie hasło"` | tak |
| `GOOGLE_PLACES_KEY` | Google Cloud → APIs → Places API (New) → Credentials. **Ogranicz klucz do Places API** i ustaw limit dzienny w Quotas. | tak, dla Zwiadowcy |
| `NTFY_TOPIC` | wymyśl długą, losową nazwę (np. 24 znaki). Zainstaluj aplikację **ntfy** na telefonie i zasubskrybuj ten temat. | zalecany |
| `GOOGLE_MAPS_EMBED_KEY` | Google Cloud → Maps Embed API (bezpłatne). Ogranicz do swoich domen. | opcjonalny (bez niego strona pokazuje przycisk „Wyznacz trasę” zamiast mapy) |
| `RESEND_KEY` + zmienna `EMAIL_OD` | resend.com, po dodaniu domeny | opcjonalny (bez niego przypomnienia o płatności wysyłasz przyciskiem z panelu) |

### A4. Automatyczne wdrażanie z GitHuba
W repozytorium otwórz **Settings → Secrets and variables → Actions** i dodaj `CLOUDFLARE_API_TOKEN` oraz `CLOUDFLARE_ACCOUNT_ID`. Od tej pory każda zmiana na gałęzi `main` przechodzi testy i sama trafia na Cloudflare.

### A5. Własna domena (gdy ją kupisz)
1. Dodaj domenę do Cloudflare (Add a site, plan Free) i zmień serwery DNS u rejestratora.
2. W DNS dodaj rekordy (proxy włączone, pomarańczowa chmurka):
   - `@` i `*`, typ AAAA, wartość `100::` (gwiazdka obejmuje też `panel` i dema `demo-nazwa`).
3. W Workers → strony-dla-firm → Settings → Domains & Routes dodaj trasy: `twojadomena.pl/*` i `*.twojadomena.pl/*`.
4. W `wrangler.jsonc` ustaw `DOMENA` i `PANEL_URL`.

> Adresy: panel `panel.twojadomena.pl/panel`, demo `demo-nazwa.twojadomena.pl`, strona klienta `nazwa.twojadomena.pl` albo jego własna domena. Wszystko obejmuje darmowy certyfikat SSL Cloudflare.

### A6. Domena klienta
1. Klient (albo Ty w jego imieniu) dodaje domenę do **swojego** darmowego konta Cloudflare lub ustawia u rejestratora rekord CNAME na adres strony.
2. W panelu: Klient → „Własna domena” → wpisz domenę.
3. W Cloudflare: Workers → Domains & Routes → dodaj `domenaklienta.pl` jako Custom Domain.

---

## Część B. Codzienna obsługa (z telefonu)

Panel otwierasz pod adresem `…/panel`. Na telefonie wybierz „Dodaj do ekranu głównego”, a panel będzie działał jak aplikacja.

### Raz w tygodniu (~15 min)
1. **Pulpit:** czerwone kafelki to rzeczy na dziś.
2. **Firmy → Follow-up:** wyślij jedno przypomnienie i kliknij „Wysłałem follow-up”.
3. **Firmy → Nowy:** wybierz 3–5 firm z najwyższym wynikiem. Wybierz kanał, potem „Otwórz Messengera” albo „Kopiuj tekst”, wyślij i kliknij „Wysłałem”.
4. **Odpowiedzi:**
   - „Tak”: kliknij „Zgoda”, wyślij wiadomość z demo, kliknij „Wysłałem demo”.
   - „Nie”: kliknij „Odmowa”. Dane znikają, a firma nie trafi na listę ponownie.
5. **Więcej → Zmiany:** obejrzyj podgląd i kliknij „Zatwierdź” albo „Odrzuć”.
6. **Płatności:** porównaj z wyciągiem z banku i oznacz „Zapłacone”.

### Co robią boty bez Ciebie
| Kiedy | Bot | Co robi |
|---|---|---|
| poniedziałek rano | Zwiadowca | planuje skan wszystkich dzielnic. Wyniki pojawiają się w ciągu ok. godziny, push po zakończeniu |
| co 10 min | Zwiadowca | wykonuje kolejne porcje skanu (limit zapytań Google pilnowany twardo) |
| co 10 min | Strażnik | sprawdza strony klientów. Push „AWARIA” po 2 nieudanych próbach, push „Działa” po naprawie |
| codziennie rano | Księgowy | wystawia rachunki za abonament i wysyła przypomnienia (dzień wystawienia, +3 dni, +10 dni). Po 14 dniach zaległości wysyła push do Ciebie |
| codziennie rano | Porządki | usuwa dane firm bez odpowiedzi po 30 dniach, dane z Google po 30 dniach i wygasłe dema |
| codziennie rano | Podsumowanie | wysyła jeden push „Plan na dziś” |
| niedziela | Strażnik | sprawdza daty wygaśnięcia domen klientów |

### Nowy klient krok po kroku
1. W karcie firmy (status Zgoda albo Demo wysłane) rozwiń „Zostaje klientem”, uzupełnij i zapisz. Rachunek za wdrożenie wystawi się sam (chyba że wybierzesz wariant gratis).
2. Wyślij umowę ([docs/prawne/umowa.md](prawne/umowa.md)).
3. W karcie klienta kliknij „Kopiuj wiadomość z linkiem” i wyślij klientowi formularz.
4. Dostaniesz push „Do zatwierdzenia”. W Zmianach obejrzyj podgląd i kliknij „Publikuj”.
5. Później klient zmienia drobiazgi sam tym samym linkiem (godziny, ceny, zdjęcia wchodzą od razu). Większe zmiany przychodzą do Ciebie.

### Gdy przyjdzie alarm
| Push | Co zrobić |
|---|---|
| AWARIA: nazwa | Otwórz stronę. Jeśli nie działa, sprawdź cloudflarestatus.com. Jeśli działa tylko strona na domenie klienta, sprawdź, czy domena jest opłacona. |
| Domena wygasa za X dni | Napisz do klienta albo opłać odnowienie. |
| Limit kwartału X% | Przy 80%+ nie podpisuj nowych płatnych umów do nowego kwartału. Przy 100% masz 7 dni na rejestrację firmy (CEIDG). Porozmawiaj wtedy z księgowym. |
| Brak wpłaty | Napisz do klienta osobiście. Po 30 dniach możesz wyłączyć stronę (Klient → „Zakończ współpracę”). |
| Błąd bota | Więcej → Dziennik. Jeśli powtarza się kilka dni, zobacz „Boty” (czy klucze są ustawione). |

### Czego system NIE robi (świadomie)
- Nie wysyła wiadomości do firm: wysyłasz Ty, jedną po drugiej.
- Nie pisze na Facebooku ani Instagramie.
- Nie kopiuje zdjęć ani opinii z Google.
- Nie wystawi rachunku ponad limit działalności nierejestrowanej.
