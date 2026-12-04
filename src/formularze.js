// Formularze dla klienta (tajny link /f/<token>): wdrożenie (pierwsze wypełnienie) i zmiany.
// Zdjęcia są zmniejszane NA TELEFONIE KLIENTA (canvas → WebP, maks. 1600 px), więc serwer dostaje małe pliki.
import { html, raw } from './lib/html.js';
import { first, run } from './lib/db.js';
import { DNI, NAZWY_DNI } from './lib/godziny.js';
import { zFormularza, przyjmijZgloszenie, uslugiNaTekst, MAKS_ZDJEC } from './bots/redaktor.js';
import { branza } from './copy/branze.js';
import { losowyToken } from './lib/auth.js';
import { push } from './lib/ntfy.js';

const MAKS_BAJTOW_ZDJECIA = 900 * 1024;
const CSS = `*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,Roboto,Arial,sans-serif;background:#f4f4f2;color:#1b1b1a}
main{max-width:640px;margin:0 auto;padding:18px}h1{font-size:24px;margin:8px 0 4px}.k{background:#fff;border-radius:16px;padding:16px;margin:0 0 12px}
h2{font-size:17px;margin:0 0 8px}label{display:block;font-weight:650;font-size:14px;margin:12px 0 4px}.pom{font-size:13px;color:#6b6b66;margin:4px 0 0}
input,textarea{width:100%;font:inherit;padding:12px;border-radius:12px;border:1.5px solid #d6d6d0;background:#fff;min-height:48px}textarea{min-height:140px}
.dz{display:grid;grid-template-columns:110px 1fr 1fr auto;gap:6px;align-items:center;margin:6px 0}.dz input[type=time]{min-height:44px;padding:8px}
.dz label{margin:0;font-weight:400;font-size:13px;display:flex;gap:4px;align-items:center}.dz input[type=checkbox]{width:auto;min-height:0}
.btn{display:block;width:100%;min-height:54px;border:0;border-radius:14px;background:#1b1b1a;color:#fff;font:inherit;font-weight:700;margin-top:14px;cursor:pointer}
.mini{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}.mini div{position:relative}.mini img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px}
.mini button{position:absolute;top:2px;right:2px;border:0;border-radius:99px;width:28px;height:28px;background:#fff;font-weight:800}
.ok{padding:14px;border-radius:12px;background:#dcfce7;color:#166534;font-weight:600}.zle{padding:14px;border-radius:12px;background:#fee2e2;color:#991b1b}`;

const JS = `(()=>{const f=document.getElementById("f");if(!f)return;const tok=f.dataset.t;
async function zmniejsz(file,max){const img=await createImageBitmap(file);const s=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement("canvas");c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext("2d").drawImage(img,0,0,c.width,c.height);let q=.82,b;do{b=await new Promise(r=>c.toBlob(r,"image/webp",q));q-=.12}while(b.size>850000&&q>.3);return{b,w:c.width,h:c.height}}
async function wyslij(input,rodzaj,max){const st=document.getElementById("st-"+rodzaj);for(const file of input.files){st.textContent="Wysyłam "+file.name+"…";try{const{b,w,h}=await zmniejsz(file,max);const r=await fetch("/f/"+tok+"/zdjecie?rodzaj="+rodzaj+"&w="+w+"&h="+h,{method:"POST",body:b,headers:{"Content-Type":"image/webp"}});const j=await r.json();if(!r.ok)throw new Error(j.blad||"błąd");dodaj(rodzaj,j.id)}catch(e){st.textContent="Nie udało się: "+e.message;return}}st.textContent="Gotowe ✓";input.value=""}
function dodaj(rodzaj,id){const pole=document.getElementById(rodzaj==="logo"?"logo":"zdjecia");const lista=rodzaj==="logo"?[]:pole.value?pole.value.split(","):[];lista.push(id);pole.value=lista.join(",");pokaz()}
function pokaz(){for(const r of["logo","zdjecia"]){const pole=document.getElementById(r),box=document.getElementById("m-"+r);box.innerHTML="";for(const id of pole.value?pole.value.split(","):[]){const d=document.createElement("div");d.innerHTML='<img alt="" src="/img/'+encodeURIComponent(id)+'"><button type="button" aria-label="Usuń">×</button>';d.querySelector("button").onclick=()=>{pole.value=pole.value.split(",").filter(x=>x!==id).join(",");pokaz()};box.append(d)}}}
document.getElementById("u-logo").onchange=e=>wyslij(e.target,"logo",600);document.getElementById("u-zdjecia").onchange=e=>wyslij(e.target,"zdjecia",1600);pokaz()})();`;

