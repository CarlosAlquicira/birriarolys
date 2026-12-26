// Ventas: hoy sale de caja en vivo; el historial, del Sheet por medio del Apps Script de lectura.
const Ventas=(()=>{
const v=$('v-ventas');let H=null,error='',per='4s',cargando=false,sel=null;
const dia=864e5,iso=t=>new Date(t).toISOString().slice(0,10),menos=(f,n)=>iso(Date.parse(f)-n*dia);
const corta=(f,o)=>new Date(f).toLocaleDateString('es-MX',{timeZone:'UTC',day:'numeric',month:'short',...o});
const barras=(L,cl)=>{const m=Math.max(1,...L.map(x=>x[1]));return L.map(([n,t])=>`<div class="bar"><div><span>${esc(n)}</span><span>${redondo(t)}</span></div><div><i class="${cl}" style="width:${t/m*100}%"></i></div></div>`).join('')||'<p class="gris">Sin ventas.</p>';};
const cu=(n,s)=>n+' '+s+(n===1?'':'s');
const kpi=(a,b,c)=>`<div class="tarj"><p>${a}</p><p class="anton">${b}</p><p>${c}</p></div>`;
function hoy(){
  if(!$('vH'))return;const T=Object.values(comandas),u=T.filter(Caja.esUE),l=T.filter(c=>!Caja.esUE(c)),t=c=>c.total,P={};
  T.forEach(c=>Caja.personas(c).forEach(p=>(p.items||[]).forEach(i=>P[i.nombre]=(P[i.nombre]||0)+(+i.subtotal||0))));
  $('vH').innerHTML=`<div class="kpi">${kpi('Ventas de hoy',redondo(Caja.suma(T,t)),cu(T.length,'comanda'))}${kpi('Local',redondo(Caja.suma(l,t)),cu(l.length,'comanda'))}${kpi('Uber',redondo(Caja.suma(u,t)),cu(u.length,'pedido')+', sin comisión')}${kpi('Por cobrar',redondo(Caja.suma(l.filter(c=>!c.cobro),t)),cu(l.filter(c=>!c.cobro).length,'mesa'))}</div>`;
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
  const nota='<p class="gris">Hasta mayo de 2026 viene de Wansoft y desde junio de su registro. Wansoft separó las apps desde febrero de 2023. Las ventas de apps van sin comisión, y el porcentaje cambió con los años, así que las órdenes comparan mejor que los pesos. Del 25 al 31 de mayo de 2026 no hay número de órdenes.</p>';
  const tit=per==='ano'?`<p>${y} hasta el ${corta(f,{month:'long'})}, contra las mismas fechas de ${y-1}.</p><div class="kpi">${kpi('Ventas',redondo(v),cam(v,pv)+' contra '+redondo(pv))}${kpi('Órdenes',X.o.toLocaleString('es-MX'),cam(X.o,P.o)+' contra '+P.o.toLocaleString('es-MX'))}${kpi('Ticket',redondo(X.c/(X.o||1)),cam(X.c/(X.o||1),P.c/(P.o||1))+' contra '+redondo(P.c/(P.o||1)))}${kpi('De apps',Math.round(X.a/(v||1)*100)+'%','Eran '+Math.round(P.a/(pv||1)*100)+'%')}</div>`:'';
  const tabla=per==='todo'?`<div class="tarj pad"><h2>Por año</h2><div class="anos"><div><b>Año</b><b>Ventas</b><b>Órdenes</b><b>Ticket</b></div>${Object.entries(A).sort((a,b)=>b[0]-a[0]).map(([k,L])=>{const s=sum(L);return`<div><span>${k}</span><span>${redondo(s.l+s.a)}</span><span>${s.o.toLocaleString('es-MX')}</span><span>${redondo(s.c/(s.o||1))}</span></div>`;}).join('')}</div><p class="gris" style="margin-top:10px">Empieza el ${corta(D[0].f,{month:'long',year:'numeric'})}. ${y} va hasta el ${corta(f,{month:'long'})}.</p></div>`:'';
  return tit+grafica(w,'Ventas por mes',(k,l)=>mesT(k,l?{month:'long'}:{}),'Apps')+tabla+nota;
}
function hist(){
  if(!H)return error?`<div class="tarj pad"><p><b>No se pudo leer el historial.</b> ${esc(error)}</p><br><button class="btn" data-re>Intentar de nuevo</button></div>`:VENTAS_URL?'<div class="tarj vacio">Leyendo el Sheet</div>':'<div class="tarj pad"><h2>Historial</h2><p>Falta conectar el Sheet de ventas. En cuanto se conecte, aquí salen las ventas por semana, por día y por platillo.</p><br><a class="btn" href="https://claude.ai/artifact/F8YadLVhfALv6mrN8FjeAh" target="_blank" rel="noopener">Abrir el panel de ventas</a></div>';
  if(!H.d.length)return'<div class="tarj vacio">El Sheet no tiene ventas.</div>';
  if(per==='ano'||per==='todo')return largo();
  const p=periodo(),c=p.pre&&p.pre.t?(p.tot.t/p.pre.t-1)*100:null,W={},DS={},P={};
  H.d.forEach(r=>{const t=Date.parse(r[0]),w=new Date(t).getUTCDay(),k=iso(t-(w+6)%7*dia);W[k]=W[k]||{L:0,U:0};W[k][r[1]]+=r[3];DS[w]=DS[w]||{t:0,f:new Set()};DS[w].t+=r[3];DS[w].f.add(r[0]);});
  H.p.forEach(r=>{if(r[0]>=p.a&&r[0]<=p.f)P[r[1]]=(P[r[1]]||0)+r[3];});
  let w=Object.entries(W).sort((a,b)=>a[0]<b[0]?-1:1);w=w.slice(-16);
  return`<p>Del ${corta(p.a)} al ${corta(p.f,{month:'long'})}, el último día con corte.</p><div class="kpi">${kpi('Ventas',redondo(p.tot.t),c===null?p.txt:(c>0?'+':'')+c.toFixed(1)+'% '+p.txt)}${kpi('Pedidos',p.tot.n.toLocaleString('es-MX'),'Local y Uber')}${kpi('Ticket en local',redondo(p.loc.t/(p.loc.n||1)),'Por mesa')}${kpi('Ticket en Uber',redondo(p.ub.t/(p.ub.n||1)),'Ya sin comisión')}</div>
  ${grafica(w,'Ventas por semana',(k,l)=>(l?'Semana del ':'')+corta(k),'Uber Eats')}
  <div class="cols"><div class="tarj pad"><h2>Promedio por día</h2><p class="gris">Desde junio, solo días con ventas.</p>${barras([[1,'Lunes'],[3,'Miércoles'],[4,'Jueves'],[5,'Viernes'],[6,'Sábado'],[0,'Domingo']].filter(x=>DS[x[0]]).map(([n,t])=>[t,DS[n].t/DS[n].f.size]),'uc')}</div><div class="tarj pad"><h2>Lo que más vende</h2><p class="gris">En pesos, en el periodo elegido.</p>${barras(Object.entries(P).sort((a,b)=>b[1]-a[1]).slice(0,8),'lc')}</div></div>`;
}
async function traer(){
  if(!VENTAS_URL||cargando)return;cargando=true;error='';
  try{let r,d;try{r=await fetch(VENTAS_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({clave:App.clave})});d=await r.json();}catch(e){throw new Error('Sheets no respondió.');}if(!d.ok)throw new Error(d.error||'');H=d;}catch(e){error=e.message;}
  cargando=false;if(App.vista==='ventas'&&App.dentro)pintar(true);
}
function pintar(ya){
  v.innerHTML=`<header class="tit"><h1>Ventas</h1><p>Hoy en vivo y lo que ya tiene corte.</p>${H?`<div class="chips">${[['4s','4 semanas'],['mes','Este mes'],['ano','Este año'],['todo','Historial']].map(([k,t])=>`<button class="chip" data-p="${k}" aria-pressed="${k===per}">${t}</button>`).join('')}</div>`:''}</header><div id="vH"></div>${hist()}`;hoy();if(!ya)traer();
}
v.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.p){per=b.dataset.p;sel=null;pintar(true);}else if(b.dataset.s){sel=b.dataset.s;const y=scrollY;pintar(true);scrollTo(0,y);v.querySelector(`[data-s="${sel}"]`).focus({preventScroll:true});}else if('re'in b.dataset)pintar();});
return App.vistas.ventas={pintar:()=>pintar(),hoy};
})();
