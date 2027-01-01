// Costos y recetas: los mismos cálculos de costos.html
const Costos=(()=>{
const m2=n=>'$'+(n||0).toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
const pc=n=>(n*100).toFixed(1)+'%';
const APPS={uber:'Uber Eats',rappi:'Rappi',didi:'DiDi Food'};
let C=null,base='',rev=0,ajenos=[],abierto=null,cambios=[],buscar='';
async function servidor(o){
  let r;try{r=await fetch(RM.SHEETS_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({tipo:'costos',clave:App.clave,quien:App.quien,...o})});}
  catch(e){throw new Error('Sin conexión con Sheets');}
  let d;try{d=await r.json();}catch(e){throw new Error('Sheets no respondió bien');}
  if(d.ventas!==undefined)throw new Error('Falta publicar el código nuevo en Apps Script');
  if(!d.ok){const e=new Error(d.error||'No se pudo');e.viejo=d.viejo;throw e;}
  return d;
}
// ── Datos ──
function armar(d){
  const T=d.tablas,L=(id,t)=>T.Renglones.filter(r=>r[0]===id&&r[1]===t).map(r=>({ref:String(r[2]),q:Number(r[3])||0})), n=v=>v===''||v==null?null:Number(v);
  C={cfg:{tarjeta:+d.cfg.tarjeta,merma:+d.cfg.merma,uber:+d.cfg.uber,rappi:+d.cfg.rappi,didi:+d.cfg.didi},
    insumos:T.Insumos.map(r=>({id:r[0],n:String(r[1]),u:String(r[2]),costo:Number(r[3])||0,cant:Number(r[4])||0})),
    preps:T.Preparaciones.map(r=>({id:r[0],n:String(r[1]),merma:Number(r[2])||0,ing:L(r[0],'ing'),out:T.Salidas.filter(s=>s[0]===r[0]).map(s=>({id:s[1],n:String(s[2]),pct:Number(s[3]),rinde:Number(s[4]),u:String(s[5])}))})),
    platos:T.Platillos.map(r=>({id:r[0],n:String(r[1]),local:n(r[2]),uber:n(r[3]),rappi:n(r[4]),didi:n(r[5]),ml:String(r[6]),mu:String(r[7]),nota:String(r[8]),ing:L(r[0],'ing'),emp:L(r[0],'emp')}))};
  ajenos=T.Renglones.filter(r=>['gasto','fijo','venta','inv'].includes(r[1]));Gastos.tomar(T);
  rev=d.rev;cambios=d.cambios||[];base=JSON.stringify(C);
}
function tablas(){
  const v=x=>x==null?'':x,R=[];
  C.preps.forEach(p=>p.ing.forEach(l=>R.push([p.id,'ing',l.ref,l.q])));
  C.platos.forEach(p=>['ing','emp'].forEach(t=>p[t].forEach(l=>R.push([p.id,t,l.ref,l.q]))));
  return {Insumos:C.insumos.map(i=>[i.id,i.n,i.u,i.costo,i.cant]),Preparaciones:C.preps.map(p=>[p.id,p.n,p.merma]),
    Salidas:C.preps.flatMap(p=>p.out.map(o=>[p.id,o.id,o.n,o.pct,o.rinde,o.u])),
    Platillos:C.platos.map(p=>[p.id,p.n,v(p.local),v(p.uber),v(p.rappi),v(p.didi),p.ml,p.mu,p.nota]),Renglones:[...R,...ajenos]};
}
// ── Cálculo (mismas fórmulas del Excel) ──
const unit=i=>i.cant?i.costo/i.cant:0;
const uni=i=>i.cant!==1&&/^(paquete|caja|rollo|bolsa)$/i.test(i.u)?'pieza':i.u;
function ref(id){
  const i=C.insumos.find(x=>x.id===id);if(i)return{n:i.n,u:uni(i),cu:unit(i)};
  for(const p of C.preps){const o=p.out.find(o=>o.id===id);if(o){const t=costoPrep(p);return{n:o.n,u:o.u,cu:o.rinde?t*o.pct/100/o.rinde:0};}}
  const d=C.platos.find(x=>x.id===id);if(d)return{n:d.n,u:'orden',plato:d};
  return{n:'Insumo borrado',u:'',cu:0};
}
let prof=0;
function costoPrep(p){if(prof>8)return 0;prof++;try{return p.ing.reduce((s,l)=>s+(ref(l.ref).cu||0)*l.q,0)*(1+p.merma/100);}finally{prof--;}}
function partes(d,n=0){
  let a=0,e=0;if(n>4)return[0,0];
  d.ing.forEach(l=>{const r=ref(l.ref);if(r.plato){const[x,y]=partes(r.plato,n+1);a+=x*l.q;e+=y*l.q;}else a+=r.cu*l.q;});
  d.emp.forEach(l=>e+=(ref(l.ref).cu||0)*l.q);return[a,e];
}
function costeo(d){
  const[ing,emp]=partes(d),merma=ing*C.cfg.merma/100,com=(ing+emp+merma)*C.cfg.tarjeta/100,total=ing+emp+merma+com;
  const r={ing,emp,merma,com,total,local:d.local?{neto:d.local,ut:d.local-total,m:1-total/d.local}:null};
  for(const k in APPS)r[k]=d[k]?(neto=>({neto,ut:neto-total,m:1-total/neto}))(d[k]*(1-C.cfg[k]/100)):null;
  return r;
}
// Precio que hoy tiene el sistema de mesero y caja
function enMenu(canal,nombre){for(const c of RM.menu[canal])for(const i of c.items){if(i.n===nombre)return canal==='uber'?(i.pub||null):(i.p??null);if(i.v)for(const v of i.v)if(i.n+' '+v.l===nombre)return v.p;}return null;}
function avisos(d){
  const a=[];if(!RM.enFirebase)return a;
  const l=enMenu('local',d.ml),u=enMenu('uber',d.mu);
  if(d.local&&l&&l!==d.local)a.push('En Menú el precio local es $'+l+'.');
  if(d.uber&&u&&u!==d.uber)a.push('En Menú el precio de Uber es $'+u+'.');
  return a;
}
// ── Pantallas ──
const cifra=(t,x)=>`<span>${t}<strong class="${x&&x.ut<0?'mal':''}">${x?pc(x.m):'Sin precio'}</strong>${x?m2(x.ut)+'':''}</span>`;
function platos(){
  if(abierto){detalle();return;}
  const L=C.platos.map(d=>({d,c:costeo(d)})),av=d=>avisos(d).map(a=>`<div class="av">${esc(a)}</div>`).join(''),q=x=>x?m2(x.neto):'',g=x=>x?`<b class="${x.ut<0?'mal':''}">${m2(x.ut)} (${Math.round(x.m*100)}%)</b>`:'Sin precio';
  $('t-platos').innerHTML=`<table class="tb nocel"><thead><tr>${['Platillo','Costo','Precio local','Ganancia local','Precio Uber','Les queda','Ganancia Uber'].map(t=>`<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${L.map(({d,c})=>`<tr><th scope="row"><button data-abrir="${esc(d.id)}">${esc(d.n)}</button>${av(d)}</th><td><b>${m2(c.total)}</b></td><td>${d.local?pesos(d.local):''}</td><td>${g(c.local)}</td><td>${d.uber?pesos(d.uber):''}</td><td>${q(c.uber)}</td><td>${g(c.uber)}</td></tr>`).join('')}</tbody></table>
  <div class="caja solocel">${L.map(({d,c})=>`<button class="pl" data-abrir="${esc(d.id)}"><b class="n">${esc(d.n)}</b><div class="tres"><span>Costo<strong>${m2(c.total)}</strong></span>${cifra('Local',c.local)}${cifra('Uber',c.uber)}</div>${av(d)}</button>`).join('')}</div><button class="btn" id="nuevoPlato" style="margin-top:14px">Agregar platillo</button>`;
}
function opciones(sel,conPlatos,yo,emp){
  const g=(t,l)=>l.length?`<optgroup label="${t}">${l.map(x=>`<option value="${esc(x.id)}" ${x.id===sel?'selected':''}>${esc(x.n)}</option>`).join('')}</optgroup>`:'';
  const o=C.preps.flatMap(p=>p.id===yo?[]:p.out);
  if(emp){const E=Inventario.empaques(),L=[...C.insumos].sort((a,b)=>a.n.localeCompare(b.n));return g('Empaques',L.filter(i=>E.has(i.id)))+g('Otros insumos',L.filter(i=>!E.has(i.id)));}
  return g('Preparaciones',o)+g('Insumos',[...C.insumos].sort((a,b)=>a.n.localeCompare(b.n)))+(conPlatos?g('Otros platillos',C.platos.filter(p=>p.id!==yo&&!p.ing.some(l=>l.ref===yo))):'');
}
function renglones(o,t,conPlatos){
  return `<div>${o[t].map((l,k)=>{const r=ref(l.ref),c=r.plato?partes(r.plato).reduce((a,b)=>a+b,0):r.cu;return `<div class="ren"><select class="campo" data-l="${t}|${k}|ref" aria-label="Insumo">${opciones(l.ref,conPlatos,o.id,t==='emp')}</select><span><input class="campo" inputmode="decimal" data-l="${t}|${k}|q" value="${l.q}" aria-label="Cantidad de ${esc(r.n)}"><small>${esc(r.u)}</small></span><span data-c="${t}|${k}">${m2(c*l.q)}</span><button class="x" data-lx="${t}|${k}" aria-label="Quitar ${esc(r.n)}">×</button></div>`;}).join('')}</div><button class="lnk" data-ln="${t}">${t==='emp'?'Agregar empaque':'Agregar renglón'}</button>${t==='emp'?' <button class="lnk" data-enuevo>Empaque nuevo</button>':''}`;
}
const total=(d)=>{const c=costeo(d);return `<div class="sum"><span>Ingredientes</span><span>${m2(c.ing)}</span></div><div class="sum"><span>Empaque</span><span>${m2(c.emp)}</span></div><div class="sum"><span>Merma, ${C.cfg.merma}%</span><span>${m2(c.merma)}</span></div><div class="sum"><span>Comisión de tarjeta, ${C.cfg.tarjeta}%</span><span>${m2(c.com)}</span></div><div class="sum t"><span>Costo total</span><span>${m2(c.total)}</span></div>`;};
const canal=(x)=>x?`${pc(x.m)} de margen<br>${m2(x.ut)} de ganancia`:'Sin precio';
function detalle(){
  const d=C.platos.find(p=>p.id===abierto);if(!d){abierto=null;platos();return;}const c=costeo(d);
  $('t-platos').innerHTML=`<button class="regresa" id="volver">Ver todos los platillos</button>
  <div class="caja pad"><label class="l" for="dN" style="margin-top:0">Nombre</label><input class="campo" id="dN" value="${esc(d.n)}">${d.nota?`<div class="av">${esc(d.nota)} <button class="lnk" id="notaOk" style="color:inherit;padding:0">Ya lo revisé</button></div>`:''}${avisos(d).map(a=>`<div class="av">${esc(a)}</div>`).join('')}</div>
  <div class="caja pad"><h2>Receta</h2>${renglones(d,'ing',true)}</div><div class="caja pad"><h2>Empaque para Uber y para llevar</h2><p class="ayuda">Se descuenta del inventario solo en esos pedidos. En el local usan loza.${(L=>L.length?' También se descuenta el empaque de '+esc(L.join(' y '))+'.':'')(d.ing.map(l=>C.platos.find(p=>p.id===l.ref)).filter(p=>p&&partes(p)[1]>0||p&&p.emp.length).map(p=>p.n))}</p>${renglones(d,'emp')}</div>
  <div class="caja pad"><h2>Costo</h2><div id="dT">${total(d)}</div></div>
  <div class="caja pad"><h2>Precio y ganancia</h2><p class="ayuda">En apps, pon el precio que ve el cliente.</p>${[['local','Local'],...Object.entries(APPS)].map(([k,n])=>`<div class="can"><b>${n}</b><input class="campo" inputmode="decimal" data-p="${k}" value="${d[k]??''}" placeholder="$" aria-label="Precio ${n}"><span data-pc="${k}">${canal(c[k])}</span></div>`).join('')}</div>
  <button class="btn sec" id="borrarPlato">Borrar platillo</button>`;
}
function insumos(){
  $('t-insumos').innerHTML=`<p class="ayuda">Cambia aquí el precio de compra y se actualizan todas las recetas.</p><input class="campo" id="bus" placeholder="Buscar insumo" aria-label="Buscar insumo" value="${esc(buscar)}" style="margin-bottom:12px"><div class="caja" id="lIns"></div><button class="btn" id="nuevoIns">Agregar insumo</button>`;listaIns();
}
function listaIns(){
  const q=buscar.toLowerCase();
  $('lIns').innerHTML=C.insumos.filter(i=>i.n.toLowerCase().includes(q)).map(i=>`<div class="ins"><input class="campo" data-i="${i.id}|n" value="${esc(i.n)}" aria-label="Nombre" style="font-weight:600"><div class="g"><label>Pagas ($)<input class="campo" inputmode="decimal" data-i="${i.id}|costo" value="${i.costo}"></label><label>Te dan<input class="campo" inputmode="decimal" data-i="${i.id}|cant" value="${i.cant}"></label><label>Compra por<input class="campo" data-i="${i.id}|u" value="${esc(i.u)}"></label></div><div class="fila"><output data-iu="${i.id}" style="flex:1">${m2(unit(i))} por ${esc(uni(i))}</output><button class="lnk" data-ix="${i.id}">Borrar</button></div>${i.costo?'':'<div class="av">Falta el precio de compra.</div>'}</div>`).join('')||'<p class="pad ayuda">No hay insumos con ese nombre.</p>';
}
function preps(){
  $('t-preps').innerHTML=C.preps.map(p=>`<div class="caja pad" data-prep="${p.id}"><h2>${esc(p.n)}</h2>${renglones(p,'ing')}<label class="l">Merma (%)</label><input class="campo" inputmode="decimal" data-pm value="${p.merma}" style="width:110px" aria-label="Merma"><div class="sum t"><span>Costo de la tanda</span><span data-pt>${m2(costoPrep(p))}</span></div>
  ${p.out.map((o,k)=>`<div class="ins" style="padding:12px 0"><b>${esc(o.n)}</b><div class="g"><label>% del costo<input class="campo" inputmode="decimal" data-o="${k}|pct" value="${o.pct}"></label><label>Rinde (${esc(o.u)})<input class="campo" inputmode="decimal" data-o="${k}|rinde" value="${o.rinde}"></label><label>Costo por ${esc(o.u)}<output data-oc="${k}">${m2(ref(o.id).cu)}</output></label></div></div>`).join('')}</div>`).join('');
}
function ajustes(){
  $('t-ajustes').innerHTML=`<div class="caja pad"><h2>Porcentajes</h2><p class="ayuda">Se usan en todos los platillos.</p>${[['merma','Merma'],['tarjeta','Comisión de tarjeta'],['uber','Descuento total de Uber Eats, el mismo de Ajustes'],['rappi','Comisión de Rappi'],['didi','Comisión de DiDi Food']].map(([k,n])=>`<label class="l" for="a_${k}">${n} (%)</label><input class="campo" id="a_${k}" data-a="${k}" inputmode="decimal" value="${C.cfg[k]}" style="width:120px">`).join('')}</div>`;
}
function verCambios(){$('t-cambios').innerHTML=`<div class="caja">${cambios.length?cambios.map(c=>`<div class="mov"><b>${esc(c[2])}</b>${c[3]||c[4]?': '+esc(c[3])+' a '+esc(c[4]):''}<small>${esc(c[0])}, ${esc(c[1])}</small></div>`).join(''):'<p class="pad ayuda" style="margin:0">Aquí aparece cada cambio de precio o receta.</p>'}</div>`;}
function todo(){platos();insumos();preps();ajustes();verCambios();sucio();}
function sucio(){$('barra').hidden=JSON.stringify(C)===base;}
const malo=e=>{e.classList.add('cambio');e.style.borderColor='#a40d1f';e.dataset.malo=1;};
const bien=e=>{e.style.borderColor='';delete e.dataset.malo;};
function leerNum(e,vacio){const n=num(e.value);if(Number.isNaN(n)||(n===null&&!vacio)){malo(e);return;}bien(e);return n;}
// ── Edición: se recalcula al escribir sin perder el cursor ──
$('t-platos').addEventListener('input',e=>{
  const t=e.target,d=C.platos.find(p=>p.id===abierto);if(!d)return;
  if(t.id==='dN')d.n=limpio(t.value);
  if(t.dataset.l){const[k,i,c]=t.dataset.l.split('|');if(c==='q'){const n=leerNum(t);if(n===undefined)return;d[k][i].q=n;const r=ref(d[k][i].ref);document.querySelector(`#t-platos [data-c="${k}|${i}"]`).textContent=m2((r.plato?partes(r.plato).reduce((a,b)=>a+b,0):r.cu)*n);}else{d[k][i].ref=t.value;detalle();sucio();return;}}
  if(t.dataset.p){const n=leerNum(t,true);if(n===undefined)return;d[t.dataset.p]=n||null;}
  const c=costeo(d);$('dT').innerHTML=total(d);document.querySelectorAll('[data-pc]').forEach(s=>s.innerHTML=canal(c[s.dataset.pc]));sucio();
});
$('t-platos').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=C.platos.find(p=>p.id===abierto);
  if(b.dataset.abrir){abierto=b.dataset.abrir;platos();scrollTo(0,0);}
  else if(b.id==='volver'){abierto=null;platos();scrollTo(0,0);}
  else if(b.id==='nuevoPlato'){const n=limpio(prompt('Nombre del platillo')||'');if(!n)return;const p={id:'D'+Date.now().toString(36),n,local:null,uber:null,rappi:null,didi:null,ml:n,mu:n,nota:'',ing:[],emp:[]};C.platos.push(p);abierto=p.id;platos();scrollTo(0,0);}
  else if(b.id==='notaOk'){d.nota='';detalle();}
  else if(b.id==='borrarPlato'){const u=C.platos.filter(p=>p.ing.some(l=>l.ref===d.id));if(u.length){toast('Lo usa '+u[0].n+'. Quítalo de ahí primero',true);return;}if(!confirm('Borrar "'+d.n+'" de costos?'))return;C.platos=C.platos.filter(p=>p!==d);abierto=null;platos();}
  else if(b.dataset.lx){const[k,i]=b.dataset.lx.split('|');d[k].splice(i,1);detalle();}
  else if('enuevo' in b.dataset){const n=limpio(prompt('Nombre del empaque')||'');if(!n)return;const id='I'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);C.insumos.push({id,n,u:'pieza',costo:0,cant:1});Inventario.esEmpaque(id);d.emp.push({ref:id,q:1});insumos();detalle();toast('Falta su precio en Insumos. Toca Guardar cambios');}
  else if(b.dataset.ln){const k=b.dataset.ln,E=k==='emp'?[...Inventario.empaques()].find(i=>!d.emp.some(l=>l.ref===i)&&C.insumos.some(x=>x.id===i)):null;d[k].push({ref:E||C.insumos[0].id,q:k==='emp'?1:0});detalle();}
  sucio();
});
$('t-insumos').addEventListener('input',e=>{
  const t=e.target;if(t.id==='bus'){buscar=t.value;listaIns();return;}if(!t.dataset.i)return;
  const[id,k]=t.dataset.i.split('|'),i=C.insumos.find(x=>x.id===id);
  if(k==='n'||k==='u')i[k]=limpio(t.value);else{const n=leerNum(t);if(n===undefined)return;if(k==='cant'&&!n){malo(t);return;}i[k]=n;}
  document.querySelector(`[data-iu="${id}"]`).textContent=m2(unit(i))+' por '+uni(i);sucio();
});
$('t-insumos').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='nuevoIns'){const n=limpio(prompt('Nombre del insumo')||'');if(!n)return;C.insumos.unshift({id:'I'+Date.now().toString(36),n,u:'kg',costo:0,cant:1});buscar='';insumos();scrollTo(0,0);}
  if(b.dataset.ix){const id=b.dataset.ix,u=[...C.platos,...C.preps].find(p=>[...p.ing,...(p.emp||[])].some(l=>l.ref===id));if(u){toast('Se usa en '+u.n+'. Quítalo de ahí primero',true);return;}if(!confirm('Borrar este insumo?'))return;C.insumos=C.insumos.filter(i=>i.id!==id);listaIns();}
  sucio();
});
$('t-preps').addEventListener('input',e=>{
  const t=e.target,w=t.closest('[data-prep]');if(!w)return;const p=C.preps.find(x=>x.id===w.dataset.prep);
  if(t.dataset.l){const[k,i,c]=t.dataset.l.split('|');if(c==='ref'){p[k][i].ref=t.value;preps();sucio();return;}const n=leerNum(t);if(n===undefined)return;p[k][i].q=n;w.querySelector(`[data-c="${k}|${i}"]`).textContent=m2(ref(p[k][i].ref).cu*n);}
  else{const n=leerNum(t);if(n===undefined)return;if('pm' in t.dataset)p.merma=n;if(t.dataset.o){const[i,k]=t.dataset.o.split('|');if(k==='rinde'&&!n){malo(t);return;}p.out[i][k]=n;}}
  C.preps.forEach(q=>{const x=document.querySelector(`[data-prep="${q.id}"]`);x.querySelector('[data-pt]').textContent=m2(costoPrep(q));q.out.forEach((o,k)=>x.querySelector(`[data-oc="${k}"]`).textContent=m2(ref(o.id).cu));});sucio();
});
$('t-preps').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const p=C.preps.find(x=>x.id===b.closest('[data-prep]').dataset.prep);if(b.dataset.lx){p.ing.splice(b.dataset.lx.split('|')[1],1);preps();}if(b.dataset.ln){p.ing.push({ref:C.insumos[0].id,q:0});preps();}sucio();});
$('t-ajustes').addEventListener('input',e=>{const t=e.target;if(!t.dataset.a)return;const n=leerNum(t);if(n===undefined)return;if(n>=100){malo(t);return;}C.cfg[t.dataset.a]=n;sucio();});
$('ctabs').onclick=e=>{const b=e.target.closest('[data-ct]');if(!b)return;document.querySelectorAll('[data-ct]').forEach(x=>{x.setAttribute('aria-pressed',x===b);$('t-'+x.dataset.ct).hidden=x!==b;});if(!$('v-costos').querySelector('[data-malo]')){if(b.dataset.ct==='platos'){abierto=null;platos();}if(b.dataset.ct==='preps')preps();}scrollTo(0,0);};
// ── Guardar ──
function diferencias(){
  const A=JSON.parse(base),o=[],pp=(a,b)=>{for(const k in b)if(a[k]!==b[k])o.push(['Ajuste '+k,a[k]+'%',b[k]+'%']);};pp(A.cfg,C.cfg);
  C.insumos.forEach(i=>{const a=A.insumos.find(x=>x.id===i.id);if(!a)o.push(['Insumo nuevo '+i.n,'',m2(unit(i))]);else{if(unit(a)!==unit(i))o.push([i.n,m2(unit(a)),m2(unit(i))]);if(a.n!==i.n)o.push(['Nombre de insumo',a.n,i.n]);}});
  A.insumos.filter(a=>!C.insumos.some(i=>i.id===a.id)).forEach(a=>o.push(['Borró insumo '+a.n,'','']));
  C.preps.forEach(p=>{const a=A.preps.find(x=>x.id===p.id);if(JSON.stringify(a)!==JSON.stringify(p))o.push(['Preparación '+p.n,'','actualizada']);});
  C.platos.forEach(p=>{const a=A.platos.find(x=>x.id===p.id);if(!a){o.push(['Platillo nuevo '+p.n,'','']);return;}for(const k of ['local','uber','rappi','didi'])if(a[k]!==p[k])o.push([p.n+', precio '+(APPS[k]||'local'),a[k]?'$'+a[k]:'sin precio',p[k]?'$'+p[k]:'sin precio']);if(JSON.stringify([a.ing,a.emp])!==JSON.stringify([p.ing,p.emp]))o.push(['Receta de '+p.n,'','actualizada']);});
  A.platos.filter(a=>!C.platos.some(i=>i.id===a.id)).forEach(a=>o.push(['Borró platillo '+a.n,'','']));return o;
}
$('guardar').onclick=async()=>{
  if(PRUEBA){toast('En la prueba los costos no se guardan. Toca Descartar para regresarlos',true);return;}
  if(document.querySelector('[data-malo]')){toast('Hay una cantidad mal escrita, está en rojo',true);return;}
  if([...C.insumos,...C.platos].some(x=>!x.n)){toast('Hay un nombre vacío',true);return;}
  const A0=JSON.parse(base),viejas=C.platos.map(p=>{const a=A0.platos.find(x=>x.id===p.id);return a?JSON.stringify([a.ing,a.emp])!==JSON.stringify([p.ing,p.emp])&&{id:p.id,ing:a.ing,emp:a.emp}:{id:p.id,...Inventario.previa(p.ml||p.n)};}).filter(Boolean);
  const b=$('guardar'),dif=diferencias();b.disabled=true;b.textContent='Guardando';
  const manda=()=>servidor({accion:'guardar',rev,tablas:tablas(),cfg:C.cfg,cambios:dif});
  try{const d=await manda().catch(async e=>{
      if(!e.viejo)throw e;
      // Casi siempre lo que cambió fue un conteo, una compra o un ticket. Si nadie tocó costos, se guarda sobre lo último.
      const x=await servidor({accion:'leer'}),mio=C,b0=base,r0=rev,a0=ajenos,c0=cambios;armar(x);const igual=base===b0;C=mio;cambios=c0;if(!igual){base=b0;rev=r0;ajenos=a0;throw e;}return manda();
    });rev=d.rev;base=JSON.stringify(C);
    const f=new Date().toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'});cambios=[...dif.map(x=>[f,App.quien,...x]),...cambios];verCambios();sucio();if(viejas.length)Inventario.versiones(viejas);toast('Costos guardados'+(viejas.length?'. La receta nueva cuenta desde ahora':''));}
  catch(e){toast(e.viejo?'Alguien más guardó antes. Anota tu cambio, toca Descartar y vuelve a hacerlo':'No se guardó: '+e.message,true);}
  finally{b.disabled=false;b.textContent='Guardar cambios';}
};
$('descartar').onclick=async()=>{if(!confirm('Descartar los cambios sin guardar?'))return;C=JSON.parse(base);todo();try{armar(await servidor({accion:'leer'}));todo();}catch(e){toast(e.message,true);}};
async function entrar(){armar(await servidor({accion:'leer'}));$('toast').hidden=true;todo();}
App.vistas.costos={pintar(){if(C&&!$('v-costos').querySelector('[data-malo]'))platos();}};
// Lo que usa Inventario: abrir una receta, crearla ya armada y guardar un artículo sin pasar por Guardar cambios
function ver(){location.hash='#costos';document.querySelector('[data-ct="platos"]').click();}
function abrir(id){ver();abierto=id;platos();}
function nuevo(n,ing,emp){const p={id:'D'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),n,local:enMenu('local',n),uber:enMenu('uber',n),rappi:null,didi:null,ml:n,mu:n,nota:'',ing,emp};C.platos.push(p);abrir(p.id);sucio();toast('Revísala y toca Guardar cambios');}
async function directo(cambia,dif){
  if(JSON.stringify(C)!==base)throw new Error('hay cambios sin guardar en Costos. Guárdalos o descártalos primero');
  if(PRUEBA){const t=JSON.parse(JSON.stringify({...tablas(),Renglones:[...tablas().Renglones.filter(r=>r[1]==='ing'||r[1]==='emp'),...Gastos.filas()]}));cambia(t);armar({tablas:t,cfg:C.cfg,rev,cambios});todo();return;}
  for(let i=0;i<5;i++){
    const d=await servidor({accion:'leer'});cambia(d.tablas);
    try{const g=await servidor({accion:'guardar',rev:d.rev,tablas:d.tablas,cfg:d.cfg,cambios:dif});armar({...d,rev:g.rev});todo();return;}
    catch(e){if(!e.viejo)throw e;}
  }
  throw new Error('otro equipo está guardando. Intenta otra vez');
}
// Lo que usa Gastos: guarda sobre las mismas tablas sin perder cambios de costos sin guardar
function alDia(d,antes){if(!C)return;if(JSON.stringify(C)===base){const c=cambios;armar(d);cambios=d.cambios||c;todo();}else if(rev===antes){rev=d.rev;ajenos=d.tablas.Renglones.filter(r=>['gasto','fijo','venta','inv'].includes(r[1]));}}
const porCompra=i=>uni(i)!==i.u?i.costo:unit(i);
return{entrar,servidor,alDia,abrir,nuevo,directo,datos:()=>C,uni,ref,uber:()=>C?C.cfg.uber:0,
  insumos:()=>C?[...C.insumos].sort((a,b)=>a.n.localeCompare(b.n)).map(i=>({id:i.id,n:i.n,u:i.u,por:i.u,pza:uni(i)!==i.u?i.cant:1,porCompra:porCompra(i)})):[],
  lista:()=>C?C.platos.map(p=>{const c=costeo(p);return{n:p.n,local:p.local,uber:p.uber,costo:c.ing+c.emp+c.merma};}):[],
  ponPrecio(id,p){const i=C&&C.insumos.find(x=>x.id===id);if(!i)return false;i.costo=RM.r2(uni(i)!==i.u?p:p*i.cant);insumos();sucio();document.querySelector('[data-ct="insumos"]').click();return true;},
  sucio:()=>!!C&&JSON.stringify(C)!==base};
})();
