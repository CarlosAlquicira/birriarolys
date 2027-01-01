// Compras, gastos fijos y resultado del mes. Se guarda en el Sheet de costos, con la misma clave.
// Cada registro es un renglón de la tabla Renglones: [id, tipo, datos separados por |, monto].
const Gastos=(()=>{
const v=$('v-gastos'),K='gastos_pend',TIPOS=['gasto','fijo','venta','inv'];
const COMIDA=['Carne','Tortillas','Queso','Verdura y chiles','Abarrotes','Bebidas','Empaque'],OTROS=['Limpieza','Reparaciones','Equipo','Otro'];
const PERI={mes:['al mes',1],bimestre:['al bimestre',.5],quincena:['a la quincena',2],semana:['a la semana',52/12],anio:['al año',1/12],meta:['al mes, meta',0]};
const TERMINAL=.0406,CON_TARJETA=.69; // 3.5% más IVA; parte del local que paga con tarjeta, sep a nov 2026
const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),hoy=()=>iso(new Date()),nomMes=m=>MESES[+m.slice(5)-1]+' '+m.slice(0,4),dia=f=>+f.slice(8)+' '+MESES[+f.slice(5,7)-1].slice(0,3);
const sep=s=>limpio(s).replace(/\|/g,' ').slice(0,80),nid=()=>'G-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const dinero=s=>{let t=String(s??'').replace(/[$\s]/g,'');if(/,\d{3}(\D|$)/.test(t))t=t.replace(/,/g,'');const n=num(t);return n;};
const pc=n=>Math.round(n*100)+'%';
let base=[],pend=[],tab='registrar',mes=hoy().slice(0,7),fecha=hoy(),cat='Carne',pago='Efectivo',puso='Caja',editar=null,corriendo=false,fallo='',dia0=hoy();
// Si la página se quedó abierta de un día a otro, se vuelve a hoy
const alDia=()=>{if(dia0===hoy())return false;dia0=fecha=hoy();mes=dia0.slice(0,7);return true;};
try{pend=JSON.parse(S.get(K)||'[]');}catch(e){}
const guardaP=()=>S.set(K,JSON.stringify(pend));
const aplicar=(L,ops)=>{for(const o of ops){L=L.filter(r=>r[0]!==o.id);if(o.r)L.push(o.r);}return L;};
const filas=()=>aplicar(base,pend);
const lee={
  gasto:r=>{const[f,c,q,p,u,i,n,w,h,t,d,z]=String(r[2]).split('|');return{id:r[0],m:+r[3]||0,fecha:f,cat:c,que:q,pago:p,puso:u,ins:i,cant:+n||0,quien:w,hora:h||'',tienda:t||'',duda:d||'',pz:+z||0};},
  fijo:r=>{const[n,p,d,h]=String(r[2]).split('|');return{id:r[0],m:+r[3]||0,n,per:PERI[p]?p:'mes',desde:d||'',hasta:h||''};},
  venta:r=>{const[mm,l,u,b,c,ok]=String(r[2]).split('|');return{id:r[0],mes:mm,local:+l||0,uber:+u||0,bruto:+b||0,receta:+c||0,ok:ok==='1'};}
};
// hora, tienda y duda los usan Inventario y los tickets de Drive
const datos=g=>[g.fecha,g.cat,sep(g.que),g.pago,g.puso,g.ins||'',g.ins?g.cant:'',sep(g.quien),g.hora||'',sep(g.tienda||''),sep(g.duda||''),g.ins&&g.pz||''].join('|');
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
  finally{corriendo=false;estado();if(typeof Inventario!=='undefined')Inventario.guardado();if(!pend.length&&App.vista==='gastos'&&tab!=='registrar'&&!v.contains(document.activeElement))pintar();}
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
  return`<form class="tarj pad form" id="gF" novalidate><h2 style="margin:0">${e?'Corregir compra':'Registrar compra'}</h2>
  <label>Cuánto pagaron ($)<input class="campo gmonto" id="gM" inputmode="decimal" autocomplete="off" value="${e?e.m:''}" required></label>
  <div><p class="leg">Comida y empaque</p><div class="chips">${COMIDA.map(c=>chip('cat',c,cat)).join('')}</div></div>
  <div><p class="leg">Otras compras</p><div class="chips">${OTROS.map(c=>chip('cat',c,cat)).join('')}</div></div>
  <div class="par"><label>Día<input class="campo" type="date" id="gD" max="${hoy()}" value="${esc(fecha)}" required></label><label>Dónde o qué<input class="campo" id="gQ" list="gL" maxlength="60" value="${e?esc(e.que):''}" placeholder="Opcional"></label></div><datalist id="gL">${q.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
  <div><p class="leg">Cómo se pagó</p><div class="chips">${['Efectivo','Tarjeta','Transferencia'].map(c=>chip('pago',c,pago)).join('')}</div></div>
  <div><p class="leg">Quién puso el dinero</p><div class="chips">${['Caja','Carlos','Chucho'].map(c=>chip('puso',c,puso)).join('')}</div></div>
  <details id="gInv" ${!e||e.ins?COMIDA.includes(cat)?'open':'':''}><summary>Para que entre al inventario</summary><div class="par"><label>Insumo<select class="campo" id="gI"><option value="">Ninguno</option>${I.map(i=>`<option value="${esc(i.id)}" ${e&&e.ins===i.id?'selected':''}>${esc(i.n)}, ${esc(i.u)}</option>`).join('')}</select></label><label><span id="gU">Cantidad</span><input class="campo" id="gC" inputmode="decimal" value="${e&&e.cant?e.cant:''}" placeholder="Ej. 10"></label></div><div id="gP"></div></details>
  <button class="btn rojo grande">${e?'Guardar cambios':'Guardar y seguir'}</button>${e?`<div class="acc" style="margin:0"><button type="button" class="btn" data-g="no">Cancelar</button><button type="button" class="btn liso" data-bo="${esc(e.id)}">Borrar</button></div>`:'<p class="gris">Si no tienes los tickets, anota el total de la semana o del mes. Renta, sueldos, luz, gas y gasolina van en el panel, en Dinero.</p>'}</form>
  ${ult.length&&!e?`<div class="tarj"><h2 style="padding:16px 18px 0">Últimos registros</h2>${ult.map(fila).join('')}</div>`:''}`;
}
function compras(){
  const L=todos('gasto').filter(g=>g.fecha.startsWith(mes)).sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.id.localeCompare(a.id)),T=L.reduce((a,g)=>a+g.m,0),C={};L.forEach(g=>C[g.cat]=(C[g.cat]||0)+g.m);const x=cuentas(mes).x;
  return elMes()+insumosCambio()+(L.length?`<div class="tarj pad"><h2>${pesos(T)}</h2><p class="gris">${L.length} registros. Comida y empaque: ${pesos(cuentas(mes).comidaR)}.</p>${Object.entries(C).sort((a,b)=>b[1]-a[1]).map(([c,n])=>`<div class="bar"><div><span>${esc(c)}</span><span>${pesos(n)}</span></div><div><i style="width:${n/T*100}%;background:var(--marca)"></i></div></div>`).join('')}</div>
  <div class="tarj pad"><div class="fila"><span class="crece"><b>Ya están todas las compras de este mes</b><span class="gris" style="display:block">Al marcar Sí, el resultado usa lo que de verdad gastaron y no el estimado de las recetas.</span></span><button class="disp" role="switch" style="flex:0 0 72px" aria-checked="${x.ok}" data-g="ok" aria-label="Compras completas">${x.ok?'Sí':'No'}</button></div></div><div class="tarj">${L.map(fila).join('')}</div>`:`<div class="tarj vacio">No hay compras en ${nomMes(mes)}.</div>`);
}
function ponVenta(x){const id='G-V'+x.mes;poner([{id,r:[id,'venta',[x.mes,x.local,x.uber,x.bruto,x.receta,x.ok?1:0].join('|'),RM.r2(x.local+x.uber)]}]);}
function insumosCambio(){
  const ins=Costos.insumos(),U={};todos('gasto').filter(g=>g.ins&&g.cant).sort((a,b)=>a.fecha.localeCompare(b.fecha)).forEach(g=>U[g.ins]=g);
  const cam=Object.values(U).map(g=>{const i=ins.find(x=>x.id===g.ins);return i&&{i,g,antes:i.porCompra,hoy:g.m/g.cant};}).filter(x=>x&&x.antes>=0&&Math.abs(x.hoy-x.antes)>.005);
  return cam.length?`<div class="tarj pad"><h2>Insumos que cambiaron</h2>${cam.map(x=>`<div class="sum" style="align-items:center"><span>${esc(x.i.n)}<small class="gris" style="display:block">En recetas ${pesos(x.antes)}. Pagaron ${pesos(x.hoy)} por ${esc(x.i.por)}</small></span><button class="btn" data-ins="${esc(x.i.id)}" data-pr="${x.hoy}">Usar</button></div>`).join('')}</div>`:'';
}
function pintar(){
  if(App.vista!=='gastos'||!App.dentro)return;
  v.innerHTML=`<header class="tit"><h1>Gastos</h1><div id="gEst" class="gest" role="status"></div></header><div class="chips gtab">${[['registrar','Registrar'],['compras','Compras']].map(([k,t])=>`<button class="chip" data-tab="${k}" aria-pressed="${k===tab}">${t}</button>`).join('')}${PRUEBA?'':'<a class="chip" href="panel.html#dinero" style="text-decoration:none;color:inherit;display:flex;align-items:center;justify-content:center">Gastos fijos, resultado y precios</a>'}</div>${{registrar,compras}[tab]()}`;estado();if($('gI'))insumo();
}
const cuantos=i=>i?i.pza>1?`Cuánt${/a$/.test(i.por)?'a':'o'}s ${i.por.toLowerCase()}s de ${i.pza}`:`Cantidad en ${i.por.toLowerCase()}`:'Cantidad';
function insumo(){const i=Costos.insumos().find(x=>x.id===$('gI').value);$('gU').textContent=cuantos(i);const y=editar&&todos('gasto').find(g=>g.id===editar);$('gP').innerHTML=i&&!(y&&y.hora)?Inventario.pregunta([i.id],$('gD').value):'';}
v.addEventListener('change',e=>{const t=e.target.id;if(t==='gMes'){mes=e.target.value;pintar();}else if(t==='gI'||t==='gD')insumo();});
v.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.ya)return Inventario.marca(b);
  if(d.cat&&$('gInv'))$('gInv').open=COMIDA.includes(d.cat);
  if(d.tab){tab=d.tab;if(editar)fecha=hoy();editar=null;pintar();scrollTo(0,0);}
  else if(d.cat||d.pago||d.puso){const k=d.cat?'cat':d.pago?'pago':'puso';if(d.cat)cat=d.cat;else if(d.pago)pago=d.pago;else puso=d.puso;v.querySelectorAll('[data-'+k+']').forEach(x=>x.setAttribute('aria-pressed',x===b));}
  else if(d.ed){editar=d.ed;tab='registrar';pintar();scrollTo(0,0);}
  else if(d.bo){const g=todos('gasto').find(x=>x.id===d.bo);if(g&&confirm('Borrar este registro de '+pesos(g.m)+'?')){editar=null;tab='compras';mes=g.fecha.slice(0,7);poner([{id:g.id,que:(g.que||g.cat)+' '+pesos(g.m)}]);}}
  else if(d.ins){if(Costos.ponPrecio(d.ins,+d.pr)){toast('Revísalo y toca Guardar cambios');location.hash='#costos';}}
  else if(d.g==='subir')subir();else if(d.g==='no'){editar=null;fecha=hoy();pintar();}
  else if(d.g==='ok'){const x=cuentas(mes).x;ponVenta({...x,ok:!x.ok});}
});
v.addEventListener('submit',e=>{
  if(e.target.id!=='gF')return;e.preventDefault();const m=dinero($('gM').value),f=$('gD').value,i=$('gI').value,n=dinero($('gC').value);
  if(!(m>0))return toast('Revisa cuánto pagaron',true);if(!/^\d{4}-\d{2}-\d{2}$/.test(f)||f>hoy())return toast('Revisa el día',true);if(i&&!(n>0))return toast('Falta la cantidad del insumo',true);
  if(!editar&&dia0!==hoy()&&f===dia0){alDia();$('gD').max=$('gD').value=fecha;insumo();return toast('La página era de otro día. Revisa el día y guarda otra vez',true);}
  const I=Costos.insumos().find(x=>x.id===i),ya=i?Inventario.respuesta($('gP')):null;if(ya===undefined)return toast('Digan si ya estaba contado',true);
  if(I&&I.porCompra>0&&(m/n>I.porCompra*4||m/n<I.porCompra/4)&&!confirm(`Sale a ${pesos(m/n)} por ${I.por.toLowerCase()}${I.pza>1?' de '+I.pza:''} y normalmente cuesta ${pesos(I.porCompra)}. La cantidad está bien?`))return;
  const id=editar||nid(),era=!!editar,y=era&&todos('gasto').find(g=>g.id===id)||{hora:f===hoy()?new Date().toTimeString().slice(0,8):''};if(ya!==null){const h=Inventario.horaDe($('gP'),ya);y.hora=ya||!y.hora||y.hora<h?h:y.hora;}fecha=f;mes=f.slice(0,7);editar=null;if(era){tab='compras';fecha=hoy();}
  poner([{id,r:[id,'gasto',datos({...y,fecha:f,cat,que:$('gQ').value,pago,puso,ins:i,cant:n,quien:App.quien,duda:'',pz:I?I.pza:0}),RM.r2(m)]}]);toast((era?'Corregido: ':'Guardado: ')+pesos(m)+' de '+cat+(!i&&COMIDA.includes(cat)?'. No entró al inventario porque falta artículo y cantidad':''));if(!era)$('gM').focus({preventScroll:true});scrollTo(0,0);
});
v.addEventListener('focusin',e=>{if(e.target.id==='gD')e.target.max=hoy();});
addEventListener('visibilitychange',()=>{if(!document.hidden&&App.vista==='gastos'&&!editar&&!($('gM')||{}).value&&alDia())pintar();});
App.vistas.gastos={pintar(){alDia();pintar();subir();}};
return{tomar,poner,subir,filas,todos,datos,categorias:[...COMIDA,...OTROS],pendientes:()=>pend.length};
})();
