// Test całego procesu w przeglądarce (Playwright): panel → klient → formularz → strona.
// Uruchom: npx wrangler dev --local (z danymi z scripts/dane-testowe.sql), potem: node scripts/e2e.cjs
const { chromium } = require('playwright');
const S = 'dist/e2e-';
require('fs').mkdirSync('dist', { recursive: true });
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('response', r => { if (r.status() >= 500) errs.push(r.status() + ' ' + r.url()); });
  p.on('dialog', d => d.accept());
  const B = process.env.BAZA || 'http://localhost:8787';
  const shot = async n => p.screenshot({ path: S + n + '.png', fullPage: true });
  await p.goto(B + '/panel');
  await p.fill('input[name=haslo]', 'zle-haslo'); await p.click('button');
  console.log('złe hasło:', await p.textContent('.flash'));
  await p.fill('input[name=haslo]', 'testowe-haslo-123'); await p.click('button');
  await p.waitForURL(B + '/panel'); await shot('p1-pulpit');
  await p.goto(B + '/panel/firmy?s=nowy'); await shot('p2-firmy');
  await p.click('text=Salon Fryzjerski Anna'); await shot('p3-firma');
  console.log('messenger link:', await p.getAttribute('a:has-text("Otwórz Messengera")', 'href'));
  await p.click('button:has-text("Wysłałem")'); console.log(await p.textContent('.flash'));
  await p.click('button:has-text("Zgoda")'); console.log(await p.textContent('.flash')); await shot('p4-zgoda');
  await p.click('button:has-text("Wysłałem demo")'); console.log(await p.textContent('.flash'));
  const F = 'form[action$="/klient"] ';
  await p.fill(F + 'input[name=email]', 'salon@example.com'); await p.fill(F + 'input[name=adres]', 'ul. Testowa 1, Kraków');
  await p.click('button:has-text("Zapisz klienta")'); console.log(await p.textContent('.flash')); await shot('p5-klient');
  const wiad = await p.textContent('#wf'); const link = wiad.match(/http\S+\/f\/\S+/)[0];
  console.log('link formularza:', link);
  // Klient wypełnia formularz (inna przeglądarka)
  const k = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  k.on('pageerror', e => errs.push('klient: ' + e.message));
  await k.goto(link);
  await k.fill('input[name=telefon]', '512 000 111');
  await k.fill('input[name=ulica]', 'ul. Testowa 1'); await k.fill('input[name=kod]', '30-001');
  await k.fill('textarea[name=uslugi]', 'Strzyżenie:\nDamskie | 60 min | od 120 zł\nMęskie - 65\n\nKoloryzacja:\nJednolita | 2 h | od 210 zł');
  await k.fill('textarea[name=opis]', 'Salon działa od 2012 roku. Pracujemy we trzy i najbardziej lubimy koloryzację.');
  await k.fill('input[name=wyr1]', 'Soboty od 8:00');
  await k.setInputFiles('#u-zdjecia', { name: 'a.png', mimeType: 'image/png', buffer: require('fs').readFileSync('test/zdjecie-testowe.png') });
  await k.waitForFunction(() => document.getElementById('zdjecia').value.length > 0, null, { timeout: 15000 });
  await k.check('input[type=checkbox][required]');
  await k.screenshot({ path: S + 'k1-formularz.png', fullPage: true });
  await k.click('button.btn'); await k.waitForLoadState(); console.log('PO WYSLANIU:', k.url(), (await k.textContent('body')).slice(0,300)); console.log('klient:', await k.textContent('.ok'));
  // Ty zatwierdzasz
  await p.goto(B + '/panel/zmiany'); await shot('p6-zmiany');
  await p.click('button:has-text("Publikuj")'); console.log(await p.textContent('.flash'));
  await p.goto(B + '/panel/klienci'); await p.click('text=Salon Fryzjerski Anna');
  const adres = await p.getAttribute('a:has-text("Otwórz")', 'href'); console.log('strona klienta:', adres);
  const s = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  s.on('pageerror', e => errs.push('strona: ' + e.message)); s.on('console', m => m.type() === 'error' && errs.push('strona: ' + m.text()));
  await s.goto(adres); await s.waitForTimeout(400); await s.screenshot({ path: S + 's1-strona.png', fullPage: true });
  console.log('strona OK:', await s.textContent('h1'), '| zdjęć:', await s.locator('.gal img').count());
  // Klient robi drobną zmianę → automatycznie
  await k.goto(link); await k.fill('input[name=telefon]', '512 000 999'); await k.check('input[type=checkbox][required]'); await k.click('button.btn');
  console.log('drobna zmiana:', await k.textContent('.ok'));
  await s.reload(); console.log('nowy tel na stronie:', (await s.content()).includes('512 000 999'));
  await p.goto(B + '/panel/platnosci'); await shot('p7-platnosci');
  await p.click('a:has-text("Rachunek")'); await shot('p8-rachunek'); await p.goBack();
  await p.click('button:has-text("Zapłacone")'); console.log(await p.textContent('.flash'));
  for (const u of ['/panel/boty', '/panel/ustawienia', '/panel/wiecej', '/panel/pomoc', '/panel/dziennik', '/panel/strony', '/panel']) { await p.goto(B + u); }
  await shot('p9-pulpit-po');
  await p.goto(B + '/panel/boty'); await shot('p10-boty');
  const csv = await p.request.get(B + '/panel/ewidencja/2026.csv'); console.log('CSV:', (await csv.text()).split('\n').slice(0, 3).join(' / '));
  // Demo drugiej firmy
  const d = await (await b.newContext()).newPage(); const r = await d.goto(B + '/d/studio-wlosow-kasia'); console.log('demo:', r.status(), r.headers()['x-robots-tag']);
  // Bezpieczeństwo: panel bez logowania, POST z obcego Origin
  const anon = await (await b.newContext()).newPage(); await anon.goto(B + '/panel/firmy'); console.log('anon →', anon.url());
  const obcy = await p.request.post(B + '/panel/firma/2/status', { headers: { Origin: 'https://zly.pl' }, form: { status: 'zgoda' } }); console.log('obcy origin:', obcy.status());
  console.log('BŁĘDY:', errs);
  await b.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
