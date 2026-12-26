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
  else{a=D.reduce((m,r)=>r[0]<m?r[0]:m,f);txt='';}
  const X=en(a,f);return{f,a,X,tot:sum(X),loc:sum(X.filter(r=>r[1]==='L')),ub:sum(X.filter(r=>r[1]==='U')),pre:b&&sum(en(b[0],b[1])),txt};
}
function hist(){
  if(!H)return error?`<div class="tarj pad"><p><b>No se pudo leer el historial.</b> ${esc(error)}</p><br><button class="btn" data-re>Intentar de nuevo</button></div>`:VENTAS_URL?'<div class="tarj vacio">Leyendo el Sheet</div>':'<div class="tarj pad"><h2>Historial</h2><p>Falta conectar el Sheet de ventas. En cuanto se conecte, aquí salen las ventas por semana, por día y por platillo.</p><br><a class="btn" href="https://claude.ai/artifact/F8YadLVhfALv6mrN8FjeAh" target="_blank" rel="noopener">Abrir el panel de ventas</a></div>';
  if(!H.d.length)return'<div class="tarj vacio">El Sheet no tiene ventas.</div>';
  const p=periodo(),c=p.pre&&p.pre.t?(p.tot.t/p.pre.t-1)*100:null,W={},DS={},P={};
  H.d.forEach(r=>{const t=Date.parse(r[0]),w=new Date(t).getUTCDay(),k=iso(t-(w+6)%7*dia);W[k]=W[k]||{L:0,U:0};W[k][r[1]]+=r[3];DS[w]=DS[w]||{t:0,f:new Set()};DS[w].t+=r[3];DS[w].f.add(r[0]);});
  H.p.forEach(r=>{if(r[0]>=p.a&&r[0]<=p.f)P[r[1]]=(P[r[1]]||0)+r[3];});
  let w=Object.entries(W).sort((a,b)=>a[0]<b[0]?-1:1);if(per!=='todo')w=w.slice(-16);const m=Math.max(...w.map(x=>x[1].L+x[1].U)),s=w.find(x=>x[0]===sel)||w[w.length-1];
  return`<p>Del ${corta(p.a)} al ${corta(p.f,{month:'long'})}, el último día con corte.</p><div class="kpi">${kpi('Ventas',redondo(p.tot.t),c===null?p.txt:(c>0?'+':'')+c.toFixed(1)+'% '+p.txt)}${kpi('Pedidos',p.tot.n.toLocaleString('es-MX'),'Local y Uber')}${kpi('Ticket en local',redondo(p.loc.t/(p.loc.n||1)),'Por mesa')}${kpi('Ticket en Uber',redondo(p.ub.t/(p.ub.n||1)),'Ya sin comisión')}</div>
  <div class="tarj pad"><h2>Ventas por semana</h2><p class="ley"><span><i class="lc"></i>Local</span><span><i class="uc"></i>Uber Eats</span></p><p aria-live="polite" style="margin-bottom:10px">Semana del ${corta(s[0])}: <b>${redondo(s[1].L+s[1].U)}</b> (local ${redondo(s[1].L)}, Uber ${redondo(s[1].U)})</p><div class="sem">${w.map(([k,x])=>`<button data-s="${k}" aria-pressed="${k===s[0]}" aria-label="Semana del ${corta(k)}, ${redondo(x.L+x.U)}"><i class="uc" style="height:${x.U/m*100}%"></i><i class="lc" style="height:${x.L/m*100}%"></i></button>`).join('')}</div><div class="eje"><span>${corta(w[0][0])}</span><span>${corta(w[w.length>>1][0])}</span><span>${corta(w[w.length-1][0])}</span></div></div>
  <div class="cols"><div class="tarj pad"><h2>Promedio por día</h2><p class="gris">Desde junio, solo días con ventas.</p>${barras([[1,'Lunes'],[3,'Miércoles'],[4,'Jueves'],[5,'Viernes'],[6,'Sábado'],[0,'Domingo']].filter(x=>DS[x[0]]).map(([n,t])=>[t,DS[n].t/DS[n].f.size]),'uc')}</div><div class="tarj pad"><h2>Lo que más vende</h2><p class="gris">En pesos, en el periodo elegido.</p>${barras(Object.entries(P).sort((a,b)=>b[1]-a[1]).slice(0,8),'lc')}</div></div>`;
}
async function traer(){
  if(!VENTAS_URL||cargando)return;cargando=true;error='';
  try{let r,d;try{r=await fetch(VENTAS_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({clave:App.clave})});d=await r.json();}catch(e){throw new Error('Sheets no respondió.');}if(!d.ok)throw new Error(d.error||'');H=d;}catch(e){error=e.message;}
  cargando=false;if(App.vista==='ventas'&&App.dentro)pintar(true);
}
function pintar(ya){
  v.innerHTML=`<header class="tit"><h1>Ventas</h1><p>Hoy en vivo y lo que ya tiene corte.</p>${H?`<div class="chips">${[['4s','4 semanas'],['mes','Este mes'],['todo','Desde junio']].map(([k,t])=>`<button class="chip" data-p="${k}" aria-pressed="${k===per}">${t}</button>`).join('')}</div>`:''}</header><div id="vH"></div>${hist()}`;hoy();if(!ya)traer();
}
v.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.p){per=b.dataset.p;pintar(true);}else if(b.dataset.s){sel=b.dataset.s;const y=scrollY;pintar(true);scrollTo(0,y);v.querySelector(`[data-s="${sel}"]`).focus({preventScroll:true});}else if('re'in b.dataset)pintar();});
return App.vistas.ventas={pintar:()=>pintar(),hoy};
})();
