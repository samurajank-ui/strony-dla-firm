// Sprawdza, czy własna strona firmy naprawdę działa. Jedno grzeczne zapytanie, limit czasu 8 s.
// Wynik: wlasna (działa – firma odpada) | nie_dziala | bez_https
const PARKING = [
  /domena (jest )?na sprzeda[żz]/i, /this domain (is|may be) for sale/i, /domain (is )?parked/i,
  /sedoparking|parkingcrew|bodis\.com|dan\.com|afternic|aftermarket\.pl/i,
  /strona w budowie|under construction|coming soon/i, /domena zosta[łl]a zarejestrowana/i,
  /hosting (wygas[łl]|zawieszony)|konto zosta[łl]o zawieszone|account (has been )?suspended/i,
];

export async function sprawdzStrone(url, fetchFn = fetch) {
  let r;
  try {
    r = await fetchFn(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; KontrolaStrony/1.0)', Accept: 'text/html' },
    });
  } catch (e) {
    return { status: 'nie_dziala', powod: 'strona się nie otwiera' };
  }
  // 401/403/429 to często ochrona przed botami – strona prawdopodobnie działa.
  if ([401, 403, 429].includes(r.status)) return { status: 'wlasna', powod: `kod ${r.status}` };
  if (r.status >= 400) return { status: 'nie_dziala', powod: `błąd ${r.status}` };

  const tekst = await czytajPoczatek(r, 60000);
  if (PARKING.some((re) => re.test(tekst))) return { status: 'nie_dziala', powod: 'domena zaparkowana / strona w budowie' };
  if (tekst.replace(/<[^>]+>/g, '').trim().length < 80) return { status: 'nie_dziala', powod: 'pusta strona' };

  const koncowy = r.url || url;
  if (koncowy.startsWith('http://')) return { status: 'bez_https', powod: 'brak HTTPS' };
  return { status: 'wlasna' };
}

async function czytajPoczatek(r, max) {
  if (!r.body) return '';
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let out = '';
  try {
    while (out.length < max) {
      const { done, value } = await reader.read();
      if (done) break;
      out += dec.decode(value, { stream: true });
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  return out;
}