function strona(tytul, tresc) {
  return '<!doctype html>' + html`<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${tytul}</title><style>${raw(CSS)}</style></head><body><main>${tresc}</main><script>${raw(JS)}</script></body></html>`;
}

const naglowki = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' };

export async function obsluzFormularz(req, env, t) {
  const s = await first(env.DB, "SELECT * FROM strony WHERE token = ? AND typ = 'klient'", t.token);
  if (!s) return new Response(strona('Link nieaktywny', html`<div class="k zle">Ten link jest nieaktywny. Poproś o nowy.</div>`), { status: 404, headers: naglowki });
  const url = new URL(req.url);

  if (t.reszta === '/zdjecie' && req.method === 'POST') return zapiszZdjecie(req, env, s, url);
  if (req.method === 'POST') {
    if (req.headers.get('Origin') && req.headers.get('Origin') !== url.origin) return new Response('Odrzucono', { status: 403 });
    return zapisz(req, env, s);
  }
  return new Response(formularz(s, url.searchParams.get('ok')), { headers: naglowki });
}

async function czyWdrozenie(env, s) {
  return !s.opublikowana && !(await first(env.DB, "SELECT 1 FROM zmiany WHERE strona_id = ? AND rodzaj = 'wdrozenie' AND status IN ('czeka','zatwierdzona')", s.id));
}

