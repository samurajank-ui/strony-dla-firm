// Mały skrypt strony (< 2 KB). Działa bez niego też – to tylko ulepszenia:
// status „otwarte/zamknięte” liczony na telefonie klienta, wyróżnienie dzisiejszego dnia,
// mapa ładowana dopiero po kliknięciu (zero cookies Google przed zgodą) i formularz usterki → SMS.
export const JS = `(()=>{
const D=["pn","wt","sr","cz","pt","so","nd"],B={pn:"poniedziałek",wt:"wtorek",sr:"środę",cz:"czwartek",pt:"piątek",so:"sobotę",nd:"niedzielę"};
const el=document.getElementById("h");
if(el){const g=JSON.parse(el.textContent);
const p=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Warsaw",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
const v=t=>p.find(x=>x.type===t).value,d=D[["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].indexOf(v("weekday"))],t=v("hour")+":"+v("minute");
let s=null,on=false;for(const[a,b]of g[d]||[]){if(t>=a&&t<b){s="Otwarte do "+b;on=true;break}if(t<a){s="Dziś otwieramy o "+a;break}}
if(!s){const i=D.indexOf(d);for(let k=1;k<=7;k++){const x=D[(i+k)%7],q=g[x]||[];if(q.length){s="Zamknięte · otwieramy "+(k===1?"jutro":(x==="wt"?"we ":"w ")+B[x])+" o "+q[0][0];break}}}
document.querySelectorAll("[data-status]").forEach(n=>{n.textContent=s||"Zamknięte";n.classList.toggle("on",on);n.hidden=false});
document.querySelectorAll("tr[data-dni]").forEach(r=>{if(r.dataset.dni.split(",").includes(d))r.classList.add("dzis")});}
document.querySelectorAll("[data-mapa]").forEach(b=>b.addEventListener("click",()=>{const f=document.createElement("iframe");f.src=b.dataset.mapa;f.title="Mapa dojazdu";f.loading="lazy";f.referrerPolicy="no-referrer-when-downgrade";b.closest(".mapa").replaceChildren(f)}));
const z=document.getElementById("zgl");
if(z)z.addEventListener("submit",e=>{e.preventDefault();const f=new FormData(z),txt="Dzień dobry, auto: "+(f.get("auto")||"-")+". Problem: "+(f.get("opis")||"-");location.href="sms:"+z.dataset.tel+"?&body="+encodeURIComponent(txt)});
})();`;
