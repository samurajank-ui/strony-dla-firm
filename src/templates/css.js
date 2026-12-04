import { WARIANTY } from '../copy/branze.js';

export function zmienneWariantu(nazwa) {
  const w = WARIANTY[nazwa] ?? WARIANTY.len;
  return `--tlo:${w.tlo};--tlo2:${w.tlo2};--tx:${w.tekst};--tx2:${w.tekst2};--ak:${w.akcent};--nak:${w.naAkcent};--ln:${w.linia}`;
}

// Jeden arkusz dla wszystkich szablonów (~6 KB). Mobile-first, duże cele dotyku (min. 48 px),
// bez zewnętrznych zasobów poza własnym fontem.
export const CSS = `
@font-face{font-family:"IS";src:url(/fonts/instrument-serif-latin-400-normal.woff2) format("woff2");font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215}
@font-face{font-family:"IS";src:url(/fonts/instrument-serif-latin-ext-400-normal.woff2) format("woff2");font-display:swap;unicode-range:U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth;scroll-padding-top:72px}
body{margin:0;background:var(--tlo);color:var(--tx);font:17px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;padding-bottom:84px}
img{max-width:100%;height:auto;display:block}
a{color:inherit}
:focus-visible{outline:3px solid var(--ak);outline-offset:3px}
.w{max-width:1080px;margin:0 auto;padding:0 20px}
.d{font-family:"IS",Georgia,"Times New Roman",serif;font-weight:400;letter-spacing:-.01em;line-height:1.02}
.sz-warsztat .d{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-weight:800;letter-spacing:-.03em;text-transform:uppercase;line-height:.95}
.demo{background:var(--tx);color:var(--tlo);font-size:14px;line-height:1.4;padding:10px 20px;text-align:center}
.demo b{color:var(--tlo)}
.top{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--tlo) 92%,transparent);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border-bottom:1px solid var(--ln)}
.top .w{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:60px}
.logo{font-size:22px;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.logo img{max-height:40px;width:auto}
.top nav{display:none;gap:24px;font-size:15px}
.top nav a{text-decoration:none;color:var(--tx2)}
.top nav a:hover{color:var(--tx)}
.pill{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--tx);font-size:15px;font-weight:600;text-decoration:none;white-space:nowrap}
.hero{padding:44px 0 36px;border-bottom:1px solid var(--ln)}
.eyebrow{margin:0 0 18px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--tx2)}
.hero h1{margin:0;font-size:clamp(52px,14vw,128px)}
.lead{max-width:34ch;margin:22px 0 0;font-size:19px;color:var(--tx2)}
.status{display:inline-flex;align-items:center;gap:10px;margin:22px 0 0;font-size:15px;font-weight:600}
.status::before{content:"";width:9px;height:9px;border-radius:50%;background:var(--tx2)}
.status.on::before{background:#1f9d55;box-shadow:0 0 0 4px color-mix(in srgb,#1f9d55 22%,transparent)}
.cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:28px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:54px;padding:0 24px;border-radius:14px;font-weight:650;font-size:17px;text-decoration:none;border:1.5px solid var(--tx);cursor:pointer;font-family:inherit;color:var(--tx);background:transparent}
.btn.p{background:var(--ak);border-color:var(--ak);color:var(--nak)}
.btn svg,.pill svg,.dock svg{width:20px;height:20px;flex:none}
.sz-warsztat .tel-big{display:block;margin-top:18px;font-size:clamp(34px,10vw,64px);font-weight:800;letter-spacing:-.02em;text-decoration:none;color:var(--ak)}
section.s{padding:56px 0;border-bottom:1px solid var(--ln)}
.sh{display:flex;align-items:baseline;gap:14px;margin:0 0 28px}
.sh .n{font-size:13px;color:var(--tx2);font-variant-numeric:tabular-nums}
.sh h2{margin:0;font-size:clamp(40px,9vw,64px)}
.kat{margin:0 0 30px}
.kat h3{margin:0 0 6px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--tx2);font-weight:600}
.cennik{list-style:none;margin:0;padding:0}
.cennik li{display:grid;grid-template-columns:1fr auto;gap:2px 16px;padding:14px 0;border-bottom:1px dashed var(--ln)}
.cennik .nz{font-weight:550}
.cennik .op{grid-column:1/-1;font-size:15px;color:var(--tx2)}
.cennik .cz{font-size:14px;color:var(--tx2)}
.cennik .c{font-variant-numeric:tabular-nums;font-weight:650;text-align:right;white-space:nowrap}
.nota{margin:8px 0 0;font-size:15px;color:var(--tx2);max-width:60ch}
.przyk{display:inline-block;margin:0 0 18px;padding:4px 10px;border-radius:6px;background:var(--tlo2);font-size:13px;color:var(--tx2)}
.opis{font-size:19px;max-width:60ch}
.opis p{margin:0 0 16px}
.wyr{list-style:none;padding:0;margin:24px 0 0;display:grid;gap:12px}
.wyr li{padding:16px 18px;border-radius:14px;background:var(--tlo2)}
.puste{padding:22px;border:1.5px dashed var(--ln);border-radius:16px;color:var(--tx2);max-width:60ch}
.gal{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
.gal img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:10px;background:var(--tlo2)}
.godz{width:100%;max-width:520px;border-collapse:collapse;font-variant-numeric:tabular-nums}
.godz th,.godz td{padding:13px 0;border-bottom:1px solid var(--ln);text-align:left;font-weight:400}
.godz td{text-align:right}
.godz tr.dzis th,.godz tr.dzis td{font-weight:700}
.godz tr.dzis th::after{content:" · dziś";font-weight:400;color:var(--ak)}
.adres{font-size:21px;margin:0 0 20px;font-style:normal}
.mapa{margin-top:22px;border-radius:16px;overflow:hidden;background:var(--tlo2);aspect-ratio:4/3;display:grid;place-items:center;text-align:center;padding:20px}
.mapa iframe{width:100%;height:100%;border:0}
.mapa p{margin:0 0 14px;color:var(--tx2);font-size:15px}
.zgl{display:grid;gap:14px;max-width:560px}
.zgl label{display:grid;gap:6px;font-size:15px;font-weight:600}
.zgl input,.zgl textarea{font:inherit;padding:14px;border-radius:12px;border:1.5px solid var(--ln);background:var(--tlo);color:var(--tx);min-height:52px}
.zgl textarea{min-height:120px}
.info{padding:20px;border-radius:16px;background:var(--tlo2);max-width:60ch}
.info h3{margin:0 0 8px;font-size:17px}
.info ul{margin:0;padding-left:20px}
footer{padding:36px 0 40px;font-size:14px;color:var(--tx2)}
footer .w{display:grid;gap:10px}
footer a{color:var(--tx2)}
.dock{position:fixed;left:0;right:0;bottom:0;z-index:6;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:color-mix(in srgb,var(--tlo) 94%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-top:1px solid var(--ln)}
.dock a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:56px;border-radius:12px;font-size:13px;font-weight:650;text-decoration:none;color:var(--tx)}
.dock a.p{background:var(--ak);color:var(--nak)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.doc{padding:40px 0 60px;max-width:70ch}
.doc h1{font-size:44px;margin:0 0 20px}
.doc h2{font-size:20px;margin:28px 0 8px;font-family:inherit;font-weight:700}
@media (min-width:760px){
 body{padding-bottom:0}
 .dock{display:none}
 .top nav{display:flex}
 .hero{padding:88px 0 72px}
 .lead{font-size:22px}
 section.s{padding:88px 0}
 .uk{display:grid;grid-template-columns:1fr 1fr;gap:0 64px}
 .gal{grid-template-columns:repeat(3,1fr);gap:12px}
 .dzial{display:grid;grid-template-columns:280px 1fr;gap:48px}
 .dzial .sh{flex-direction:column;gap:6px}
}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;
