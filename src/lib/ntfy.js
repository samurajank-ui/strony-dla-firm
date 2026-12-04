// Powiadomienia push na telefon przez ntfy.sh. Temat (NTFY_TOPIC) to sekret – kto go zna, ten czyta.
export async function push(env, tytul, tresc, { priorytet = 3, tagi = [], link } = {}) {
  if (!env.NTFY_TOPIC) return false;
  const fetchFn = env.fetch ?? fetch;
  const h = { Title: encodeHeader(tytul), Priority: String(priorytet), 'Content-Type': 'text/plain; charset=utf-8' };
  if (tagi.length) h.Tags = tagi.join(',');
  if (link) h.Click = link;
  try {
    const r = await fetchFn(`${env.NTFY_URL ?? 'https://ntfy.sh'}/${env.NTFY_TOPIC}`, { method: 'POST', headers: h, body: tresc });
    return r.ok;
  } catch {
    return false;
  }
}

// Nagłówki HTTP muszą być ASCII – ntfy przyjmuje RFC 2047 dla polskich znaków.
function encodeHeader(s) {
  return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode(s)))}?=`;
}
