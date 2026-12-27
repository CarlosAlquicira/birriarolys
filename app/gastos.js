// Compras, gastos fijos y resultado del mes. Se guarda en el Sheet de costos, con la misma clave.
// Cada registro es un renglón de la tabla Renglones: [id, tipo, datos separados por |, monto].
const Gastos=(()=>{
const v=$('v-gastos'),K='gastos_pend',TIPOS=['gasto','fijo','venta'];
const COMIDA=['Carne','Tortillas','Queso','Verdura y chiles','Abarrotes','Bebidas','Empaque'],OTROS=['Limpieza','Reparaciones','Equipo','Otro'];
const PERI={mes:['al mes',1],bimestre:['al bimestre',.5],quincena:['a la quincena',2],semana:['a la semana',52/12],anio:['al año',1/12],meta:['al mes, meta',0]};
const TERMINAL=.0406,CON_TARJETA=.69; // 3.5% más IVA; parte del local que paga con tarjeta, sep a nov 2026
const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),hoy=()=>iso(new Date()),nomMes=m=>MESES[+m.slice(5)-1]+' '+m.slice(0,4),dia=f=>+f.slice(8)+' '+MESES[+f.slice(5,7)-1].slice(0,3);
const sep=s=>limpio(s).replace(/\|/g,' ').slice(0,80),nid=()=>'G-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const dinero=s=>{let t=String(s??'').replace(/[$\s]/g,'');if(/,\d{3}(\D|$)/.test(t))t=t.replace(/,/g,'');const n=num(t);return n;};
const pc=n=>Math.round(n*100)+'%';
let base=[],pend=[],tab='registrar',mes=hoy().slice(0,7),fecha=hoy(),cat='Carne',pago='Efectivo',puso='Caja',editar=null,corriendo=false,fallo='';
try{pend=JSON.parse(S.get(K)||'[]');}catch(e){}
const guardaP=()=>S.set(K,JSON.stringify(pend));
const aplicar=(L,ops)=>{for(const o of ops){L=L.filter(r=>r[0]!==o.id);if(o.r)L.push(o.r);}return L;};
const filas=()=>aplicar(base,pend);
const lee={
  gasto:r=>{const[f,c,q,p,u,i,n,w]=String(r[2]).split('|');return{id:r[0],m:+r[3]||0,fecha:f,cat:c,que:q,pago:p,puso:u,ins:i,cant:+n||0,quien:w};},
  fijo:r=>{const[n,p,d,h]=String(r[2]).split('|');return{id:r[0],m:+r[3]||0,n,per:PERI[p]?p:'mes',desde:d||'',hasta:h||''};},
  venta:r=>{const[mm,l,u,b,c,ok]=String(r[2]).split('|');return{id:r[0],mes:mm,local:+l||0,uber:+u||0,bruto:+b||0,receta:+c||0,ok:ok==='1'};}
};
const todos=t=>filas().filter(r=>r[1]===t).map(lee[t]);
// ── Guardado: primero en este equipo y luego en Sheets, sobre lo último que haya ──
const refUnica=r=>r[0]+'|'+r[2]+'|'+r[3];
function poner(ops){pend.push(...ops);guardaP();pintar();subir();}
async function subir(){
  if(corriendo||!pend.length||!App.dentro)return;corriendo=true;fallo='';estado();
  try{
    if(PRUEBA){base=aplicar(base,pend);pend=[];guardaP();return;}
    for(let i=0;pend.length&&i<6;i++){
      const ops=pend.slice(),d=await Costos.servidor({accion:'leer'}),t=d.tablas;
      t.Renglones=aplicar(t.Renglones,ops);
      try{const g=await Costos.servidor({accion:'guardar',rev:d.rev,tablas:t,cfg:d.cfg,cambios:ops.filter(o=>!o.r).map(o=>['Borró '+(o.que||'un gasto'),'',''])});
        Costos.alDia({...d,rev:g.rev},d.rev);tomar(t);pend=pend.filter(o=>!ops.includes(o));guardaP();}
      catch(e){if(!e.viejo)throw e;}
    }
  }catch(e){fallo=e.message;}
  finally{corriendo=false;estado();if(!pend.length&&App.vista==='gastos'&&tab!=='registrar'&&!v.contains(document.activeElement))pintar();}
}
function tomar(t){base=t.Renglones.filter(r=>TIPOS.includes(r[1]));}
function estado(){const e=$('gEst');if(!e)return;const n=pend.length;e.innerHTML=n?`<span>${corriendo?'Guardando':fallo?'Guardado solo en este equipo. '+esc(fallo)+'.':'Falta subir'} ${n} ${n>1?'registros':'registro'}</span>${corriendo?'':'<button class="btn" data-g="subir">Subir</button>'}`:`<span>${PRUEBA?'Prueba: no se guarda':'Todo guardado'}</span>`;}
// ── Números del mes ──
const alMes=f=>f.m*PERI[f.per][1],activo=(f,m)=>(!f.desde||f.desde<=m)&&(!f.hasta||f.hasta>=m);
function cuentas(m){
  const G=todos('gasto').filter(g=>g.fecha.startsWith(m)),V=todos('venta'),x=V.find(a=>a.mes===m)||{mes:m,local:0,uber:0,bruto:0,receta:0,ok:false},F=todos('fijo').filter(f=>activo(f,m)),s=L=>L.reduce((a,b)=>a+b.m,0);
  const conR=V.filter(a=>a.receta&&a.local+a.bruto).sort((a,b)=>b.mes.localeCompare(a.mes))[0],bruto=x.bruto||x.uber/.52;
  const receta=x.receta||(conR?conR.receta/(conR.local+conR.bruto)*(x.local+bruto):0);
  const comidaR=s(G.filter(g=>COMIDA.includes(g.cat))),otros=s(G.filter(g=>!COMIDA.includes(g.cat))),real=x.ok&&comidaR>0,comida=real?comidaR:receta;
  const terminal=x.local*CON_TARJETA*TERMINAL,fijos=F.reduce((a,f)=>a+alMes(f),0),meta=F.filter(f=>f.per==='meta').reduce((a,f)=>a+f.m,0),entra=x.local+x.uber,queda=entra-comida-terminal,gasto=fijos+otros;
  return{x,G,receta,comidaR,otros,real,comida,terminal,fijos,meta,entra,queda,gasto,res:queda-gasto,venta:x.local+bruto,bruto,personal:s(G.filter(g=>g.puso!=='Caja')),factor:real&&receta?comidaR/receta:1};
}
// ── Pantallas ──
const chip=(k,x,on)=>`<button type="button" class="chip" data-${k}="${esc(x)}" aria-pressed="${x===on}">${esc(x)}</button>`;
const meses=()=>{const L=new Set([mes,...todos('venta').map(x=>x.mes),...todos('gasto').map(x=>x.fecha.slice(0,7))]),d=new Date();d.setDate(1);for(let i=0;i<6;i++){L.add(iso(d).slice(0,7));d.setMonth(d.getMonth()-1);}return[...L].sort().reverse();};
const elMes=()=>`<label class="gmes">Mes<select class="campo" id="gMes">${meses().map(m=>`<option value="${m}" ${m===mes?'selected':''}>${nomMes(m)}</option>`).join('')}</select></label>`;
const fila=g=>`<button class="gfi" data-ed="${esc(g.id)}"><span><b>${esc(g.que||g.cat)}</b><small>${esc([dia(g.fecha),g.que?g.cat:'',g.pago,g.puso!=='Caja'?'Puso '+g.puso:''].filter(Boolean).join(', '))}</small></span><b>${pesos(g.m)}</b></button>`;
function registrar(){
  const e=editar&&todos('gasto').find(g=>g.id===editar),I=Costos.insumos(),q=[...new Set(todos('gasto').map(g=>g.que).filter(Boolean))].slice(-60),ult=todos('gasto').sort((a,b)=>b.id.localeCompare(a.id)).slice(0,8);
  if(e){fecha=e.fecha;cat=e.cat;pago=e.pago;puso=e.puso;}
  return`<form class="tarj pad form" id="gF"><h2 style="margin:0">${e?'Corregir compra':'Registrar compra'}</h2>
  <label>Cuánto pagaron ($)<input class="campo gmonto" id="gM" inputmode="decimal" autocomplete="off" value="${e?e.m:''}" required></label>
  <div><p class="leg">Comida y empaque</p><div class="chips">${COMIDA.map(c=>chip('cat',c,cat)).join('')}</div></div>
  <div><p class="leg">Otras compras</p><div class="chips">${OTROS.map(c=>chip('cat',c,cat)).join('')}</div></div>
  <div class="par"><label>Día<input class="campo" type="date" id="gD" max="${hoy()}" value="${esc(fecha)}" required></label><label>Dónde o qué<input class="campo" id="gQ" list="gL" maxlength="60" value="${e?esc(e.que):''}" placeholder="Opcional"></label></div><datalist id="gL">${q.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
  <div><p class="leg">Cómo se pagó</p><div class="chips">${['Efectivo','Tarjeta','Transferencia'].map(c=>chip('pago',c,pago)).join('')}</div></div>
  <div><p class="leg">Quién puso el dinero</p><div class="chips">${['Caja','Carlos','Chucho'].map(c=>chip('puso',c,puso)).join('')}</div></div>
  <details ${e&&e.ins?'open':''}><summary>Anotar cantidad para revisar recetas</summary><div class="par"><label>Insumo<select class="campo" id="gI"><option value="">Ninguno</option>${I.map(i=>`<option value="${esc(i.id)}" ${e&&e.ins===i.id?'selected':''}>${esc(i.n)}, ${esc(i.u)}</option>`).join('')}</select></label><label>Cantidad<input class="campo" id="gC" inputmode="decimal" value="${e&&e.cant?e.cant:''}" placeholder="Ej. 10"></label></div></details>
  <button class="btn rojo grande">${e?'Guardar cambios':'Guardar y seguir'}</button>${e?`<div class="acc" style="margin:0"><button type="button" class="btn" data-g="no">Cancelar</button><button type="button" class="btn liso" data-bo="${esc(e.id)}">Borrar</button></div>`:'<p class="gris">Si no tienes los tickets, anota el total de la semana o del mes. Renta, sueldos, luz, gas y gasolina van en Fijos.</p>'}</form>
  ${ult.length&&!e?`<div class="tarj"><h2 style="padding:16px 18px 0">Últimos registros</h2>${ult.map(fila).join('')}</div>`:''}`;
}
function compras(){
  const L=todos('gasto').filter(g=>g.fecha.startsWith(mes)).sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.id.localeCompare(a.id)),T=L.reduce((a,g)=>a+g.m,0),C={};L.forEach(g=>C[g.cat]=(C[g.cat]||0)+g.m);const x=cuentas(mes).x;
  return elMes()+(L.length?`<div class="tarj pad"><h2>${pesos(T)}</h2><p class="gris">${L.length} registros. Comida y empaque: ${pesos(cuentas(mes).comidaR)}.</p>${Object.entries(C).sort((a,b)=>b[1]-a[1]).map(([c,n])=>`<div class="bar"><div><span>${esc(c)}</span><span>${pesos(n)}</span></div><div><i style="width:${n/T*100}%;background:var(--marca)"></i></div></div>`).join('')}</div>
  <div class="tarj pad"><div class="fila"><span class="crece"><b>Ya están todas las compras de este mes</b><span class="gris" style="display:block">Al marcar Sí, el resultado usa lo que de verdad gastaron y no el estimado de las recetas.</span></span><button class="disp" role="switch" style="flex:0 0 72px" aria-checked="${x.ok}" data-g="ok" aria-label="Compras completas">${x.ok?'Sí':'No'}</button></div></div><div class="tarj">${L.map(fila).join('')}</div>`:`<div class="tarj vacio">No hay compras en ${nomMes(mes)}.</div>`);
}
function fijos(){
  const F=todos('fijo'),t=F.filter(f=>activo(f,hoy().slice(0,7))).reduce((a,f)=>a+alMes(f),0);
  return`<div class="tarj pad"><p>Gastos fijos al mes</p><p class="anton" style="font-size:36px">${redondo(t)}</p></div>
  <div class="tarj">${F.sort((a,b)=>alMes(b)-alMes(a)).map(f=>`<button class="gfi" data-fi="${esc(f.id)}"><span><b>${esc(f.n)}</b><small>${esc(f.hasta?'Terminó en '+nomMes(f.hasta):f.desde?'Desde '+nomMes(f.desde):'Todos los meses')}</small></span><span style="text-align:right"><b>${pesos(f.m)}</b><small>${PERI[f.per][0]}</small></span></button>`).join('')||'<p class="vacio">Aún no hay gastos fijos.</p>'}</div><button class="btn rojo" data-fi="">Agregar gasto fijo</button>`;
}
function dlgFijo(id){
  const f=todos('fijo').find(x=>x.id===id)||{n:'',m:'',per:'mes',desde:'',hasta:''};
  abrirDlg(id?'Corregir gasto fijo':'Gasto fijo',`<form class="form" id="fFi"><label>Qué es<input class="campo" id="fn" maxlength="60" value="${esc(f.n)}" placeholder="Ej. Renta" required></label><div class="par"><label>Cuánto ($)<input class="campo" id="fm" inputmode="decimal" value="${f.m}" required></label><label>Cada cuándo<select class="campo" id="fp">${Object.entries(PERI).map(([k,x])=>`<option value="${k}" ${k===f.per?'selected':''}>${k==='meta'?'Meta, no se paga aún':x[0][0].toUpperCase()+x[0].slice(1)}</option>`).join('')}</select></label><label>Desde el mes<input class="campo" type="month" id="fd" value="${esc(f.desde)}"></label><label>Hasta el mes<input class="campo" type="month" id="fh" value="${esc(f.hasta)}"></label></div><p class="gris">Si el monto cambió, ponle fin al anterior y agrega otro. Así no se mueven los meses pasados.</p><button class="btn rojo grande">Guardar</button>${id?'<button type="button" class="btn liso" id="fB">Borrar</button>':''}</form>`);
  $('fFi').onsubmit=e=>{e.preventDefault();const m=dinero($('fm').value),n=sep($('fn').value),mm=x=>/^\d{4}-\d{2}$/.test(x)?x:'';if(!n||!(m>=0)||m===null)return toast('Revisa el nombre y el monto',true);const k=id||nid();cerrarDlg();poner([{id:k,r:[k,'fijo',[n,$('fp').value,mm($('fd').value),mm($('fh').value),sep(App.quien)].join('|'),m]}]);toast('Gasto fijo guardado');};
  if(id)$('fB').onclick=()=>{if(confirm('Borrar "'+f.n+'" de todos los meses?')){cerrarDlg();poner([{id,que:f.n}]);}};
}
function dlgVenta(){
  const x=cuentas(mes).x;
  abrirDlg('Ventas de '+nomMes(mes),`<form class="form" id="fV"><label>Venta del local ($)<input class="campo" id="vl" inputmode="decimal" value="${x.local||''}" required></label><label>Depósito de Uber ($)<input class="campo" id="vu" inputmode="decimal" value="${x.uber||''}" required></label><label>Venta de Uber con precio de la app ($)<input class="campo" id="vb" inputmode="decimal" value="${x.bruto||''}" placeholder="Opcional"></label><button class="btn rojo grande">Guardar</button></form>`);
  $('fV').onsubmit=e=>{e.preventDefault();const l=dinero($('vl').value),u=dinero($('vu').value),b=dinero($('vb').value)||0;if(!(l>=0)||!(u>=0)||l===null||u===null||Number.isNaN(b))return toast('Revisa los montos',true);const igual=l===x.local&&b===x.bruto;cerrarDlg();ponVenta({...x,local:l,uber:u,bruto:b,receta:igual?x.receta:0});toast('Ventas guardadas');};
}
function ponVenta(x){const id='G-V'+x.mes;poner([{id,r:[id,'venta',[x.mes,x.local,x.uber,x.bruto,x.receta,x.ok?1:0].join('|'),RM.r2(x.local+x.uber)]}]);}
function resultado(){
  const c=cuentas(mes),r=(t,n,s,neg)=>`<div class="sum"><span>${t}${s?`<small class="gris" style="display:block">${s}</small>`:''}</span><b>${neg?'-':''}${redondo(Math.abs(n))}</b></div>`,m=c.venta?c.queda/c.venta:0;
  if(!c.entra)return elMes()+`<div class="tarj pad"><h2>Faltan las ventas</h2><p>Pon la venta del local y el depósito de Uber de ${nomMes(mes)}.</p><br><button class="btn rojo" data-g="venta">Poner ventas</button></div>`;
  const parcial=mes===hoy().slice(0,7);
  return elMes()+`${parcial?'<p class="nota">El mes no ha terminado. Las ventas llegan hasta donde se capturaron y los gastos fijos son de todo el mes.</p>':''}<div class="tarj pad"><p>${c.res<0?'Faltó':'Quedó'}, antes del sueldo de Chucho</p><p class="anton ${c.res<0?'baja':'sube'}" style="font-size:44px">${redondo(Math.abs(c.res))}</p>${c.meta?`<p class="gris">${c.res>=c.meta?'Alcanza para su sueldo de '+redondo(c.meta)+'.':'Para su sueldo de '+redondo(c.meta)+' faltan '+redondo(c.meta-c.res)+'.'}</p>`:''}</div>
  <div class="tarj pad"><h2>De dónde sale</h2>${r('Venta del local',c.x.local)}${r('Depósito de Uber',c.x.uber)}${r('Comida y empaque',c.comida,c.real?'Lo que compraron':'Estimado con las recetas. Llevan capturados '+redondo(c.comidaR),1)}${r('Terminal',c.terminal,'Estimada',1)}${r('Gastos fijos',c.fijos,'',1)}${r('Otras compras',c.otros,'',1)}<div class="sum t"><span>Resultado</span><span class="${c.res<0?'baja':'sube'}">${c.res<0?'-':''}${redondo(Math.abs(c.res))}</span></div><button class="btn" data-g="venta" style="margin-top:12px">Corregir ventas</button></div>
  <div class="kpi"><div class="tarj"><p>Para no perder</p><p class="anton">${m>0?redondo(c.gasto/m):'Sin dato'}</p><p>Vendieron ${redondo(c.venta)}</p></div>${c.meta?`<div class="tarj"><p>Con el sueldo</p><p class="anton">${m>0?redondo((c.gasto+c.meta)/m):'Sin dato'}</p><p>Chucho, ${redondo(c.meta)} al mes</p></div>`:''}<div class="tarj"><p>Pusieron ustedes</p><p class="anton">${redondo(c.personal)}</p><p>En compras capturadas</p></div></div>`;
}
function precios(){
  const c=cuentas(mes),P=Costos.lista(),f=c.factor,ub=Costos.uber()/100,ta=CON_TARJETA*TERMINAL,neto=c.x.local*(1-ta)+c.x.uber,sube=x=>neto?x/neto:0,ins=Costos.insumos(),U={};
  todos('gasto').filter(g=>g.ins&&g.cant).sort((a,b)=>a.fecha.localeCompare(b.fecha)).forEach(g=>U[g.ins]=g);
  const cam=Object.values(U).map(g=>{const i=ins.find(x=>x.id===g.ins);return i&&{i,g,antes:i.porCompra,hoy:g.m/g.cant};}).filter(x=>x&&x.antes>=0&&Math.abs(x.hoy-x.antes)>.005);
  const L=P.filter(p=>p.local).map(p=>{const k=p.costo*f,pct=k/p.local,q=p.local*(1-ta)-k,qu=p.uber?p.uber*(1-ub)-k:null;return{...p,k,pct,q,qu,par:Math.ceil(p.local*(1-ta)/(1-ub))};}).sort((a,b)=>b.pct-a.pct);
  return elMes()+`${c.entra?`<div class="tarj pad"><h2>${c.res<0?'Vendiendo lo mismo, faltaría subir '+pc(sube(-c.res)):'Los precios alcanzan para los gastos'}</h2><p>${c.res<0?`Eso tendrían que subir todos los precios en ${nomMes(mes)} para no perder, si nadie dejara de comprar.`:`En ${nomMes(mes)} quedaron ${redondo(c.res)} antes del sueldo.`}${c.meta&&c.res<c.meta?` Para pagar también el sueldo de Chucho, ${pc(sube(c.meta-c.res))}.`:''}</p></div>`:''}
  <p class="nota">${c.real?`En ${nomMes(mes)} la comida costó ${pc(Math.abs(f-1))} ${f>=1?'más':'menos'} que en las recetas. Los costos de abajo ya lo incluyen.`:'Costos según las recetas. Cuando marquen un mes con todas sus compras, se ajustan con lo que de verdad gastaron.'}</p>
  ${cam.length?`<div class="tarj pad"><h2>Insumos que cambiaron</h2>${cam.map(x=>`<div class="sum" style="align-items:center"><span>${esc(x.i.n)}<small class="gris" style="display:block">En recetas ${pesos(x.antes)}. Pagaron ${pesos(x.hoy)} por ${esc(x.i.por)}</small></span><button class="btn" data-ins="${esc(x.i.id)}" data-pr="${x.hoy}">Usar</button></div>`).join('')}</div>`:''}
  <div class="tarj">${L.map(p=>`<div class="gpr"><div class="fila"><b class="crece">${esc(p.n)}</b><span class="eti ${p.pct>.4?'nueva':p.pct>.32?'cobrar':'ok'}">${p.pct>.4?'Barato':p.pct>.32?'Justo':'Buen margen'}</span></div><p>Local ${pesos(p.local)}. Cuesta ${pesos(p.k)}, el ${pc(p.pct)}, y quedan <b>${redondo(p.q)}</b>.</p>${p.pct>.4&&!/refresco/i.test(p.n)?`<p>Para que la comida sea 40%, ${pesos(Math.ceil(p.k/.4))}.</p>`:''}${p.uber?`<p>Uber ${pesos(p.uber)}. Quedan <b class="${p.qu<0?'baja':''}">${redondo(p.qu)}</b>.${p.qu<p.q?` Para ganar lo mismo que en el local, ${pesos(p.par)}.`:''}</p>`:''}</div>`).join('')}</div>
  <p class="gris">Barato es cuando la comida pasa del 40% del precio del local; justo, del 32%. Es una guía, no dice cuánto aguanta el cliente.</p>`;
}
function pintar(){
  if(App.vista!=='gastos'||!App.dentro)return;
  v.innerHTML=`<header class="tit"><h1>Gastos</h1><div id="gEst" class="gest" role="status"></div></header><div class="chips gtab">${[['registrar','Registrar'],['compras','Compras'],['fijos','Fijos'],['resultado','Resultado'],['precios','Precios']].map(([k,t])=>`<button class="chip" data-tab="${k}" aria-pressed="${k===tab}">${t}</button>`).join('')}</div>${{registrar,compras,fijos,resultado,precios}[tab]()}`;estado();
}
v.addEventListener('change',e=>{if(e.target.id==='gMes'){mes=e.target.value;pintar();}});
v.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.tab){tab=d.tab;editar=null;if(/resultado|precios/.test(tab)&&mes===hoy().slice(0,7)){const x=todos('venta').map(x=>x.mes).filter(m=>m<mes).sort().pop();if(x)mes=x;}pintar();scrollTo(0,0);}
  else if(d.cat||d.pago||d.puso){const k=d.cat?'cat':d.pago?'pago':'puso';if(d.cat)cat=d.cat;else if(d.pago)pago=d.pago;else puso=d.puso;v.querySelectorAll('[data-'+k+']').forEach(x=>x.setAttribute('aria-pressed',x===b));}
  else if(d.ed){editar=d.ed;tab='registrar';pintar();scrollTo(0,0);}
  else if(d.bo){const g=todos('gasto').find(x=>x.id===d.bo);if(g&&confirm('Borrar este registro de '+pesos(g.m)+'?')){editar=null;tab='compras';mes=g.fecha.slice(0,7);poner([{id:g.id,que:(g.que||g.cat)+' '+pesos(g.m)}]);}}
  else if('fi'in d)dlgFijo(d.fi);
  else if(d.ins){if(Costos.ponPrecio(d.ins,+d.pr)){toast('Revísalo y toca Guardar cambios');location.hash='#costos';}}
  else if(d.g==='subir')subir();else if(d.g==='no'){editar=null;fecha=hoy();pintar();}else if(d.g==='venta')dlgVenta();
  else if(d.g==='ok'){const x=cuentas(mes).x;ponVenta({...x,ok:!x.ok});}
});
v.addEventListener('submit',e=>{
  if(e.target.id!=='gF')return;e.preventDefault();const m=dinero($('gM').value),f=$('gD').value,i=$('gI').value,n=dinero($('gC').value);
  if(!(m>0))return toast('Revisa cuánto pagaron',true);if(!/^\d{4}-\d{2}-\d{2}$/.test(f)||f>hoy())return toast('Revisa el día',true);if(i&&!(n>0))return toast('Falta la cantidad del insumo',true);
  const id=editar||nid(),era=!!editar;fecha=f;mes=f.slice(0,7);editar=null;if(era)tab='compras';
  poner([{id,r:[id,'gasto',[f,cat,sep($('gQ').value),pago,puso,i,i?n:'',sep(App.quien)].join('|'),RM.r2(m)]}]);toast((era?'Corregido: ':'Guardado: ')+pesos(m)+' de '+cat);if(!era)$('gM').focus({preventScroll:true});scrollTo(0,0);
});
addEventListener('online',()=>subir());
App.vistas.gastos={pintar(){pintar();subir();}};
return{tomar,pendientes:()=>pend.length};
})();
