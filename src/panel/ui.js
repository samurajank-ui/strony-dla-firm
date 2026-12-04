// Wspólny wygląd panelu: układ, style, komponenty. Mobile-first, obsługa kciukiem.
import { html, raw } from '../lib/html.js';

export const CSS_PANEL = `
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;background:#f4f4f2;color:#1b1b1a;padding-bottom:calc(76px + env(safe-area-inset-bottom))}
a{color:#1d4ed8}
header.h{position:sticky;top:0;z-index:5;background:#1b1b1a;color:#fff;padding:14px 16px calc(14px);display:flex;align-items:center;gap:12px}
header.h h1{font-size:18px;margin:0;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
header.h a{color:#fff;text-decoration:none;font-size:22px;line-height:1}
main{max-width:720px;margin:0 auto;padding:14px}
.k{background:#fff;border-radius:16px;padding:16px;margin:0 0 12px;box-shadow:0 1px 0 #e4e4e0}
.k h2{font-size:15px;margin:0 0 10px;text-transform:uppercase;letter-spacing:.06em;color:#6b6b66}
.k h3{margin:0 0 6px;font-size:18px}
.lista{list-style:none;margin:0;padding:0}
.lista>li{border-top:1px solid #eee}.lista>li:first-child{border-top:0}
.lista a.w{display:flex;gap:12px;align-items:center;padding:13px 2px;text-decoration:none;color:inherit;min-height:56px}
.lista .g{flex:1;min-width:0}.lista .g b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lista .g small{color:#6b6b66}
.wyn{flex:none;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;font-weight:800;background:#eef2ff;color:#1d4ed8}
.wyn.w2{background:#ecfdf3;color:#15803d}.wyn.w0{background:#f4f4f2;color:#6b6b66}
.tag{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700;background:#f1f1ee;color:#44443f;white-space:nowrap}
.tag.ok{background:#dcfce7;color:#166534}.tag.zle{background:#fee2e2;color:#991b1b}.tag.uw{background:#fef3c7;color:#92400e}
.kafle{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 12px}
.kafel{background:#fff;border-radius:16px;padding:14px;text-decoration:none;color:inherit;box-shadow:0 1px 0 #e4e4e0;min-height:84px}
.kafel b{display:block;font-size:28px;line-height:1.1}.kafel span{font-size:14px;color:#6b6b66}
.kafel.alarm{background:#fee2e2}.kafel.alarm b{color:#991b1b}
.btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;padding:0 16px;border-radius:14px;border:0;background:#1b1b1a;color:#fff;font:inherit;font-weight:700;text-decoration:none;cursor:pointer;margin:8px 0 0}
.btn.d{background:#fff;color:#1b1b1a;border:1.5px solid #1b1b1a}
.btn.n{background:#1d4ed8}.btn.z{background:#15803d}.btn.r{background:#fff;color:#b91c1c;border:1.5px solid #fca5a5}
.rzad{display:grid;grid-template-columns:1fr 1fr;gap:8px}.rzad .btn{margin:0}
.wiad{white-space:pre-wrap;background:#f7f7f5;border:1px solid #e7e7e3;border-radius:12px;padding:12px;font-size:15px;margin:0 0 8px;max-height:260px;overflow:auto}
label{display:block;font-size:14px;font-weight:650;margin:12px 0 4px}
input,select,textarea{width:100%;font:inherit;padding:12px;border-radius:12px;border:1.5px solid #d6d6d0;background:#fff;min-height:48px}
textarea{min-height:110px}
.pom{font-size:13px;color:#6b6b66;margin:4px 0 0}
.bar{height:10px;border-radius:99px;background:#eee;overflow:hidden}.bar i{display:block;height:100%;background:#15803d}
.bar.uw i{background:#d97706}.bar.zle i{background:#b91c1c}
.flash{padding:12px 14px;border-radius:12px;background:#dcfce7;color:#166534;margin:0 0 12px;font-weight:600}
.flash.zle{background:#fee2e2;color:#991b1b}
.tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 12px;padding-bottom:4px}
.tabs a{flex:none;padding:9px 14px;border-radius:999px;background:#fff;color:#1b1b1a;text-decoration:none;font-size:14px;font-weight:650;box-shadow:0 1px 0 #e4e4e0}
.tabs a.on{background:#1b1b1a;color:#fff}
nav.dol{position:fixed;left:0;right:0;bottom:0;z-index:6;display:grid;grid-template-columns:repeat(5,1fr);background:#fff;border-top:1px solid #e4e4e0;padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
nav.dol a{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;font-weight:650;color:#6b6b66;text-decoration:none;padding:6px 0;min-height:52px;justify-content:center}
nav.dol a.on{color:#1b1b1a}nav.dol svg{width:24px;height:24px}
dl.dane{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:0;font-size:15px}dl.dane dt{color:#6b6b66}dl.dane dd{margin:0;word-break:break-word}
.puste{color:#6b6b66;text-align:center;padding:20px 0}
details summary{cursor:pointer;font-weight:700;padding:6px 0}
table.t{width:100%;border-collapse:collapse;font-size:14px}table.t td,table.t th{padding:8px 4px;border-bottom:1px solid #eee;text-align:left}
`;

