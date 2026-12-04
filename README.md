# Strony dla firm

System szybkich stron www dla lokalnych firm z Krakowa, z abonamentem. Działa na darmowym planie Cloudflare.

- **Plan i architektura:** [docs/PLAN.md](docs/PLAN.md)
- **Instrukcja obsługi (uruchomienie + codzienna praca):** [docs/INSTRUKCJA.md](docs/INSTRUKCJA.md)
- **Dokumenty prawne i księgowe:** [docs/prawne/](docs/prawne/README.md)

## Co jest w środku
| Moduł | Plik |
|---|---|
| Zwiadowca (Google Places, ocena firm, kontrola stron) | `src/bots/zwiadowca/` |
| Projektant (dema + kontrola jakości) | `src/bots/projektant.js` |
| Asystent (wiadomości, statusy, follow-upy, strażnik prawny) | `src/bots/asystent.js` |
| Redaktor (formularze klientów, auto/ręczne zmiany, korekta AI) | `src/bots/redaktor.js`, `src/formularze.js` |
| Strażnik (monitoring, domeny, push) | `src/bots/straznik.js` |
| Księgowy (rachunki, przypomnienia, limit, ewidencja) | `src/bots/ksiegowy.js` |
| Porządki (RODO, 30 dni) | `src/bots/porzadki.js` |
| Szablony 4 branż | `src/templates/`, `src/copy/` |
| Panel PWA | `src/panel/` |

## Polecenia
```
npm test                 # testy jednostkowe i integracyjne (bez sieci)
npm run przyklad         # przykładowe strony → dist/
npx wrangler dev --local # system lokalnie, panel: http://localhost:8787/panel
node scripts/e2e.cjs     # test całego procesu w przeglądarce
```

Zasady: żadnej automatycznej wysyłki do firm, zero ofert bez zgody, sekrety tylko w sekretach.
