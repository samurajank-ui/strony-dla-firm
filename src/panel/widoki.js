// Ekrany panelu. Każda akcja POST kończy się przekierowaniem z komunikatem (?ok=… / ?blad=…).
import { html, raw } from '../lib/html.js';
import { all, first, run, ustawienia, zapiszUstawienie, DOMYSLNE_USTAWIENIA, licznik, dziennik } from '../lib/db.js';
import { strona, przycisk, wynikKlasa } from './ui.js';
import { odpHtml, przekieruj } from './index.js';
import { adresy } from '../adresy.js';
import { STATUSY, prosbaOZgode, followUp, poZgodzie, scenariuszOsobiscie, linkiWysylki, zmienStatus, oznaczFollowup, usunFirme, sprawdzZgode } from '../bots/asystent.js';
import { zaplanujSkan, krokZwiadowcy } from '../bots/zwiadowca/index.js';
import { rundaStraznika } from '../bots/straznik.js';
import { rundaKsiegowego, oznaczZaplacone, stanLimitu, ewidencjaCSV, wystawNaleznosc } from '../bots/ksiegowy.js';
import { porzadki } from '../bots/porzadki.js';
import { zatwierdzZmiane, odrzucZmiane } from '../bots/redaktor.js';
import { renderStrona } from '../templates/render.js';
import { renderRachunek } from './rachunek.js';
import { losowyToken } from '../lib/auth.js';
import { zl, naGrosze } from '../lib/kwota.js';
import { dzis, dodajDni, dataPL, ileTemu, roznicaDni } from '../lib/czas.js';
import { BRANZE } from '../copy/branze.js';
import { POMOC } from './pomoc.js';

class BladUzytkownika extends Error {
  constructor(m, powrot) { super(m); this.uzytkownika = true; this.powrot = powrot; }
}

const flash = (url) => (url.searchParams.get('ok') ? { tekst: url.searchParams.get('ok') } : url.searchParams.get('blad') ? { tekst: url.searchParams.get('blad'), zle: true } : null);
const ok = (gdzie, tekst) => przekieruj(`${gdzie}?ok=${encodeURIComponent(tekst)}`);
const WWW = { brak: 'brak strony', social: 'tylko social', rezerwacje: 'tylko rezerwacje', nie_dziala: 'strona nie działa', bez_https: 'bez HTTPS' };
const TAG_STATUSU = { nowy: '', zapytany: 'uw', zgoda: 'ok', demo_wyslane: 'ok', klient: 'ok', odmowa: 'zle' };

