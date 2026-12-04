# Plan systemu „Strony dla firm” (Kraków)

Stan na 3.12.2026. Właściciel: działalność nierejestrowana, sprzedaż tylko B2B.
Cel: do 23.12 system działa sam, a obsługa odbywa się z telefonu bez programowania.

---

## 1. Gdzie co działa (architektura)

```
┌──────────────── GitHub (repo strony-dla-firm) ────────────────┐
│ kod + testy + automatyczne wdrożenie (GitHub Actions)           │
│ Tu NIE działają boty. GitHub to „magazyn kodu” i „taśma montażowa”.│
└───────────────┬────────────────────────────────────────────────┘
                │ po każdej zmianie kodu: testy → test szybkości → deploy
                ▼
┌──────────────── Cloudflare (darmowy plan) ─────────────────────┐
│ 1 Worker = cały system:                                          │
│   • strony klientów   firma.pl / firma.<nasza-domena>.pl         │
│   • strony demo       demo-nazwa.<nasza-domena>.pl (noindex)     │
│   • panel PWA         panel.<nasza-domena>.pl (Cloudflare Access)│
│   • formularze        wdrożenie, zmiany                          │
│ D1 (baza SQL)    firmy, statusy, klienci, płatności, treści stron │
│ KV               zdjęcia klientów (zmniejszone w przeglądarce)    │
│ Cron Triggers    boty uruchamiane wg harmonogramu                │
│ Workers AI       szlif tekstów (darmowy limit dzienny)           │
│ SSL              automatyczny, odnawiany przez Cloudflare        │
└──────────────────────────────────────────────────────────────────┘
       │ Google Places API (szukanie firm)   │ Resend (e-maile z przypomnieniami)
       │ ntfy.sh (powiadomienia push)        │
```

**Strona nie jest „plikiem do wygenerowania”.** To dane firmy (JSON w bazie D1)
i szablon branżowy, renderowane na serwerach Cloudflare i trzymane w cache.
Dlatego:
- zmiana z formularza klienta jest widoczna od razu, bez przebudowy i bez GitHuba,
- nie ma WordPressa ani wtyczek, więc nie ma czego aktualizować i nie ma czego włamać,
- 50 stron to dalej jeden Worker i 0 zł.

## 2. Boty: co robią, kiedy i gdzie

Wszystkie boty działają w Cloudflare jako zadania cykliczne (Cron) albo po kliknięciu w panelu.
Żaden nie wysyła niczego do firm ani nie publikuje treści bez Twojego kliknięcia.

| Bot | Kiedy | Co robi | Twoja rola |
|---|---|---|---|
| **Zwiadowca** | pon. rano + na żądanie | Places API: firmy z branży w Krakowie, bez strony albo tylko z Booksy/Facebookiem/Instagramem, działające, ≥10 opinii, ocena ≥4,0. Liczy wynik szansy (0–100) i usuwa duplikaty. | przeglądasz listę w panelu |
| **Projektant** | po dodaniu firmy | Buduje demo: struktura pod branżę, wariant kolorów, teksty z banku fraz + nazwa/dzielnica. Przeprowadza test wagi i dostępności. | klikasz „podgląd” |
| **Asystent kontaktu** | na żądanie + codziennie | Pisze wiadomość z prośbą o zgodę (e-mail / Messenger / osobiście), przypomina o follow-upie po 4 dniach, po 30 dniach bez odpowiedzi usuwa dane. | kopiujesz i wysyłasz jednym kliknięciem |
| **Redaktor** | po formularzu klienta | Zamienia odpowiedzi klienta w teksty strony; drobne zmiany publikuje sam, większe kieruje do Ciebie. | zatwierdzasz duże zmiany |
| **Strażnik** | co 10 min / co tydzień | Sprawdza dostępność stron, SSL, domeny (dni do wygaśnięcia) i wagę stron. Push na ntfy. | reagujesz na alarm |
| **Księgowy** | codziennie | Przypomnienia o płatnościach (e-mail), rachunki PDF, ewidencja, **pilnowanie kwartalnego limitu działalności nierejestrowanej** (od 2026: 225% min. wynagrodzenia na kwartał). | oznaczasz „zapłacone” |

### Skąd „przewaga”, a nie „kolejny szablon AI”
1. **Branżowa struktura, nie kolory.** Fryzjer ma cennik z czasem usług i rezerwację. Mechanik ma „opisz usterkę” i zdjęcia warsztatu. Gastronomia ma menu i godziny kuchni.
2. **Teksty z faktów.** Bank fraz pisany ręcznie, po polsku, pod branżę. AI tylko składa i szlifuje, nie wymyśla usług, cen ani nagród. Wszystko, czego nie wiemy, jest oznaczone do uzupełnienia w formularzu.
3. **Szybkość jako reguła.** Budżet strony to < 100 KB bez zdjęć, zero frameworków, Lighthouse mobile ≥ 95. Test w CI blokuje publikację, gdy wynik jest gorszy.
4. **Opieka w cenie.** Klient nie myśli o SSL, hostingu ani aktualizacjach. Strażnik pilnuje wszystkiego i to właśnie sprzedajesz za 49 zł.

