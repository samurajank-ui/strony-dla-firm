// Logowanie do panelu: hasło (PBKDF2) + podpisane ciasteczko sesji (HMAC-SHA256).
// Sekrety: PANEL_HASLO_HASH (format pbkdf2$iteracje$salt_b64$hash_b64) i SESJA_SEKRET.
const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const b64url = (buf) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function hashHasla(haslo, iteracje = 100000, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey('raw', enc.encode(haslo), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iteracje }, key, 256);
  return `pbkdf2$${iteracje}$${b64(salt)}$${b64(bits)}`;
}

export async function sprawdzHaslo(haslo, zapisany) {
  if (!zapisany || typeof haslo !== 'string') return false;
  const [alg, it, salt, hash] = zapisany.split('$');
  if (alg !== 'pbkdf2') return false;
  const nowy = await hashHasla(haslo, Number(it), unb64(salt));
  return rowne(nowy.split('$')[3], hash);
}

function rowne(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function hmac(sekret, dane) {
  const key = await crypto.subtle.importKey('raw', enc.encode(sekret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(dane)));
}

export const SESJA_DNI = 30;

export async function utworzSesje(sekret, teraz = Date.now()) {
  const wygasa = teraz + SESJA_DNI * 86400000;
  const dane = `v1.${wygasa}`;
  return `${dane}.${await hmac(sekret, dane)}`;
}

export async function sprawdzSesje(sekret, wartosc, teraz = Date.now()) {
  if (!sekret || !wartosc) return false;
  const [v, wygasa, podpis] = wartosc.split('.');
  if (v !== 'v1' || !podpis || Number(wygasa) < teraz) return false;
  return rowne(await hmac(sekret, `${v}.${wygasa}`), podpis);
}

export function ciasteczko(req, nazwa) {
  const c = req.headers.get('Cookie') ?? '';
  for (const part of c.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === nazwa) return v.join('=');
  }
  return null;
}

export function losowyToken(bajty = 24) {
  return b64url(crypto.getRandomValues(new Uint8Array(bajty)));
}
