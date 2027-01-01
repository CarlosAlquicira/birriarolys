// Ventas: hoy sale de caja en vivo; el historial, del Sheet por medio del Apps Script de lectura.
const Ventas=(()=>{
const v=$('v-ventas');let H=null,error='',per='4s',cargando=false,sel=null;
const dia=864e5,iso=t=>new Date(t).toISOString().slice(0,10),menos=(f,n)=>iso(Date.parse(f)-n*dia);
const corta=(f,o)=>new Date(f).toLocaleDateString('es-MX',{timeZone:'UTC',day:'numeric',month:'short',...o});
const barras=(L,cl)=>{const m=Math.max(1,...L.map(x=>x[1]));return L.map(([n,t])=>`<div class="bar"><div><span>${esc(n)}</span><span>${redondo(t)}</span></div><div><i class="${cl}" style="width:${t/m*100}%"></i></div></div>`).join('')||'<p class="gris">Sin ventas.</p>';};
const cu=(n,s)=>n+' '+s+(n===1?'':'s');
const kpi=(a,b,c)=>`<div class="tarj"><p>${a}</p><p class="anton">${b}</p><p>${c}</p></div>`;
// Lo capturado hasta el 26 de diciembre de 2026 iba con otra comisión. Aquí pasa a lo que Uber depositó:
// depósito real entre lo registrado, mes por mes, con datos de Uber Eats Manager. De julio de 2023 a 2024 sale de los correos semanales de Uber.
const DEP={'2023-07':.818,'2023-08':.900,'2023-09':.971,'2023-10':.956,'2023-11':.962,'2023-12':.953,'2024-01':.866,'2024-02':.879,'2024-03':.853,'2024-04':.824,'2024-05':.848,'2024-06':.886,'2024-07':.843,'2024-08':.792,'2024-09':.770,'2024-10':.777,'2024-11':.846,'2024-12':.832,'2025-01':.784,'2025-02':.86,'2025-03':.828,'2025-04':.884,'2025-05':.915,'2025-06':.925,'2025-07':.904,'2025-08':.915,'2025-09':.883,'2025-10':.895,'2025-11':.894,'2025-12':.87,'2026-01':.841,'2026-02':.832,'2026-03':.852,'2026-04':.807,'2026-05':.849,'2026-06':.788,'2026-07':.692,'2026-08':.674,'2026-09':.668,'2026-10':.748,'2026-11':.711,'2026-12':.693};
const dep=f=>f<'2026-12-27'&&DEP[f.slice(0,7)]||1;
// Renglones del Sheet a totales por día y canal
function juntar(x){
  const n=s=>{let t=String(s??'').replace(/[^\d,.\-]/g,'');if(t.includes(',')||/\.\d{3}$/.test(t))t=t.replace(/\./g,'');return Number(t.replace(',','.'))||0;},F=f=>f.slice(6)+'-'+f.slice(3,5)+'-'+f.slice(0,2),d={},p={},ok=r=>/^\d\d\/\d\d\/\d{4}$/.test(r[0]);
  x.ventas.filter(ok).forEach(r=>{const c=r[3]==='Uber Eats'?'U':'L',k=r[0]+c,a=d[k]=d[k]||[F(r[0]),c,0,0];a[2]++;a[3]+=n(r[7]);});
  x.productos.filter(ok).forEach(r=>{const f=F(r[0]),k=f+r[4],a=p[k]=p[k]||[f,r[4],0,0];a[2]+=n(r[5]);a[3]+=n(r[7])*(r[3]==='Uber Eats'?dep(f):1);});
  return{d:Object.values(d),p:Object.values(p),h:x.historial.filter(ok).map(r=>[F(r[0]),n(r[1]),n(r[2]),n(r[3])])};
}
function ajustar(d){(d.h||[]).forEach(r=>r[2]=(r[2]||0)*dep(r[0]));(d.d||[]).forEach(r=>{if(r[1]==='U')r[3]*=dep(r[0]);});return d;}
function hoy(){
  if(!$('vH'))return;const T=Object.values(comandas).filter(esHoy),u=T.filter(Caja.esUE),l=T.filter(c=>!Caja.esUE(c)),t=c=>c.total,P={};
  T.forEach(c=>Caja.personas(c).forEach(p=>(p.items||[]).forEach(i=>P[i.nombre]=(P[i.nombre]||0)+(+i.subtotal||0))));
  $('vH').innerHTML=`<div class="kpi">${kpi('Ventas de hoy',redondo(Caja.suma(T,t)),cu(T.length,'comanda'))}${kpi('Local',redondo(Caja.suma(l,t)),cu(l.length,'comanda'))}${kpi('Uber',redondo(Caja.suma(u,t)),cu(u.length,'pedido')+', depósito estimado')}${kpi('Por cobrar',redondo(Caja.suma(l.filter(c=>!c.cobro),t)),cu(l.filter(c=>!c.cobro).length,'mesa'))}</div>`;
}
function periodo(){
  const D=H.d,f=D.reduce((m,r)=>r[0]>m?r[0]:m,''),sum=L=>L.reduce((a,r)=>({n:a.n+r[2],t:a.t+r[3]}),{n:0,t:0}),en=(a,b)=>D.filter(r=>r[0]>=a&&r[0]<=b);
  let a,b=null,txt;
  if(per==='4s'){a=menos(f,27);b=[menos(f,55),menos(f,28)];txt='contra las 4 semanas anteriores';}
  else if(per==='mes'){a=f.slice(0,8)+'01';const p=new Date(a);p.setUTCMonth(p.getUTCMonth()-1);const i=iso(p),ult=new Date(Date.UTC(p.getUTCFullYear(),p.getUTCMonth()+1,0)).getUTCDate();b=[i,i.slice(0,8)+String(Math.min(+f.slice(8),ult)).padStart(2,'0')];txt='contra los mismos días del mes pasado';}
  const X=en(a,f);return{f,a,X,tot:sum(X),loc:sum(X.filter(r=>r[1]==='L')),ub:sum(X.filter(r=>r[1]==='U')),pre:b&&sum(en(b[0],b[1])),txt};
}
// Wansoft hasta mayo de 2026 y el registro propio desde junio, un renglón por día
function diario(){
  const m={};(H.h||[]).forEach(([f,l,a,o])=>m[f]={f,l,a,o,c:o?l+a:0});
  H.d.forEach(([f,c,n,t])=>{const x=m[f]=m[f]||{f,l:0,a:0,o:0,c:0};x[c==='L'?'l':'a']+=t;x.o+=n;x.c+=t;});
  return Object.values(m).sort((a,b)=>a.f<b.f?-1:1);
}
// Avance hasta el último día con corte contra el mismo avance anterior. El pace suma lo que falta con el promedio de cada día de la semana en 8 semanas
const avance=(diario) => {
  if (!diario.length) return [];
  const dia = 864e5, iso = (t) => new Date(t).toISOString().slice(0, 10), T = {};
  for (const r of diario) T[r.fecha] = (T[r.fecha] || 0) + r.local + r.apps;
  const hasta = Object.keys(T).sort().pop(), h = Date.parse(hasta), [a, m, d] = hasta.split('-').map(Number), ds = (t) => new Date(t).getUTCDay();
  const suma = (x, y) => { let s = 0; for (let t = x; t <= y; t += dia) s += T[iso(t)] || 0; return s; };
  const tipico = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 56; i++) tipico[ds(h - i * dia)] += (T[iso(h - i * dia)] || 0) / 8;
  const falta = (fin) => { let s = 0; for (let t = h + dia; t <= fin; t += dia) s += tipico[ds(t)]; return s; };
  const u = (y, k, n) => Date.UTC(y, k, Math.min(n, new Date(Date.UTC(y, k + 1, 0)).getUTCDate())), lunes = h - (ds(h) + 6) % 7 * dia, pm = new Date(Date.UTC(a, m - 2, 1)), py = pm.getUTCFullYear(), pk = pm.getUTCMonth();
  return [['dia', h, h, h - 7 * dia, h - 7 * dia], ['semana', lunes, lunes + 6 * dia, lunes - 7 * dia, h - 7 * dia, lunes - dia], ['mes', u(a, m - 1, 1), u(a, m - 1, 31), u(py, pk, 1), u(py, pk, d), u(py, pk, 31)], ['anio', u(a, 0, 1), u(a, 11, 31), u(a - 1, 0, 1), u(a - 1, m - 1, d), u(a - 1, 11, 31)]].map(([id, ini, fin, pi, pf, pc]) => {
    const venta = suma(ini, h), antes = suma(pi, pf), cierre = pc ? venta + falta(fin) : null, antesCierre = pc ? suma(pi, pc) : null, cam = (x, y) => y ? (x / y - 1) * 100 : null;
    return {id, desde: iso(ini), hasta, venta, antesDesde: iso(pi), antesHasta: iso(pf), antes, cambioPct: cam(venta, antes), cierre, antesCierre, cierrePct: pc ? cam(cierre, antesCierre) : null};
  });
};
const rango=(a,b)=>a===b?new Date(a).toLocaleDateString('es-MX',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'}):a.slice(5,7)===b.slice(5,7)?'del '+Number(a.slice(8))+' al '+corta(b,{month:'long'}):'del '+corta(a)+' al '+corta(b);
function vamos(){
  const N={dia:['Último día','Mismo día de la semana pasada'],semana:['Semana','Mismo avance','la semana pasada'],mes:['Mes','Mismo avance','el mes pasado'],anio:['Año','Mismo avance','el año pasado']},c=n=>n==null?'':`<b class="${n<0?'baja':'sube'}">${n>0?'+':''}${n.toFixed(1)}%</b> `;
  return`<h2>Cómo vamos</h2><div class="vamos">${avance(diario().map(r=>({fecha:r.f,local:r.l,apps:r.a}))).map(r=>{const t=N[r.id];return`<div class="tarj"><h3>${t[0]}</h3><p class="gris">${rango(r.desde,r.hasta)}</p><p class="anton">${redondo(r.venta)}</p><p>${c(r.cambioPct)}contra ${redondo(r.antes)}</p><p class="gris">${t[1]}, ${rango(r.antesDesde,r.antesHasta)}</p>${r.cierre==null?'':`<p class="pace">Pace de cierre: <b>${redondo(r.cierre)}</b></p><p>${c(r.cierrePct)}contra ${redondo(r.antesCierre)}</p><p class="gris">Lo que cerró ${t[2]}</p>`}</div>`;}).join('')}</div><p class="gris">El pace suma lo vendido más lo que falta del periodo, con el promedio de cada día de la semana en las últimas 8 semanas.</p>`;
}
const cam=(a,b)=>b?(a>=b?'+':'')+((a/b-1)*100).toFixed(1)+'%':'';
const mesT=(k,o)=>new Date(k+'-15').toLocaleDateString('es-MX',{timeZone:'UTC',month:'short',year:'numeric',...o});
function grafica(w,titulo,nom,pie){
  const m=Math.max(1,...w.map(x=>x[1].L+x[1].U)),s=w.find(x=>x[0]===sel)||w[w.length-1];
  return`<div class="tarj pad"><h2>${titulo}</h2><p class="ley"><span><i class="lc"></i>Local</span><span><i class="uc"></i>${pie}</span></p><p aria-live="polite" style="margin-bottom:10px">${nom(s[0],1)}: <b>${redondo(s[1].L+s[1].U)}</b>${s[1].U?` (local ${redondo(s[1].L)}, ${pie==='Apps'?'apps':'Uber'} ${redondo(s[1].U)})`:''}</p><div class="sem" ${w.length>30?'style="gap:1px"':''}>${w.map(([k,x])=>`<button data-s="${k}" aria-pressed="${k===s[0]}" aria-label="${nom(k,1)}, ${redondo(x.L+x.U)}"><i class="uc" style="height:${x.U/m*100}%"></i><i class="lc" style="height:${x.L/m*100}%"></i></button>`).join('')}</div><div class="eje"><span>${nom(w[0][0])}</span><span>${nom(w[w.length>>1][0])}</span><span>${nom(w[w.length-1][0])}</span></div></div>`;
}
function largo(){
  const D=diario(),f=D[D.length-1].f,y=+f.slice(0,4),sum=L=>L.reduce((s,r)=>({l:s.l+r.l,a:s.a+r.a,o:s.o+(r.o||0),c:s.c+r.c}),{l:0,a:0,o:0,c:0}),A={},M={};
  D.forEach(r=>{(A[r.f.slice(0,4)]=A[r.f.slice(0,4)]||[]).push(r);if(per==='todo'||r.f>=y+'-01-01'){const x=M[r.f.slice(0,7)]=M[r.f.slice(0,7)]||{L:0,U:0};x.L+=r.l;x.U+=r.a;}});
  const X=sum(D.filter(r=>r.f>=y+'-01-01')),P=sum(D.filter(r=>r.f>=(y-1)+'-01-01'&&r.f<=(y-1)+f.slice(4))),v=X.l+X.a,pv=P.l+P.a,w=Object.entries(M).sort((a,b)=>a[0]<b[0]?-1:1);
  const nota='<p class="gris">Hasta mayo de 2026 viene de Wansoft y desde junio de su registro. Wansoft separó las apps desde febrero de 2023. Las ventas de apps son lo que depositó Uber desde julio de 2023. Antes no hay dato de depósitos y van sin la comisión que se usaba, así que contra esos años las órdenes comparan mejor que los pesos. Del 25 al 31 de mayo de 2026 no hay número de órdenes.</p>';
  const tit=per==='ano'?`<p>${y} hasta el ${corta(f,{month:'long'})}, contra las mismas fechas de ${y-1}.</p><div class="kpi">${kpi('Ventas',redondo(v),cam(v,pv)+' contra '+redondo(pv))}${kpi('Órdenes',X.o.toLocaleString('es-MX'),cam(X.o,P.o)+' contra '+P.o.toLocaleString('es-MX'))}${kpi('Ticket',redondo(X.c/(X.o||1)),cam(X.c/(X.o||1),P.c/(P.o||1))+' contra '+redondo(P.c/(P.o||1)))}${kpi('De apps',Math.round(X.a/(v||1)*100)+'%','Eran '+Math.round(P.a/(pv||1)*100)+'%')}</div>`:'';
  const tabla=per==='todo'?`<div class="tarj pad"><h2>Por año</h2><div class="anos"><div><b>Año</b><b>Ventas</b><b>Órdenes</b><b>Ticket</b></div>${Object.entries(A).sort((a,b)=>b[0]-a[0]).map(([k,L])=>{const s=sum(L);return`<div><span>${k}</span><span>${redondo(s.l+s.a)}</span><span>${s.o.toLocaleString('es-MX')}</span><span>${redondo(s.c/(s.o||1))}</span></div>`;}).join('')}</div><p class="gris" style="margin-top:10px">Empieza el ${corta(D[0].f,{month:'long',year:'numeric'})}. ${y} va hasta el ${corta(f,{month:'long'})}.</p></div>`:'';
  return tit+grafica(w,'Ventas por mes',(k,l)=>mesT(k,l?{month:'long'}:{}),'Apps')+tabla+nota;
}
function hist(){
  if(!H)return error?`<div class="tarj pad"><p><b>No se pudo leer el historial.</b> ${esc(error)}</p><br><button class="btn" data-re>Intentar de nuevo</button></div>`:!PRUEBA?'<div class="tarj vacio">Leyendo el Sheet</div>':'<div class="tarj pad"><h2>Historial</h2><p>Falta conectar el Sheet de ventas. En cuanto se conecte, aquí salen las ventas por semana, por día y por platillo.</p><br><a class="btn" href="panel.html">Abrir el panel</a></div>';
  if(!H.d.length)return'<div class="tarj vacio">El Sheet no tiene ventas.</div>';
  if(per==='ano'||per==='todo')return largo();
  const p=periodo(),c=p.pre&&p.pre.t?(p.tot.t/p.pre.t-1)*100:null,W={},DS={},P={};
  H.d.forEach(r=>{const t=Date.parse(r[0]),w=new Date(t).getUTCDay(),k=iso(t-(w+6)%7*dia);W[k]=W[k]||{L:0,U:0};W[k][r[1]]+=r[3];DS[w]=DS[w]||{t:0,f:new Set()};DS[w].t+=r[3];DS[w].f.add(r[0]);});
  H.p.forEach(r=>{if(r[0]>=p.a&&r[0]<=p.f)P[r[1]]=(P[r[1]]||0)+r[3];});
  let w=Object.entries(W).sort((a,b)=>a[0]<b[0]?-1:1);w=w.slice(-16);
  return`<p>Del ${corta(p.a)} al ${corta(p.f,{month:'long'})}, el último día con corte.</p><div class="kpi">${kpi('Ventas',redondo(p.tot.t),c===null?p.txt:(c>0?'+':'')+c.toFixed(1)+'% '+p.txt)}${kpi('Pedidos',p.tot.n.toLocaleString('es-MX'),'Local y Uber')}${kpi('Ticket en local',redondo(p.loc.t/(p.loc.n||1)),'Por mesa')}${kpi('Ticket en Uber',redondo(p.ub.t/(p.ub.n||1)),'Lo que deposita Uber')}</div>
  ${grafica(w,'Ventas por semana',(k,l)=>(l?'Semana del ':'')+corta(k),'Uber Eats')}
  <div class="cols"><div class="tarj pad"><h2>Promedio por día</h2><p class="gris">Desde junio, solo días con ventas.</p>${barras([[1,'Lunes'],[3,'Miércoles'],[4,'Jueves'],[5,'Viernes'],[6,'Sábado'],[0,'Domingo']].filter(x=>DS[x[0]]).map(([n,t])=>[t,DS[n].t/DS[n].f.size]),'uc')}</div><div class="tarj pad"><h2>Lo que más vende</h2><p class="gris">En pesos, en el periodo elegido.</p>${barras(Object.entries(P).sort((a,b)=>b[1]-a[1]).slice(0,8),'lc')}</div></div>`;
}
async function traer(){
  if(PRUEBA||cargando)return;cargando=true;error='';
  try{let r,d;try{r=await fetch(RM.SHEETS_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({tipo:'panel',solo:'ventas',clave:App.clave})});d=await r.json();}catch(e){throw new Error('Sheets no respondió.');}if(!d.ok)throw new Error(d.error||'');if(!d.panel)throw new Error('Falta publicar el código nuevo en Apps Script.');H=ajustar(juntar(d));}catch(e){error=e.message;}
  cargando=false;if(App.vista==='ventas'&&App.dentro)pintar(true);
}
function pintar(ya){
  v.innerHTML=`<header class="tit"><h1>Ventas</h1><p>Hoy en vivo y lo que ya tiene corte.</p>${PRUEBA?'':'<a class="btn negro" href="panel.html">Ver panel completo</a>'}</header><div id="vH"></div>${H&&H.d.length?vamos():''}${H?`<div class="chips">${[['4s','4 semanas'],['mes','Este mes'],['ano','Este año'],['todo','Historial']].map(([k,t])=>`<button class="chip" data-p="${k}" aria-pressed="${k===per}">${t}</button>`).join('')}</div>`:''}${hist()}`;hoy();if(!ya)traer();
}
v.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.p){per=b.dataset.p;sel=null;pintar(true);}else if(b.dataset.s){sel=b.dataset.s;const y=scrollY;pintar(true);scrollTo(0,y);v.querySelector(`[data-s="${sel}"]`).focus({preventScroll:true});}else if('re'in b.dataset)pintar();});
return App.vistas.ventas={pintar:()=>pintar(),hoy};
})();
