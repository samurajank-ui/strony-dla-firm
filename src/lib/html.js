// Bezpieczne wstawianie tekstu do HTML. Każda dana z zewnątrz (Google, formularz klienta)
// MUSI przejść przez esc(), zanim trafi na stronę.
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => MAP[c]);
}

// Tagowany szablon: html`<p>${tekst}</p>` – wartości są escapowane automatycznie,
// chyba że są obiektem Raw (wynik innego html``).
export class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

export function raw(s) {
  return new Raw(String(s));
}

function part(v) {
  if (v == null || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(part).join('');
  return esc(v);
}

export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += part(values[i]) + strings[i + 1];
  return new Raw(out);
}

// JSON do <script type="application/ld+json"> – blokuje zamknięcie tagu i komentarze HTML.
export function jsonForScript(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

// Prosty, deterministyczny hash (FNV-1a) – do wyboru wariantów tekstów i kolorów.
export function hash(str) {
  let h = 0x811c9dc5;
  for (const ch of String(str)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export function pick(list, seed, salt = '') {
  return list[hash(seed + '|' + salt) % list.length];
}
