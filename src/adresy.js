// Budowanie adresów: działa zarówno bez własnej domeny (ścieżki na workers.dev),
// jak i z domeną (subdomeny: demo-slug.domena.pl, slug.domena.pl, panel.domena.pl).
// Dema jako „demo-slug”, a nie „slug.demo”: darmowy certyfikat Cloudflare obejmuje tylko *.domena.pl.
export function adresy(env, origin) {
  const baza = (env.PANEL_URL || origin || '').replace(/\/$/, '');
  const d = env.DOMENA;
  return {
    baza,
    panel: `${baza}/panel`,
    demo: (slug) => (d ? `https://demo-${slug}.${d}` : `${baza}/d/${slug}`),
    strona: (s) => (s.domena ? `https://${s.domena}` : d ? `https://${s.slug}.${d}` : `${baza}/s/${s.slug}`),
    formularz: (token) => `${baza}/f/${token}`,
    prywatnosc: `${baza}/prywatnosc`,
  };
}

// Rozpoznaje, co obsłużyć na podstawie hosta i ścieżki.
// Zwraca { rodzaj: 'panel'|'demo'|'strona'|'formularz'|'img'|'prywatnosc'|'glowna'|'domena', slug?, token?, reszta }
export function trasa(url, env) {
  const host = url.hostname.toLowerCase();
  const p = url.pathname;
  const d = env.DOMENA?.toLowerCase();

  if (p.startsWith('/img/')) return { rodzaj: 'img', id: decodeURIComponent(p.slice(5)) };

  if (d && host.startsWith('demo-') && host.endsWith(`.${d}`)) return { rodzaj: 'demo', slug: host.slice(5, -(d.length + 1)), reszta: p };
  if (d && host !== d && host !== `www.${d}` && host !== `panel.${d}` && host.endsWith(`.${d}`)) {
    return { rodzaj: 'strona', slug: host.slice(0, -(d.length + 1)), reszta: p };
  }
  const nasz = !d || host === d || host === `www.${d}` || host === `panel.${d}` || host.endsWith('.workers.dev') || host === 'localhost' || host === '127.0.0.1';
  if (!nasz) return { rodzaj: 'domena', host: host.replace(/^www\./, ''), reszta: p };

  if (p === '/panel' || p.startsWith('/panel/')) return { rodzaj: 'panel', reszta: p };
  let m = p.match(/^\/d\/([a-z0-9-]+)(\/.*)?$/);
  if (m) return { rodzaj: 'demo', slug: m[1], reszta: m[2] || '/', prefiks: `/d/${m[1]}` };
  m = p.match(/^\/s\/([a-z0-9-]+)(\/.*)?$/);
  if (m) return { rodzaj: 'strona', slug: m[1], reszta: m[2] || '/', prefiks: `/s/${m[1]}` };
  m = p.match(/^\/f\/([A-Za-z0-9_-]{20,})(\/.*)?$/);
  if (m) return { rodzaj: 'formularz', token: m[1], reszta: m[2] || '/' };
  if (p === '/prywatnosc') return { rodzaj: 'prywatnosc' };
  return { rodzaj: 'glowna', reszta: p };
}