function formularz(s, komunikat) {
  const d = JSON.parse(s.dane);
  const b = branza(d.branza);
  const wdr = !s.opublikowana;
  const g = d.godziny ?? b.przykladGodzin;
  const v = (x) => x ?? '';
  return strona(`Strona ${d.nazwa}`, html`<h1>${d.nazwa}</h1><p class="pom">${wdr ? 'Formularz wdrożenia. Uzupełnij, co możesz. Resztę dodasz później tym samym linkiem.' : 'Zmiany na stronie. Drobne zmiany (godziny, ceny, telefon, zdjęcia) pojawią się od razu.'}</p>
${komunikat ? html`<div class="ok">${komunikat === 'auto' ? 'Dziękuję! Zmiany są już na stronie.' : 'Dziękuję! Sprawdzę zmiany i opublikuję je wkrótce.'}</div>` : ''}
<form id="f" method="post" data-t="${s.token}">
<div class="k"><h2>Podstawowe dane</h2><label>Nazwa firmy</label><input name="nazwa" value="${d.nazwa}" required maxlength="80"><label>Telefon</label><input name="telefon" type="tel" value="${v(d.telefon)}" placeholder="np. 512 345 678"><label>E-mail (opcjonalnie)</label><input name="email" type="email" value="${v(d.email)}">
<label>Link do rezerwacji online (np. Booksy)</label><input name="rezerwacja" value="${v(d.rezerwacja)}" placeholder="https://…"><label>Facebook</label><input name="facebook" value="${v(d.social?.facebook)}"><label>Instagram</label><input name="instagram" value="${v(d.social?.instagram)}"></div>
<div class="k"><h2>Adres</h2><label>Ulica i numer</label><input name="ulica" value="${v(d.adres?.ulica)}"><label>Kod pocztowy</label><input name="kod" value="${v(d.adres?.kod)}" placeholder="30-001" inputmode="numeric"><label>Miasto</label><input name="miasto" value="${d.adres?.miasto ?? 'Kraków'}"><label>Dzielnica / osiedle</label><input name="dzielnica" value="${v(d.dzielnica)}"><label>NIP (pojawi się w stopce, opcjonalnie)</label><input name="nip" value="${v(d.nip)}" inputmode="numeric"></div>
<div class="k"><h2>Godziny otwarcia</h2>${DNI.map((dz) => html`<div class="dz"><span>${NAZWY_DNI[dz]}</span><input type="time" name="${dz}_od" value="${g[dz]?.[0]?.[0] ?? ''}" aria-label="${NAZWY_DNI[dz]} od"><input type="time" name="${dz}_do" value="${g[dz]?.[0]?.[1] ?? ''}" aria-label="${NAZWY_DNI[dz]} do"><label><input type="checkbox" name="${dz}_zam" value="1" ${g[dz]?.length ? '' : 'checked'}>zamk.</label></div>`)}</div>
<div class="k"><h2>${b.sekcjaUslug}</h2><p class="pom">Każda usługa w osobnej linii: <b>nazwa | czas | cena</b>. Kategorię zakończ dwukropkiem.<br>Przykład:<br>Strzyżenie:<br>Damskie | 60 min | od 130 zł<br>Męskie | 30 min | 70 zł</p><textarea name="uslugi" rows="10">${uslugiNaTekst(d.uslugi)}</textarea></div>
<div class="k"><h2>O firmie</h2><label>Kilka zdań o firmie</label><textarea name="opis" maxlength="1500" placeholder="Od kiedy działacie, kto pracuje, w czym się specjalizujecie, co klienci najbardziej cenią.">${v(d.opis)}</textarea><p class="pom">Pisz swoimi słowami, bez linków. Poprawimy ewentualne literówki.</p>
<label>3 konkretne wyróżniki (krótko)</label><input name="wyr1" value="${v(d.wyrozniki?.[0])}" placeholder="np. Soboty od 8:00"><input name="wyr2" value="${v(d.wyrozniki?.[1])}" style="margin-top:6px" placeholder="np. Parking przed salonem"><input name="wyr3" value="${v(d.wyrozniki?.[2])}" style="margin-top:6px" placeholder="np. Płatność kartą i BLIK"></div>
<div class="k"><h2>Logo i zdjęcia</h2><p class="pom">Tylko własne zdjęcia (lokal, zespół, efekty pracy). Zdjęcia zmniejszamy automatycznie.</p><label>Logo</label><input type="file" id="u-logo" accept="image/*"><div id="st-logo" class="pom"></div><div class="mini" id="m-logo"></div><input type="hidden" name="logo" id="logo" value="${v(d.logo)}">
<label>Zdjęcia (maks. ${MAKS_ZDJEC})</label><input type="file" id="u-zdjecia" accept="image/*" multiple><div id="st-zdjecia" class="pom"></div><div class="mini" id="m-zdjecia"></div><input type="hidden" name="zdjecia" id="zdjecia" value="${(d.zdjecia ?? []).map((z) => z.id).join(',')}"></div>
${wdr ? '' : html`<div class="k"><h2>Inna prośba</h2><textarea name="uwagi" rows="4" placeholder="Opisz, co jeszcze zmienić. Przekażę i dam znać."></textarea></div>`}
<div class="k"><label style="font-weight:400"><input type="checkbox" required style="width:auto;min-height:0"> Potwierdzam, że mam prawa do przesłanych zdjęć i logo oraz że dane są aktualne.</label><button class="btn">${wdr ? 'Wyślij do przygotowania strony' : 'Zapisz zmiany'}</button></div></form>`);
}

