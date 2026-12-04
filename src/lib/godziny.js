// Godziny otwarcia. Format danych:
// { pn: [["09:00","19:00"]], wt: [...], sr, cz, pt, so, nd: [] }  (pusta lista = zamknięte)
export const DNI = ['pn', 'wt', 'sr', 'cz', 'pt', 'so', 'nd'];
export const NAZWY_DNI = {
  pn: 'Poniedziałek', wt: 'Wtorek', sr: 'Środa', cz: 'Czwartek', pt: 'Piątek', so: 'Sobota', nd: 'Niedziela',
};
const SCHEMA_DNI = {
  pn: 'Monday', wt: 'Tuesday', sr: 'Wednesday', cz: 'Thursday', pt: 'Friday', so: 'Saturday', nd: 'Sunday',
};
const RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function walidujGodziny(g) {
  const bledy = [];
  for (const d of DNI) {
    const przedzialy = g?.[d] ?? [];
    if (!Array.isArray(przedzialy)) { bledy.push(`${d}: zły format`); continue; }
    for (const p of przedzialy) {
      if (!Array.isArray(p) || p.length !== 2 || !RE.test(p[0]) || !RE.test(p[1]) || p[0] >= p[1]) {
        bledy.push(`${d}: zły przedział ${JSON.stringify(p)}`);
      }
    }
  }
  return bledy;
}

export function opisDnia(przedzialy) {
  if (!przedzialy || przedzialy.length === 0) return 'nieczynne';
  return przedzialy.map(([a, b]) => `${a}–${b}`).join(', ');
}

// Grupuje kolejne dni z tymi samymi godzinami: "Pn–Pt 9:00–19:00".
export function wierszeGodzin(g) {
  const wiersze = [];
  for (const d of DNI) {
    const opis = opisDnia(g?.[d]);
    const ost = wiersze[wiersze.length - 1];
    if (ost && ost.opis === opis) ost.dni.push(d);
    else wiersze.push({ dni: [d], opis });
  }
  return wiersze.map((w) => ({
    ...w,
    etykieta: w.dni.length === 1 ? NAZWY_DNI[w.dni[0]]
      : `${NAZWY_DNI[w.dni[0]]} – ${NAZWY_DNI[w.dni[w.dni.length - 1]].toLowerCase()}`,
  }));
}

export function schemaGodziny(g) {
  const out = [];
  for (const d of DNI) {
    for (const [opens, closes] of g?.[d] ?? []) {
      out.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: SCHEMA_DNI[d], opens, closes });
    }
  }
  return out;
}

// Czas w Krakowie niezależnie od strefy serwera.
export function czasWarszawa(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Warsaw', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t).value;
  const idx = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday'));
  return { dzien: DNI[idx], hhmm: `${get('hour')}:${get('minute')}` };
}

// Zwraca np. { otwarte: true, tekst: 'Otwarte do 19:00' }.
// Ta sama logika jest w skrypcie klienta (templates/klient.js) – testy pilnują zgodności.
export function statusOtwarcia(g, date = new Date()) {
  const { dzien, hhmm } = czasWarszawa(date);
  const dzis = g?.[dzien] ?? [];
  for (const [a, b] of dzis) {
    if (hhmm >= a && hhmm < b) return { otwarte: true, tekst: `Otwarte do ${b}` };
    if (hhmm < a) return { otwarte: false, tekst: `Dziś otwieramy o ${a}` };
  }
  const i = DNI.indexOf(dzien);
  for (let k = 1; k <= 7; k++) {
    const d = DNI[(i + k) % 7];
    const p = g?.[d] ?? [];
    if (p.length) {
      return { otwarte: false, tekst: `Zamknięte · otwieramy ${k === 1 ? 'jutro' : (d === 'wt' ? 'we ' : 'w ') + biernik(d)} o ${p[0][0]}` };
    }
  }
  return { otwarte: false, tekst: 'Zamknięte' };
}

function biernik(d) {
  return { pn: 'poniedziałek', wt: 'wtorek', sr: 'środę', cz: 'czwartek', pt: 'piątek', so: 'sobotę', nd: 'niedzielę' }[d];
}

// Konwersja z formatu Google Places (regularOpeningHours.periods).
export function zGooglePeriods(periods) {
  const g = Object.fromEntries(DNI.map((d) => [d, []]));
  const GDNI = ['nd', 'pn', 'wt', 'sr', 'cz', 'pt', 'so'];
  const pad = (n) => String(n ?? 0).padStart(2, '0');
  for (const p of periods ?? []) {
    if (!p.open) continue;
    const d = GDNI[p.open.day];
    const a = `${pad(p.open.hour)}:${pad(p.open.minute)}`;
    let b = p.close ? `${pad(p.close.hour)}:${pad(p.close.minute)}` : '23:59';
    if (b === '00:00') b = '23:59';
    if (a < b) g[d].push([a, b]);
  }
  return g;
}
