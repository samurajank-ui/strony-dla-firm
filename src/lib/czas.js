// Daty w strefie Europe/Warsaw (serwery Cloudflare działają w UTC).
export const DZIEN_MS = 86400000;

export function dzis(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(date); // YYYY-MM-DD
}

export function dodajDni(ymd, n) {
  const d = new Date(ymd + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function roznicaDni(a, b) {
  return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / DZIEN_MS);
}

const MIES = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
export function dataSlownie(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${d} ${MIES[m - 1]} ${y}`;
}
export function dataKrotko(ymd) {
  const [, m, d] = ymd.split('-').map(Number);
  return `${d} ${MIES[m - 1]}`;
}
export function dataPL(ymd) {
  const [y, m, d] = ymd.split('-');
  return `${d}.${m}.${y}`;
}
export function godzinaWarszawa(date = new Date()) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', hour: '2-digit', hourCycle: 'h23' }).format(date));
}
export function dzienTygodnia(ymd) {
  return new Date(ymd + 'T12:00:00Z').getUTCDay(); // 0 = niedziela
}
export function ileTemu(ms, teraz = Date.now()) {
  const m = Math.round((teraz - ms) / 60000);
  if (m < 1) return 'przed chwilą';
  if (m < 60) return `${m} min temu`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h temu`;
  const d = Math.round(h / 24);
  return d === 1 ? 'wczoraj' : `${d} dni temu`;
}