export async function trasy(req, env, url, p) {
  const A = adresy(env, url.origin);
  const post = req.method === 'POST';
  const form = post ? Object.fromEntries(await req.formData()) : {};
  let m;

  if (p === '/panel') return pulpit(env, url, A);
  if (p === '/panel/firmy') return listaFirm(env, url);
  if ((m = p.match(/^\/panel\/firma\/(\d+)$/))) return firma(env, url, A, Number(m[1]));
  if ((m = p.match(/^\/panel\/firma\/(\d+)\/(\w+)$/)) && post) return akcjaFirmy(env, A, Number(m[1]), m[2], form);
  if (p === '/panel/klienci') return listaKlientow(env, url, A);
  if ((m = p.match(/^\/panel\/klient\/(\d+)$/))) return klient(env, url, A, Number(m[1]));
  if ((m = p.match(/^\/panel\/klient\/(\d+)\/(\w+)$/)) && post) return akcjaKlienta(env, Number(m[1]), m[2], form);
  if (p === '/panel/platnosci') return platnosci(env, url);
  if ((m = p.match(/^\/panel\/platnosc\/(\d+)\/(\w+)$/)) && post) return akcjaPlatnosci(env, Number(m[1]), m[2], form);
  if ((m = p.match(/^\/panel\/rachunek\/(\d+)$/))) return rachunek(env, Number(m[1]));
  if ((m = p.match(/^\/panel\/ewidencja\/(\d{4})\.csv$/))) return new Response(await ewidencjaCSV(env, m[1]), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="ewidencja-${m[1]}.csv"`, 'Cache-Control': 'no-store' } });
  if (p === '/panel/zmiany') return listaZmian(env, url);
  if ((m = p.match(/^\/panel\/zmiana\/(\d+)\/podglad$/))) return podgladZmiany(env, Number(m[1]));
  if ((m = p.match(/^\/panel\/zmiana\/(\d+)\/(\w+)$/)) && post) return akcjaZmiany(env, Number(m[1]), m[2]);
  if ((m = p.match(/^\/panel\/podglad\/(\d+)$/))) return podgladStrony(env, A, Number(m[1]));
  if (p === '/panel/strony') return monitoring(env, url, A);
  if (p === '/panel/boty') return boty(env, url);
  if ((m = p.match(/^\/panel\/boty\/(\w+)$/)) && post) return uruchomBota(env, m[1]);
  if (p === '/panel/dziennik') return dziennikWidok(env);
  if (p === '/panel/ustawienia') return post ? zapiszUstawienia(env, form) : ustawieniaWidok(env, url);
  if (p === '/panel/wiecej') return wiecej(env, url);
  if (p === '/panel/pomoc') return odpHtml(strona({ tytul: 'Instrukcja', aktywna: 'wiecej', wstecz: '/panel/wiecej', tresc: raw(POMOC) }));
  return null;
}

// ---------------- Pulpit ----------------
async function pulpit(env, url, A) {
  const teraz = Date.now();
  const n = async (sql, ...a) => (await first(env.DB, sql, ...a)).n;
  const fu = await n('SELECT COUNT(*) n FROM firmy WHERE followup_na IS NOT NULL AND followup_na <= ?', teraz);
  const nowe = await n("SELECT COUNT(*) n FROM firmy WHERE status = 'nowy'");
  const zmiany = await n("SELECT COUNT(*) n FROM zmiany WHERE status = 'czeka'");
  const zaleg = await n('SELECT COUNT(*) n FROM platnosci WHERE zaplacono IS NULL AND termin < ?', dzis());
  const awarie = await n('SELECT COUNT(*) n FROM monitoring WHERE ok = 0');
  const klienci = await n('SELECT COUNT(*) n FROM klienci WHERE aktywny = 1');
  const ust = await ustawienia(env);
  const lim = await stanLimitu(env, ust);
  const log = await all(env.DB, 'SELECT * FROM dziennik ORDER BY id DESC LIMIT 6');
  const brakUst = !ust.imie || !ust.konto;
  const kafel = (href, liczba, opis, alarm) => html`<a class="kafel ${alarm && liczba ? 'alarm' : ''}" href="${href}"><b>${liczba}</b><span>${opis}</span></a>`;
  return odpHtml(strona({
    tytul: 'Pulpit', aktywna: 'pulpit', flash: flash(url),
    tresc: html`${brakUst ? html`<div class="flash zle">Uzupełnij swoje dane w <a href="/panel/ustawienia">Ustawieniach</a> (imię, numer konta). Bez nich wiadomości i rachunki będą niepełne.</div>` : ''}
<div class="kafle">${kafel('/panel/firmy?s=followup', fu, 'follow-up na dziś', true)}${kafel('/panel/firmy?s=nowy', nowe, 'nowe firmy')}${kafel('/panel/zmiany', zmiany, 'zmiany do zatwierdzenia', true)}${kafel('/panel/platnosci', zaleg, 'płatności po terminie', true)}${kafel('/panel/strony', awarie, 'awarie stron', true)}${kafel('/panel/klienci', klienci, 'aktywni klienci')}</div>
<div class="k"><h2>Limit kwartału ${lim.nr}/${lim.rok}</h2><div class="bar ${lim.procent >= 90 ? 'zle' : lim.procent >= 70 ? 'uw' : ''}"><i style="width:${Math.min(100, lim.procent)}%"></i></div><p class="pom">${zl(lim.przychod)} z ${zl(lim.limit)} (${lim.procent}%). Działalność nierejestrowana: limit przychodu należnego w kwartale.</p></div>
<div class="k"><h2>Ostatnio</h2>${log.length ? html`<ul class="lista">${log.map((l) => html`<li style="padding:10px 0"><span class="tag ${l.waznosc === 'blad' ? 'zle' : l.waznosc === 'uwaga' ? 'uw' : ''}">${l.zrodlo}</span> ${l.tresc}<br><small class="pom">${ileTemu(l.czas)}</small></li>`)}</ul>` : html`<p class="puste">Jeszcze nic się nie wydarzyło.</p>`}<a class="btn d" href="/panel/dziennik">Cały dziennik</a></div>`,
  }));
}

// ---------------- Firmy ----------------
async function listaFirm(env, url) {
  const s = url.searchParams.get('s') ?? 'nowy';
  const teraz = Date.now();
  const licz = Object.fromEntries((await all(env.DB, 'SELECT status, COUNT(*) n FROM firmy GROUP BY status')).map((r) => [r.status, r.n]));
  const fuN = (await first(env.DB, 'SELECT COUNT(*) n FROM firmy WHERE followup_na IS NOT NULL AND followup_na <= ?', teraz)).n;
  const firmy = s === 'followup'
    ? await all(env.DB, 'SELECT * FROM firmy WHERE followup_na IS NOT NULL AND followup_na <= ? ORDER BY followup_na', teraz)
    : await all(env.DB, 'SELECT * FROM firmy WHERE status = ? ORDER BY wynik DESC, id DESC LIMIT 200', s);
  const zakladki = [['followup', `Follow-up (${fuN})`], ...['nowy', 'zapytany', 'zgoda', 'demo_wyslane', 'klient'].map((k) => [k, `${STATUSY[k]} (${licz[k] ?? 0})`])];
  return odpHtml(strona({
    tytul: 'Firmy', aktywna: 'firmy', flash: flash(url),
    tresc: html`<nav class="tabs">${zakladki.map(([k, t]) => html`<a href="/panel/firmy?s=${k}" class="${k === s ? 'on' : ''}">${t}</a>`)}</nav>
<div class="k">${firmy.length ? html`<ul class="lista">${firmy.map((f) => html`<li><a class="w" href="/panel/firma/${f.id}"><span class="wyn ${wynikKlasa(f.wynik)}">${f.wynik}</span><span class="g"><b>${f.nazwa}</b><small>${f.dzielnica ?? 'Kraków'} · ${BRANZE[f.branza]?.etykieta ?? f.branza}${f.opinie ? ` · ${f.opinie} opinii` : ''}</small><br><span class="tag">${WWW[f.www_status] ?? f.www_status}</span>${f.followup_na && f.followup_na <= teraz ? html` <span class="tag uw">follow-up</span>` : ''}</span></a></li>`)}</ul>` : html`<p class="puste">${s === 'nowy' ? 'Brak nowych firm. Zwiadowca szuka w każdy poniedziałek albo uruchom go w „Więcej → Boty”.' : 'Pusto.'}</p>`}</div>`,
  }));
}

async function firma(env, url, A, id) {
  const f = await first(env.DB, 'SELECT * FROM firmy WHERE id = ?', id);
  if (!f) return przekieruj('/panel/firmy?blad=' + encodeURIComponent('Tej firmy już nie ma (usunięta).'));
  const ust = await ustawienia(env);
  const demo = await first(env.DB, "SELECT * FROM strony WHERE firma_id = ? AND typ = 'demo'", id);
  const powody = JSON.parse(f.powody ?? '[]');
  const kanal = url.searchParams.get('k') ?? (f.social_url ? 'messenger' : 'osobiscie');
  const gratisDostepne = (await first(env.DB, 'SELECT COUNT(*) n FROM klienci WHERE gratis_wdrozenie = 1')).n < 3;
  const gratis = url.searchParams.get('gratis') === '1';

  const wiadomosc = (tytul, w, idW, linki = {}, akcja) => html`<div class="k"><h2>${tytul}</h2>${w.temat ? html`<p class="pom">Temat: <b>${w.temat}</b></p>` : ''}<div class="wiad" id="${idW}">${w.tresc}</div><button class="btn d" type="button" data-kopiuj="${idW}">Kopiuj tekst</button>${Object.entries(linki).map(([k, h]) => html`<a class="btn n" href="${h}" target="_blank" rel="noopener">${{ messenger: 'Otwórz Messengera', instagram: 'Otwórz Instagram', email: 'Otwórz e-mail z tekstem', sms: 'Otwórz SMS z tekstem' }[k]}</a>`)}${akcja ?? ''}</div>`;

  let asystent = '';
  if (f.status === 'nowy') {
    const kanaly = [['messenger', 'Messenger'], ['instagram', 'Instagram'], ['email', 'E-mail'], ['sms', 'SMS'], ['osobiscie', 'Osobiście']];
    const w = kanal === 'osobiscie' ? scenariuszOsobiscie(f, ust) : prosbaOZgode(f, ust, { kanal, bazaUrl: A.baza });
    const kontrola = kanal === 'osobiscie' ? { ok: true } : sprawdzZgode(w.tresc);
    const wszystkie = linkiWysylki(f, w);
    const linki = kanal === 'osobiscie' ? {} : Object.fromEntries(Object.entries(wszystkie).filter(([k]) => k === kanal));
    asystent = html`<nav class="tabs">${kanaly.map(([k, t]) => html`<a href="?k=${k}" class="${k === kanal ? 'on' : ''}">${t}</a>`)}</nav>
${!kontrola.ok ? html`<div class="flash zle">Strażnik prawny zablokował tekst: ${kontrola.bledy.join(', ')}</div>` : ''}
${kanal === 'email' && !f.email ? html`<div class="flash zle">Google nie podaje e-maili. Wpisz adres z wizytówki lub profilu firmy w sekcji „Dane kontaktowe” poniżej.</div>` : ''}
${kanal === 'messenger' && !wszystkie.messenger && f.social_url ? html`<p class="pom">Nie rozpoznano profilu Messengera. Otwórz profil: <a href="${f.social_url}" target="_blank" rel="noopener">${f.social_url}</a></p>` : ''}
${wiadomosc(kanal === 'osobiscie' ? 'Scenariusz rozmowy' : 'Prośba o zgodę (bez oferty)', w, 'w1', linki, kanal === 'osobiscie'
    ? html`${przycisk(`/panel/firma/${id}/status`, 'Zgodzili się – pokazałem demo', { klasa: 'z', pola: { status: 'zgoda', kanal: 'osobiscie' } })}${przycisk(`/panel/firma/${id}/status`, 'Zapytałem, odpowiedzą później', { klasa: 'd', pola: { status: 'zapytany', kanal: 'osobiscie' } })}`
    : przycisk(`/panel/firma/${id}/status`, 'Wysłałem – oznacz „zapytany”', { klasa: 'z', pola: { status: 'zapytany', kanal } }))}`;
  } else if (f.status === 'zapytany') {
    const naCzasie = f.followup_na && f.followup_na <= Date.now();
    asystent = html`${naCzasie ? wiadomosc('Follow-up (jedyny)', followUp(f, ust, { dataZapytania: dzis(new Date(f.status_od)) }), 'w2', Object.fromEntries(Object.entries(linkiWysylki(f, followUp(f, ust))).filter(([k]) => k === f.kanal)), przycisk(`/panel/firma/${id}/followup`, 'Wysłałem follow-up', { klasa: 'z' })) : html`<div class="k"><p>${f.followupy ? 'Follow-up wysłany. Czekamy na odpowiedź. Bez odpowiedzi dane znikną same po 30 dniach.' : `Follow-up zaplanowany na ${f.followup_na ? dataPL(dzis(new Date(f.followup_na))) : '-'}.`}</p></div>`}
<div class="k"><h2>Odpowiedź firmy</h2><div class="rzad">${przycisk(`/panel/firma/${id}/status`, 'Zgoda', { klasa: 'z', pola: { status: 'zgoda' } })}${przycisk(`/panel/firma/${id}/status`, 'Odmowa', { klasa: 'r', pola: { status: 'odmowa' }, potwierdz: 'Odmowa usuwa dane firmy i blokuje ponowny kontakt. Kontynuować?' })}</div></div>`;
  } else if (f.status === 'zgoda' || f.status === 'demo_wyslane') {
    const w = poZgodzie(f, ust, { demoUrl: A.demo(f.slug), gratis });
    asystent = html`${f.status === 'zgoda' ? html`${gratisDostepne ? html`<nav class="tabs"><a href="?gratis=0" class="${!gratis ? 'on' : ''}">Pełna cena</a><a href="?gratis=1" class="${gratis ? 'on' : ''}">Gratis za opinię</a></nav>` : ''}${wiadomosc('Wiadomość z demo i ceną', w, 'w3', Object.fromEntries(Object.entries(linkiWysylki(f, w)).filter(([k]) => k === (f.kanal ?? 'messenger'))), przycisk(`/panel/firma/${id}/status`, 'Wysłałem demo', { klasa: 'z', pola: { status: 'demo_wyslane' } }))}` : html`<div class="k"><p>Demo wysłane ${ileTemu(f.status_od)}. ${f.followup_na ? `Przypomnę ${dataPL(dzis(new Date(f.followup_na)))}.` : ''}</p></div>`}
<details class="k" ${f.status === 'demo_wyslane' ? 'open' : ''}><summary>Zostaje klientem</summary>
<form method="post" action="/panel/firma/${id}/klient"><label>Nazwa firmy (na rachunek)</label><input name="nazwa" value="${f.nazwa}" required><label>NIP (jeśli ma)</label><input name="nip" inputmode="numeric"><label>Adres firmy</label><input name="adres"><label>E-mail do rachunków</label><input name="email" type="email" value="${f.email ?? ''}"><label>Osoba kontaktowa</label><input name="osoba"><label>Dzień płatności abonamentu</label><input name="dzien" type="number" min="1" max="28" value="10"><label><input type="checkbox" name="gratis" value="1" style="width:auto;min-height:0" ${gratis ? 'checked' : ''}> Wdrożenie gratis (za opinię i portfolio)</label><button class="btn z">Zapisz klienta i utwórz formularz wdrożenia</button></form></details>
<div class="k">${przycisk(`/panel/firma/${id}/status`, 'Odmowa', { klasa: 'r', pola: { status: 'odmowa' }, potwierdz: 'Odmowa usuwa dane firmy i demo. Kontynuować?' })}</div>`;
  } else if (f.status === 'klient') {
    const k = await first(env.DB, 'SELECT id FROM klienci WHERE firma_id = ?', id);
    asystent = html`<div class="k"><a class="btn" href="/panel/klient/${k?.id}">Przejdź do klienta</a></div>`;
  }

  return odpHtml(strona({
    tytul: f.nazwa, aktywna: 'firmy', wstecz: `/panel/firmy?s=${f.status}`, flash: flash(url),
    tresc: html`<div class="k"><div style="display:flex;gap:12px;align-items:center"><span class="wyn ${wynikKlasa(f.wynik)}">${f.wynik}</span><div><h3>${f.nazwa}</h3><span class="tag ${TAG_STATUSU[f.status]}">${STATUSY[f.status]}</span> <span class="tag">${WWW[f.www_status] ?? ''}</span></div></div>
<details style="margin-top:10px"><summary>Dlaczego ten wynik?</summary><ul>${powody.map((p) => html`<li>${p}</li>`)}</ul></details>
<dl class="dane" style="margin-top:10px"><dt>Dzielnica</dt><dd>${f.dzielnica ?? '-'}</dd>${f.adres ? html`<dt>Adres</dt><dd>${f.adres}</dd>` : ''}${f.telefon ? html`<dt>Telefon</dt><dd>${f.telefon}</dd>` : ''}${f.ocena ? html`<dt>Google</dt><dd>${f.ocena} ★ · ${f.opinie} opinii</dd>` : ''}${f.www ? html`<dt>Link</dt><dd><a href="${f.www}" target="_blank" rel="noopener">${f.www}</a></dd>` : ''}</dl>
${f.maps_url ? html`<a class="btn d" href="${f.maps_url}" target="_blank" rel="noopener">Wizytówka w Mapach Google</a>` : ''}${demo ? html`<a class="btn d" href="${A.demo(demo.slug)}" target="_blank" rel="noopener">Podgląd demo</a><p class="pom">Demo wygasa ${dataPL(dzis(new Date(demo.wygasa)))}.</p>` : ''}</div>
${asystent}
<details class="k"><summary>Dane kontaktowe i notatka</summary><form method="post" action="/panel/firma/${id}/dane"><label>E-mail firmy (jeśli podali publicznie lub w odpowiedzi)</label><input name="email" type="email" value="${f.email ?? ''}"><label>Profil Facebook/Instagram</label><input name="social_url" value="${f.social_url ?? ''}"><label>Notatka</label><textarea name="notatka">${f.notatka ?? ''}</textarea><button class="btn d">Zapisz</button></form></details>
<div class="k">${przycisk(`/panel/firma/${id}/usun`, 'Usuń dane firmy (prośba RODO)', { klasa: 'r', potwierdz: 'Usunąć wszystkie dane tej firmy i zablokować kontakt?' })}</div>`,
  }));
}

async function akcjaFirmy(env, A, id, akcja, f) {
  const powrot = `/panel/firma/${id}`;
  try {
    if (akcja === 'status') {
      const wynik = await zmienStatus(env, id, f.status, { kanal: f.kanal || null });
      if (!wynik) return ok('/panel/firmy', 'Odmowa zapisana. Dane firmy usunięte.');
      return ok(powrot, `Status: ${STATUSY[f.status]}`);
    }
    if (akcja === 'followup') { await oznaczFollowup(env, id); return ok(powrot, 'Follow-up zapisany. Więcej przypomnień nie będzie.'); }
    if (akcja === 'dane') {
      await run(env.DB, 'UPDATE firmy SET email = ?, social_url = ?, notatka = ?, zmieniono = ? WHERE id = ?', f.email?.trim() || null, f.social_url?.trim() || null, f.notatka?.trim() || null, Date.now(), id);
      return ok(powrot, 'Zapisano.');
    }
    if (akcja === 'usun') {
      const firma = await first(env.DB, 'SELECT * FROM firmy WHERE id = ?', id);
      if (firma) await usunFirme(env, firma, 'na prośbę');
      return ok('/panel/firmy', 'Dane firmy usunięte.');
    }
    if (akcja === 'klient') return await nowyKlient(env, id, f);
  } catch (e) {
    throw new BladUzytkownika(e.message, powrot);
  }
  return null;
}

async function nowyKlient(env, firmaId, f) {
  const firma = await first(env.DB, 'SELECT * FROM firmy WHERE id = ?', firmaId);
  if (!firma) throw new Error('Nie ma firmy');
  if (!['zgoda', 'demo_wyslane'].includes(firma.status)) throw new Error('Klientem może zostać firma po zgodzie.');
  const ust = await ustawienia(env);
  const teraz = Date.now();
  const gratis = f.gratis === '1';
  const r = await run(env.DB,
    'INSERT INTO klienci (firma_id, nazwa, nip, adres, email, osoba, wdrozenie_gr, abonament_gr, gratis_wdrozenie, dzien_platnosci, start, utworzono) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    firmaId, f.nazwa.trim(), f.nip?.replace(/[^\d]/g, '') || null, f.adres?.trim() || null, f.email?.trim() || null, f.osoba?.trim() || null,
    gratis ? 0 : Number(ust.cena_wdrozenia_gr), Number(ust.cena_abonamentu_gr), gratis ? 1 : 0, Math.min(28, Math.max(1, Number(f.dzien) || 10)), dzis(), teraz);
  const kid = r.meta.last_row_id;
  const token = losowyToken();
  const demo = await first(env.DB, "SELECT * FROM strony WHERE firma_id = ? AND typ = 'demo'", firmaId);
  if (demo) {
    await run(env.DB, "UPDATE strony SET typ = 'klient', klient_id = ?, token = ?, wygasa = NULL, opublikowana = 0, zmieniono = ? WHERE id = ?", kid, token, teraz, demo.id);
  } else {
    const dane = { branza: firma.branza, nazwa: firma.nazwa, miasto: 'Kraków', dzielnica: firma.dzielnica, slug: firma.slug };
    await run(env.DB, "INSERT INTO strony (slug, firma_id, klient_id, typ, dane, token, utworzono, zmieniono) VALUES (?, ?, ?, 'klient', ?, ?, ?, ?)", firma.slug, firmaId, kid, JSON.stringify(dane), token, teraz, teraz);
  }
  await run(env.DB, "UPDATE firmy SET status = 'klient', followup_na = NULL, status_od = ?, zmieniono = ? WHERE id = ?", teraz, teraz, firmaId);
  if (!gratis) {
    await wystawNaleznosc(env, { klientId: kid, tytul: 'Przygotowanie i wdrożenie strony internetowej', kwotaGr: Number(ust.cena_wdrozenia_gr), termin: dodajDni(dzis(), 7) });
  }
  await dziennik(env, 'Panel', `Nowy klient: ${f.nazwa}${gratis ? ' (wdrożenie gratis)' : ''}.`);
  return ok(`/panel/klient/${kid}`, 'Klient zapisany. Wyślij mu link do formularza wdrożenia.');
}

// ---------------- Klienci ----------------
async function listaKlientow(env, url, A) {
  const kl = await all(env.DB, `SELECT k.*, s.id sid, s.slug, s.domena, s.opublikowana, m.ok mon,
    (SELECT COUNT(*) FROM platnosci p WHERE p.klient_id = k.id AND p.zaplacono IS NULL AND p.termin < ?) zaleg
    FROM klienci k LEFT JOIN strony s ON s.klient_id = k.id LEFT JOIN monitoring m ON m.strona_id = s.id ORDER BY k.aktywny DESC, k.nazwa`, dzis());
  return odpHtml(strona({
    tytul: 'Klienci', aktywna: 'klienci', flash: flash(url),
    tresc: html`<div class="k">${kl.length ? html`<ul class="lista">${kl.map((k) => html`<li><a class="w" href="/panel/klient/${k.id}"><span class="g"><b>${k.nazwa}</b><small>${k.domena ?? k.slug ?? ''}</small><br>${!k.aktywny ? html`<span class="tag">nieaktywny</span>` : k.opublikowana ? html`<span class="tag ok">strona online</span>` : html`<span class="tag uw">czeka na wdrożenie</span>`} ${k.mon === 0 ? html`<span class="tag zle">awaria</span>` : ''} ${k.zaleg ? html`<span class="tag zle">zaległość</span>` : ''}</span></a></li>`)}</ul>` : html`<p class="puste">Jeszcze brak klientów. Klient powstaje z firmy ze statusem „Zgoda”.</p>`}</div>`,
  }));
}

async function klient(env, url, A, id) {
  const k = await first(env.DB, 'SELECT * FROM klienci WHERE id = ?', id);
  if (!k) return null;
  const s = await first(env.DB, 'SELECT * FROM strony WHERE klient_id = ?', id);
  const pl = await all(env.DB, 'SELECT * FROM platnosci WHERE klient_id = ? ORDER BY id DESC', id);
  const mon = s ? await first(env.DB, 'SELECT * FROM monitoring WHERE strona_id = ?', s.id) : null;
  const ust = await ustawienia(env);
  const linkF = s?.token ? A.formularz(s.token) : null;
  const wiadF = linkF ? `Dzień dobry, przesyłam link do krótkiego formularza. Można w nim dodać logo, zdjęcia, usługi z cenami i godziny. Formularz działa też na telefonie, a link służy później do zgłaszania zmian na stronie:\n${linkF}\n\n${ust.imie}` : '';
  return odpHtml(strona({
    tytul: k.nazwa, aktywna: 'klienci', wstecz: '/panel/klienci', flash: flash(url),
    tresc: html`${s ? html`<div class="k"><h2>Strona</h2>${s.opublikowana ? html`<span class="tag ok">online</span>` : html`<span class="tag uw">czeka na wdrożenie: klient wypełnia formularz, potem zatwierdzasz w „Zmiany”</span>`}${mon ? html` <span class="tag ${mon.ok === 1 ? 'ok' : 'zle'}">${mon.ok === 1 ? `działa · ${mon.ms} ms` : mon.blad}</span>` : ''}
<a class="btn d" href="/panel/podglad/${s.id}" target="_blank">Podgląd strony</a>${s.opublikowana ? html`<a class="btn d" href="${A.strona(s)}" target="_blank" rel="noopener">Otwórz ${A.strona(s).replace('https://', '')}</a>` : ''}</div>
${linkF ? html`<div class="k"><h2>Formularz dla klienta</h2><div class="wiad" id="wf">${wiadF}</div><button class="btn d" type="button" data-kopiuj="wf">Kopiuj wiadomość z linkiem</button>${k.email ? html`<a class="btn n" href="mailto:${k.email}?subject=${encodeURIComponent('Formularz strony ' + k.nazwa)}&body=${encodeURIComponent(wiadF)}">Otwórz e-mail</a>` : ''}${przycisk(`/panel/klient/${id}/nowytoken`, 'Wygeneruj nowy link (stary przestanie działać)', { klasa: 'd', potwierdz: 'Stary link przestanie działać. Kontynuować?' })}</div>` : ''}
<details class="k"><summary>Własna domena</summary><form method="post" action="/panel/klient/${id}/domena"><label>Domena (np. salonanna.pl)</label><input name="domena" value="${s.domena ?? ''}" placeholder="bez https://"><p class="pom">Najpierw dodaj domenę w Cloudflare (instrukcja: „Domena klienta”). Pusta = adres w naszej domenie.</p><button class="btn d">Zapisz domenę</button></form></details>` : ''}
<div class="k"><h2>Płatności</h2>${pl.length ? html`<ul class="lista">${pl.map((p) => html`<li style="padding:10px 0"><b>${p.numer}</b> · ${zl(p.kwota_gr)}<br><small>${p.tytul} · termin ${dataPL(p.termin)}</small><br>${p.zaplacono ? html`<span class="tag ok">zapłacono ${dataPL(p.zaplacono)}</span>` : html`<span class="tag ${p.termin < dzis() ? 'zle' : 'uw'}">do zapłaty</span>`} <a href="/panel/rachunek/${p.id}">rachunek</a></li>`)}</ul>` : html`<p class="puste">Brak płatności.${k.gratis_wdrozenie ? ' Wdrożenie gratis, abonament od kolejnego miesiąca.' : ''}</p>`}</div>
<details class="k"><summary>Dane klienta</summary><form method="post" action="/panel/klient/${id}/dane"><label>Nazwa</label><input name="nazwa" value="${k.nazwa}" required><label>NIP</label><input name="nip" value="${k.nip ?? ''}"><label>Adres</label><input name="adres" value="${k.adres ?? ''}"><label>E-mail</label><input name="email" type="email" value="${k.email ?? ''}"><label>Osoba</label><input name="osoba" value="${k.osoba ?? ''}"><label>Abonament (zł)</label><input name="abonament" value="${(k.abonament_gr / 100).toFixed(2)}" inputmode="decimal"><label>Dzień płatności</label><input name="dzien" type="number" min="1" max="28" value="${k.dzien_platnosci}"><button class="btn d">Zapisz</button></form></details>
<div class="k">${k.aktywny ? przycisk(`/panel/klient/${id}/koniec`, 'Zakończ współpracę (strona offline, koniec rachunków)', { klasa: 'r', potwierdz: 'Strona zostanie wyłączona i nie będzie nowych rachunków. Kontynuować?' }) : przycisk(`/panel/klient/${id}/wznow`, 'Wznów współpracę', { klasa: 'd' })}</div>`,
  }));
}

async function akcjaKlienta(env, id, akcja, f) {
  const powrot = `/panel/klient/${id}`;
  if (akcja === 'dane') {
    const ab = naGrosze(f.abonament);
    if (ab == null) throw new BladUzytkownika('Niepoprawna kwota abonamentu.', powrot);
    await run(env.DB, 'UPDATE klienci SET nazwa = ?, nip = ?, adres = ?, email = ?, osoba = ?, abonament_gr = ?, dzien_platnosci = ? WHERE id = ?',
      f.nazwa.trim(), f.nip?.replace(/[^\d]/g, '') || null, f.adres?.trim() || null, f.email?.trim() || null, f.osoba?.trim() || null, ab, Math.min(28, Math.max(1, Number(f.dzien) || 10)), id);
    return ok(powrot, 'Zapisano.');
  }
  if (akcja === 'nowytoken') { await run(env.DB, 'UPDATE strony SET token = ? WHERE klient_id = ?', losowyToken(), id); return ok(powrot, 'Nowy link gotowy.'); }
  if (akcja === 'domena') {
    const d = String(f.domena ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
    if (d && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) throw new BladUzytkownika('To nie wygląda na domenę.', powrot);
    try { await run(env.DB, 'UPDATE strony SET domena = ? WHERE klient_id = ?', d || null, id); } catch { throw new BladUzytkownika('Ta domena jest już przypisana.', powrot); }
    return ok(powrot, d ? `Domena ${d} zapisana.` : 'Domena usunięta.');
  }
  if (akcja === 'koniec' || akcja === 'wznow') {
    const a = akcja === 'wznow' ? 1 : 0;
    await env.DB.batch([
      env.DB.prepare('UPDATE klienci SET aktywny = ? WHERE id = ?').bind(a, id),
      env.DB.prepare('UPDATE strony SET opublikowana = ? WHERE klient_id = ?').bind(a, id),
    ]);
    await dziennik(env, 'Panel', a ? 'Wznowiono współpracę z klientem.' : 'Zakończono współpracę z klientem.');
    return ok(powrot, a ? 'Wznowiono.' : 'Zakończono współpracę.');
  }
  return null;
}

// ---------------- Płatności ----------------
async function platnosci(env, url) {
  const ust = await ustawienia(env);
  const lim = await stanLimitu(env, ust);
  const otwarte = await all(env.DB, 'SELECT p.*, k.nazwa, k.email FROM platnosci p JOIN klienci k ON k.id = p.klient_id WHERE p.zaplacono IS NULL ORDER BY p.termin');
  const zaplacone = await all(env.DB, 'SELECT p.*, k.nazwa FROM platnosci p JOIN klienci k ON k.id = p.klient_id WHERE p.zaplacono IS NOT NULL ORDER BY p.zaplacono DESC LIMIT 20');
  const d = dzis();
  const przyp = (p) => `Dzień dobry, uprzejmie przypominam o płatności ${p.numer} (${p.tytul}) na kwotę ${zl(p.kwota_gr)}, termin ${dataPL(p.termin)}.\nNumer konta: ${ust.konto}\nTytuł: ${p.numer}\n\nPozdrawiam\n${ust.imie}`;
  return odpHtml(strona({
    tytul: 'Płatności', aktywna: 'platnosci', flash: flash(url),
    tresc: html`<div class="k"><h2>Limit kwartału ${lim.nr}/${lim.rok}</h2><div class="bar ${lim.procent >= 90 ? 'zle' : lim.procent >= 70 ? 'uw' : ''}"><i style="width:${Math.min(100, lim.procent)}%"></i></div><p class="pom">${zl(lim.przychod)} z ${zl(lim.limit)}. Zostało ${zl(Math.max(0, lim.zostalo))}.</p></div>
<div class="k"><h2>Do zapłaty</h2>${otwarte.length ? html`<ul class="lista">${otwarte.map((p) => html`<li style="padding:12px 0"><b>${p.nazwa}</b> · ${zl(p.kwota_gr)}<br><small>${p.numer} · ${p.tytul}</small><br><span class="tag ${p.termin < d ? 'zle' : 'uw'}">${p.termin < d ? `${roznicaDni(p.termin, d)} dni po terminie` : `termin ${dataPL(p.termin)}`}</span> <small>przypomnienia: ${p.przypomnienia}</small>
<div class="rzad" style="margin-top:8px">${przycisk(`/panel/platnosc/${p.id}/zaplacono`, 'Zapłacone ✓', { klasa: 'z' })}<a class="btn d" href="/panel/rachunek/${p.id}">Rachunek</a></div>${p.email ? html`<a class="btn d" href="mailto:${p.email}?subject=${encodeURIComponent('Przypomnienie o płatności ' + p.numer)}&body=${encodeURIComponent(przyp(p))}">Przypomnij e-mailem (ręcznie)</a>` : ''}</li>`)}</ul>` : html`<p class="puste">Wszystko zapłacone.</p>`}</div>
<div class="k"><h2>Ostatnie wpłaty</h2>${zaplacone.length ? html`<table class="t">${zaplacone.map((p) => html`<tr><td>${dataPL(p.zaplacono)}</td><td>${p.nazwa}</td><td style="text-align:right">${zl(p.kwota_gr)}</td><td><a href="/panel/rachunek/${p.id}">PDF</a></td></tr>`)}</table>` : html`<p class="puste">Brak.</p>`}</div>
<div class="k"><h2>Ewidencja sprzedaży</h2><p class="pom">Plik CSV otworzysz w Arkuszach Google lub Excelu.</p><a class="btn d" href="/panel/ewidencja/${d.slice(0, 4)}.csv">Pobierz ewidencję ${d.slice(0, 4)}</a></div>`,
  }));
}

async function akcjaPlatnosci(env, id, akcja, f) {
  if (akcja === 'zaplacono') { await oznaczZaplacone(env, id, f.data || dzis()); return ok('/panel/platnosci', 'Wpłata zapisana.'); }
  return null;
}

async function rachunek(env, id) {
  const p = await first(env.DB, 'SELECT * FROM platnosci WHERE id = ?', id);
  if (!p) return null;
  const k = await first(env.DB, 'SELECT * FROM klienci WHERE id = ?', p.klient_id);
  return odpHtml(renderRachunek(p, k, await ustawienia(env)));
}

// ---------------- Zmiany (Redaktor) ----------------
const POLA = { nazwa: 'Nazwa', telefon: 'Telefon', email: 'E-mail', rezerwacja: 'Link do rezerwacji', social: 'Social media', adres: 'Adres', dzielnica: 'Dzielnica', nip: 'NIP', opis: 'Opis', uslugi: 'Usługi i ceny', wyrozniki: 'Wyróżniki', godziny: 'Godziny', zdjecia: 'Zdjęcia', logo: 'Logo', uwagi: 'Prośba klienta' };

async function listaZmian(env, url) {
  const z = await all(env.DB, "SELECT z.*, s.dane sdane FROM zmiany z JOIN strony s ON s.id = z.strona_id WHERE z.status = 'czeka' ORDER BY z.id");
  const ost = await all(env.DB, "SELECT z.*, s.dane sdane FROM zmiany z JOIN strony s ON s.id = z.strona_id WHERE z.status != 'czeka' ORDER BY z.id DESC LIMIT 10");
  return odpHtml(strona({
    tytul: 'Zmiany', aktywna: 'wiecej', wstecz: '/panel/wiecej', flash: flash(url),
    tresc: html`${z.length ? z.map((x) => {
      const o = JSON.parse(x.ocena ?? '{}');
      const d = JSON.parse(x.dane);
      return html`<div class="k"><h3>${JSON.parse(x.sdane).nazwa}</h3><span class="tag uw">${x.rodzaj === 'wdrozenie' ? 'pierwsze wdrożenie' : 'zmiana'}</span> <small class="pom">${ileTemu(x.utworzono)}</small>
<p class="pom">Powód sprawdzenia: ${(o.powody ?? []).join('; ')}</p><p>Zmienione: ${Object.keys(d).map((k) => POLA[k] ?? k).join(', ')}</p>${d.uwagi ? html`<div class="wiad">${d.uwagi}</div><p class="pom">To prośba opisowa. Wprowadź ją ręcznie (lub z pomocą Claude), a potem oznacz jako zrobioną.</p>` : ''}
${o.sugestiaOpisu ? html`<details><summary>Poprawiona wersja opisu (AI: tylko literówki)</summary><div class="wiad">${o.sugestiaOpisu}</div></details>` : ''}
<a class="btn d" href="/panel/zmiana/${x.id}/podglad" target="_blank">Podgląd po zmianie</a>
<div class="rzad" style="margin-top:8px">${przycisk(`/panel/zmiana/${x.id}/zatwierdz`, x.rodzaj === 'wdrozenie' ? 'Publikuj' : 'Zatwierdź', { klasa: 'z' })}${przycisk(`/panel/zmiana/${x.id}/odrzuc`, 'Odrzuć', { klasa: 'r', potwierdz: 'Odrzucić tę zmianę?' })}</div>${o.sugestiaOpisu ? przycisk(`/panel/zmiana/${x.id}/zatwierdzai`, 'Zatwierdź z poprawionym opisem', { klasa: 'd' }) : ''}</div>`;
    }) : html`<div class="k puste">Nic nie czeka na zatwierdzenie.</div>`}
${ost.length ? html`<div class="k"><h2>Ostatnie</h2><ul class="lista">${ost.map((x) => html`<li style="padding:8px 0">${JSON.parse(x.sdane).nazwa} · <span class="tag ${x.status === 'odrzucona' ? 'zle' : 'ok'}">${{ auto: 'automatycznie', zatwierdzona: 'zatwierdzona', odrzucona: 'odrzucona' }[x.status]}</span> <small class="pom">${ileTemu(x.utworzono)}</small></li>`)}</ul></div>` : ''}`,
  }));
}

async function podgladZmiany(env, id) {
  const z = await first(env.DB, 'SELECT * FROM zmiany WHERE id = ?', id);
  if (!z) return null;
  const s = await first(env.DB, 'SELECT * FROM strony WHERE id = ?', z.strona_id);
  const dane = { ...JSON.parse(s.dane), ...JSON.parse(z.dane) };
  return odpHtml(String(renderStrona(dane, { base: `/s/${s.slug}` })), 200, { 'Content-Security-Policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:" });
}

async function podgladStrony(env, A, id) {
  const s = await first(env.DB, 'SELECT * FROM strony WHERE id = ?', id);
  if (!s) return null;
  return odpHtml(String(renderStrona(JSON.parse(s.dane), { base: `/s/${s.slug}`, demo: s.typ === 'demo' })), 200, { 'Content-Security-Policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:" });
}

async function akcjaZmiany(env, id, akcja) {
  try {
    if (akcja === 'zatwierdz') await zatwierdzZmiane(env, id);
    else if (akcja === 'zatwierdzai') await zatwierdzZmiane(env, id, { uzyjSugestii: true });
    else if (akcja === 'odrzuc') await odrzucZmiane(env, id);
    else return null;
  } catch (e) {
    throw new BladUzytkownika(e.message, '/panel/zmiany');
  }
  return ok('/panel/zmiany', akcja === 'odrzuc' ? 'Odrzucono.' : 'Zmiana opublikowana.');
}

// ---------------- Monitoring, boty, dziennik ----------------
async function monitoring(env, url, A) {
  const m = await all(env.DB, 'SELECT m.*, s.dane FROM monitoring m LEFT JOIN strony s ON s.id = m.strona_id ORDER BY m.ok, m.host');
  return odpHtml(strona({
    tytul: 'Strony klientów', aktywna: 'wiecej', wstecz: '/panel/wiecej', flash: flash(url),
    tresc: html`<div class="k">${m.length ? html`<ul class="lista">${m.map((x) => html`<li style="padding:10px 0"><b>${x.host}</b><br><span class="tag ${x.ok === 1 ? 'ok' : x.ok === 0 ? 'zle' : 'uw'}">${x.ok === 1 ? 'działa' : x.ok === 0 ? 'AWARIA' : 'sprawdzam ponownie'}</span> <small>${x.ms} ms · ${Math.round((x.bajty ?? 0) / 1024)} KB · ${ileTemu(x.sprawdzono)}</small>${x.blad ? html`<br><small>${x.blad}</small>` : ''}${x.domena_wygasa ? html`<br><small>domena ważna do ${dataPL(x.domena_wygasa)}</small>` : ''}</li>`)}</ul>` : html`<p class="puste">Strażnik zacznie sprawdzać strony, gdy pierwsza strona klienta będzie online (i ustawiona będzie domena).</p>`}</div>${przycisk('/panel/boty/straznik', 'Sprawdź teraz', { klasa: 'd' })}`,
  }));
}

async function boty(env, url) {
  const kolejka = (await first(env.DB, "SELECT COUNT(*) n FROM kolejka WHERE bot IN ('zwiadowca','kontrola')")).n;
  const d = dzis();
  const pd = await licznik(env, `places:${d}`), pm = await licznik(env, `places:${d.slice(0, 7)}`);
  const ust = await ustawienia(env);
  const sekrety = [['GOOGLE_PLACES_KEY', 'Zwiadowca (Google)'], ['NTFY_TOPIC', 'Powiadomienia push'], ['RESEND_KEY', 'E-maile do klientów'], ['GOOGLE_MAPS_EMBED_KEY', 'Mapa na stronach']];
  const bot = (nazwa, opis, akcja, przyciskT) => html`<div class="k"><h3>${nazwa}</h3><p class="pom">${opis}</p>${akcja ? przycisk(`/panel/boty/${akcja}`, przyciskT, { klasa: 'd' }) : ''}</div>`;
  return odpHtml(strona({
    tytul: 'Boty', aktywna: 'wiecej', wstecz: '/panel/wiecej', flash: flash(url),
    tresc: html`<div class="k"><h2>Konfiguracja</h2><table class="t">${sekrety.map(([k, o]) => html`<tr><td>${o}</td><td>${env[k] ? html`<span class="tag ok">ustawione</span>` : html`<span class="tag zle">brak ${k}</span>`}</td></tr>`)}<tr><td>Korekta tekstów AI</td><td>${env.AI ? html`<span class="tag ok">włączona</span>` : html`<span class="tag">wyłączona</span>`}</td></tr></table></div>
${bot('Zwiadowca', `Szuka firm (${ust.branze}) we wszystkich dzielnicach Krakowa w każdy poniedziałek. W kolejce: ${kolejka} zadań. Zapytania do Google: dziś ${pd}/${ust.limit_places_dzien}, w miesiącu ${pm}/${ust.limit_places_miesiac}.`, kolejka ? 'zwiadowcakrok' : 'zwiadowca', kolejka ? 'Przyspiesz (wykonaj krok teraz)' : 'Uruchom skan teraz')}
${bot('Projektant', 'Tworzy demo automatycznie dla każdej nowej firmy i sprawdza jego jakość (waga, SEO, noindex).')}
${bot('Asystent', 'Przygotowuje wiadomości i follow-upy. Nigdy niczego nie wysyła sam.')}
${bot('Redaktor', 'Przyjmuje formularze klientów: drobne zmiany publikuje sam, większe kieruje do „Zmiany”.')}
${bot('Strażnik', 'Co 10 minut sprawdza strony klientów, raz w tygodniu domeny.', 'straznik', 'Sprawdź strony teraz')}
${bot('Księgowy', 'Codziennie rano: rachunki za abonament, przypomnienia e-mail, pilnowanie limitu.', 'ksiegowy', 'Uruchom teraz')}
${bot('Porządki', 'Codziennie: usuwa dane firm bez odpowiedzi po 30 dniach, dane z Google po 30 dniach, wygasłe dema.', 'porzadki', 'Uruchom teraz')}`,
  }));
}

async function uruchomBota(env, b) {
  let tekst;
  if (b === 'zwiadowca') { const r = await zaplanujSkan(env); tekst = r.zaplanowano ? `Zaplanowano ${r.zaplanowano} wyszukiwań. Wyniki pojawią się w ciągu ok. godziny.` : r.powod; }
  else if (b === 'zwiadowcakrok') { const r = await krokZwiadowcy(env); tekst = `Krok: ${r.szukania} wyszukiwań, ${r.kontrole} kontroli stron, nowe firmy: ${r.nowe}. Zostało: ${r.zostalo}.`; }
  else if (b === 'straznik') { const r = await rundaStraznika(env); tekst = `Sprawdzono stron: ${r.length}. Działa: ${r.filter((x) => x.ok).length}.`; }
  else if (b === 'ksiegowy') { const r = await rundaKsiegowego(env); tekst = `Rachunki: ${r.wystawione}, przypomnienia: ${r.przypomnienia}.`; }
  else if (b === 'porzadki') { const r = await porzadki(env); tekst = `Usunięto firm: ${r.usunieteFirmy}, wygasłe dema: ${r.wygasleDema}.`; }
  else return null;
  await dziennik(env, 'Panel', `Ręczne uruchomienie: ${b}. ${tekst}`);
  return ok(b === 'straznik' ? '/panel/strony' : '/panel/boty', tekst);
}

async function dziennikWidok(env) {
  const log = await all(env.DB, 'SELECT * FROM dziennik ORDER BY id DESC LIMIT 150');
  return odpHtml(strona({
    tytul: 'Dziennik', aktywna: 'wiecej', wstecz: '/panel/wiecej',
    tresc: html`<div class="k"><ul class="lista">${log.map((l) => html`<li style="padding:8px 0"><span class="tag ${l.waznosc === 'blad' ? 'zle' : l.waznosc === 'uwaga' ? 'uw' : ''}">${l.zrodlo}</span> ${l.tresc}<br><small class="pom">${new Date(l.czas).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw' })}</small></li>`)}</ul></div>`,
  }));
}

async function wiecej(env, url) {
  const zm = (await first(env.DB, "SELECT COUNT(*) n FROM zmiany WHERE status = 'czeka'")).n;
  const linki = [['/panel/zmiany', `Zmiany do zatwierdzenia${zm ? ` (${zm})` : ''}`], ['/panel/strony', 'Strony klientów: monitoring'], ['/panel/boty', 'Boty i konfiguracja'], ['/panel/dziennik', 'Dziennik zdarzeń'], ['/panel/ustawienia', 'Ustawienia'], ['/panel/pomoc', 'Instrukcja obsługi']];
  return odpHtml(strona({
    tytul: 'Więcej', aktywna: 'wiecej', flash: flash(url),
    tresc: html`<div class="k"><ul class="lista">${linki.map(([h, t]) => html`<li><a class="w" href="${h}"><span class="g"><b>${t}</b></span>›</a></li>`)}</ul></div>${przycisk('/panel/wyloguj', 'Wyloguj', { klasa: 'd' })}`,
  }));
}

// ---------------- Ustawienia ----------------
const OPISY_UST = {
  imie: ['Twoje imię i nazwisko', 'Podpis w wiadomościach, sprzedawca na rachunku.'],
  plec: ['Forma w wiadomościach', 'm = „trafiłem”, k = „trafiłam”.'],
  adres_sprzedawcy: ['Twój adres (na rachunek)', ''],
  email_kontakt: ['Twój e-mail kontaktowy', 'W klauzuli informacyjnej i jako adres odpowiedzi.'],
  telefon_kontakt: ['Twój telefon (opcjonalnie)', 'Tylko w wiadomościach do klientów po zgodzie.'],
  konto: ['Numer konta bankowego', 'Do przelewów od klientów.'],
  marka: ['Nazwa Twojej usługi', 'Widoczna w stopce stron klientów.'],
  branze: ['Branże Zwiadowcy', 'Po przecinku: fryzjer, kosmetyczka, mechanik, gabinet, gastronomia.'],
  min_opinie: ['Minimalna liczba opinii', ''],
  min_ocena: ['Minimalna ocena', ''],
  wynik_min: ['Minimalny wynik firmy (0–100)', 'Firmy poniżej nie trafiają na listę.'],
  limit_places_dzien: ['Limit zapytań Google dziennie', 'Ochrona przed opłatami.'],
  limit_places_miesiac: ['Limit zapytań Google miesięcznie', 'Darmowy próg Google to ok. 1000 (sprawdź w konsoli Google).'],
  cena_wdrozenia_gr: ['Cena wdrożenia (w groszach)', '39900 = 399 zł'],
  cena_abonamentu_gr: ['Cena abonamentu (w groszach)', '4900 = 49 zł'],
  zwiadowca_dzien: ['Dzień skanu Zwiadowcy', '1 = poniedziałek … 7 = niedziela, 0 = wyłączony.'],
};

async function ustawieniaWidok(env, url) {
  const u = await ustawienia(env);
  const rok = new Date().getFullYear();
  return odpHtml(strona({
    tytul: 'Ustawienia', aktywna: 'wiecej', wstecz: '/panel/wiecej', flash: flash(url),
    tresc: html`<form class="k" method="post">${Object.entries(OPISY_UST).map(([k, [l, p]]) => html`<label for="${k}">${l}</label><input id="${k}" name="${k}" value="${u[k] ?? ''}">${p ? html`<p class="pom">${p}</p>` : ''}`)}
<label for="lim">Limit kwartalny działalności nierejestrowanej ${rok} (grosze, puste = domyślny)</label><input id="lim" name="limit_kwartal_${rok}_gr" value="${u[`limit_kwartal_${rok}_gr`] ?? ''}"><p class="pom">225% minimalnego wynagrodzenia. Sprawdź kwotę na nowy rok.</p>
<button class="btn">Zapisz ustawienia</button></form>`,
  }));
}

async function zapiszUstawienia(env, f) {
  for (const [k, v] of Object.entries(f)) {
    if (k in DOMYSLNE_USTAWIENIA || /^limit_kwartal_\d{4}_gr$/.test(k)) await zapiszUstawienie(env, k, String(v).trim());
  }
  return ok('/panel/ustawienia', 'Zapisano ustawienia.');
}
