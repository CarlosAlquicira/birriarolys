// Inventario: parte del último conteo, suma compras y ollas, y resta lo vendido según las recetas de Costos.
// Nada se descuenta a mano: si se corrige una venta, una compra o una receta, las existencias se recalculan solas.
// Se guarda en la tabla Renglones del Sheet de costos, tipo 'inv':
//   c|fecha|hora|momento|quien|id:cantidad;…   conteo (momento: abrir o cierre)
//   p|fecha|hora|preparación|quien|id:±cantidad;…   se cocinó una tanda
//   s|fecha|hora|motivo|quien|id:-cantidad   merma, comida del equipo
//   k|id|días por comprar|contar diario (1/0)|oculto (1/0)   ajustes de un artículo
// Las compras son los renglones 'gasto' que traen insumo y cantidad, a mano o leídos de un ticket.
const Inventario=(()=>{
const v=$('v-inventario'),CARPETA='https://drive.google.com/drive/folders/1V_MpYWVilx7yQ7BQarEZ3RmF2ApkoegT';
const DIA=864e5,iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),hoy=()=>iso(new Date()),hm=()=>new Date().toTimeString().slice(0,5);
const mas=(f,n)=>new Date(Date.parse(f)+n*DIA).toISOString().slice(0,10),dow=f=>new Date(f).getUTCDay();
const fl=(f,o)=>new Date(f).toLocaleDateString('es-MX',{timeZone:'UTC',weekday:'long',day:'numeric',...o}),cuando=f=>f<=hoy()?'hoy':f===mas(hoy(),1)?'mañana':'el '+fl(f);
const nz=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const nm=n=>(Math.round(n*100)/100).toLocaleString('es-MX',{maximumFractionDigits:Math.abs(n)<10?2:1});
const nid=()=>'I-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),sep=s=>limpio(s).replace(/[|;]/g,' ').slice(0,60);
const pares=s=>Object.fromEntries(String(s||'').split(';').filter(Boolean).map(x=>{const i=x.lastIndexOf(':');return[x.slice(0,i),+x.slice(i+1)||0];})),junta=o=>Object.entries(o).map(([k,n])=>k+':'+Math.round(n*1e4)/1e4).join(';');
// días: para cuántos se compra. avisa: con cuántos de anticipación. tope: arriba de esto se mueve lento.
const GR={'Hecho en cocina':{dias:0,avisa:1,tope:6},'Carne':{dias:5,avisa:2,tope:12},'Tortillas y ramen':{dias:7,avisa:2,tope:21},'Queso y huevo':{dias:8,avisa:2,tope:21},'Verdura':{dias:6,avisa:2,tope:14},'Bebidas':{dias:12,avisa:3,tope:45},'Abarrotes y especias':{dias:40,avisa:5,tope:180},'Empaque':{dias:30,avisa:5,tope:120}};
const grupo=(n,casa)=>{n=nz(n);return casa||/^salsa/.test(n)?'Hecho en cocina':/chamberete|falda|retazo|carne/.test(n)?'Carne':/tortilla|ramen/.test(n)?'Tortillas y ramen':/queso|huevo|crema/.test(n)?'Queso y huevo':/refresco|agua|electrolit|topo|coca|sprite|mundet/.test(n)?'Bebidas':/contenedor|vaso|tapa|charola|bolsa|rollo|servilleta|cuchara|tenedor|bowl/.test(n)?'Empaque':/jitomate|cebolla|cilantro fresco|limon|tomate verde|serrano|aguacate/.test(n)?'Verdura':'Abarrotes y especias';};
const DIARIO=/^(carne cocida|consome|queso chihuahua|tortillas de maiz|tortilla de harina|pasta ramen|refresco|falda|chamberete)$/;
let ventas=null,vt=0,error='',cargando=false,tab='hoy',momento='',elegido='',solo=S.get('conteo_solo')||'diario',borr={},M=null,firma='';
try{borr=JSON.parse(S.get('conteo')||'{}');}catch(e){}

// ── Artículos y recetas ──
function articulos(){
  const D=Costos.datos(),K={};inv().filter(r=>r.t==='k').forEach(r=>K[r.id2]=r);const A={};
  const pon=(id,n,u,casa,pza,por)=>{const g=grupo(n,casa),k=K[id]||{};A[id]={id,n,u,g,casa:g==='Hecho en cocina',cu:Costos.ref(id).cu||0,pza,por,dias:k.dias||GR[g].dias,avisa:GR[g].avisa,tope:Math.max(GR[g].tope,(k.dias||0)*2),diario:k.d===undefined?DIARIO.test(nz(n)):k.d,oculto:!!k.o};};
  D.preps.forEach(p=>p.out.forEach(o=>pon(o.id,o.n,o.u,true,1,o.u)));
  D.insumos.forEach(i=>{const u=Costos.uni(i).toLowerCase(),paq=Costos.uni(i)!==i.u;pon(i.id,i.n,u,false,paq?i.cant:1,i.u.toLowerCase());});
  return A;
}
// Productos del menú que no tienen receta en Costos, armados con uno que sí. Si se crea su receta en Costos, manda esa.
function puente(n,D){
  const pl=x=>D.platos.find(p=>nz(p.n)===x),ins=r=>(D.insumos.find(i=>r.test(nz(i.n)))||{}).id,H=ins(/^huevo/),R=ins(/^refresco/),MA=ins(/^tortillas de maiz/),HA=ins(/^tortilla de harina/),de=(p,q)=>p?{ref:p.id,q}:null;let m;
  if(/^ramen de birria con huevo/.test(n))return[de(pl('ramen de birria'),1),H&&{ref:H,q:1}];
  if(m=n.match(/^quesabirria harina (individual|orden (3|5))/)){const k=+m[2]||1,p=pl(k===1?'quesabirria individual':'orden '+k+' quesabirrias');return p&&HA?[de(p,1),{ref:MA,q:-((p.ing.find(l=>l.ref===MA)||{}).q||0)},{ref:HA,q:k}]:[];}
  if(/^combo completo/.test(n))return[de(pl('plato de birria'),1),R&&{ref:R,q:1}];
  if(/^combo para dos/.test(n))return[de(pl('orden 5 quesabirrias'),1),de(pl('consome 500ml'),1),R&&{ref:R,q:2}];
  if(/^(coca-cola|sprite|mundet|sidral mundet|del valle|jugo del valle|topo chico)/.test(n))return[de(pl('refrescos'),1)];
  if(/^extra birria 100g/.test(n))return[{ref:'CARNE',q:.1}];
  if(/^extra huevo/.test(n))return[H&&{ref:H,q:1}];
  return[];
}
let memo={},memoC=null;
function receta(nombre,llevar){
  const D=Costos.datos();if(memoC!==D){memo={};memoC=D;}
  const k=nombre+'|'+llevar;if(memo[k])return memo[k];
  const n=nz(nombre),o={},suma=(ref,q,p)=>{const d=D.platos.find(x=>x.id===ref);if(d&&p<6)de(d,q,p+1);else if(!d)o[ref]=(o[ref]||0)+q;},de=(d,q,p)=>{d.ing.forEach(l=>suma(l.ref,l.q*q,p));if(llevar)d.emp.forEach(l=>suma(l.ref,l.q*q,p));};
  const d=D.platos.find(p=>nz(p.ml)===n||nz(p.mu)===n);
  if(d)de(d,1,0);else puente(n,D).filter(Boolean).forEach(l=>suma(l.ref,l.q,0));
  return memo[k]=o;
}
// ── Movimientos guardados ──
const inv=()=>Gastos.filas().filter(r=>r[1]==='inv').map(r=>{const[t,a,b,c,d,e]=String(r[2]).split('|');return t==='k'?{id:r[0],t,id2:a,dias:+b||0,d:c===''?undefined:c==='1',o:d==='1'}:{id:r[0],t,f:a,h:b,x:c,quien:d,q:pares(e)};});
const compras=A=>Gastos.todos('gasto').filter(g=>g.ins&&g.cant&&A[g.ins]).map(g=>({id:g.id,t:'e',f:g.fecha,h:g.hora||'',x:g.tienda||g.que||'',quien:g.quien,m:g.m,q:{[g.ins]:g.cant*A[g.ins].pza}}));
// ── Ventas: el día en vivo sale de Caja y lo cerrado, del Sheet ──
async function traer(forzar){
  if(cargando||!App.dentro||!forzar&&ventas&&Date.now()-vt<3e5)return;cargando=true;error='';
  try{const r=await fetch(RM.SHEETS_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({tipo:'panel',solo:'ventas',clave:App.clave})}),d=await r.json();if(!d.ok)throw new Error(d.error||'No se pudieron leer las ventas');
    if(!PRUEBA&&ventas&&!Costos.sucio())await Costos.servidor({accion:'leer'}).then(x=>Costos.sucio()||Costos.alDia(x),()=>{}); // trae conteos y tickets que entraron desde otro lado
    ventas=d.productos.filter(r=>/^\d\d\/\d\d\/\d{4}$/.test(r[0])).map(r=>({f:r[0].slice(6)+'-'+r[0].slice(3,5)+'-'+r[0].slice(0,2),n:r[4],q:Number(String(r[5]).replace(',','.'))||0,ll:r[3]==='Uber Eats'||/llevar/i.test(r[2])}));vt=Date.now();}
  catch(e){error=e.message.includes('fetch')?'Sin conexión con Sheets':e.message;}
  finally{cargando=false;pintarSiPuede();}
}
const vivas=()=>Object.values(comandas).flatMap(c=>{const m=String(c.fecha||'').match(/^(\d\d)\/(\d\d)\/(\d{4})$/),f=m?m[3]+'-'+m[2]+'-'+m[1]:hoy(),ll=Caja.esUE(c)||/llevar/i.test(String(c.mesa));return Caja.personas(c).flatMap(p=>(p.items||[]).map(i=>({f,n:i.nombre,q:+i.qty||0,ll})));});
// ── El cálculo ──
function calcular(){
  const A=articulos(),D=Costos.datos(),T=hoy(),mov=[...inv().filter(r=>'ps'.includes(r.t)&&r.t!=='k'),...compras(A)],C=inv().filter(r=>r.t==='c').sort((a,b)=>(a.f+(a.x==='abrir'?0:1)+a.h).localeCompare(b.f+(b.x==='abrir'?0:1)+b.h));
  const V=[...(ventas||[]),...vivas()],uso={},sin={},abiertos=new Set();
  V.forEach(s=>{abiertos.add(s.f);const r=receta(s.n,s.ll),K=Object.keys(r);if(!K.length&&s.f>=mas(T,-60))sin[s.n]=(sin[s.n]||0)+s.q;const u=uso[s.f]=uso[s.f]||{};K.forEach(k=>u[k]=(u[k]||0)+r[k]*s.q);});
  const fechas=Object.keys(uso).sort();
  // ¿Este movimiento ya estaba cuando se contó?
  const antes=(m,c)=>m.f<c.f||m.f===c.f&&(m.h?m.h<=c.h:c.x!=='abrir'),vAntes=(f,c)=>f<c.f||f===c.f&&c.x!=='abrir';
  const suma=(id,a,b)=>{const o={ent:0,ven:0,coc:0,sal:0};mov.forEach(m=>{if(m.q[id]===undefined||a&&antes(m,a)||b&&!antes(m,b))return;o[m.t==='e'?'ent':m.t==='p'?'coc':'sal']+=m.q[id];});fechas.forEach(f=>{if(uso[f][id]&&!(a&&vAntes(f,a))&&!(b&&!vAntes(f,b)))o.ven+=uso[f][id];});o.neto=o.ent+o.coc+o.sal-o.ven;return o;};
  const dif={};C.forEach(c=>dif[c.id]=[]);
  for(const id in A){
    const a=A[id],L=C.filter(c=>c.q[id]!==undefined),u=L[L.length-1];a.st=null;
    for(let i=1;i<L.length;i++){const s=suma(id,L[i-1],L[i]),esp=L[i-1].q[id]+s.neto,d=L[i].q[id]-esp,movido=s.ven+Math.max(0,-s.coc),tol=Math.max(movido*D.cfg.merma/100,/pieza|paquete|rollo/i.test(a.u)?1:.05);dif[L[i].id].push({a,esp,hay:L[i].q[id],d,pesos:d*a.cu,normal:Math.abs(d)<=tol+1e-9,movido,desde:L[i-1]});}
    if(u){a.s=suma(id,u);a.st=u.q[id]+a.s.neto;a.conteo=u;}
    // Consumo real entre conteos: corrige el de la receta y sirve para lo que no está en ninguna
    a.fac=1;a.dia=0;const c0=L.find(c=>c.f>=mas(T,-45));
    if(u&&c0&&c0!==u&&(Date.parse(u.f)-Date.parse(c0.f))/DIA>=6){const s=suma(id,c0,u),real=c0.q[id]+s.ent+Math.max(0,s.coc)-u.q[id],teo=s.ven+Math.max(0,-s.coc),n=[...abiertos].filter(f=>f>=c0.f&&f<=u.f).length||1;if(teo>0)a.fac=Math.min(1.5,Math.max(.75,real/teo));else if(real>0)a.dia=real/n;}
  }
  // Lo normal de cada día de la semana en las últimas 4
  const W=[0,1,2,3,4,5,6].map(()=>({})),nW=[0,0,0,0,0,0,0];
  for(let i=1;i<=28;i++){const f=mas(T,-i);if(!abiertos.has(f))continue;const w=dow(f);nW[w]++;for(const k in uso[f]||{})W[w][k]=(W[w][k]||0)+uso[f][k];}
  W.forEach((x,w)=>{for(const k in x)x[k]/=nW[w];});
  // Simula los próximos 200 días: lo que se vende baja lo cocido, y cuando no alcanza se hace otra tanda y baja lo crudo
  const st={},cum={},de={},tanda={};for(const id in A){st[id]=A[id].st===null?(A[id].casa?0:Infinity):A[id].st;cum[id]=0;A[id].nec=0;A[id].fin=null;}D.preps.forEach(p=>p.out.forEach(o=>de[o.id]=p));
  const cerrado=C.some(c=>c.f===T&&c.x!=='abrir');let hayUso=false;
  const toma=(id,q,f,i,pr)=>{const a=A[id];if(!a||!(q>0))return;const p=de[id];if(p&&pr<4){let g=0;if(!a.fin&&cum[id]+q>(a.st||0)+1e-6)a.fin=f;while(st[id]<q&&g++<40){const o=p.out.find(x=>x.id===id);if(!(o.rinde>0))break;if(!tanda[p.id])tanda[p.id]=f;p.ing.forEach(l=>toma(l.ref,l.q,f,i,pr+1));p.out.forEach(x=>st[x.id]+=x.rinde);}}st[id]-=q;cum[id]+=q;if(i<a.dias)a.nec+=q;if(!p&&st[id]<-1e-6&&!a.fin)a.fin=f;};
  for(let i=0;i<200;i++){const f=mas(T,i),w=W[dow(f)];if(!nW[dow(f)])continue;for(const id in A){const a=A[id];let q=(w[id]||0)*a.fac||a.dia;if(i===0)q=cerrado?0:Math.max(0,q-((uso[T]||{})[id]||0));if(q>0){hayUso=true;toma(id,q,f,i,0);}}}
  const aviso=[],lento=[],enReceta=new Set([...D.platos,...D.preps].flatMap(p=>[...p.ing,...(p.emp||[])].map(l=>l.ref)));Object.keys(receta('Ramen de Birria con Huevo Duro',true)).concat(Object.keys(receta('Quesabirria Harina Individual',true))).forEach(k=>enReceta.add(k));
  for(const id in A){
    const a=A[id];if(a.oculto)continue;a.valor=a.st>0?a.st*a.cu:0;a.porDia=cum[id]/200;a.medido=enReceta.has(id)||C.some(c=>c.q[id]!==undefined&&(Date.parse(T)-Date.parse(c.f))/DIA>=14)&&C.filter(c=>c.q[id]!==undefined).length>1;
    if(a.st===null){a.e='sin';continue;}
    a.cubre=a.fin?(Date.parse(a.fin)-Date.parse(T))/DIA:Infinity;
    if(a.st<-1e-6)a.e='neg';else if(a.st<=0&&a.porDia>0||a.cubre<=a.avisa)a.e='ya';else if(a.cubre<=a.avisa+3)a.e='pronto';else if(hayUso&&a.medido&&a.st>0&&a.cubre>a.tope)a.e='lento';else a.e='ok';
    const falta=a.casa?0:a.nec-Math.max(0,a.st),paso=a.pza>1?a.pza:/pieza|paquete|rollo|manojo/i.test(a.u)?1:a.nec<2?.25:.5;a.pide=falta>0?Math.ceil(falta/paso-1e-6)*paso:0;
    if(a.e==='pronto'&&!a.casa&&!a.pide)a.e='ok'; // alcanza para los días que se compran
    if(a.casa?false:a.e==='ya'||a.e==='pronto'||a.e==='neg')aviso.push(a);if(a.e==='lento'&&!a.casa)lento.push(a);
  }
  aviso.sort((x,y)=>(x.e==='neg'?-1:x.cubre)-(y.e==='neg'?-1:y.cubre));lento.sort((x,y)=>y.valor-x.valor);
  return{A,C,dif,mov,uso,sin,tanda,aviso,lento,T,cerrado,uber:Object.values(comandas).some(Caja.esUE),D};
}
// ── Textos ──
const cant=(a,q)=>a.pza>1&&Math.abs(q)>=a.pza?`${nm(q/a.pza)} ${a.por}${Math.abs(q/a.pza)===1?'':/[aeo]$/.test(a.por)?'s':'es'} (${nm(q)} ${a.u}s)`:`${nm(q)} ${a.u}${a.u.length>3&&Math.abs(q)!==1?'s':''}`;
const EST={neg:['Falta registrar compra','nueva'],ya:['Comprar ya','nueva'],pronto:['Comprar pronto','cobrar'],lento:['Se mueve lento','off'],ok:['Bien','ok'],sin:['Sin contar','off']};
const eti=a=>{const[t,c]=a.casa&&(a.e==='ya'||a.e==='pronto')?['Hay que hacer',a.e==='ya'?'nueva':'cobrar']:a.casa&&a.e==='neg'?['Falta registrar olla','nueva']:EST[a.e];return`<span class="eti ${c}">${t}</span>`;};
const alcanza=a=>a.e==='neg'?(a.casa?'Se vendió más de lo que hay registrado como cocinado':'Se usó más de lo que hay registrado'):a.fin?(a.st<=0?'Ya no hay':'Alcanza hasta '+(a.fin===M.T?'hoy':mas(a.fin,-1)<=M.T?'hoy':fl(mas(a.fin,-1),a.cubre>25?{weekday:undefined,month:'long'}:a.cubre>6?{month:'short'}:{}))):a.porDia?'Alcanza para más de 6 meses':a.medido?'Sin uso en las últimas 4 semanas':'No está en ninguna receta. Su uso sale de comparar conteos';
const fila=(a,der)=>`<button class="gfi" data-art="${esc(a.id)}"><span><b>${esc(a.n)}</b><small>${der?alcanza(a):`${a.st===null?'Falta contarlo':cant(a,a.st)+'. '+alcanza(a)}`}</small></span>${der||eti(a)}</button>`;
const dif$=n=>(n<0?'−':'+')+redondo(Math.abs(n));
const ult=()=>{for(let i=M.C.length-1;i>=0;i--)if(M.dif[M.C[i].id].length)return M.C[i];};
const dudas=()=>Gastos.todos('gasto').filter(g=>g.duda);
// ── Hoy ──
function vHoy(){
  if(!M.C.length)return`<div class="tarj pad"><h2>Empieza con un conteo</h2><p>Cuenten una vez todo lo que hay. Desde ahí el sistema suma las compras, resta lo vendido y avisa qué falta.</p><button class="btn rojo grande" data-i="primero" style="margin-top:14px">Hacer el primer conteo</button></div>${extra()}`;
  const c=ult(),L=c?M.dif[c.id]:[],F=L.filter(x=>!x.normal&&x.d<0),So=L.filter(x=>!x.normal&&x.d>0),s=X=>X.reduce((a,x)=>a+x.pesos,0),val=Object.values(M.A).reduce((a,x)=>a+(x.oculto?0:x.valor||0),0),olla=M.D.preps.find(p=>p.out.some(o=>o.id==='CARNE')),cx=M.A.CARNE,cs=M.A.CONSOME,cp=M.aviso.filter(a=>a.pide>0);
  return`<div class="kpi">${[['Valor del inventario',redondo(val),'a precio de compra'],['Por comprar',cp.length,cp.length?redondo(cp.reduce((a,x)=>a+x.pide*x.cu,0))+' estimado':'nada urgente'],['Faltante',c?redondo(-s(F)):'','último conteo'+(c?', '+fl(c.f):'')],['Sobrante',c?redondo(s(So)):'',c?'contra lo esperado':'sale del segundo conteo']].map(([a,b,d])=>`<div class="tarj"><p>${a}</p><p class="anton">${b===''?'Sin dato':b}</p><p>${d}</p></div>`).join('')}</div>
  ${!M.cerrado&&!M.uber?'<p class="av" style="margin:0">Los pedidos de Uber de hoy se descuentan cuando los registren en Caja.</p>':''}
  ${olla&&cx&&cx.st!==null?`<div class="tarj pad"><h2>Birria hecha</h2><div class="sum"><span>Carne cocida<small class="gris" style="display:block">${alcanza(cx)}</small></span><b>${cant(cx,cx.st)}</b></div>${cs&&cs.st!==null?`<div class="sum"><span>Consomé<small class="gris" style="display:block">${alcanza(cs)}</small></span><b>${cant(cs,cs.st)}</b></div>`:''}<p style="margin-top:6px">${M.tanda[olla.id]?`Con la venta normal, la próxima olla hace falta <b>${cuando(M.tanda[olla.id])}</b>.`:'No hace falta otra olla por ahora.'}</p></div>`:''}
  <div class="acc" style="margin:0">${M.D.preps.slice().reverse().map(p=>`<button class="btn" data-coc="${esc(p.id)}">Registrar ${esc(corto(p))}</button>`).join('')}<button class="btn" data-i="tiro">Registrar merma</button></div>
  <div class="tarj"><h2 style="padding:16px 18px 4px">Se va a acabar</h2>${M.aviso.slice(0,8).map(a=>fila(a)).join('')||'<p class="gris" style="padding:0 18px 16px">Nada en los próximos días.</p>'}${M.aviso.length?'<div class="pad" style="padding-top:12px"><a class="btn negro" style="width:100%" href="#inventario/comprar">Ver lista de compra</a></div>':''}</div>
  ${F.length||So.length?`<div class="tarj"><h2 style="padding:16px 18px 4px">No cuadró en el último conteo</h2>${[...F,...So].sort((a,b)=>Math.abs(b.pesos)-Math.abs(a.pesos)).slice(0,8).map(difFila).join('')}</div>`:''}
  ${M.lento.length?`<div class="tarj"><h2 style="padding:16px 18px 4px">Se mueve lento</h2><p class="gris" style="padding:0 18px 8px">Hay ${redondo(M.lento.reduce((a,x)=>a+x.valor,0))} detenidos. No compren más de esto por ahora.</p>${M.lento.slice(0,8).map(a=>fila(a,`<b>${redondo(a.valor)}</b>`)).join('')}</div>`:''}${extra()}`;
}
const corto=p=>p.out.some(o=>o.id==='CARNE')?'olla':nz(p.n).includes('moli')?'molienda':p.n.toLowerCase();
const difFila=x=>`<button class="gfi" data-art="${esc(x.a.id)}"><span><b>${esc(x.a.n)}</b><small>Debía haber ${cant(x.a,x.esp)} y había ${cant(x.a,x.hay)}</small></span><span style="text-align:right;flex:0 0 auto"><span class="eti ${x.normal?'ok':x.d<0?'nueva':'cobrar'}">${x.normal?'Normal':x.d<0?'Faltó':'Sobró'}</span><small>${Math.round(x.pesos)?dif$(x.pesos):''}</small></span></button>`;
function extra(){
  const n=dudas().length,S=Object.entries(M.sin).sort((a,b)=>b[1]-a[1]);
  return(n?`<a class="nota" style="margin:0;color:inherit" href="#inventario/tickets">${n===1?'Hay 1 renglón de ticket':'Hay '+n+' renglones de tickets'} por revisar</a>`:'')+(S.length?`<details class="tarj pad"><summary>${S.length===1?'1 producto vendido no descuenta':S.length+' productos vendidos no descuentan'} inventario</summary><p class="gris">No tienen receta en Costos. Vendidos en 60 días:</p>${S.map(([k,q])=>`<div class="sum"><span>${esc(k)}</span><b>${nm(q)}</b></div>`).join('')}</details>`:'');
}
// ── Contar ──
const lista=()=>Object.values(M.A).filter(a=>!a.oculto&&(solo==='todo'||a.diario));
const porGrupo=L=>Object.keys(GR).map(g=>[g,L.filter(a=>a.g===g).sort((a,b)=>a.n.localeCompare(b.n))]).filter(x=>x[1].length);
// Se decide cada vez que se abre: un celular puede quedarse con la página abierta todo el día
const momentoDe=hv=>elegido===hoy()&&momento||(hv||new Date().getHours()>=15?'cierre':'abrir');
function vContar(){
  const hv=Object.keys(M.uso[M.T]||{}).length>0,mo=momentoDe(hv);
  const campo=(a,k,u)=>`<label class="ivc"><input class="campo" inputmode="decimal" data-c="${esc(a.id)}|${k}" value="${esc((borr[a.id]||{})[k]??'')}" aria-label="${esc(a.n)}, ${esc(u)}"><small>${esc(u)}</small></label>`;
  return`<div class="tarj pad form"><div class="chips">${[['diario','Lo de diario'],['todo','Todo']].map(([k,t])=>`<button class="chip" data-solo="${k}" aria-pressed="${solo===k}">${t}</button>`).join('')}</div>
  <div><p class="leg">Cuándo están contando</p><div class="chips">${[['abrir','Antes de abrir'],['cierre','Al cierre, con todo vendido']].map(([k,t])=>`<button class="chip" data-mom="${k}" aria-pressed="${mo===k}">${t}</button>`).join('')}</div></div>${mo==='abrir'&&hv?'<p class="av" style="margin:0">Hoy ya hay ventas. Si cuentan ahora como antes de abrir, esas ventas se van a restar otra vez.</p>':mo==='cierre'&&hv&&!M.uber&&vivas().length?'<p class="av" style="margin:0">No hay pedidos de Uber registrados hoy. Si hubo, regístrenlos en Caja antes de ver qué faltó.</p>':''}
  <p class="gris">Anoten lo que ven. Si algo ya no hay, pongan 0. Lo que quede vacío no se cuenta.</p></div>
  ${porGrupo(lista()).map(([g,L])=>`<div class="tarj"><h2 style="padding:16px 18px 4px">${g}</h2>${L.map(a=>`<div class="ivf"><b>${esc(a.n)}</b><div>${a.pza>1?campo(a,'p',a.por+'s de '+nm(a.pza))+campo(a,'s','sueltas'):campo(a,'s',a.u)}</div></div>`).join('')}</div>`).join('')}
  <div class="guardar"><button class="btn rojo" data-i="contado">Guardar conteo</button></div>`;
}
function guardarConteo(){
  if(v.querySelector('[data-malo]'))return toast('Hay una cantidad mal escrita, está en rojo',true);
  const q={};lista().forEach(a=>{const b=borr[a.id]||{},p=num(b.p),s=num(b.s);if(p===null&&s===null)return;q[a.id]=(p||0)*a.pza+(s||0);});
  const n=Object.keys(q).length,t=lista().length;if(!n)return toast('Todavía no anotan nada',true);
  const mo=momentoDe(Object.keys(M.uso[M.T]||{}).length>0);
  if(mo==='cierre'&&new Date().getHours()<16&&vivas().length&&!confirm('Todavía es hora de venta. Lo que vendan hoy después de este conteo no se va a descontar. Es mejor contar al cerrar. Guardar de todos modos?'))return;
  if(n<t&&!confirm(`Contaron ${n} de ${t}. Guardar así?`))return;
  const id=nid();Gastos.poner([{id,r:[id,'inv',['c',hoy(),hm(),mo,sep(App.quien),junta(q)].join('|'),0]}]);borr={};solo='diario';momento=elegido='';S.del('conteo');S.del('conteo_solo');M=calcular();resultado(M.C.find(c=>c.id===id));tab='hoy';history.replaceState(null,'','#inventario');App.arg='';pintar();toast('Conteo guardado');
}
function resultado(c){
  const L=M.dif[c.id].slice().sort((a,b)=>a.pesos-b.pesos),mal=L.filter(x=>!x.normal),t=mal.reduce((a,x)=>a+x.pesos,0);
  abrirDlg('Conteo del '+fl(c.f),L.length?`<p>${mal.length?`${mal.length===1?'1 artículo no cuadró':mal.length+' artículos no cuadraron'}. Diferencia: <b>${dif$(t)}</b>.`:'Todo cuadró con lo vendido.'}</p><div class="tarj">${[...mal,...L.filter(x=>x.normal)].map(difFila).join('')}</div><p class="gris">Normal es hasta ${M.D.cfg.merma}% de lo que se usó, la merma que tienen en Costos. Si faltó algo, revisen primero que no haya una compra, una olla o un pedido de Uber sin registrar.</p>`:`<p>Quedaron ${Object.keys(c.q).length} artículos contados. En el siguiente conteo sale qué faltó y qué sobró.</p>`);
}
// ── Comprar ──
function pedido(){return M.aviso.filter(a=>a.pide>0);}
const pideT=a=>a.pza>1?`${nm(a.pide/a.pza)} ${a.por}${a.pide/a.pza===1?'':'s'}`:`${nm(a.pide)} ${a.u}${a.u.length>3&&a.pide!==1?'s':''}`;
function vComprar(){
  const L=pedido(),neg=M.aviso.filter(a=>!(a.pide>0)),sc=Object.values(M.A).filter(a=>a.e==='sin'&&!a.casa&&a.porDia>0);
  return`${L.length?`<div class="tarj pad"><h2>${redondo(L.reduce((s,a)=>s+a.pide*a.cu,0))}</h2><p class="gris">Estimado con los precios de Costos. Cantidades según lo que se vende cada día de la semana.</p><button class="btn rojo grande" data-i="wa" style="margin-top:12px">Mandar lista por WhatsApp</button></div>
  ${porGrupo(L).map(([g,X])=>`<div class="tarj"><h2 style="padding:16px 18px 4px">${g}</h2>${X.sort((a,b)=>a.cubre-b.cubre).map(a=>fila(a,`<span style="text-align:right;flex:0 0 auto"><b>${pideT(a)}</b><small>${a.cu?redondo(a.pide*a.cu):'Sin precio'}</small></span>`)).join('')}</div>`).join('')}`:`<div class="tarj vacio">${M.C.length?'No hay nada urgente por comprar.':'La lista sale después del primer conteo.'}</div>`}
  ${neg.length?`<div class="tarj"><h2 style="padding:16px 18px 4px">Revisar</h2>${neg.map(a=>fila(a)).join('')}</div>`:''}
  ${M.C.length&&sc.length?`<p class="gris">Falta contar: ${sc.map(a=>esc(a.n)).join(', ')}.</p>`:''}`;
}
function whats(){const t="Lista de compra Roly's, "+fl(M.T)+'\n'+porGrupo(pedido()).map(([g,X])=>'\n'+g+'\n'+X.map(a=>'- '+a.n.replace(/\s+/g,' ')+': '+pideT(a)).join('\n')).join('\n');open('https://wa.me/?text='+encodeURIComponent(t),'_blank','noopener');}
// ── Existencias ──
let busca='';
function vExist(){return`<input class="campo" id="iB" placeholder="Buscar artículo" aria-label="Buscar artículo" value="${esc(busca)}"><div id="iL" class="ivl">${exL()}</div><button class="btn" data-i="nuevo">Agregar artículo</button>${Object.values(M.A).some(a=>a.oculto)?`<details class="tarj pad"><summary>Artículos que no se cuentan</summary>${Object.values(M.A).filter(a=>a.oculto).map(a=>`<button class="lnk" data-art="${esc(a.id)}">${esc(a.n)}</button>`).join(' ')}</details>`:''}`;}
const exL=()=>porGrupo(Object.values(M.A).filter(a=>!a.oculto&&nz(a.n).includes(nz(busca)))).map(([g,L])=>`<div class="tarj"><h2 style="padding:16px 18px 4px;display:flex;justify-content:space-between"><span>${g}</span><span>${redondo(L.reduce((s,a)=>s+(a.valor||0),0))}</span></h2>${L.map(a=>`<button class="gfi" data-art="${esc(a.id)}"><span><b>${esc(a.n)}</b><small>${a.st===null?'':alcanza(a)+'. '}${a.cu?pesos(a.cu)+' por '+esc(a.u):'Sin precio'}</small></span><span style="text-align:right;flex:0 0 auto"><b>${a.st===null?'':cant(a,a.st).replace(/ \(.*/,'')}</b><small>${eti(a)}</small></span></button>`).join('')}</div>`).join('')||'<div class="tarj vacio">No hay nada con ese nombre.</div>';
function ficha(id){
  const a=M.A[id];if(!a)return;const P=Gastos.todos('gasto').filter(g=>g.ins===id&&g.cant&&g.m).sort((x,y)=>y.fecha.localeCompare(x.fecha)),pu=g=>g.m/g.cant,s=a.s,r=(t,q)=>q?`<div class="sum"><span>${t}</span><b>${q>0?'+':'−'}${cant(a,Math.abs(q))}</b></div>`:'';
  abrirDlg(a.n,`<div>${eti(a)} <span class="gris">${a.st===null?'':alcanza(a)}</span></div>
  ${a.st===null?'<p>Falta contarlo. Aparece en Contar.</p>':`<div><div class="sum"><span>Conteo del ${fl(a.conteo.f)}</span><b>${cant(a,a.conteo.q[id])}</b></div>${r('Compras',s.ent)}${r(a.casa?'Cocinado':'Usado en cocina',s.coc)}${r('Merma registrada',s.sal)}${r('Vendido',-s.ven)}<div class="sum t"><span>Debe haber</span><span>${cant(a,a.st)}</span></div></div>`}
  ${a.porDia?`<div class="sum"><span>Uso promedio</span><b>${cant(a,a.porDia*7)} por semana</b></div>`:''}${Math.abs(a.fac-1)>.08?`<p class="av" style="margin:0">Entre conteos se gasta ${Math.round(Math.abs(a.fac-1)*100)}% ${a.fac>1?'más':'menos'} de lo que dice la receta. Las compras ya lo toman en cuenta.</p>`:''}
  ${P.length?`<div><p class="leg">Últimas compras</p>${P.slice(0,5).map((g,i)=>{const b=P[i+1],c=b?pu(g)/pu(b)-1:0;return`<div class="sum"><span>${esc(fl(g.fecha,{weekday:undefined,month:'short'}))}${g.tienda?', '+esc(g.tienda):''}</span><span><b>${pesos(pu(g))}</b> por ${esc(a.por)}${Math.abs(c)>.01?` <b class="${c>0?'baja':'sube'}">${c>0?'+':''}${Math.round(c*100)}%</b>`:''}</span></div>`;}).join('')}</div>`:''}
  <form class="form" id="iK">${a.casa?'':`<label>Comprar para cuántos días<input class="campo" id="kD" inputmode="numeric" value="${a.dias}"></label>`}<label class="fila" style="flex-direction:row"><input type="checkbox" id="kC" ${a.diario?'checked':''} style="width:24px;height:24px"> Contarlo diario</label><label class="fila" style="flex-direction:row"><input type="checkbox" id="kO" ${a.oculto?'checked':''} style="width:24px;height:24px"> Ya no lo usamos</label><button class="btn negro">Guardar</button></form>`);
  $('iK').onsubmit=e=>{e.preventDefault();const d=a.casa?0:num($('kD').value);if(!a.casa&&!(d>=1&&d<=180))return toast('Pon de 1 a 180 días',true);const k='I-K-'+id;Gastos.poner([{id:k,r:[k,'inv',['k',id,d||'',$('kC').checked?1:0,$('kO').checked?1:0].join('|'),0]}]);cerrarDlg();pintar();toast('Guardado');};
}
// ── Olla, molienda y merma ──
function cocinar(pid){
  const p=M.D.preps.find(x=>x.id===pid),n=id=>M.A[id]||{n:'Insumo borrado',u:''};let t=1;
  const cuerpo=()=>`<label>Cuántas<input class="campo" id="pT" inputmode="decimal" value="${t}"></label><div><p class="leg">Qué salió</p><div class="par">${p.out.map(o=>`<label>${esc(o.n)} (${esc(o.u)})<input class="campo" data-o="${esc(o.id)}" inputmode="decimal" value="${nm(o.rinde*t).replace(/,/g,'')}"></label>`).join('')}</div></div>
  <details><summary>Qué se usó</summary><div class="par">${p.ing.map(l=>`<label>${esc(n(l.ref).n)} (${esc(n(l.ref).u)})<input class="campo" data-g="${esc(l.ref)}" inputmode="decimal" value="${+(l.q*t).toFixed(3)}"></label>`).join('')}</div></details><div class="par"><label>Día<input class="campo" type="date" id="pD" max="${hoy()}" value="${hoy()}"></label><label>Hora<input class="campo" type="time" id="pH" value="${hm()}"></label></div><button class="btn rojo grande" id="pG">Guardar</button>`;
  abrirDlg('Registrar '+corto(p),cuerpo());
  $('dlgC').onchange=e=>{if(e.target.id==='pT'){const x=num(e.target.value);if(x>0&&x<=20){t=x;$('dlgC').innerHTML=cuerpo();}}};
  $('dlgC').onclick=e=>{if(e.target.id!=='pG')return;const q={};let mal=false;$('dlgC').querySelectorAll('[data-g],[data-o]').forEach(i=>{const x=num(i.value);if(x===null||Number.isNaN(x)){mal=true;return;}const id=i.dataset.o||i.dataset.g;if(x)q[id]=(q[id]||0)+(i.dataset.o?x:-x);});const f=$('pD').value,h=$('pH').value;if(mal||!f||f>hoy())return toast('Revisa las cantidades y el día',true);
    const id=nid();$('dlgC').onclick=null;Gastos.poner([{id,r:[id,'inv',['p',f,h,p.id,sep(App.quien),junta(q)].join('|'),0]}]);cerrarDlg();pintar();toast('Se registró la '+corto(p));};
}
function tirar(){
  const L=Object.values(M.A).filter(a=>!a.oculto).sort((a,b)=>(b.diario-a.diario)||a.n.localeCompare(b.n));let mot='Se echó a perder';
  abrirDlg('Registrar merma',`<label>Qué<select class="campo" id="tA">${L.map(a=>`<option value="${esc(a.id)}">${esc(a.n)}, ${esc(a.u)}</option>`).join('')}</select></label><label>Cuánto<input class="campo" id="tC" inputmode="decimal"></label><div><p class="leg">Por qué</p><div class="chips" id="tM">${['Se echó a perder','Comida del equipo','Pedido repuesto','Se cayó'].map(m=>`<button type="button" class="chip" aria-pressed="${m===mot}">${m}</button>`).join('')}</div></div><button class="btn rojo grande" id="tG">Guardar</button>`);
  $('dlgC').onchange=null;$('dlgC').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.parentNode.id==='tM'){mot=b.textContent;[...b.parentNode.children].forEach(x=>x.setAttribute('aria-pressed',x===b));return;}if(b.id!=='tG')return;const q=num($('tC').value);if(!(q>0))return toast('Revisa cuánto',true);const id=nid();$('dlgC').onclick=null;Gastos.poner([{id,r:[id,'inv',['s',hoy(),hm(),mot,sep(App.quien),$('tA').value+':-'+q].join('|'),0]}]);cerrarDlg();pintar();toast('Merma registrada');};
}
// ── Tickets ──
const tk=id=>{const m=String(id).match(/^G-T(.+)-\d+$/);return m&&m[1];};
function vTickets(){
  const G=Gastos.todos('gasto').filter(g=>tk(g.id)),T={};G.forEach(g=>(T[tk(g.id)]=T[tk(g.id)]||[]).push(g));const Du=dudas();
  return`<div class="tarj pad"><h2>Subir tickets</h2><p>Suban la foto completa y derecha a la carpeta de Drive. Se leen dos veces al día y entran solos a Inventario y a Gastos.</p><a class="btn rojo grande" style="margin-top:12px" href="${CARPETA}" target="_blank" rel="noopener">Abrir carpeta de tickets</a><p class="gris" style="margin-top:10px">Si suben la foto, no capturen la misma compra en Gastos.</p></div>
  ${Du.length?`<div class="tarj"><h2 style="padding:16px 18px 4px">Por revisar</h2>${Du.map(g=>`<button class="gfi" data-duda="${esc(g.id)}"><span><b>${esc(g.que||'Ticket')}</b><small>${esc(g.duda)}</small></span><b>${g.m?pesos(g.m):'Ver'}</b></button>`).join('')}</div>`:''}
  ${Object.entries(T).sort((a,b)=>b[1][0].fecha.localeCompare(a[1][0].fecha)).slice(0,40).map(([id,L])=>`<details class="tarj pad"><summary>${esc(L[0].tienda||'Ticket')}, ${esc(fl(L[0].fecha,{weekday:undefined,month:'long'}))}: ${pesos(L.reduce((s,g)=>s+g.m,0))}</summary>${L.map(g=>`<div class="sum"><span>${esc(g.que)}${g.ins&&M.A[g.ins]?`<small class="gris" style="display:block">${esc(M.A[g.ins].n)}, ${nm(g.cant)} ${esc(M.A[g.ins].por)}</small>`:''}</span><span>${pesos(g.m)} <button class="lnk" data-duda="${esc(g.id)}">Corregir</button></span></div>`).join('')}<a class="lnk" href="https://drive.google.com/file/d/${esc(id)}/view" target="_blank" rel="noopener">Ver foto</a></details>`).join('')||'<div class="tarj vacio">Aquí aparecen los tickets ya leídos.</div>'}`;
}
function corregir(id){
  const g=Gastos.todos('gasto').find(x=>x.id===id);if(!g)return;const f=tk(id),L=Object.values(M.A).filter(a=>!a.casa).sort((a,b)=>a.n.localeCompare(b.n));
  abrirDlg('Corregir compra',`${g.duda?`<p class="av" style="margin:0">${esc(g.duda)}</p>`:''}<form class="form" id="qF"><label>Qué es<input class="campo" id="qQ" maxlength="60" value="${esc(g.que)}"></label><div class="par"><label>Pagaron ($)<input class="campo" id="qM" inputmode="decimal" value="${g.m||''}"></label><label>Día<input class="campo" id="qD" type="date" max="${hoy()}" value="${esc(g.fecha)}" required></label></div>
  <label>Artículo del inventario<select class="campo" id="qI"><option value="">No es del inventario</option>${L.map(a=>`<option value="${esc(a.id)}" ${a.id===g.ins?'selected':''}>${esc(a.n)}</option>`).join('')}</select></label><label><span id="qU"></span><input class="campo" id="qC" inputmode="decimal" value="${g.cant||''}"></label>
  <label>Categoría<select class="campo" id="qK">${Gastos.categorias.map(c=>`<option ${c===g.cat?'selected':''}>${c}</option>`).join('')}</select></label><button class="btn rojo grande">Guardar</button>${f?`<a class="btn" href="https://drive.google.com/file/d/${esc(f)}/view" target="_blank" rel="noopener">Ver foto</a>`:''}</form>`);
  const u=()=>{const a=M.A[$('qI').value];$('qU').textContent=a?'Cuántos ('+(a.pza>1?a.por+' de '+nm(a.pza)+' '+a.u+'s':a.u)+')':'Cantidad';$('qC').disabled=!a;};u();$('qI').onchange=u;
  $('qF').onsubmit=e=>{e.preventDefault();const m=num($('qM').value)||0,i=$('qI').value,n=num($('qC').value),d=$('qD').value;if(Number.isNaN(m)||i&&!(n>0)||d>hoy())return toast('Revisa las cantidades y el día',true);
    Gastos.poner([{id,r:[id,'gasto',Gastos.datos({...g,fecha:d,cat:$('qK').value,que:$('qQ').value,ins:i,cant:i?n:'',duda:''}),RM.r2(m)]}]);cerrarDlg();pintar();toast('Corregido');};
}
// ── Historial ──
function vHist(){
  const E=[...M.C,...M.mov].sort((a,b)=>(b.f+(b.h||'12:00')).localeCompare(a.f+(a.h||'12:00'))).slice(0,80);if(!E.length)return'<div class="tarj vacio">Aquí quedan los conteos, las compras y las ollas.</div>';
  const tit=m=>m.t==='c'?'Conteo '+(m.x==='abrir'?'antes de abrir':'al cierre'):m.t==='e'?'Compra':m.t==='p'?(p=>p?corto(p)[0].toUpperCase()+corto(p).slice(1):'Cocina')(M.D.preps.find(p=>p.id===m.x)):'Merma: '+m.x;
  const que=m=>{if(m.t==='c'){const L=M.dif[m.id],t=L.filter(x=>!x.normal).reduce((a,x)=>a+x.pesos,0);return Object.keys(m.q).length+' artículos'+(L.length?', diferencia '+dif$(t):'');}return Object.entries(m.q).filter(([k,q])=>m.t!=='p'||q>0).map(([k,q])=>(M.A[k]?M.A[k].n+' '+cant(M.A[k],Math.abs(q)):'Artículo borrado')).join(', ');};
  let d='';return`<div class="tarj">${E.map(m=>{const t=m.f!==d?`<p class="per" style="padding:14px 18px 4px">${fl(m.f,{month:'long'})}</p>`:'';d=m.f;return t+`<button class="gfi" data-mov="${esc(m.id)}"><span><b>${esc(tit(m))}</b><small>${esc([que(m),m.h,m.quien].filter(Boolean).join(', '))}</small></span>${m.t==='e'?`<b>${pesos(m.m)}</b>`:''}</button>`;}).join('')}</div>`;
}
function verMov(id){
  const m=[...M.C,...M.mov].find(x=>x.id===id);if(!m)return;if(m.t==='e')return corregir(id);
  if(m.t==='c')resultado(m);else abrirDlg(m.t==='p'?'Lo que se cocinó':'Merma: '+m.x,Object.entries(m.q).map(([k,q])=>`<div class="sum"><span>${esc((M.A[k]||{n:'Artículo borrado'}).n)}</span><b>${q>0?'+':'−'}${M.A[k]?cant(M.A[k],Math.abs(q)):nm(Math.abs(q))}</b></div>`).join(''));
  const b=document.createElement('button');b.className='btn liso';b.textContent='Borrar este registro';b.onclick=()=>{if(!confirm('Borrar este registro? Las existencias se recalculan.'))return;Gastos.poner([{id,que:m.t==='c'?'un conteo de inventario':m.t==='p'?'una olla':'una merma'}]);cerrarDlg();pintar();toast('Borrado');};$('dlgC').append(b);
}
// ── Pintar ──
const VI={hoy:vHoy,contar:vContar,comprar:vComprar,existencias:vExist,tickets:vTickets,historial:vHist};
const est=()=>PRUEBA?'<span>Prueba: no se guarda</span>':Gastos.pendientes()?`<span>Falta subir ${Gastos.pendientes()}</span><button class="btn" data-i="subir">Subir</button>`:'';
const guardado=()=>{if($('iEst'))$('iEst').innerHTML=est();};
const huella=()=>JSON.stringify([Object.entries(comandas).map(([k,c])=>[k,c.total]),vt,hoy()]);
function pintar(){
  if(App.vista!=='inventario'||!App.dentro)return;tab=VI[App.arg]?App.arg:'hoy';
  const cab=`<header class="tit"><h1>Inventario</h1><div id="iEst" class="gest" role="status">${est()}</div></header><nav class="chips gtab" aria-label="Partes del inventario">${[['hoy','Hoy'],['contar','Contar'],['comprar','Comprar'],['existencias','Existencias'],['tickets','Tickets'],['historial','Historial']].map(([k,t])=>`<a class="chip" href="#inventario/${k}" ${k===tab?'aria-current="page"':''}>${t}</a>`).join('')}</nav>`;
  if(!ventas){v.innerHTML=cab+`<div class="tarj vacio">${error?esc(error)+'<br><br><button class="btn" data-i="otra">Intentar otra vez</button>':'Leyendo las ventas'}</div>`;traer();return;}
  M=calcular();firma=huella();v.innerHTML=cab+(error?`<p class="av" style="margin:0">No se pudieron actualizar las ventas: ${esc(error)}.</p>`:'')+VI[tab]();
}
function pintarSiPuede(){if(App.vista!=='inventario'||!App.dentro||$('dlg').open||tab==='contar'&&M||v.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName))return;pintar();}
setInterval(()=>{if(App.vista!=='inventario'||!App.dentro||document.hidden||!ventas)return;const f=huella();if(f===firma)return;const a=firma?JSON.parse(firma)[0].length:0,b=Object.keys(comandas).length;if(b<a)traer(true);else pintarSiPuede();},4000);
v.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.art)ficha(d.art);else if(d.coc)cocinar(d.coc);else if(d.duda)corregir(d.duda);else if(d.mov)verMov(d.mov);
  else if(d.solo){solo=d.solo;S.set('conteo_solo',solo);pintar();}else if(d.mom){momento=d.mom;elegido=hoy();pintar();}
  else if(d.i==='primero'){solo='todo';S.set('conteo_solo',solo);location.hash='#inventario/contar';}else if(d.i==='contado')guardarConteo();else if(d.i==='tiro')tirar();else if(d.i==='wa')whats();else if(d.i==='otra'){error='';pintar();}else if(d.i==='subir')Gastos.subir();
  else if(d.i==='nuevo'){location.hash='#costos';setTimeout(()=>document.querySelector('[data-ct="insumos"]').click(),50);toast('Agrégalo con Agregar insumo y guarda los cambios');}
});
$('dlg').addEventListener('click',e=>{const b=e.target.closest('[data-art]');if(b&&App.vista==='inventario'){$('dlgC').onclick=$('dlgC').onchange=null;ficha(b.dataset.art);}});
$('dlg').addEventListener('close',()=>{if(App.vista==='inventario'){$('dlgC').onclick=$('dlgC').onchange=null;}});
v.addEventListener('input',e=>{
  const t=e.target;if(t.id==='iB'){busca=t.value;$('iL').innerHTML=exL();return;}
  if(!t.dataset.c)return;const[id,k]=t.dataset.c.split('|'),n=num(t.value);if(Number.isNaN(n)){t.dataset.malo=1;t.style.borderColor='var(--rojo)';}else{delete t.dataset.malo;t.style.borderColor='';}
  borr[id]={...borr[id],[k]:t.value};S.set('conteo',JSON.stringify(borr));
});
App.vistas.inventario={pintar(){const viejo=ventas&&Date.now()-vt>3e5;pintar();if(viejo)traer();Gastos.subir();}};
return{calcular,receta,pintar,guardado,estado:()=>M};
})();