## 3. Dane i prawo (wbudowane w kod)

- **Google Maps Platform:** na stałe przechowujemy tylko `place_id`. Pozostałe dane z Places maksymalnie 30 dni, potem bot je kasuje. Demo zawiera tylko nazwę, branżę, dzielnicę i mapę (Maps Embed, darmowe). Nie kopiujemy zdjęć ani opinii. Dane na stronach klientów pochodzą z ich formularza, nie z Google.
- **Prawo komunikacji elektronicznej:** pierwsza wiadomość to wyłącznie prośba o zgodę. W kodzie nie ma funkcji masowej wysyłki: przycisk otwiera aplikację pocztową lub Messengera z gotowym tekstem, a wysyłasz Ty.
- **RODO:** minimalny zakres danych, automatyczne usuwanie po 30 dniach, klauzula informacyjna w każdej wiadomości.
- **Działalność nierejestrowana:** od 2026 r. limit jest **kwartalny**: 225% minimalnego wynagrodzenia (2026: 10 813,50 zł; 2027: ok. 11 137,50 zł, do potwierdzenia). Liczy się przychód należny. Księgowy ostrzega od 80% i nie wystawi rachunku ponad limit.

## 4. Koszty (uczciwie)

| Pozycja | Koszt |
|---|---|
| Cloudflare Workers, D1, KV, Cron, Access, Workers AI | 0 zł (darmowe limity z dużym zapasem) |
| GitHub (prywatne repo + Actions 2000 min/mies.) | 0 zł |
| Google Places API | 0 zł w ramach darmowego limitu miesięcznego, **wymaga karty w Google Cloud**. Ustawiamy twardy limit dzienny. |
| ntfy.sh, Resend (3000 e-maili/mies.) | 0 zł |
| **Własna domena** (np. do demo i panelu) | ~10–60 zł za pierwszy rok, **odnowienie zwykle drożej**. Jedyny realny koszt. |
| Domeny klientów | wliczone w 49 zł/mies. albo płaci klient. Decyzja przy pierwszym kliencie. |

## 5. Harmonogram

| Daty | Co | Wynik |
|---|---|---|
| 3–5.12 | **Krok 1:** przykładowa strona fryzjera, 10 firm z Krakowa, wiadomości o zgodę | link do demo + lista + teksty |
| 5–10.12 | Ty kontaktujesz się z 5–10 firmami | **decyzja 10.12:** jest zainteresowanie → budujemy; brak → zmieniamy branżę albo stop |
| 4–10.12 | (równolegle) Zwiadowca, silnik szablonów, demo na subdomenach | tydzień 1 |
| 11–16.12 | panel PWA, Asystent, 4 szablony, formularze, dokumenty prawne | tydzień 2 |
| 17–19.12 | płatności, Strażnik, testy, instrukcja obsługi | tydzień 3 |
| 20–23.12 | tylko poprawki + wspólne „próbne przejście” całego procesu z telefonu | system oddany |

## 6. Po 23.12: obsługa bez programowania

**Tygodniowo (~15 min, z telefonu, w panelu):**
1. Zakładka „Nowe firmy”: przejrzyj 5–10 propozycji Zwiadowcy i kliknij „Przygotuj wiadomość”.
2. Wyślij wiadomości z prośbą o zgodę (1 klik = otwiera się poczta albo Messenger).
3. Zakładka „Do follow-upu”: odpowiedz tym, którym minął termin.
4. Zakładka „Płatności”: oznacz wpłaty, pobierz rachunki.
5. Jeśli przyszedł push od Strażnika: zobacz, co się dzieje (instrukcja podpowie krok po kroku).

**Co będzie wymagało programisty / Claude:** nowa branża (szablon), nowa funkcja,
zmiana zasad Google lub Cloudflare. Wszystko inne (treści, ceny, klienci, statusy) zmieniasz w panelu.

## 7. Bezpieczeństwo

- Sekrety (klucz Places, token Cloudflare, klucz Resend, temat ntfy) tylko w sekretach Cloudflare i GitHub. Nigdy w kodzie.
- Panel za Cloudflare Access: logowanie kodem z e-maila, bez haseł do wycieku.
- Formularze klientów mają jednorazowe, tajne linki, limit wielkości plików i filtr treści.
- Kopia zapasowa bazy D1: co tydzień eksport (Cloudflare przechowuje też historię 30 dni, Time Travel).