const IK = {
  pulpit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  firmy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  klienci: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20v-1a6 6 0 0 1 12 0v1"/><circle cx="10" cy="8" r="4"/><path d="M17 11a3 3 0 0 0 0-6M20 20v-1a5 5 0 0 0-3-4.6"/></svg>',
  platnosci: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/></svg>',
  wiecej: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>',
};

export function strona({ tytul, aktywna, wstecz, tresc, flash, bezNawigacji = false }) {
  const nav = [['/panel', 'pulpit', 'Pulpit'], ['/panel/firmy', 'firmy', 'Firmy'], ['/panel/klienci', 'klienci', 'Klienci'], ['/panel/platnosci', 'platnosci', 'Płatności'], ['/panel/wiecej', 'wiecej', 'Więcej']];
  return '<!doctype html>' + html`<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#1b1b1a"><link rel="manifest" href="/panel/manifest.webmanifest"><link rel="icon" href="/panel/ikona.svg"><link rel="apple-touch-icon" href="/panel/ikona.svg"><title>${tytul} · Panel</title><style>${raw(CSS_PANEL)}</style></head><body>
<header class="h">${wstecz ? html`<a href="${wstecz}" aria-label="Wstecz">←</a>` : ''}<h1>${tytul}</h1></header>
<main>${flash ? html`<div class="flash ${flash.zle ? 'zle' : ''}">${flash.tekst}</div>` : ''}${tresc}</main>
${bezNawigacji ? '' : html`<nav class="dol">${nav.map(([h, k, t]) => html`<a href="${h}" class="${aktywna === k ? 'on' : ''}">${raw(IK[k])}${t}</a>`)}</nav>`}
<script>${raw(`if("serviceWorker"in navigator)navigator.serviceWorker.register("/panel/sw.js",{scope:"/panel"}).catch(()=>{});
document.addEventListener("click",e=>{const b=e.target.closest("[data-kopiuj]");if(!b)return;const t=document.getElementById(b.dataset.kopiuj).innerText;navigator.clipboard.writeText(t).then(()=>{const o=b.textContent;b.textContent="Skopiowano ✓";setTimeout(()=>b.textContent=o,1500)})});
document.addEventListener("submit",e=>{const f=e.target;if(f.dataset.potwierdz&&!confirm(f.dataset.potwierdz))e.preventDefault()});`)}</script></body></html>`;
}

export function przycisk(akcja, tekst, { klasa = '', pola = {}, potwierdz } = {}) {
  return html`<form method="post" action="${akcja}" ${potwierdz ? html`data-potwierdz="${potwierdz}"` : ''}>${Object.entries(pola).map(([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`)}<button class="btn ${klasa}">${tekst}</button></form>`;
}

export function wynikKlasa(w) {
  return w >= 70 ? 'w2' : w >= 50 ? '' : 'w0';
}

export const MANIFEST = JSON.stringify({
  name: 'Panel – Strony dla firm', short_name: 'Panel', start_url: '/panel', scope: '/panel', display: 'standalone',
  background_color: '#f4f4f2', theme_color: '#1b1b1a', lang: 'pl',
  icons: [{ src: '/panel/ikona.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
});

export const IKONA = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#1b1b1a"/><path d="M136 176h240M136 256h240M136 336h150" stroke="#f4f4f2" stroke-width="36" stroke-linecap="round"/><circle cx="372" cy="336" r="26" fill="#22c55e"/></svg>';

// Service worker: tylko pokazuje stronę „brak internetu”, niczego nie buforuje z danymi.
export const SW = `const O="<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><body style='font:18px system-ui;padding:40px;text-align:center'><h1>Brak internetu</h1><p>Panel działa tylko online. Spróbuj za chwilę.</p>";
self.addEventListener("install",()=>self.skipWaiting());self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{if(e.request.mode==="navigate")e.respondWith(fetch(e.request).catch(()=>new Response(O,{headers:{"Content-Type":"text/html;charset=utf-8"}})))});`;
