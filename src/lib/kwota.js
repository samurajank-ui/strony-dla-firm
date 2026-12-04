// Kwoty trzymamy w groszach (liczby całkowite), żeby uniknąć błędów zaokrągleń.
export function zl(gr) {
  const v = (gr / 100).toFixed(2).replace('.', ',');
  return v.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' zł';
}

export function naGrosze(tekst) {
  const s = String(tekst ?? '').replace(/\s|zł/gi, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

const J = ['', 'jeden', 'dwa', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć'];
const N = ['dziesięć', 'jedenaście', 'dwanaście', 'trzynaście', 'czternaście', 'piętnaście', 'szesnaście', 'siedemnaście', 'osiemnaście', 'dziewiętnaście'];
const D = ['', '', 'dwadzieścia', 'trzydzieści', 'czterdzieści', 'pięćdziesiąt', 'sześćdziesiąt', 'siedemdziesiąt', 'osiemdziesiąt', 'dziewięćdziesiąt'];
const S = ['', 'sto', 'dwieście', 'trzysta', 'czterysta', 'pięćset', 'sześćset', 'siedemset', 'osiemset', 'dziewięćset'];

function odmiana(n, [jeden, dwa, piec]) {
  if (n === 1) return jeden;
  const j = n % 10, d = Math.floor(n / 10) % 10;
  if (d !== 1 && j >= 2 && j <= 4) return dwa;
  return piec;
}

function trojka(n) {
  const s = Math.floor(n / 100), r = n % 100, d = Math.floor(r / 10), j = r % 10;
  const out = [S[s]];
  if (d === 1) out.push(N[j]); else out.push(D[d], J[j]);
  return out.filter(Boolean).join(' ');
}

export function slownie(liczba) {
  if (liczba === 0) return 'zero';
  const tys = Math.floor(liczba / 1000), reszta = liczba % 1000;
  const out = [];
  if (tys) out.push(tys === 1 ? 'jeden tysiąc' : `${trojka(tys)} ${odmiana(tys, ['tysiąc', 'tysiące', 'tysięcy'])}`);
  if (reszta) out.push(trojka(reszta));
  return out.join(' ');
}

export function kwotaSlownie(gr) {
  const zlote = Math.floor(gr / 100), g = gr % 100;
  return `${slownie(zlote)} ${odmiana(zlote, ['złoty', 'złote', 'złotych'])} ${String(g).padStart(2, '0')}/100`;
}