async function zapisz(req, env, s) {
  const f = Object.fromEntries(await req.formData());
  const { dane, bledy } = zFormularza(f);
  const stare = JSON.parse(s.dane);
  if (bledy.length) return new Response(strona('Popraw dane', html`<div class="k zle"><b>Popraw proszę:</b><ul>${bledy.map((b) => html`<li>${b}</li>`)}</ul><a href="">Wróć do formularza</a></div>`), { status: 400, headers: naglowki });

  // Zdjęcia: tylko identyfikatory należące do tej strony.
  const ids = String(f.zdjecia ?? '').split(',').filter((id) => id.startsWith(`${stare.slug}-`)).slice(0, MAKS_ZDJEC);
  const wymiary = Object.fromEntries((stare.zdjecia ?? []).map((z) => [z.id, z]));
  const zdj = [];
  for (const id of ids) {
    const meta = wymiary[id] ?? (await env.IMG.getWithMetadata(`img:${id}`)).metadata;
    if (meta) zdj.push({ id, w: meta.w, h: meta.h, alt: `${stare.nazwa} – zdjęcie` });
  }
  dane.zdjecia = zdj;
  const logo = String(f.logo ?? '');
  dane.logo = logo.startsWith(`${stare.slug}-`) ? logo : null;

  // Usuń pola bez zmian (żeby Redaktor oceniał tylko faktyczne zmiany).
  for (const k of Object.keys(dane)) if (JSON.stringify(dane[k] ?? null) === JSON.stringify(stare[k] ?? null)) delete dane[k];
  const uwagi = String(f.uwagi ?? '').trim().slice(0, 2000);

  const wdrozenie = await czyWdrozenie(env, s);
  if (!Object.keys(dane).length && !uwagi && !wdrozenie) return Response.redirect(new URL(`/f/${s.token}?ok=auto`, req.url), 303);
  if (uwagi) {
    await run(env.DB, "INSERT INTO zmiany (strona_id, rodzaj, dane, ocena, status, utworzono) VALUES (?, 'zmiana', ?, ?, 'czeka', ?)", s.id, JSON.stringify({ uwagi }), JSON.stringify({ auto: false, powody: ['prośba opisowa klienta'] }), Date.now());
    await push(env, `Prośba klienta: ${stare.nazwa}`, uwagi.slice(0, 200), { tagi: ['speech_balloon'] });
  }
  let status = 'czeka';
  if (Object.keys(dane).length || wdrozenie) {
    const r = await przyjmijZgloszenie(env, s, wdrozenie ? 'wdrozenie' : 'zmiana', dane);
    status = r.status;
  }
  return Response.redirect(new URL(`/f/${s.token}?ok=${status === 'auto' && !uwagi ? 'auto' : 'czeka'}`, req.url), 303);
}

async function zapiszZdjecie(req, env, s, url) {
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
  const typ = req.headers.get('Content-Type') ?? '';
  if (!/^image\/(webp|jpeg|png)$/.test(typ)) return json({ blad: 'Nieobsługiwany format' }, 415);
  const buf = await req.arrayBuffer();
  if (buf.byteLength > MAKS_BAJTOW_ZDJECIA) return json({ blad: 'Zdjęcie za duże' }, 413);
  const glowa = new Uint8Array(buf.slice(0, 12));
  const webp = glowa[0] === 0x52 && glowa[1] === 0x49 && glowa[8] === 0x57 && glowa[9] === 0x45;
  const jpg = glowa[0] === 0xff && glowa[1] === 0xd8;
  const png = glowa[0] === 0x89 && glowa[1] === 0x50;
  if (!webp && !jpg && !png) return json({ blad: 'To nie jest zdjęcie' }, 415);
  const slug = JSON.parse(s.dane).slug ?? s.slug;
  const licz = await env.IMG.list({ prefix: `img:${slug}-` });
  if (licz.keys.length >= 40) return json({ blad: 'Limit zdjęć dla tej strony' }, 429);
  const id = `${slug}-${losowyToken(6)}`;
  const w = Math.min(4000, Number(url.searchParams.get('w')) || 1600), h = Math.min(4000, Number(url.searchParams.get('h')) || 1200);
  await env.IMG.put(`img:${id}`, buf, { metadata: { typ, w, h } });
  return json({ id });
}
