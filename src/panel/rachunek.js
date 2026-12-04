// Rachunek (działalność nierejestrowana, bez VAT). PDF: przycisk „Zapisz PDF” → drukuj → „Zapisz jako PDF”.
import { html, raw } from '../lib/html.js';
import { zl, kwotaSlownie } from '../lib/kwota.js';
import { dataPL } from '../lib/czas.js';

export function renderRachunek(p, k, ust) {
  const css = `body{font:14px/1.5 system-ui,Arial,sans-serif;color:#111;max-width:760px;margin:0 auto;padding:24px}
h1{font-size:24px;margin:0 0 4px}.g{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap;margin:24px 0}
.g div{flex:1;min-width:220px}h2{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#555;margin:0 0 6px}
table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #bbb;padding:8px;text-align:left}td.r,th.r{text-align:right}
.suma{font-size:18px;font-weight:700;text-align:right}.uw{font-size:12px;color:#444;margin-top:24px}
.np{margin:0 0 20px;display:flex;gap:8px}.np button,.np a{font:inherit;padding:12px 16px;border-radius:10px;border:1px solid #111;background:#111;color:#fff;text-decoration:none}
.np a{background:#fff;color:#111}@media print{.np{display:none}body{padding:0}}`;
  return '<!doctype html>' + html`<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Rachunek ${p.numer}</title><style>${raw(css)}</style></head><body>
<div class="np"><button onclick="print()">Zapisz PDF / drukuj</button><a href="/panel/platnosci">← Płatności</a></div>
<h1>Rachunek nr ${p.numer}</h1><div>Data wystawienia: ${dataPL(p.wystawiono)} · Data wykonania usługi: ${dataPL(p.wystawiono)}</div>
<div class="g"><div><h2>Sprzedawca</h2><b>${ust.imie || '[uzupełnij w Ustawieniach]'}</b><br>${ust.adres_sprzedawcy || '[adres]'}${ust.email_kontakt ? html`<br>${ust.email_kontakt}` : ''}</div>
<div><h2>Nabywca</h2><b>${k.nazwa}</b>${k.adres ? html`<br>${k.adres}` : ''}${k.nip ? html`<br>NIP ${k.nip}` : ''}</div></div>
<table><thead><tr><th>Lp.</th><th>Nazwa usługi</th><th class="r">Ilość</th><th class="r">Cena</th><th class="r">Wartość</th></tr></thead>
<tbody><tr><td>1</td><td>${p.tytul}</td><td class="r">1</td><td class="r">${zl(p.kwota_gr)}</td><td class="r">${zl(p.kwota_gr)}</td></tr></tbody></table>
<div class="suma">Do zapłaty: ${zl(p.kwota_gr)}</div><div style="text-align:right">Słownie: ${kwotaSlownie(p.kwota_gr)}</div>
<p>Termin płatności: <b>${dataPL(p.termin)}</b> · Forma płatności: przelew${ust.konto ? html` na konto <b>${ust.konto}</b>` : ''}${p.zaplacono ? html` · <b>Zapłacono ${dataPL(p.zaplacono)}</b>` : ''}</p>
<p class="uw">Sprzedawca prowadzi działalność nierejestrowaną na podstawie art. 5 ust. 1 ustawy z dnia 6 marca 2018 r. – Prawo przedsiębiorców. Sprzedaż zwolniona z VAT na podstawie art. 113 ust. 1 ustawy o podatku od towarów i usług.</p>
</body></html>`;
}
