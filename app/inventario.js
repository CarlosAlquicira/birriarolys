// Inventario: parte del último conteo, suma compras y ollas, y resta lo vendido según las recetas de Costos.
// Nada se descuenta a mano: si se corrige una venta, una compra o una receta, las existencias se recalculan solas.
// Se guarda en la tabla Renglones del Sheet de costos, tipo 'inv':
//   c|fecha|hora|momento|quien|id:cantidad;…|hora~producto~llevar:vendido;…   conteo (momento: abrir, ahora o cierre). Lo último es lo que ya llevaban las comandas abiertas
//   p|fecha|hora|preparación|quien|id:±cantidad;…   se cocinó una tanda
//   s|fecha|hora|motivo|quien|id:±cantidad   merma o comida del equipo; con + es algo que se preparó, como salsa
//   k|id|días por comprar|contar diario (1/0)|oculto (1/0)|grupo   ajustes de un artículo
//   b|id|cantidad embolsada|bolsas que salieron|bolsas por pedido|kilos por manojo|llevar, todos o fuera|id de la bolsa|desde cuándo   bolsitas por pedido
//   h|platillo|hasta cuándo|receta anterior|empaque anterior   para que un cambio de receta no reescriba lo ya vendido
//   n|id|id   dos compras parecidas que sí son distintas
// Las compras son los renglones 'gasto' que traen insumo y cantidad, a mano o leídos de un ticket.
const Inventario=(()=>{
const v=$('v-inventario'),CARPETA='https://drive.google.com/drive/folders/1V_MpYWVilx7yQ7BQarEZ3RmF2ApkoegT';
const DIA=864e5,iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),hoy=()=>iso(new Date()),hm=()=>new Date().toTimeString().slice(0,8),h5=h=>String(h||'').slice(0,5);
const mas=(f,n)=>new Date(Date.parse(f)+n*DIA).toISOString().slice(0,10),dow=f=>new Date(f).getUTCDay();
const fl=(f,o)=>new Date(f).toLocaleDateString('es-MX',{timeZone:'UTC',weekday:'long',day:'numeric',...o}),cuando=f=>f<=hoy()?'hoy':f===mas(hoy(),1)?'mañana':'el '+fl(f);
const nz=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const nm=n=>(Math.round(n*100)/100).toLocaleString('es-MX',{maximumFractionDigits:Math.abs(n)<10?2:1});
const nid=()=>'I-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),sep=s=>limpio(s).replace(/[|;]/g,' ').slice(0,60);
const pares=s=>Object.fromEntries(String(s||'').split(';').filter(Boolean).map(x=>{const i=x.lastIndexOf(':');return[x.slice(0,i),+x.slice(i+1)||0];})),junta=o=>Object.entries(o).map(([k,n])=>k+':'+Math.round(n*1e4)/1e4).join(';');
// días: para cuántos se compra. avisa: con cuántos de anticipación. tope: arriba de esto se mueve lento.
const GR={'Hecho en cocina':{dias:0,avisa:1,tope:6},'Carne':{dias:5,avisa:2,tope:12},'Tortillas y ramen':{dias:7,avisa:2,tope:21},'Queso y huevo':{dias:8,avisa:2,tope:21},'Verdura':{dias:6,avisa:2,tope:14},'Bebidas':{dias:12,avisa:3,tope:45},'Abarrotes y especias':{dias:40,avisa:5,tope:180},'Empaque':{dias:30,avisa:5,tope:120}};
const grupo=(n,casa)=>{n=nz(n);return casa||/^salsa/.test(n)?'Hecho en cocina':/chamberete|falda|retazo|carne/.test(n)?'Carne':/tortilla|ramen/.test(n)?'Tortillas y ramen':/queso|huevo|crema/.test(n)?'Queso y huevo':/refresco|agua|electrolit|topo|coca|sprite|mundet/.test(n)?'Bebidas':/contenedor|vaso|tapa|charola|bolsa|rollo|servilleta|cuchara|tenedor|bowl/.test(n)?'Empaque':/jitomate|cebolla|cilantro fresco|limon|tomate verde|serrano|aguacate/.test(n)?'Verdura':'Abarrotes y especias';};
const DIARIO=/^(carne cocida|consome|queso chihuahua|tortillas de maiz|tortilla de harina|pasta ramen|refresco|falda|chamberete|cebolla blanca|cilantro fresco)$|^salsa/;
const h24=t=>{const m=String(t||'').replace(/[.\s\u00a0\u202f]/g,'').match(/^(\d{1,2}):(\d\d)(?::\d\d)?([ap])?/i);if(!m)return'';let h=+m[1];if(m[3])h=h%12+(m[3].toLowerCase()==='p'?12:0);return String(h).padStart(2,'0')+':'+m[2];};
let ventas=null,vt=0,error='',cargando=false,tab='hoy',momento='',elegido='',solo=S.get('conteo_solo')||'diario',borr={},M=null,firma='',edita=false,pedidos=[];
let borrF='',visto='',borrB={},trans={},antesK={},otra=false,avisado='',H=[];
try{const x=JSON.parse(S.get('conteo')||'{}');borr=x.b||{};borrF=x.f||'';}catch(e){}
const guardaBorr=()=>{borrF=borrF||hoy();S.set('conteo',JSON.stringify({f:borrF,b:borr}));},tiraBorr=()=>{borr={};borrF='';S.del('conteo');},hayBorr=()=>Object.values(borr).some(b=>String(b.p||'')+String(b.s||'')!=='');

// ── Artículos y recetas ──
function articulos(){
  const D=Costos.datos(),K={};inv().filter(r=>r.t==='k').forEach(r=>K[r.id2]=r);const A={};
  const pon=(id,n,u,casa,pza,por)=>{const k=K[id]||{},g=casa?'Hecho en cocina':GR[k.g]?k.g:grupo(n);A[id]={id,n,u,g,prep:casa,casa:g==='Hecho en cocina',cu:Costos.ref(id).cu||0,pza,por,dias:k.dias||GR[g].dias,avisa:GR[g].avisa,tope:Math.max(GR[g].tope,(k.dias||0)*2),diario:k.d===undefined?g==='Empaque'||DIARIO.test(nz(n)):k.d,oculto:!!k.o};};
  D.preps.forEach(p=>p.out.forEach(o=>pon(o.id,o.n,o.u,true,1,o.u)));
  D.insumos.forEach(i=>{const u=Costos.uni(i).toLowerCase(),paq=Costos.uni(i)!==i.u;pon(i.id,i.n,u,false,paq?i.cant:1,i.u.toLowerCase());});
  return A;
}
// Productos del menú que no tienen receta en Costos, armados con uno que sí. Si se crea su receta en Costos, manda esa.
function puente(n,D){
  const PL={'plato de birria':'D01','ramen de birria':'D02','quesabirria individual':'D06','orden 3 quesabirrias':'D07','orden 5 quesabirrias':'D08','consome 500ml':'D10',refrescos:'D12'},pl=x=>D.platos.find(p=>p.id===PL[x])||D.platos.find(p=>nz(p.n)===x),ins=(id,r)=>(D.insumos.find(i=>i.id===id)||D.insumos.find(i=>r.test(nz(i.n)))||{}).id,H=ins('HUEVO',/^huevo/),R=ins('ING061',/^refresco/),MA=ins('ING005',/^tortillas de maiz/),HA=ins('ING020',/^tortilla de harina/),de=(p,q)=>p?{ref:p.id,q}:null;let m;
  if(/^ramen de birria con huevo/.test(n))return[de(pl('ramen de birria'),1),H&&{ref:H,q:1}];
  if(m=n.match(/^quesabirria harina (individual|orden (3|5))/)){const k=+m[2]||1,p=pl(k===1?'quesabirria individual':'orden '+k+' quesabirrias');return p&&HA?[de(p,1),{ref:MA,q:-((p.ing.find(l=>l.ref===MA)||{}).q||0)},{ref:HA,q:k}]:[];}
  if(/^combo completo/.test(n))return[de(pl('plato de birria'),1),R&&{ref:R,q:1}];
  if(/^combo para dos/.test(n))return[de(pl('orden 5 quesabirrias'),1),de(pl('consome 500ml'),1),R&&{ref:R,q:2}];
  if(/^(coca-cola|sprite|mundet|sidral mundet|del valle|jugo del valle|topo chico)/.test(n))return[de(pl('refrescos'),1)];
  if(/^extra birria 100g/.test(n))return[{ref:'CARNE',q:.1}];
  if(/^extra huevo/.test(n))return[H&&{ref:H,q:1}];
  return[];
}
// Una receta cambiada vale desde que se guardó: lo vendido antes se queda con la anterior
const ver=(d,at)=>at&&H.filter(x=>x.id2===d.id&&x.hasta>at).sort((a,b)=>a.hasta.localeCompare(b.hasta))[0]||d;
let memo={};
function receta(nombre,llevar,at){
  const D=Costos.datos();
  const k=nombre+'|'+llevar+'|'+(at?H.filter(x=>x.hasta>at).length:0);if(memo[k])return memo[k];
  const n=nz(nombre),o={},suma=(ref,q,p)=>{const d=D.platos.find(x=>x.id===ref);if(d&&p<6)de(d,q,p+1);else if(!d)o[ref]=(o[ref]||0)+q;},de=(d0,q,p)=>{const d=ver(d0,at);d.ing.forEach(l=>suma(l.ref,l.q*q,p));if(llevar)d.emp.forEach(l=>suma(l.ref,l.q*q,p));};
  const d=D.platos.find(p=>nz(p.ml)===n||nz(p.mu)===n);
  if(d)de(d,1,0);else puente(n,D).filter(Boolean).forEach(l=>suma(l.ref,l.q,0));
  return memo[k]=o;
}
// ── Movimientos guardados ──
const inv=()=>Gastos.filas().filter(r=>r[1]==='inv').map(r=>{const[t,a,b,c,d,e,g,h,z]=String(r[2]).split('|');const l=o=>Object.entries(pares(o)).map(([ref,q])=>({ref,q}));if(t==='h')return{id:r[0],t,id2:a,hasta:b,ing:l(c),emp:l(d)};if(t==='n')return{id:r[0],t,a,b};return t==='k'?{id:r[0],t,id2:a,dias:+b||0,d:c===''||c===undefined?undefined:c==='1',o:d==='1',g:e||''}:t==='b'?{id:r[0],t,id2:a,kg:+b||0,sal:+c||0,ped:+d||0,peso:+e||0,todos:g==='todos',fuera:g==='fuera',bolsa:h||'',desde:z||''}:{id:r[0],t,f:a,h:b,x:c,quien:d,q:pares(e),snap:t==='c'&&g?pares(g):null};});
const compras=A=>Gastos.todos('gasto').filter(g=>g.ins&&g.cant&&A[g.ins]&&!g.duda).map(g=>({id:g.id,t:'e',f:g.fecha,h:g.hora||'',x:g.tienda||g.que||'',quien:g.quien,m:g.m,q:{[g.ins]:g.cant*(g.pz||A[g.ins].pza)}}));
// ── Ventas: el día en vivo sale de Caja y lo cerrado, del Sheet ──
async function traer(forzar){
  if(cargando){if(forzar)otra=true;return;}if(!App.dentro||!forzar&&ventas&&Date.now()-vt<18e4)return;cargando=true;error='';const t0=Date.now();
  try{const r=await fetch(RM.SHEETS_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({tipo:'panel',solo:'ventas',clave:App.clave})}),d=await r.json();if(!d.ok)throw new Error(d.error||'No se pudieron leer las ventas');
    if(!PRUEBA&&ventas&&!Costos.sucio())await Costos.servidor({accion:'leer'}).then(x=>Costos.sucio()||Costos.alDia(x),()=>{}); // trae conteos y tickets que entraron desde otro lado
    ventas=d.productos.filter(r=>/^\d\d\/\d\d\/\d{4}$/.test(r[0])).map(r=>({f:r[0].slice(6)+'-'+r[0].slice(3,5)+'-'+r[0].slice(0,2),h:h24(r[1]),me:r[2],n:r[4],q:Number(String(r[5]).replace(',','.'))||0,ll:r[3]==='Uber Eats'||/llevar/i.test(r[2])}));
    const co=mas(hoy(),-120);pedidos=(d.ventas||[]).filter(r=>/^\d\d\/\d\d\/\d{4}$/.test(r[0])).map(r=>({f:r[0].slice(6)+'-'+r[0].slice(3,5)+'-'+r[0].slice(0,2),h:h24(r[1]),me:r[2],ll:r[3]==='Uber Eats'||/llevar/i.test(r[2])})).filter(p=>p.f>=co);vt=Date.now();for(const k in trans)if(trans[k].t<=t0)delete trans[k];}
  catch(e){error=e.message.includes('fetch')?'Sin conexión con Sheets':e.message;}
  finally{cargando=false;pintarSiPuede();if(otra){otra=false;traer(true);}}
}
const deCmd=c=>{const m=String(c.fecha||'').match(/^(\d\d)\/(\d\d)\/(\d{4})$/);return{f:m?m[3]+'-'+m[2]+'-'+m[1]:hoy(),h:h24(c.hora),ll:Caja.esUE(c)||/llevar/i.test(String(c.mesa))};};
// Al hacer el corte las comandas salen de Caja. Se siguen contando hasta volver a leer el Sheet
setInterval(()=>{const k=comandas,falta=Object.keys(antesK).filter(x=>!k[x]);falta.forEach(x=>trans[x]={t:Date.now(),c:antesK[x]});antesK={...k};if(falta.length&&App.dentro&&ventas)traer(true);},700);
// Un cierre en duda puede estar ya en el Sheet y seguir en la caja: se cuenta una sola vez
const yaEnSheet=c=>{if(!c.cierre||!c.cierre.duda)return false;const x=deCmd(c),me=Caja.esUE(c)?'Uber Eats':'Mesa '+c.mesa;return pedidos.some(p=>p.f===x.f&&p.h===x.h&&p.me===me);};
const enCaja=()=>[...Object.entries(comandas),...Object.entries(trans).filter(([k])=>!comandas[k]).map(([k,x])=>[k,x.c])].filter(([,c])=>!yaEnSheet(c)).map(([k,c])=>({c,me:'#'+k}));
const vivas=()=>enCaja().flatMap(({c,me})=>{const x={...deCmd(c),me};return Caja.personas(c).flatMap(p=>(p.items||[]).map(i=>({...x,n:i.nombre,q:+i.qty||0})));});
// Cuánto artículo se va en cada pedido por las bolsitas. null si falta un dato
const porPed=(b,a)=>{if(!a||!(b.kg>0&&b.sal>0&&b.ped>0))return null;const f=/^manojo/i.test(a.u)?b.peso:1;return f>0?b.ped*b.kg/b.sal/f:null;};
// ── El cálculo ──
const SINCOMIDA=/agua|cafe|electrolit|suero|jugo|refresco|coca|sprite|mundet|topo|galleta/;
// Qué bolsitas valían en ese momento. Sin fecha, las de hoy
const vig=(B,at)=>{const o={};B.forEach(b=>{if(!at||b.desde<=at)o[b.id2]=b;});return o;};
const clave=s=>s.h+'~'+nz(s.n).replace(/[|;:~]/g,' ')+'~'+(s.ll?1:0);
function calcular(){
  memo={};H=inv().filter(r=>r.t==='h');const A=articulos(),D=Costos.datos(),T=hoy(),mov=[...inv().filter(r=>'ps'.includes(r.t)&&r.t!=='k'),...compras(A)],C=inv().filter(r=>r.t==='c').sort((a,b)=>(a.f+a.h).localeCompare(b.f+b.h));
  const VV={};[...(ventas||[]),...vivas()].forEach(s=>{const k=s.f+clave(s)+'~'+s.me;if(VV[k])VV[k].q+=s.q;else VV[k]={...s};});const V=Object.values(VV),tot={};V.forEach(s=>{const k=s.f+clave(s);tot[k]=(tot[k]||0)+s.q;});
  const uso={},plan={},ev={},sin={},abiertos=new Set(),comida=new Set(),B=inv().filter(r=>r.t==='b').map(b=>({...b,uno:porPed(b,A[b.id2])})).sort((a,b)=>a.desde.localeCompare(b.desde)),Bh=vig(B),mete=(U,k,s,q)=>{const u=U[s.f]=U[s.f]||{};u[k]=(u[k]||0)+q;};
  const pone=(k,s,q)=>{mete(uso,k,s,q);(ev[k]=ev[k]||[]).push({f:s.f,h:s.h,q,k:s.n?clave(s):'',ll:s.ll});},suelta=(r,V,s,fn)=>{for(const k in r)if(!(V[k]&&V[k].uno&&(V[k].todos||s.ll)))fn(k,r[k]*s.q);};
  V.forEach(s=>{abiertos.add(s.f);const at=s.f+' '+s.h,r=receta(s.n,s.ll,at),K=Object.keys(r);uso[s.f]=uso[s.f]||{};
    if(!K.length&&s.f>=mas(T,-60)&&!Object.keys(receta(s.n,s.ll)).length)sin[s.n]=(sin[s.n]||0)+s.q;
    if(K.length?K.some(k=>A[k]&&A[k].g!=='Bebidas'&&A[k].g!=='Empaque'):!SINCOMIDA.test(nz(s.n)))comida.add(s.f+s.h+s.me);
    suelta(r,vig(B,at),s,(k,q)=>pone(k,s,q));suelta(receta(s.n,s.ll),Bh,s,(k,q)=>mete(plan,k,s,q));});
  // Lo que va en bolsitas se descuenta por pedido con comida, en lugar de lo que diga la receta
  const PD=[...pedidos,...enCaja().map(({c,me})=>({...deCmd(c),me}))].filter(p=>comida.has(p.f+p.h+p.me)),bol=(V,p,fn)=>{for(const k in V){const b=V[k];if(!b.uno||!(b.todos||p.ll))continue;fn(k,b.uno);if(b.bolsa&&A[b.bolsa])fn(b.bolsa,b.ped);}};
  PD.forEach(p=>{bol(vig(B,p.f+' '+p.h),p,(k,q)=>pone(k,p,q));bol(Bh,p,(k,q)=>mete(plan,k,p,q));});
  // ¿Este movimiento ya estaba cuando se contó?
  const antes=(m,c)=>m.f<c.f||m.f===c.f&&(m.h?m.h<=c.h:c.x!=='abrir');
  // Qué parte de una venta ya estaba cuando se contó. Una mesa abierta puede llevar platillos de antes y de después
  C.forEach(c=>{c.hs=new Set(Object.keys(c.snap||{}).map(k=>k.split('~')[0]+k.slice(-1)));});
  const parte=(e,c)=>{if(e.f!==c.f)return e.f<c.f?1:0;if(c.x!=='ahora')return c.x==='cierre'?1:0;if(e.h&&e.h>h5(c.h))return 0;if(!c.snap||!e.k||!c.hs.has(e.h+(e.ll?1:0)))return 1;return Math.min(1,(c.snap[e.k]||0)/tot[e.f+e.k]);};
  const suma=(id,a,b)=>{const o={ent:0,ven:0,coc:0,hec:0,sal:0};mov.forEach(m=>{const q=m.q[id];if(q===undefined||a&&antes(m,a)||b&&!antes(m,b))return;o[m.t==='e'?'ent':m.t==='s'?q>0?'hec':'sal':q>0?'hec':'coc']+=q;});(ev[id]||[]).forEach(e=>{o.ven+=e.q*((b?parte(e,b):1)-(a?parte(e,a):0));});o.neto=o.ent+o.hec+o.coc+o.sal-o.ven;return o;};
  const dif={};C.forEach(c=>dif[c.id]=[]);
  for(const id in A){
    const a=A[id],L=C.filter(c=>c.q[id]!==undefined),u=L[L.length-1];a.st=null;
    for(let i=1;i<L.length;i++){const s=suma(id,L[i-1],L[i]),esp=L[i-1].q[id]+s.neto,d=L[i].q[id]-esp,movido=s.ven+Math.max(0,-s.coc),tol=Math.max(movido*D.cfg.merma/100,/pieza|paquete|rollo/i.test(a.u)?1:.05);dif[L[i].id].push({a,esp,hay:L[i].q[id],d,pesos:d*a.cu,normal:Math.abs(d)<=tol+1e-9,movido,desde:L[i-1]});}
    if(u){a.s=suma(id,u);a.st=u.q[id]+a.s.neto;a.conteo=u;}
    // Consumo real entre conteos: corrige el de la receta y sirve para lo que no está en ninguna
    a.fac=1;a.dia=0;const c0=L.find(c=>c.f>=mas(T,-45));
    if(u&&c0&&c0!==u&&(Date.parse(u.f)-Date.parse(c0.f))/DIA>=6){const s=suma(id,c0,u),real=c0.q[id]+s.ent+s.hec-u.q[id],teo=s.ven+Math.max(0,-s.coc),n=[...abiertos].filter(f=>f>=c0.f&&f<=u.f).length||1;if(teo>0)a.fac=Math.min(1.5,Math.max(.75,real/teo));else if(real>0)a.dia=real/n;}
  }
  // Lo normal de cada día de la semana en las últimas 4
  const W=[0,1,2,3,4,5,6].map(()=>({})),nW=[0,0,0,0,0,0,0];
  for(let i=1;i<=28;i++){const f=mas(T,-i);if(!abiertos.has(f))continue;const w=dow(f);nW[w]++;for(const k in plan[f]||{})W[w][k]=(W[w][k]||0)+plan[f][k];}
  W.forEach((x,w)=>{for(const k in x)x[k]/=nW[w];});
  // Simula los próximos 200 días: lo que se vende baja lo cocido, y cuando no alcanza se hace otra tanda y baja lo crudo
  const st={},cum={},de={},tanda={};D.preps.forEach(p=>p.out.forEach(o=>de[o.id]=p));for(const id in A){
    // Lo que no se ha contado no dispara otra olla si de esa misma olla sí se contó algo
    const p=de[id];st[id]=A[id].st===null?(p&&!p.out.some(o=>A[o.id].st!==null)?0:Infinity):A[id].st;cum[id]=0;A[id].nec=0;A[id].fin=null;}
  const cerrado=C.some(c=>c.f===T&&c.x==='cierre');let hayUso=false;
  const toma=(id,q,f,i,pr)=>{const a=A[id];if(!a||!(q>0))return;const p=de[id];if(p&&pr<4){let g=0;if(!a.fin&&cum[id]+q>(a.st||0)+1e-6)a.fin=f;while(st[id]<q&&g++<40){const o=p.out.find(x=>x.id===id);if(!(o.rinde>0))break;if(!tanda[p.id])tanda[p.id]=f;p.ing.forEach(l=>toma(l.ref,l.q,f,i,pr+1));p.out.forEach(x=>st[x.id]+=x.rinde);}}st[id]-=q;cum[id]+=q;if(i<a.dias)a.nec+=q;if(!p&&st[id]<-1e-6&&!a.fin)a.fin=f;};
  for(let i=0;i<200;i++){const f=mas(T,i),w=W[dow(f)];if(!nW[dow(f)])continue;for(const id in A){const a=A[id];let q=(w[id]||0)*a.fac||a.dia;if(i===0)q=cerrado?0:Math.max(0,q-((plan[T]||{})[id]||0));if(q>0){hayUso=true;toma(id,q,f,i,0);}}}
  const aviso=[],lento=[],enReceta=new Set([...D.platos,...D.preps].flatMap(p=>[...p.ing,...(p.emp||[])].map(l=>l.ref)));Object.values(Bh).forEach(b=>{if(b.uno){enReceta.add(b.id2);enReceta.add(b.bolsa);}});Object.keys(receta('Ramen de Birria con Huevo Duro',true)).concat(Object.keys(receta('Quesabirria Harina Individual',true))).forEach(k=>enReceta.add(k));
  for(const id in A){
    const a=A[id];if(a.oculto){a.e=a.st===null?'sin':'ok';a.porDia=0;continue;}a.valor=a.st>0?a.st*a.cu:0;a.porDia=cum[id]/200;a.medido=enReceta.has(id)||C.some(c=>c.q[id]!==undefined&&(Date.parse(T)-Date.parse(c.f))/DIA>=14)&&C.filter(c=>c.q[id]!==undefined).length>1;
    if(a.st===null){a.e='sin';continue;}
    a.cubre=a.fin?(Date.parse(a.fin)-Date.parse(T))/DIA:Infinity;
    if(a.st<-1e-6)a.e='neg';else if(a.st<=0&&a.porDia>0||a.cubre<=a.avisa)a.e='ya';else if(a.cubre<=a.avisa+3)a.e='pronto';else if(hayUso&&a.medido&&a.st>0&&a.cubre>a.tope&&(a.pza===1||a.st>a.pza))a.e='lento';else a.e='ok';
    const falta=a.casa?0:a.nec-Math.max(0,a.st),paso=a.pza>1?a.pza:/pieza|paquete|rollo|manojo/i.test(a.u)?1:a.nec<2?.25:.5;a.pide=falta>0?Math.ceil(falta/paso-1e-6)*paso:0;
    if(a.e==='pronto'&&!a.casa&&!a.pide)a.e='ok'; // alcanza para los días que se compran
    if(a.casa?false:a.e==='ya'||a.e==='pronto'||a.e==='neg')aviso.push(a);if(a.e==='lento'&&!a.casa)lento.push(a);
  }
  aviso.sort((x,y)=>(x.e==='neg'?-1:x.cubre)-(y.e==='neg'?-1:y.cubre));lento.sort((x,y)=>y.valor-x.valor);
  return{A,C,B,Bh,PD,dif,mov,uso,sin,tanda,aviso,lento,T,cerrado,uber:Object.values(comandas).some(Caja.esUE),D};
}
// ── Textos ──
const cant=(a,q)=>{const x=Math.abs(q),s=q<0?'−':'';if(a.pza>1&&x>=a.pza-1e-6){const n=Math.floor(x/a.pza+1e-6),k=x-n*a.pza;return`${s}${n} ${a.por}${n===1?'':'s'}${k>.005?` y ${nm(k)} ${a.u}${Math.abs(k-1)<.005?'':'s'}`:''}`;}return`${s}${nm(x)} ${a.u}${a.u.length>3&&x!==1?'s':''}`;};
const EST={neg:['Falta registrar compra','nueva'],ya:['Comprar ya','nueva'],pronto:['Comprar pronto','cobrar'],lento:['Se mueve lento','off'],ok:['Bien','ok'],sin:['Sin contar','off']};
const eti=a=>{const[t,c]=a.casa&&(a.e==='ya'||a.e==='pronto')?['Hay que hacer',a.e==='ya'?'nueva':'cobrar']:a.casa&&a.e==='neg'?['Falta registrar lo que se hizo','nueva']:EST[a.e];return`<span class="eti ${c}">${t}</span>`;};
const alcanza=a=>a.e==='neg'?(a.casa?'Se vendió más de lo que hay registrado como cocinado':'Se usó más de lo que hay registrado'):a.fin?(a.st<=0?'Ya no hay':'Alcanza hasta '+(a.fin===M.T?'hoy':mas(a.fin,-1)<=M.T?'hoy':fl(mas(a.fin,-1),a.cubre>25?{weekday:undefined,month:'long'}:a.cubre>6?{month:'short'}:{}))):a.porDia?'Alcanza para más de 6 meses':a.medido?'Sin uso en las últimas 4 semanas':'No está en ninguna receta. Su uso sale de comparar conteos';
const fila=(a,der)=>`<button class="gfi" data-art="${esc(a.id)}"><span><b>${esc(a.n)}</b><small>${der?alcanza(a):`${a.st===null?'Falta contarlo':cant(a,a.st)+'. '+alcanza(a)}`}</small></span>${der||eti(a)}</button>`;
const dif$=n=>(n<0?'−':'+')+redondo(Math.abs(n));
const ult=()=>{for(let i=M.C.length-1;i>=0;i--)if(M.dif[M.C[i].id].length)return M.C[i];};
const dudas=()=>Gastos.todos('gasto').filter(g=>g.duda);
// Compras por revisar: con duda, sin hora el día de un conteo, o que parecen capturadas dos veces
function revisar(){
  const G=Gastos.todos('gasto'),L=dudas().map(g=>({g,t:'duda',x:g.duda})),no=new Set(inv().filter(r=>r.t==='n').map(r=>r.a+r.b));
  G.forEach(g=>{if(g.ins&&!g.duda&&!g.hora&&M.C.some(c=>c.f===g.fecha&&c.x!=='abrir'&&c.q[g.ins]!==undefined))L.push({g,t:'hora',c:ultC([g.ins],g.fecha).h,x:'Ese día contaron. Falta saber si fue antes o después del conteo'});});
  const cerca=(a,b)=>Math.abs(Date.parse(a.fecha)-Date.parse(b.fecha))<=DIA,Tk={};G.forEach(g=>{const k=tk(g.id);if(k)(Tk[k]=Tk[k]||[]).push(g);});
  G.filter(g=>!tk(g.id)&&g.m>0).forEach(g=>{for(const k in Tk){const T=Tk[k],t=T.reduce((s,x)=>s+x.m,0),y=T.find(x=>cerca(x,g)&&(Math.abs(x.m-g.m)<1&&(!g.ins||!x.ins||x.ins===g.ins)||Math.abs(t-g.m)<1));if(y&&!no.has(g.id+y.id))L.push({g,y,t:'doble',x:'Está a mano y también en un ticket. Se está sumando dos veces'});}});
  return L;
}
// ── Hoy ──
function vHoy(){
  if(!M.C.length)return`<div class="tarj pad"><h2>Empieza con un conteo</h2><p>Cuenten una vez todo lo que hay. Desde ahí el sistema suma las compras, resta lo vendido y avisa qué falta.</p><button class="btn rojo grande" data-i="primero" style="margin-top:14px">Hacer el primer conteo</button></div>${extra()}`;
  const c=ult(),L=M.C.filter(x=>x.f>mas(M.T,-7)).flatMap(c=>M.dif[c.id].map(x=>({...x,c}))),F=L.filter(x=>!x.normal&&x.d<0),So=L.filter(x=>!x.normal&&x.d>0),s=X=>X.reduce((a,x)=>a+x.pesos,0),val=Object.values(M.A).reduce((a,x)=>a+(x.oculto?0:x.valor||0),0),olla=M.D.preps.find(p=>p.out.some(o=>o.id==='CARNE')),cx=M.A.CARNE,cs=M.A.CONSOME,cp=M.aviso.filter(a=>a.pide>0);
  return`<div class="kpi">${[['Valor del inventario',redondo(val),'a precio de compra'],['Por comprar',cp.length,cp.length?redondo(cp.reduce((a,x)=>a+x.pide*x.cu,0))+' estimado':'nada urgente'],['Faltante',c?redondo(-s(F)):'',c?'en 7 días':'sale del segundo conteo'],['Sobrante',c?redondo(s(So)):'',c?'en 7 días':'sale del segundo conteo']].map(([a,b,d])=>`<div class="tarj"><p>${a}</p><p class="anton">${b===''?'Sin dato':b}</p><p>${d}</p></div>`).join('')}</div>
  ${!M.cerrado&&!M.uber?'<p class="av" style="margin:0">Los pedidos de Uber de hoy se descuentan cuando los registren en Caja.</p>':''}
  ${olla&&cx&&cx.st!==null?`<div class="tarj pad"><h2>Birria hecha</h2><div class="sum"><span>Carne cocida<small class="gris" style="display:block">${alcanza(cx)}</small></span><b>${cant(cx,cx.st)}</b></div>${cs&&cs.st!==null?`<div class="sum"><span>Consomé<small class="gris" style="display:block">${alcanza(cs)}</small></span><b>${cant(cs,cs.st)}</b></div>`:'<p class="av" style="margin:6px 0 0">Falta contar el consomé.</p>'}<p style="margin-top:6px">${M.tanda[olla.id]?`Con la venta normal, la próxima olla hace falta <b>${cuando(M.tanda[olla.id])}</b>.`:'No hace falta otra olla por ahora.'}</p></div>`:''}
  <div class="acc" style="margin:0">${M.D.preps.slice().reverse().map(p=>`<button class="btn" data-coc="${esc(p.id)}">Registrar ${esc(corto(p))}</button>`).join('')}<button class="btn" data-i="tiro">Registrar merma</button></div>
  <div class="tarj"><h2 style="padding:16px 18px 4px">Se va a acabar</h2>${M.aviso.slice(0,8).map(a=>fila(a)).join('')||'<p class="gris" style="padding:0 18px 16px">Nada en los próximos días.</p>'}${M.aviso.length?'<div class="pad" style="padding-top:12px"><a class="btn negro" style="width:100%" href="#inventario/comprar">Ver lista de compra</a></div>':''}</div>
  ${F.length||So.length?`<div class="tarj"><h2 style="padding:16px 18px 4px">No cuadró en los últimos 7 días</h2>${[...F,...So].sort((a,b)=>Math.abs(b.pesos)-Math.abs(a.pesos)).slice(0,8).map(x=>difFila(x,1)).join('')}</div>`:''}
  ${M.lento.length?`<div class="tarj"><h2 style="padding:16px 18px 4px">Se mueve lento</h2><p class="gris" style="padding:0 18px 8px">Hay ${redondo(M.lento.reduce((a,x)=>a+x.valor,0))} detenidos. No compren más de esto por ahora.</p>${M.lento.slice(0,8).map(a=>fila(a,`<b>${redondo(a.valor)}</b>`)).join('')}</div>`:''}${extra()}`;
}
const corto=p=>p.out.some(o=>o.id==='CARNE')?'olla':nz(p.n).includes('moli')?'molienda':p.n.toLowerCase();
const difFila=(x,dia)=>`<button class="gfi" data-art="${esc(x.a.id)}"><span><b>${esc(x.a.n)}</b><small>Debía haber ${cant(x.a,x.esp)} y había ${cant(x.a,x.hay)}${dia===1?'. '+fl(x.c.f)[0].toUpperCase()+fl(x.c.f).slice(1):''}</small></span><span style="text-align:right;flex:0 0 auto"><span class="eti ${x.normal?'ok':x.d<0?'nueva':'cobrar'}">${x.normal?'Normal':x.d<0?'Faltó':'Sobró'}</span><small>${Math.round(x.pesos)?dif$(x.pesos):''}</small></span></button>`;
function extra(){
  const n=revisar().length,S=Object.entries(M.sin).sort((a,b)=>b[1]-a[1]);
  return(n?`<a class="nota" style="margin:0;color:inherit" href="#inventario/tickets">${n===1?'Hay 1 compra':'Hay '+n+' compras'} por revisar</a>`:'')+(S.length?`<details class="tarj pad"><summary>${S.length===1?'1 producto vendido no descuenta':S.length+' productos vendidos no descuentan'} inventario</summary><p class="gris">No tienen receta en Costos. Vendidos en 60 días:</p>${S.map(([k,q])=>`<div class="sum"><span>${esc(k)}</span><b>${nm(q)}</b></div>`).join('')}</details>`:'');
}
// ── Contar ──
const lista=()=>Object.values(M.A).filter(a=>!a.oculto&&(solo==='todo'||a.diario));
const porGrupo=L=>Object.keys(GR).map(g=>[g,L.filter(a=>a.g===g).sort((a,b)=>a.n.localeCompare(b.n))]).filter(x=>x[1].length);
// Se decide cada vez que se abre: un celular puede quedarse con la página abierta todo el día
const momentoDe=hv=>{const h=new Date().getHours();return elegido===hoy()&&momento||(h>=17?'cierre':hv||h>=12?'ahora':'abrir');};
function vContar(){
  const hv=Object.keys(M.uso[M.T]||{}).length>0,mo=visto=momentoDe(hv),tarde=new Date().getHours()>=15;
  const campo=(a,k,u)=>`<label class="ivc"><input class="campo" inputmode="decimal" data-c="${esc(a.id)}|${k}" value="${esc((borr[a.id]||{})[k]??'')}" aria-label="${esc(a.n)}, ${esc(u)}"><small>${esc(u)}</small></label>`;
  return`${hayBorr()&&borrF!==hoy()?`<div class="tarj pad"><p><b>Hay un conteo sin guardar ${borrF?'del '+fl(borrF):'de otro día'}.</b> Las cantidades de abajo son de ese día.</p><div class="acc" style="margin:12px 0 0"><button class="btn rojo" data-i="borraB">Borrarlo y empezar</button><button class="btn" data-i="usaB">Usarlo hoy</button></div></div>`:''}<div class="tarj pad form"><div class="chips">${[['diario','Lo de diario'],['todo','Todo']].map(([k,t])=>`<button class="chip" data-solo="${k}" aria-pressed="${solo===k}">${t}</button>`).join('')}</div>
  <div><p class="leg">Cuándo están contando</p><div class="chips">${[['abrir','Antes de abrir'],['ahora','Ahora, seguimos vendiendo'],...(tarde?[['cierre','Al cierre, con todo vendido']]:[])].map(([k,t])=>`<button class="chip" data-mom="${k}" aria-pressed="${mo===k}">${t}</button>`).join('')}</div></div>${mo==='abrir'&&hv?'<p class="av" style="margin:0">Hoy ya hay ventas. Si cuentan ahora como antes de abrir, esas ventas se van a restar otra vez.</p>':mo==='ahora'?'<p class="gris">Desde esta hora se descuenta cada venta que entre a Caja. Si ya salió un pedido de Uber y no está en Caja, regístrenlo antes de guardar.</p>':mo==='cierre'&&hv&&!M.uber&&vivas().length?'<p class="av" style="margin:0">No hay pedidos de Uber registrados hoy. Si hubo, regístrenlos en Caja antes de ver qué faltó.</p>':''}
  <p class="gris">Anoten lo que ven. Si algo ya no hay, pongan 0. Lo que quede vacío no se cuenta.</p><div class="acc" style="margin:0"><button class="btn" data-i="nuevo">Agregar artículo</button><button class="btn" data-i="edita" aria-pressed="${edita}">${edita?'Terminar':'Cambiar o quitar'}</button></div></div>
  ${porGrupo(lista()).map(([g,L])=>`<div class="tarj"><h2 style="padding:16px 18px 4px">${g}</h2>${L.map(a=>`<div class="ivf"><b>${esc(a.n)}</b><div>${edita?`<button class="btn" data-cam="${esc(a.id)}" aria-label="Cambiar ${esc(a.n)}">Cambiar</button><button class="btn liso" data-qui="${esc(a.id)}" aria-label="Quitar ${esc(a.n)}">Quitar</button>`:a.pza>1?campo(a,'p',a.por+'s de '+nm(a.pza))+campo(a,'s','sueltas'):campo(a,'s',a.u)}</div></div>`).join('')}</div>`).join('')}
  ${edita?'':'<div class="guardar"><button class="btn rojo" data-i="contado">Guardar conteo</button></div>'}`;
}
// En kilos, "1,500" puede ser mil quinientos o uno y medio
const dudosa=(a,t)=>/^(kg|litro|manojo)$/.test(a.u)&&/^\s*\d{1,3},\d{3}\s*$/.test(t||'');
function guardarConteo(){
  if(v.querySelector('[data-malo]'))return toast('Hay una cantidad mal escrita, está en rojo',true);
  if(hayBorr()&&borrF!==hoy())return toast('Primero digan si usan o borran el conteo del otro día',true);
  const q={};Object.values(M.A).filter(a=>!a.oculto).forEach(a=>{const b=borr[a.id]||{},p=num(b.p),s=num(b.s);if(p===null&&s===null)return;q[a.id]=dudosa(a,b.s)?NaN:(p||0)*a.pza+(s||0);});
  const n=Object.keys(q).length,L=lista(),t=L.length,f=L.filter(a=>q[a.id]===undefined).length;if(!n)return toast('Todavía no anotan nada',true);if(Object.values(q).some(x=>Number.isNaN(x)))return toast('Hay una cantidad mal escrita',true);
  M=calcular();const hv=Object.keys(M.uso[M.T]||{}).length>0,mo=visto,ahora=hm();
  // Se guarda lo que está marcado en pantalla. Si la hora ya dice otra cosa, se pregunta una vez
  if(mo==='abrir'&&hv&&elegido!==hoy()&&avisado!=='abrir'){avisado='abrir';pintar();return toast('Ya hay ventas de hoy. Revisen cuándo están contando y vuelvan a guardar',true);}
  if(mo==='cierre'&&new Date().getHours()<16&&!confirm('Todavía es hora de venta. Lo que vendan hoy después de este conteo no se va a descontar. Guardar como cierre?'))return;
  if(f&&!confirm(`Faltan ${f} de ${t} por contar. Guardar así?`))return;
  const snap={};if(mo==='ahora')vivas().filter(s=>s.f===M.T&&s.h&&s.h<=h5(ahora)).forEach(s=>{const k=clave(s);snap[k]=(snap[k]||0)+s.q;});
  const id=nid(),h=mo==='abrir'&&hv&&ahora>'10:00:00'?'10:00:00':ahora;Gastos.poner([{id,r:[id,'inv',['c',hoy(),h,mo,sep(App.quien),junta(q),junta(snap)].join('|'),0]}]);tiraBorr();solo='diario';momento=elegido=avisado='';S.del('conteo_solo');M=calcular();tab='hoy';history.replaceState(null,'','#inventario');App.arg='';pintar();resultado(M.C.find(c=>c.id===id));
}
function resultado(c){
  const L=M.dif[c.id].slice().sort((a,b)=>a.pesos-b.pesos),mal=L.filter(x=>!x.normal),t=mal.reduce((a,x)=>a+x.pesos,0);
  abrirDlg('Conteo del '+fl(c.f),L.length?`<p>${mal.length?`${mal.length===1?'1 artículo no cuadró':mal.length+' artículos no cuadraron'}. Diferencia: <b>${dif$(t)}</b>.`:'Todo cuadró con lo vendido.'}</p><div class="tarj">${[...mal,...L.filter(x=>x.normal)].map(x=>difFila(x)).join('')}</div><p class="gris">Normal es hasta ${M.D.cfg.merma}% de lo que se usó, la merma que tienen en Costos. Si faltó algo, revisen primero que no haya una compra, una olla o un pedido de Uber sin registrar.</p>`:`<p>Quedaron contados ${Object.keys(c.q).length}. En el siguiente conteo sale qué faltó y qué sobró.</p>`);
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
function vExist(){return`<input class="campo" id="iB" placeholder="Buscar artículo" aria-label="Buscar artículo" value="${esc(busca)}"><div id="iL" class="ivl">${exL()}</div><button class="btn" data-i="nuevo">Agregar artículo</button>${Object.values(M.A).some(a=>a.oculto)?`<details class="tarj pad"><summary>Artículos que quitaron</summary>${Object.values(M.A).filter(a=>a.oculto).map(a=>`<button class="lnk" data-art="${esc(a.id)}">${esc(a.n)}</button>`).join(' ')}</details>`:''}`;}
const exL=()=>porGrupo(Object.values(M.A).filter(a=>!a.oculto&&nz(a.n).includes(nz(busca)))).map(([g,L])=>`<div class="tarj"><h2 style="padding:16px 18px 4px;display:flex;justify-content:space-between"><span>${g}</span><span>${redondo(L.reduce((s,a)=>s+(a.valor||0),0))}</span></h2>${L.map(a=>`<button class="gfi" data-art="${esc(a.id)}"><span><b>${esc(a.n)}</b><small>${a.st===null?'':alcanza(a)+'. '}${a.cu?pesos(a.cu)+' por '+esc(a.u):'Sin precio'}</small></span><span style="text-align:right;flex:0 0 auto"><b>${a.st===null?'':cant(a,a.st)}</b><small>${eti(a)}</small></span></button>`).join('')}</div>`).join('')||'<div class="tarj vacio">No hay nada con ese nombre.</div>';
function ficha(id){
  const a=M.A[id];if(!a)return;const P=Gastos.todos('gasto').filter(g=>g.ins===id&&g.cant&&g.m).sort((x,y)=>y.fecha.localeCompare(x.fecha)),pu=g=>g.m/g.cant,s=a.s,r=(t,q)=>q?`<div class="sum"><span>${t}</span><b>${q>0?'+':'−'}${cant(a,Math.abs(q))}</b></div>`:'';
  abrirDlg(a.n,`<div>${eti(a)} <span class="gris">${a.st===null?'':alcanza(a)}</span></div>
  ${a.st===null?'<p>Falta contarlo. Aparece en Contar.</p>':`<div><div class="sum"><span>Conteo del ${fl(a.conteo.f)}</span><b>${cant(a,a.conteo.q[id])}</b></div>${r('Compras',s.ent)}${r('Se hizo',s.hec)}${r('Usado en cocina',s.coc)}${r('Merma registrada',s.sal)}${r('Vendido',-s.ven)}<div class="sum t"><span>Debe haber</span><span>${cant(a,a.st)}</span></div></div>`}
  ${a.porDia?`<div class="sum"><span>Uso promedio</span><b>${cant(a,a.porDia*7)} por semana</b></div>`:''}${Math.abs(a.fac-1)>.08?`<p class="av" style="margin:0">Entre conteos se gasta ${Math.round(Math.abs(a.fac-1)*100)}% ${a.fac>1?'más':'menos'} de lo que dice la receta. Las compras ya lo toman en cuenta.</p>`:''}
  ${P.length?`<div><p class="leg">Últimas compras</p>${P.slice(0,5).map((g,i)=>{const b=P[i+1],c=b?pu(g)/pu(b)-1:0;return`<div class="sum"><span>${esc(fl(g.fecha,{weekday:undefined,month:'short'}))}${g.tienda?', '+esc(g.tienda):''}</span><span><b>${pesos(pu(g))}</b> por ${esc(a.por)}${Math.abs(c)>.01?` <b class="${c>0?'baja':'sube'}">${c>0?'+':''}${Math.round(c*100)}%</b>`:''}</span></div>`;}).join('')}</div>`:''}
  ${usoEn(a)}<div class="acc" style="margin:0">${a.casa&&!a.prep?`<button class="btn" data-hizo="${esc(a.id)}">Registrar lo que se hizo</button>`:''}<button class="btn" data-cam="${esc(a.id)}">Cambiar nombre o precio</button></div>
  <form class="form" id="iK">${a.casa?'':`<label>Comprar para cuántos días<input class="campo" id="kD" inputmode="numeric" value="${a.dias}"></label>`}<label class="fila" style="flex-direction:row"><input type="checkbox" id="kC" ${a.diario?'checked':''} style="width:24px;height:24px"> Contarlo diario</label><label class="fila" style="flex-direction:row"><input type="checkbox" id="kO" ${a.oculto?'checked':''} style="width:24px;height:24px"> Ya no lo usamos</label><button class="btn negro">Guardar</button></form>`);
  $('iK').onsubmit=e=>{e.preventDefault();const d=a.casa?0:num($('kD').value);if(!a.casa&&!(d>=1&&d<=180))return toast('Pon de 1 a 180 días',true);ponK(a,{dias:d||'',d:$('kC').checked,o:$('kO').checked});cerrarDlg();pintar();toast('Guardado');};
}
// ── Agregar, cambiar y quitar artículos ──
const HIZO='Se preparó';
const ponK=(a,x={})=>{const k='I-K-'+a.id,viejo=inv().find(r=>r.t==='k'&&r.id2===a.id)||{},y={dias:viejo.dias||'',d:a.diario,o:a.oculto,g:a.prep?'':a.g,...x};Gastos.poner([{id:k,r:[k,'inv',['k',a.id,y.dias,y.d?1:0,y.o?1:0,y.g].join('|'),0]}]);};
const usan=id=>{const D=Costos.datos();return[...D.platos,...D.preps].flatMap(p=>[...p.ing,...(p.emp||[])].filter(l=>l.ref===id).map(l=>({p,q:l.q})));};
const usoEn=a=>{const L=usan(a.id);return L.length?`<details><summary>Se usa en ${L.length===1?'1 receta':L.length+' recetas'}</summary>${L.map(({p,q})=>`<div class="sum"><span>${esc(p.n)}</span><b>${nm(q)} ${esc(a.u)}</b></div>`).join('')}</details>`:'';};
function articulo(id){
  const a=id&&M.A[id],i=a&&Costos.datos().insumos.find(x=>x.id===id),paq=a&&a.pza>1,suelto=a&&!a.prep&&a.pza===1&&/^(paquete|caja|rollo|bolsa)$/.test(a.por);
  abrirDlg(a?'Cambiar artículo':'Agregar artículo',`<form class="form" id="aF"><label>Nombre<input class="campo" id="aN" maxlength="50" value="${a?esc(a.n.replace(/\s+/g,' ')):''}" required></label>
  ${a&&a.prep?'':`<label>Dónde va<select class="campo" id="aG">${Object.keys(GR).map(g=>`<option ${g===(a?a.g:'Empaque')?'selected':''}>${g}</option>`).join('')}</select></label>
  ${a?'':`<label>Cómo lo cuentan<select class="campo" id="aU"><option value="pieza">Por pieza</option><option value="paquete">Por paquete o caja, con piezas adentro</option><option value="kg">Por kilo</option><option value="litro">Por litro</option></select></label>`}
  <label id="aPw" ${paq||suelto?'':'hidden'}>Piezas por ${a?esc(a.por):'paquete'}<input class="campo" id="aP" inputmode="decimal" value="${paq?a.pza:''}"></label>
  <label><span id="aL"></span><input class="campo" id="aC" inputmode="decimal" value="${i&&i.costo?i.costo:''}" placeholder="Opcional"></label>`}
  ${a?'':'<label class="fila" style="flex-direction:row"><input type="checkbox" id="aD" checked style="width:24px;height:24px"> Contarlo diario</label>'}<button class="btn rojo grande" id="aS">Guardar</button></form>`);
  const u=()=>{if(!$('aL'))return;const x=a?a.por:$('aU').value;$('aL').textContent='Cuánto pagan por '+(a&&i.cant!==1&&!paq?nm(i.cant)+' '+x:x)+' ($)';if(!a)$('aPw').hidden=x!=='paquete';};u();if($('aU'))$('aU').onchange=u;
  $('aF').onsubmit=async e=>{e.preventDefault();
    const n=limpio($('aN').value),g=$('aG')&&$('aG').value,un=a?a.por:$('aU').value,da=suelto&&num($('aP').value)>1,esP=a?paq||da:un==='paquete',pz=esP?num($('aP').value):1,c=$('aC')?num($('aC').value)||0:0;
    if(!n)return toast('Falta el nombre',true);if(suelto&&Number.isNaN(num($('aP').value))||esP&&!(pz>1))return toast('Pon cuántas piezas trae',true);if(!(c>=0))return toast('Revisa el precio',true);
    if(Object.values(M.A).some(x=>x.id!==id&&nz(x.n).replace(/[^a-z0-9]/g,'')===nz(n).replace(/[^a-z0-9]/g,'')))return toast('Ya hay un artículo con ese nombre',true);
    const nuevo=id||'I'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),diario=a?a.diario:$('aD').checked,b=$('aS');b.disabled=true;b.textContent='Guardando';
    try{await Costos.directo(t=>{
        if(a&&a.prep){const r=t.Salidas.find(r=>r[1]===id);if(r)r[2]=n;return;}
        const r=t.Insumos.find(r=>r[0]===nuevo);if(r){r[1]=n;r[3]=c;if(esP)r[4]=pz;}else t.Insumos.push([nuevo,n,un,c,esP?pz:1]);
      },[[a?'Cambió artículo '+a.n:'Artículo nuevo '+n,'',a?n:'']]);
      if(da){ // se contaba por paquete cerrado y ahora por pieza: lo anotado se convierte
        const x=Gastos.filas().filter(r=>r[1]==='inv'&&'cps'.includes(r[2][0])&&r[2][1]==='|').map(r=>{const p=String(r[2]).split('|'),q=pares(p[5]);if(q[id]===undefined)return null;q[id]*=pz;p[5]=junta(q);return{id:r[0],r:[r[0],'inv',p.join('|'),r[3]]};}).filter(Boolean);
        const y=Gastos.todos('gasto').filter(g=>g.ins===id&&g.pz===1).map(g=>({id:g.id,r:[g.id,'gasto',Gastos.datos({...g,pz}),g.m]}));if(x.length+y.length)Gastos.poner([...x,...y]);
      }else if(paq&&pz!==a.pza){const y=Gastos.todos('gasto').filter(g=>g.ins===id&&!g.pz).map(g=>({id:g.id,r:[g.id,'gasto',Gastos.datos({...g,pz:a.pza}),g.m]}));if(y.length)Gastos.poner(y);}
      ponK(a||{id:nuevo,diario,oculto:false,g},a?(g?{g}:{}):{});cerrarDlg();pintar();toast(a?'Cambiado':'Agregado: '+n);}
    catch(x){b.disabled=false;b.textContent='Guardar';toast('No se guardó: '+x.message,true);}
  };
}
function quitar(id){
  const a=M.A[id],L=usan(id);abrirDlg('Quitar '+a.n,`<p>${L.length?`Todavía lo usa la receta de ${esc(L.slice(0,3).map(x=>x.p.n).join(', '))}${L.length>3?' y '+(L.length-3)+' más':''}. Quitarlo de aquí no cambia la receta ni el costo.`:'No está en ninguna receta.'}</p>${a.diario?'<button class="btn grande" id="qD1">Solo del conteo diario</button>':''}<button class="btn rojo grande" id="qT1">Del inventario</button><p class="gris">Si lo quitan del inventario, lo pueden regresar en Existencias, en "Artículos que quitaron".</p>`);
  const h=x=>()=>{ponK(a,x);delete borr[id];guardaBorr();cerrarDlg();pintar();toast('Se quitó '+a.n);};if($('qD1'))$('qD1').onclick=h({d:false});$('qT1').onclick=h({d:false,o:true});
}
// Si ese día ya contaron el artículo, hay que saber si esto ya estaba contado; si no, se suma o se resta dos veces
const ultC=(ids,f)=>inv().filter(r=>r.t==='c'&&r.f===f&&ids.some(i=>r.q[i]!==undefined)).sort((a,b)=>b.h.localeCompare(a.h))[0];
const masS=h=>{const[a,b,c]=(h5(h)+':'+(h.slice(6)||'59')).split(':').map(Number),t=Math.min(86399,a*3600+b*60+c+1);return[t/3600,t/60%60,t%60].map(x=>String(Math.floor(x)).padStart(2,'0')).join(':');};
function pregunta(ids,f){const c=ultC(ids,f);return c?`<div data-preg="${esc(c.h)}"><p class="leg">Contaron a las ${h5(c.h)}. Esto ya estaba en ese conteo?</p><div class="chips"><button type="button" class="chip" data-ya="si" aria-pressed="false">Sí, ya estaba contado</button><button type="button" class="chip" data-ya="no" aria-pressed="false">No, fue después</button></div></div>`:'';}
const marca=b=>[...b.parentNode.children].forEach(x=>x.setAttribute('aria-pressed',x===b));
// null: no hace falta. undefined: falta contestar
const respuesta=e=>{const p=e&&e.querySelector('[data-preg]');if(!p)return null;const b=p.querySelector('[aria-pressed=true]');return b?b.dataset.ya==='si':undefined;};
// Hora que le toca según la respuesta: la del conteo si ya estaba, un segundo después si no
const horaDe=(e,ya)=>{const h=e.querySelector('[data-preg]').dataset.preg;return ya?h:masS(h);};
const cuandoH=()=>`<div class="par"><label>Día<input class="campo" type="date" id="pD" max="${hoy()}" value="${hoy()}"></label><label>Hora<input class="campo" type="time" id="pH" value="${h5(hm())}" data-era="${h5(hm())}"></label></div><div id="pQ"></div>`;
const pideQ=ids=>{const f=$('pD').value,h=$('pH').value,c=f&&ultC(ids,f);$('pQ').innerHTML=c&&h>=h5(c.h)?pregunta(ids,f):'';};
function cuandoL(){
  const f=$('pD').value,e=$('pH'),ya=respuesta($('pQ'));if(!f||f>hoy()||!e.value){toast('Revisa el día y la hora',true);return null;}
  if(ya===undefined){toast('Digan si ya estaba contado',true);return null;}
  const h=e.value===e.dataset.era&&f===hoy()?hm():e.value+':59',c=ya===null?'':horaDe($('pQ'),ya);return{f,h:ya===null?(h.endsWith(':59')?e.value:h):ya?c:h>c?h:c};
}
function preparo(id){
  const a=M.A[id];abrirDlg('Se hizo '+a.n,`<label>Cuánto salió (${esc(a.u)})<input class="campo" id="hC" inputmode="decimal"></label>${cuandoH()}<button class="btn rojo grande" id="hG">Guardar</button>`);pideQ([id]);
  $('dlgC').onchange=e=>{if(e.target.id==='pD'||e.target.id==='pH')pideQ([id]);};$('dlgC').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.ya)return marca(b);if(b.id!=='hG')return;const q=num($('hC').value);if(!(q>0))return toast('Revisa cuánto salió',true);const w=cuandoL();if(!w)return;const k=nid();$('dlgC').onclick=null;Gastos.poner([{id:k,r:[k,'inv',['s',w.f,w.h,HIZO,sep(App.quien),id+':'+q].join('|'),0]}]);cerrarDlg();pintar();toast('Registrado');};
}
// ── Recetas y bolsitas por pedido ──
const BOL=['ING006','ING007'];
const bolsas=()=>{const L=Object.values(M.Bh);BOL.forEach(id=>{if(M.A[id]&&!L.some(b=>b.id2===id))L.push({id2:id,kg:0,sal:0,ped:0,peso:0,todos:false,bolsa:''});});return L.filter(b=>M.A[b.id2]&&!b.fuera).sort((x,y)=>M.A[x.id2].n.localeCompare(M.A[y.id2].n));};
const pedDia=t=>{const d={};M.PD.forEach(p=>{if(p.f>=mas(M.T,-28)&&p.f<M.T){d[p.f]=d[p.f]||0;if(t||p.ll)d[p.f]++;}});const k=Object.values(d);return k.length?k.reduce((a,b)=>a+b,0)/k.length:0;};
function dice(b){
  const a=M.A[b.id2],man=/^manojo/i.test(a.u),kg=man||a.u==='kg',x=b.kg>0&&b.sal>0,u=porPed(b,a);
  const t=[];if(x)t.push(`Salen <b>${nm(b.sal/b.kg)} bolsas por ${kg?'kilo':esc(a.u)}</b>${kg?`, de ${nm(b.kg/b.sal*1000)} g cada una`:''}.`);
  if(x&&b.ped>0&&man&&!(b.peso>0))t.push('Falta cuánto pesa un manojo para poder descontarlo.');
  if(u){const n=pedDia(b.todos);t.push(`Cada pedido descuenta ${kg?nm(b.ped*b.kg/b.sal*1000)+' g':nm(u)+' '+esc(a.u)}.${n?` Con ${nm(n)} pedidos al día son ${nm(n*b.ped)} bolsas, ${kg?nm(n*b.ped*b.kg/b.sal)+' kg':cant(a,n*u)}.`:''}`);}
  return t.join(' ')||'Mientras falten datos se descuenta lo que dice la receta.';
}
const lineas=(L,plat)=>L.map(l=>{const a=M.A[l.ref],p=!a&&plat&&M.D.platos.find(x=>x.id===l.ref);return a?`${esc(a.n.replace(/\s+/g,' '))} ${nm(l.q)}${a.u==='pieza'?'':' '+esc(a.u)}`:p?`${l.q===1?'':nm(l.q)+' '}${esc(p.n)}`:'';}).filter(Boolean).join(', ');
function delMenu(){
  const o=new Map();for(const c of ['local','uber'])RM.menu[c].forEach(k=>k.items.forEach(i=>(i.v?i.v.map(x=>i.n+' '+x.l):i.sabores?i.sabores.map(x=>i.n+' '+x):[i.n]).forEach(n=>{if(!o.has(nz(n)))o.set(nz(n),n);})));
  return[...o].filter(([k])=>!M.D.platos.some(p=>nz(p.ml)===k||nz(p.mu)===k)).map(([k,n])=>({n,L:puente(k,M.D).filter(Boolean)})).filter(x=>!(x.L.length===1&&x.L[0].ref==='D12'));
}
function vRec(){
  const em=Object.values(M.A).filter(a=>a.g==='Empaque'&&!a.oculto&&a.u==='pieza'),S2=delMenu(),otros=Object.values(M.A).filter(a=>!a.oculto&&a.g!=='Empaque'&&!bolsas().some(b=>b.id2===a.id)).sort((a,b)=>a.n.localeCompare(b.n));
  return`<div class="tarj pad"><h2>Bolsitas por pedido</h2><p class="gris">Embolsen una tanda y anoten cuánto usaron y cuántas bolsas salieron. Luego pongan cuántas bolsas dan en cada pedido con comida. Lo que guarden cuenta desde ese momento. Si su bolsa no sale en la lista, pongan cuántas trae el paquete en Contar, Cambiar o quitar.</p></div>
  ${bolsas().map(b=>{const a=M.A[b.id2],man=/^manojo/i.test(a.u),kg=man||a.u==='kg',y=borrB[b.id2]||{},c=(k,t,x)=>`<label>${t}<input class="campo" data-b="${k}" inputmode="decimal" value="${esc(y[k]??(x||''))}"></label>`,td=y.todos!==undefined?y.todos==='todos':b.todos,bb=y.bolsa??b.bolsa;
    return`<form class="tarj pad form" data-bol="${esc(b.id2)}"><h2 style="margin:0">${esc(a.n)}</h2><div class="par">${c('kg',kg?'Kilos que embolsaron':'Cuánto envasaron ('+esc(a.u)+')',b.kg)}${c('sal','Bolsas que salieron',b.sal)}${c('ped','Bolsas por pedido',b.ped)}${man?c('peso','Kilos que pesa un manojo',b.peso):''}</div>
    <div class="par"><label>En qué pedidos<select class="campo" data-b="todos"><option value="">Uber y llevar</option><option value="todos" ${td?'selected':''}>Todos</option></select></label><label>Bolsa o vasito que usan<select class="campo" data-b="bolsa"><option value="">No descontar</option>${em.map(x=>`<option value="${esc(x.id)}" ${x.id===bb?'selected':''}>${esc(x.n)}</option>`).join('')}</select></label></div>
    <p data-dice>${dice(b)}</p>${borrB[b.id2]?'<p class="av" style="margin:0">Falta guardar lo que escribieron.</p>':''}<div class="acc" style="margin:0"><button class="btn negro">Guardar</button>${b.id?`<button type="button" class="btn liso" data-bq="${esc(b.id2)}">${BOL.includes(b.id2)?'Vaciar':'Quitar'}</button>`:''}</div></form>`;}).join('')}
  <label class="tarj pad form">Agregar otra cosa que den en bolsita o vasito<select class="campo" id="bN"><option value="">Elegir</option>${otros.map(a=>`<option value="${esc(a.id)}">${esc(a.n)}</option>`).join('')}</select></label>
  <div class="tarj"><h2 style="padding:16px 18px 4px">Recetas</h2><p class="gris" style="padding:0 18px 8px">Esto es lo que descuenta cada venta. El empaque solo se descuenta en Uber y para llevar.</p>${M.D.platos.map(p=>`<button class="gfi" data-rec="${esc(p.id)}"><span><b>${esc(p.n)}</b><small>${lineas(p.ing,true)||'Sin ingredientes'}</small><small>${p.emp.length?'Empaque: '+lineas(p.emp):p.ing.some(l=>M.D.platos.some(x=>x.id===l.ref))?'Empaque: el de lo que incluye':'Sin empaque'}</small></span><span class="lnk" style="flex:none">Ajustar</span></button>`).join('')}</div>
  ${S2.length?`<div class="tarj"><h2 style="padding:16px 18px 4px">Del menú, sin receta propia</h2>${S2.map(x=>`<button class="gfi" data-cre="${esc(x.n)}"><span><b>${esc(x.n)}</b><small>${x.L.length?'Por ahora descuenta como '+(lineas(x.L.filter(l=>l.q>0),true))+(x.L.some(l=>l.q<0)?', sin '+lineas(x.L.filter(l=>l.q<0)).replace(/ −?-?[\d.]+$/,'').toLowerCase():''):'No descuenta nada'}</small></span><span class="lnk" style="flex:none">Crear receta</span></button>`).join('')}</div>`:''}`;
}
const leeB=f=>{const o={id2:f.dataset.bol},g=k=>{const e=f.querySelector(`[data-b=${k}]`);return e?e.value:'';};['kg','sal','ped','peso'].forEach(k=>o[k]=num(g(k)));o.todos=g('todos')==='todos';o.bolsa=g('bolsa');return o;};
function guardaB(f){const o=leeB(f);if(['kg','sal','ped','peso'].some(k=>Number.isNaN(o[k])||o[k]<0))return toast('Hay una cantidad mal escrita',true);delete borrB[o.id2];ponB(o);pintar();toast('Guardado');}
const ponB=o=>{const k=nid();Gastos.poner([{id:k,r:[k,'inv',['b',o.id2,o.kg||'',o.sal||'',o.ped||'',o.peso||'',o.fuera?'fuera':o.todos?'todos':'llevar',o.bolsa||'',hoy()+' '+hm()].join('|'),0]}]);};
function previa(n){memo={};const a=receta(n,false),b=receta(n,true),L=o=>Object.entries(o).filter(([,q])=>Math.abs(q)>1e-9).map(([ref,q])=>({ref,q}));return{ing:L(a),emp:L(Object.fromEntries(Object.keys(b).map(k=>[k,b[k]-(a[k]||0)])))};}
const versiones=L=>{const at=hoy()+' '+hm(),j=x=>junta(Object.fromEntries(x.map(l=>[l.ref,l.q])));Gastos.poner(L.map(x=>{const k=nid();return{id:k,r:[k,'inv',['h',x.id,at,j(x.ing),j(x.emp)].join('|'),0]};}));};
function crear(n){
  const D=M.D,L=puente(nz(n),D).filter(Boolean);let ing=L.map(l=>({ref:l.ref,q:l.q})),emp=[];
  if(ing.some(l=>l.q<0)){const a=receta(n,false),b=receta(n,true),lim=o=>Object.entries(o).filter(([,q])=>q>1e-9).map(([ref,q])=>({ref,q:+q.toFixed(4)}));ing=lim(a);emp=lim(Object.fromEntries(Object.keys(b).map(k=>[k,b[k]-(a[k]||0)])));}
  Costos.nuevo(n,ing,emp);
}
// ── Olla, molienda y merma ──
function cocinar(pid){
  const p=M.D.preps.find(x=>x.id===pid),n=id=>M.A[id]||{n:'Insumo borrado',u:''},ids=[...p.out.map(o=>o.id),...p.ing.map(l=>l.ref)],val=q=>+q.toFixed(3);
  abrirDlg('Registrar '+corto(p),`<label>Cuántas<input class="campo" id="pT" inputmode="decimal" value="1"></label><div><p class="leg">Qué salió</p><div class="par">${p.out.map(o=>`<label>${esc(o.n)} (${esc(o.u)})<input class="campo" data-o="${esc(o.id)}" data-uno="${o.rinde}" inputmode="decimal" value="${val(o.rinde)}"></label>`).join('')}</div></div>
  <details><summary>Qué se usó</summary><div class="par">${p.ing.map(l=>`<label>${esc(n(l.ref).n)} (${esc(n(l.ref).u)})<input class="campo" data-g="${esc(l.ref)}" data-uno="${l.q}" inputmode="decimal" value="${val(l.q)}"></label>`).join('')}</div></details>${cuandoH()}<button class="btn rojo grande" id="pG">Guardar</button>`);pideQ(ids);
  const t=()=>{const x=num($('pT').value),ok=x>0&&x<=20;$('pT').style.borderColor=ok?'':'var(--rojo)';return ok?x:0;};
  $('dlgC').oninput=e=>{const i=e.target;if(i.dataset.uno)i.dataset.tocado=1;else if(i.id==='pT'){const x=t();if(x)$('dlgC').querySelectorAll('[data-uno]').forEach(c=>{if(!c.dataset.tocado)c.value=val(c.dataset.uno*x);});}};
  $('dlgC').onchange=e=>{if(e.target.id==='pD'||e.target.id==='pH')pideQ(ids);};
  $('dlgC').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.ya)return marca(b);if(b.id!=='pG')return;if(!t())return toast('Revisa cuántas fueron, por ejemplo 1 o 0.5',true);
    const q={};let mal=false;$('dlgC').querySelectorAll('[data-g],[data-o]').forEach(i=>{const x=num(i.value);if(x===null||Number.isNaN(x)){mal=true;return;}const id=i.dataset.o||i.dataset.g;if(x)q[id]=(q[id]||0)+(i.dataset.o?x:-x);});if(mal)return toast('Revisa las cantidades',true);
    const w=cuandoL();if(!w)return;const id=nid();$('dlgC').onclick=null;Gastos.poner([{id,r:[id,'inv',['p',w.f,w.h,p.id,sep(App.quien),junta(q)].join('|'),0]}]);cerrarDlg();pintar();toast('Se registró la '+corto(p));};
}
function tirar(){
  const L=Object.values(M.A).filter(a=>!a.oculto).sort((a,b)=>(b.diario-a.diario)||a.n.localeCompare(b.n));let mot='Se echó a perder';
  abrirDlg('Registrar merma',`<label>Qué<select class="campo" id="tA">${L.map(a=>`<option value="${esc(a.id)}">${esc(a.n)}, ${esc(a.u)}</option>`).join('')}</select></label><label>Cuánto<input class="campo" id="tC" inputmode="decimal"></label><div><p class="leg">Por qué</p><div class="chips" id="tM">${['Se echó a perder','Comida del equipo','Pedido repuesto','Se cayó'].map(m=>`<button type="button" class="chip" aria-pressed="${m===mot}">${m}</button>`).join('')}</div></div>${cuandoH()}<button class="btn rojo grande" id="tG">Guardar</button>`);
  const Q=()=>pideQ([$('tA').value]);Q();$('dlgC').onchange=e=>{if(['tA','pD','pH'].includes(e.target.id))Q();};
  $('dlgC').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.ya)return marca(b);if(b.parentNode.id==='tM'){mot=b.textContent;marca(b);return;}if(b.id!=='tG')return;const q=num($('tC').value);if(!(q>0))return toast('Revisa cuánto',true);const w=cuandoL();if(!w)return;const id=nid();$('dlgC').onclick=null;Gastos.poner([{id,r:[id,'inv',['s',w.f,w.h,mot,sep(App.quien),$('tA').value+':-'+q].join('|'),0]}]);cerrarDlg();pintar();toast('Merma registrada');};
}
// ── Tickets ──
const tk=id=>{const m=String(id).match(/^G-T(.+)-\d+$/);return m&&m[1];};
function vTickets(){
  const G=Gastos.todos('gasto').filter(g=>tk(g.id)),T={};G.forEach(g=>(T[tk(g.id)]=T[tk(g.id)]||[]).push(g));const Du=revisar();
  return`<div class="tarj pad"><h2>Subir tickets</h2><p>Suban la foto completa y derecha a la carpeta de Drive. Se leen dos veces al día y entran solos a Inventario y a Gastos.</p><a class="btn rojo grande" style="margin-top:12px" href="${CARPETA}" target="_blank" rel="noopener">Abrir carpeta de tickets</a><p class="gris" style="margin-top:10px">Si suben la foto, no capturen la misma compra en Gastos.</p></div>
  ${Du.length?`<div class="tarj"><h2 style="padding:16px 18px 4px">Por revisar</h2>${Du.map(({g,y,t,x,c})=>t==='duda'?`<button class="gfi" data-duda="${esc(g.id)}"><span><b>${esc(g.que||'Ticket')}</b><small>${esc(x)}. No cuenta en inventario hasta corregirlo</small></span><b>${g.m?pesos(g.m):'Ver'}</b></button>`:`<div class="pad" style="border-top:1px solid var(--linea)"><b>${esc(g.que||g.cat)}, ${pesos(g.m)}</b><p class="gris">${esc(x)}.</p><div class="acc" style="margin:10px 0 0">${t==='hora'?`<button class="btn" data-hor="${esc(g.id)}|${c}">Ya estaba contado</button><button class="btn" data-hor="${esc(g.id)}|${masS(c)}">Fue después</button>`:`<button class="btn" data-bg="${esc(g.id)}">Borrar la de mano</button><button class="btn" data-dos="${esc(g.id)}|${esc(y.id)}">Son dos compras</button>`}</div></div>`).join('')}</div>`:''}
  ${Object.entries(T).sort((a,b)=>b[1][0].fecha.localeCompare(a[1][0].fecha)).slice(0,40).map(([id,L])=>`<details class="tarj pad"><summary>${esc(L[0].tienda||'Ticket')}, ${esc(fl(L[0].fecha,{weekday:undefined,month:'long'}))}: ${pesos(L.reduce((s,g)=>s+g.m,0))}</summary>${L.map(g=>`<div class="sum"><span>${esc(g.que)}${g.ins&&M.A[g.ins]?`<small class="gris" style="display:block">${esc(M.A[g.ins].n)}, ${nm(g.cant)} ${esc(M.A[g.ins].por)}</small>`:''}</span><span>${pesos(g.m)} <button class="lnk" data-duda="${esc(g.id)}">Corregir</button></span></div>`).join('')}<a class="lnk" href="https://drive.google.com/file/d/${esc(id)}/view" target="_blank" rel="noopener">Ver foto</a></details>`).join('')||'<div class="tarj vacio">Aquí aparecen los tickets ya leídos.</div>'}`;
}
function corregir(id){
  const g=Gastos.todos('gasto').find(x=>x.id===id);if(!g)return;const f=tk(id),L=Object.values(M.A).filter(a=>!a.casa).sort((a,b)=>a.n.localeCompare(b.n));
  abrirDlg('Corregir compra',`${g.duda?`<p class="av" style="margin:0">${esc(g.duda)}</p>`:''}<form class="form" id="qF"><label>Qué es<input class="campo" id="qQ" maxlength="60" value="${esc(g.que)}"></label><div class="par"><label>Pagaron ($)<input class="campo" id="qM" inputmode="decimal" value="${g.m||''}"></label><label>Día<input class="campo" id="qD" type="date" max="${hoy()}" value="${esc(g.fecha)}" required></label></div>
  <label>Artículo del inventario<select class="campo" id="qI"><option value="">No es del inventario</option>${L.map(a=>`<option value="${esc(a.id)}" ${a.id===g.ins?'selected':''}>${esc(a.n)}</option>`).join('')}</select></label><label><span id="qU"></span><input class="campo" id="qC" inputmode="decimal" value="${g.cant||''}"></label>
  <label>Categoría<select class="campo" id="qK">${Gastos.categorias.map(c=>`<option ${c===g.cat?'selected':''}>${c}</option>`).join('')}</select></label><div id="qP"></div><button class="btn rojo grande">Guardar</button><button type="button" class="btn liso" id="qB">Borrar compra</button>${f?`<a class="btn" href="https://drive.google.com/file/d/${esc(f)}/view" target="_blank" rel="noopener">Ver foto</a>`:''}</form>`);
  const u=()=>{const a=M.A[$('qI').value];$('qU').textContent=a?'Cuántos ('+(a.pza>1?a.por+' de '+nm(a.pza)+' '+a.u+'s':a.u)+')':'Cantidad';$('qC').disabled=!a;$('qP').innerHTML=a&&!(g.hora&&!g.duda&&a.id===g.ins)?g.hora?'':pregunta([a.id],$('qD').value):'';};u();$('qI').onchange=$('qD').onchange=u;
  $('dlgC').onclick=e=>{const b=e.target.closest('[data-ya]');if(b)marca(b);};$('qB').onclick=()=>{if(!confirm('Borrar esta compra? También se quita de Gastos.'))return;Gastos.poner([{id,que:(g.que||g.cat)+' '+pesos(g.m)}]);cerrarDlg();pintar();toast('Borrada');};
  $('qF').onsubmit=e=>{e.preventDefault();const m=num($('qM').value)||0,i=$('qI').value,n=num($('qC').value),d=$('qD').value;if(Number.isNaN(m)||i&&!(n>0)||d>hoy())return toast('Revisa las cantidades y el día',true);const ya=respuesta($('qP'));if(ya===undefined)return toast('Digan si ya estaba contado',true);
    Gastos.poner([{id,r:[id,'gasto',Gastos.datos({...g,hora:ya===null?g.hora:horaDe($('qP'),ya),pz:i?M.A[i].pza:0,fecha:d,cat:$('qK').value,que:$('qQ').value,ins:i,cant:i?n:'',duda:''}),RM.r2(m)]}]);cerrarDlg();pintar();toast('Corregido');};
}
// ── Historial ──
function vHist(){
  const E=[...M.C,...M.mov].sort((a,b)=>(b.f+(b.h||'12:00')).localeCompare(a.f+(a.h||'12:00'))).slice(0,80);if(!E.length)return'<div class="tarj vacio">Aquí quedan los conteos, las compras y las ollas.</div>';
  const tit=m=>m.t==='c'?'Conteo '+(m.x==='abrir'?'antes de abrir':m.x==='ahora'?'durante el día':'al cierre'):m.t==='e'?'Compra':m.t==='p'?(p=>p?corto(p)[0].toUpperCase()+corto(p).slice(1):'Cocina')(M.D.preps.find(p=>p.id===m.x)):m.x===HIZO?HIZO:'Merma: '+m.x;
  const que=m=>{if(m.t==='c'){const L=M.dif[m.id],t=L.filter(x=>!x.normal).reduce((a,x)=>a+x.pesos,0);const n=Object.keys(m.q).length;return n+(n===1?' artículo':' artículos')+(L.length?Math.abs(t)<1?', cuadró':', diferencia '+dif$(t):'');}return Object.entries(m.q).filter(([k,q])=>m.t!=='p'||q>0).map(([k,q])=>(M.A[k]?M.A[k].n+' '+cant(M.A[k],Math.abs(q)):'Artículo borrado')).join(', ');};
  let d='';return`<div class="tarj">${E.map(m=>{const t=m.f!==d?`<p class="per" style="padding:14px 18px 4px">${fl(m.f,{month:'long'})}</p>`:'';d=m.f;return t+`<button class="gfi" data-mov="${esc(m.id)}"><span><b>${esc(tit(m))}</b><small>${esc([que(m),m.t==='e'&&(m.h==='00:00'||m.h==='23:59')?'':h5(m.h),m.quien].filter(Boolean).join(', '))}</small></span>${m.t==='e'?`<b>${pesos(m.m)}</b>`:''}</button>`;}).join('')}</div>`;
}
function verMov(id){
  const m=[...M.C,...M.mov].find(x=>x.id===id);if(!m)return;if(m.t==='e')return corregir(id);
  if(m.t==='c')resultado(m);else abrirDlg(m.t==='p'?'Lo que se cocinó':m.x===HIZO?HIZO:'Merma: '+m.x,Object.entries(m.q).map(([k,q])=>`<div class="sum"><span>${esc((M.A[k]||{n:'Artículo borrado'}).n)}</span><b>${q>0?'+':'−'}${M.A[k]?cant(M.A[k],Math.abs(q)):nm(Math.abs(q))}</b></div>`).join(''));
  const b=document.createElement('button');b.className='btn liso';b.textContent='Borrar este registro';b.onclick=()=>{if(!confirm('Borrar este registro? Las existencias se recalculan.'))return;Gastos.poner([{id,que:m.t==='c'?'un conteo de inventario':m.t==='p'?'una olla':'una merma'}]);cerrarDlg();pintar();toast('Borrado');};$('dlgC').append(b);
}
// ── Pintar ──
const VI={hoy:vHoy,contar:vContar,recetas:vRec,comprar:vComprar,existencias:vExist,tickets:vTickets,historial:vHist};
const est=()=>PRUEBA?'<span>Prueba: no se guarda</span>':Gastos.pendientes()?`<span>Falta subir ${Gastos.pendientes()}</span><button class="btn" data-i="subir">Subir</button>`:'';
const guardado=()=>{if($('iEst'))$('iEst').innerHTML=est();};
const huella=()=>JSON.stringify([Object.entries(comandas).map(([k,c])=>[k,c.total,c.hora]),Object.keys(trans),vt,hoy()]);
function pintar(){
  if(App.vista!=='inventario'||!App.dentro)return;tab=VI[App.arg]?App.arg:'hoy';
  const cab=`<header class="tit"><h1>Inventario</h1><div id="iEst" class="gest" role="status">${est()}</div></header><nav class="chips gtab" aria-label="Partes del inventario">${[['hoy','Hoy'],['contar','Contar'],['comprar','Comprar'],['recetas','Recetas'],['existencias','Existencias'],['tickets','Tickets'],['historial','Historial']].map(([k,t])=>`<a class="chip" href="#inventario/${k}" ${k===tab?'aria-current="page"':''}>${t}</a>`).join('')}</nav>`;
  if(!ventas){v.innerHTML=cab+`<div class="tarj vacio">${error?esc(error)+'<br><br><button class="btn" data-i="otra">Intentar otra vez</button>':'Leyendo las ventas'}</div>`;traer();return;}
  M=calcular();firma=huella();v.innerHTML=cab+(error?`<p class="av" style="margin:0">No se pudieron actualizar las ventas: ${esc(error)}.</p>`:'')+VI[tab]();
}
function pintarSiPuede(){if(App.vista!=='inventario'||!App.dentro||$('dlg').open||(tab==='contar'||tab==='recetas')&&M||v.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName))return;pintar();}
setInterval(()=>{if(App.vista!=='inventario'||!App.dentro||document.hidden||!ventas)return;if(Date.now()-vt>18e4&&!error)traer();if(huella()!==firma)pintarSiPuede();},4000);
v.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.art)ficha(d.art);else if(d.coc)cocinar(d.coc);else if(d.duda)corregir(d.duda);else if(d.mov)verMov(d.mov);
  else if(d.cam)articulo(d.cam);else if(d.qui)quitar(d.qui);else if(d.rec)Costos.abrir(d.rec);else if(d.cre)crear(d.cre);
  else if(d.bq){if(confirm('Se vacían estos datos y desde ahora se descuenta lo que dice la receta. Seguir?')){delete borrB[d.bq];ponB({id2:d.bq,fuera:!BOL.includes(d.bq)});pintar();}}
  else if(d.solo){solo=d.solo;S.set('conteo_solo',solo);pintar();}else if(d.mom){momento=d.mom;elegido=hoy();pintar();}
  else if(d.i==='primero'){solo='todo';S.set('conteo_solo',solo);location.hash='#inventario/contar';}else if(d.i==='contado')guardarConteo();else if(d.i==='tiro')tirar();else if(d.i==='wa')whats();else if(d.i==='otra'){error='';pintar();}else if(d.i==='subir')Gastos.subir();
  else if(d.i==='borraB'){tiraBorr();pintar();}else if(d.i==='usaB'){borrF=hoy();guardaBorr();pintar();}
  else if(d.hor){const[id,h]=d.hor.split('|'),g=Gastos.todos('gasto').find(x=>x.id===id);if(g){Gastos.poner([{id,r:[id,'gasto',Gastos.datos({...g,hora:h}),g.m]}]);pintar();toast('Listo');}}
  else if(d.bg){const g=Gastos.todos('gasto').find(x=>x.id===d.bg);if(g&&confirm('Borrar la compra capturada a mano de '+pesos(g.m)+'?')){Gastos.poner([{id:g.id,que:(g.que||g.cat)+' '+pesos(g.m)}]);pintar();}}
  else if(d.dos){const k=nid();Gastos.poner([{id:k,r:[k,'inv','n|'+d.dos,0]}]);pintar();}
  else if(d.i==='nuevo')articulo();else if(d.i==='edita'){edita=!edita;pintar();}
});
$('dlg').addEventListener('click',e=>{const b=e.target.closest('[data-art],[data-cam],[data-hizo]');if(b&&App.vista==='inventario'){const d=b.dataset;$('dlgC').onclick=$('dlgC').onchange=$('dlgC').oninput=null;d.art?ficha(d.art):d.cam?articulo(d.cam):preparo(d.hizo);}});
v.addEventListener('submit',e=>{e.preventDefault();if(e.target.dataset.bol)guardaB(e.target);});
v.addEventListener('change',e=>{if(e.target.id==='bN'&&e.target.value){ponB({id2:e.target.value});pintar();}});
$('dlg').addEventListener('close',()=>{if(App.vista==='inventario'){$('dlgC').onclick=$('dlgC').onchange=$('dlgC').oninput=null;}});
v.addEventListener('input',e=>{
  const t=e.target;if(t.id==='iB'){busca=t.value;$('iL').innerHTML=exL();return;}
  const fb=t.closest('[data-bol]');if(fb){(borrB[fb.dataset.bol]=borrB[fb.dataset.bol]||{})[t.dataset.b]=t.value;const o=leeB(fb);['kg','sal','ped','peso'].forEach(k=>{if(!(o[k]>0))o[k]=0;});fb.querySelector('[data-dice]').innerHTML=dice(o);return;}
  if(!t.dataset.c)return;const[id,k]=t.dataset.c.split('|'),n=num(t.value),dud=dudosa(M.A[id],t.value);if(Number.isNaN(n)||dud){if(dud)toast('Usen punto para los decimales, por ejemplo 1.5',true);t.dataset.malo=1;t.style.borderColor='var(--rojo)';}else{delete t.dataset.malo;t.style.borderColor='';}
  borr[id]={...borr[id],[k]:t.value};guardaBorr();
});
App.vistas.inventario={pintar(){const viejo=ventas&&Date.now()-vt>6e4;pintar();if(viejo)traer(true);Gastos.subir();}};
return{calcular,receta,pintar,guardado,pregunta,horaDe,marca,respuesta,previa,versiones,estado:()=>M,empaques:()=>new Set(Object.values(articulos()).filter(a=>a.g==='Empaque'&&!a.oculto).map(a=>a.id)),esEmpaque:id=>ponK({id,diario:true,oculto:false,g:'Empaque'})};
})();
