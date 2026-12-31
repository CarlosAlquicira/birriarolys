// Menú, promociones y ajustes.
const Admin=(()=>{
const NC={local:'Local',uber:'Uber Eats'};
let canal='local',cat=0,cambios={},tipo='2x1';
const buscar=(cn,id)=>{for(const c of RM.menu[cn]){const i=c.items.find(i=>i.id===id);if(i)return i;}};
const neto=p=>RM.r2(p*(1-RM.config.comision/100));
const mov=(cn,producto,o)=>({canal:NC[cn],producto,...o});
// ── Menú ──
const vm=$('v-menu');
// La lista solo enseña nombre y precio. Al tocar un platillo se abre su hoja, y ahí se cambia todo.
const GRU=[['Combos',/^combo/i],['Tacos y quesabirrias',/taco|quesabirria|gringa|mollete/i],['Postres',/gallet|pastel|flan|postre|helado|brownie/i],['Extras',/^extra/i],['Birria y ramen',/birria|consom|ramen/i]],ORD=['Tacos y quesabirrias','Birria y ramen','Combos','Bebidas','Postres','Extras'];
let busca='',abierto='';
const opc=i=>i.v?i.v.map((x,n)=>({x,n,l:x.l})):[{x:i,n:'',l:''}],cara=x=>canal==='uber'?x.pub:x.p;
const disp=(id,vi,off,n)=>`<button type="button" class="disp" role="switch" aria-checked="${!off}" data-sw="${esc(id)}" data-vi="${vi}" aria-label="${esc(n)} disponible">${off?'Agotado':'Disponible'}</button>`;
function lista(){
  const G={},q=busca.trim().toLowerCase();
  for(const c of RM.menu[canal])for(const i of c.items){if(q&&!i.n.toLowerCase().includes(q))continue;const g=/bebida/i.test(c.cat)?'Bebidas':(GRU.find(([,r])=>r.test(i.n))||[c.cat])[0];(G[g]=G[g]||[]).push(i);}
  const pos=g=>ORD.indexOf(g)<0?99:ORD.indexOf(g);
  $('mL').innerHTML=Object.keys(G).sort((a,b)=>pos(a)-pos(b)).map(g=>`<h2 class="gru">${esc(g)}</h2><div class="tarj">${G[g].map(i=>{
    const P=opc(i).map(o=>cara(o.x)).filter(p=>p>0),a=Math.min(...P),b=Math.max(...P),off=i.off||(i.v&&i.v.every(x=>x.off)),algo=!off&&i.v&&i.v.filter(x=>x.off).map(x=>x.l).join(', ');
    return`<button class="pla ${off?'off':''}" data-ed="${esc(i.id)}"><span>${esc(i.n)}${off?'<span class="eti off">Agotado</span>':''}${algo?`<small>Agotado: ${esc(algo)}</small>`:''}</span><b>${!P.length?'Sin precio':a===b?pesos(a):pesos(a)+' a '+pesos(b)}</b></button>`;}).join('')}</div>`).join('')||'<p class="tarj vacio">Ningún platillo se llama así.</p>';
}
function menu(){
  const u=canal==='uber';
  vm.innerHTML=`<header class="tit"><h1>Menú</h1><p>${u?`Precios que ve el cliente. Tu tienda en Uber se cambia aparte.`:'Toca un platillo para cambiar su precio o marcarlo agotado.'}</p><button class="btn" id="mN">Agregar platillo</button></header>
  <div class="seg" role="group" aria-label="Canal">${Object.entries(NC).map(([k,t])=>`<button data-cn="${k}" aria-pressed="${k===canal}">${t}</button>`).join('')}</div>
  <input class="campo busca" id="mQ" type="search" placeholder="Buscar platillo" aria-label="Buscar platillo" value="${esc(busca)}"><div id="mL"></div>`;lista();
}
vm.addEventListener('input',e=>{if(e.target.id==='mQ'){busca=e.target.value;lista();}});
function editar(id,sigue){
  const i=buscar(canal,id),u=canal==='uber';if(!i)return cerrarDlg();if(!sigue)cambios={};abierto=id;
  abrirDlg(i.n,`<form id="fE">${i.v?`<div class="opc"><span>Todo el platillo</span>${disp(id,'',i.off,i.n)}</div>`:''}${opc(i).map(({x,n,l})=>`<div class="opc"><label><span>${esc(l||(u?'Precio al cliente':'Precio'))}</span><span class="pre">$<input class="campo" inputmode="decimal" data-k="${n}" value="${esc(cambios[n]??cara(x)??'')}" aria-label="Precio de ${esc((i.n+' '+l).trim())}"></span></label>${i.v&&i.off?'':disp(id,n,x.off,(i.n+' '+l).trim())}</div>${u?`<p class="gris neto" data-neto="${n}"></p>`:''}`).join('')}
  <button class="btn rojo grande" id="eG">Guardar</button><button type="button" class="btn liso" data-del="${esc(id)}" style="width:100%">Quitar del menú</button></form>`);
  $('fE').oninput=e=>{const k=e.target.dataset.k;if(k===undefined)return;cambios[k]=e.target.value;netos();};
  $('fE').onsubmit=guardar;$('fE').onclick=tocar;netos();
}
function netos(){const i=buscar(canal,abierto);for(const{x,n}of opc(i)){const e=document.querySelector(`#fE [data-neto="${n}"]`);if(e){const v=num(cambios[n]??x.pub);e.textContent=v>0?'Uber deposita '+pesos(v===x.pub?x.p:neto(v)):'Escribe un precio';}}}
async function guardar(e){
  e.preventDefault();const cn=canal,id=abierto,L=opc(buscar(cn,id)).filter(({x,n})=>n in cambios&&num(cambios[n])!==cara(x)).map(({n})=>[n,num(cambios[n])]);
  if(L.some(([,n])=>!(n>0)))return toast('Hay un precio vacío o mal escrito',true);if(!L.length)return cerrarDlg();
  const m=[];$('eG').disabled=true;
  const ok=await App.cambiar('menu',()=>{const i=buscar(cn,id);if(!i)throw new Error('ya no está en el menú');for(const[vi,n]of L){const x=vi===''?i:i.v&&i.v[vi];if(!x)continue;const a=x.p;if(cn==='uber'){x.pub=RM.r2(n);x.p=neto(n);}else x.p=RM.r2(n);m.push(mov(cn,(i.n+' '+(vi===''?'':x.l)).trim(),{accion:'Cambio de precio',antes:'$'+a,ahora:'$'+x.p+(cn==='uber'?' (cliente $'+n+')':'')}));}},()=>m,'Precio guardado');
  if(ok){cambios={};cerrarDlg();lista();}else if($('eG'))$('eG').disabled=false;
}
async function tocar(e){
  const b=e.target.closest('button'),cn=canal;if(!b)return;const d=b.dataset;
  if('sw'in d){const on=b.getAttribute('aria-checked')!=='true',m=[];b.disabled=true;await App.cambiar('menu',()=>{const i=buscar(cn,d.sw);if(!i)throw new Error('ya no está en el menú');const x=d.vi===''?i:i.v[d.vi];if(on)delete x.off;else x.off=true;m.push(mov(cn,(i.n+' '+(d.vi===''?'':x.l)).trim(),{accion:on?'Disponible':'Agotado'}));},()=>m,on?'Disponible otra vez':'Marcado como agotado');lista();if($('dlg').open&&abierto===d.sw)editar(d.sw,true);}
  else if(d.del){const i=buscar(cn,d.del);if(!confirm('Quitar "'+i.n+'" del menú de '+NC[cn]+'? Las ventas pasadas no cambian.'))return;if(await App.cambiar('menu',()=>{for(const c of RM.menu[cn])c.items=c.items.filter(x=>x.id!==d.del);},()=>[mov(cn,i.n,{accion:'Quitó platillo'})],'Platillo quitado')){cerrarDlg();lista();}}
}
vm.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset,cn=canal;
  if(d.cn){canal=d.cn;menu();}else if(d.ed)editar(d.ed);
  else if(b.id==='mN'){
    abrirDlg('Agregar platillo',`<form class="form" id="fN"><p class="gris">Va al menú de ${NC[cn]}.</p><label>Nombre<input class="campo" id="nN" required maxlength="60"></label><div class="par"><label>Sección<select class="campo" id="nC">${RM.menu[cn].map((c,i)=>`<option value="${i}">${esc(c.cat)}</option>`).join('')}</select></label><label>${cn==='uber'?'Precio al cliente':'Precio'} ($)<input class="campo" id="nP" inputmode="decimal" required></label></div><button class="btn rojo grande">Agregar</button></form>`);
    $('fN').onsubmit=async e=>{e.preventDefault();const n=limpio($('nN').value),p=num($('nP').value),c=+$('nC').value;if(!n||!(p>0))return toast('Revisa el nombre y el precio',true);const it={id:'n'+Date.now().toString(36),n,p:cn==='uber'?neto(p):RM.r2(p)};if(cn==='uber')it.pub=RM.r2(p);
      if(await App.cambiar('menu',()=>RM.menu[cn][c].items.push(it),()=>[mov(cn,n,{accion:'Agregó platillo',ahora:'$'+it.p})],'Platillo agregado')){cerrarDlg();lista();}};}
});
// ── Promociones ──
const vp=$('v-promos'),TIPOS=[['2x1','2x1'],['3x2','3x2'],['pct','% menos'],['monto','$ menos'],['precio','Precio especial']];
const marcados=id=>[...$(id).querySelectorAll('[aria-pressed=true]')].map(b=>b.dataset.v),ch=(v,t,on)=>`<button type="button" class="chip" data-v="${esc(v)}" aria-pressed="${!!on}">${esc(t)}</button>`;
function promos(){
  const nom=id=>(buscar('local',id)||buscar('uber',id)||{n:'Platillo quitado'}).n,L=Object.values(RM.promos);tipo='2x1';
  vp.innerHTML=`<header class="tit"><h1>Promociones</h1><p>Se aplican solas en mesero y caja. Si dos tocan el mismo platillo, cuenta la que más descuenta.</p></header><div class="dos"><div class="lista" style="min-width:0">${L.map(p=>{const ya=['local','uber'].some(c=>RM.vigente(p,c));
    const cu=[p.canal==='ambos'?'Local y Uber':NC[p.canal],p.todo?'todo el menú':(p.ids||[]).map(nom).join(', '),(p.dias||[]).length?p.dias.map(d=>RM.DIAS[d]).join(', '):'todos los días',p.hdesde||p.hhasta?(p.hdesde||'apertura')+' a '+(p.hhasta||'cierre'):'',p.desde?'desde '+p.desde:'',p.hasta?'hasta '+p.hasta:''].filter(Boolean).join('. ');
    return`<div class="tarj pad"><div class="fila"><span class="crece"><b style="font-size:19px">${esc(p.nombre)}</b><span class="anton" style="display:block;font-size:26px">${esc(RM.textoPromo(p))}</span></span><span class="eti ${ya?'ok':p.activa?'cobrar':'off'}">${ya?'Aplicando ahora':p.activa?'Fuera de horario':'Apagada'}</span></div><p class="gris" style="margin:6px 0">${esc(cu)}</p><div class="fila"><button class="btn" data-pr="${esc(p.id)}">${p.activa?'Apagar':'Prender'}</button><button class="lnk" data-pd="${esc(p.id)}">Borrar</button></div></div>`;}).join('')||'<div class="tarj vacio">No hay promociones guardadas.</div>'}</div>
  <form class="tarj pad form" id="fP" style="border-color:var(--negro)"><h2 style="margin:0">Nueva promoción</h2><label>Nombre<input class="campo" id="pN" maxlength="40" placeholder="Ej. Miércoles de ramen" required></label>
  <div><p class="leg">Tipo</p><div class="chips" id="pT">${TIPOS.map(([v,t])=>ch(v,t,v===tipo)).join('')}</div></div><label id="pVw" hidden><span id="pVl"></span><input class="campo" id="pV" inputmode="decimal"></label>
  <div><p class="leg">Dónde aplica</p><div class="chips" id="pC">${ch('local','Local',1)}${ch('uber','Uber Eats')}</div></div><div><p class="leg">Platillos</p><div class="chips" id="pI"></div></div>
  <div><p class="leg">Días. Sin elegir, todos</p><div class="chips" id="pD">${[1,3,4,5,6,0].map(d=>ch(d,RM.DIAS[d])).join('')}</div></div>
  <details><summary>Fechas y horario</summary><div class="par"><label>Desde el día<input class="campo" type="date" id="pA"></label><label>Hasta el día<input class="campo" type="date" id="pB"></label><label>Desde la hora<input class="campo" type="time" id="pE"></label><label>Hasta la hora<input class="campo" type="time" id="pF"></label></div></details>
  <button class="btn rojo grande">Crear promoción</button></form></div>`;
  const ids=()=>{const ya=new Set(marcados('pI'));$('pI').innerHTML=ch('*','Todo el menú',ya.has('*'))+marcados('pC').flatMap(c=>RM.menu[c].flatMap(x=>x.items.map(i=>ch(i.id,i.n+(c==='uber'?' (Uber)':''),ya.has(i.id))))).join('');};ids();
  for(const i of['pC','pI','pD'])$(i).onclick=e=>{const b=e.target.closest('.chip');if(!b)return;b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');if(i==='pC')ids();};
  $('pT').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;tipo=b.dataset.v;[...$('pT').children].forEach(x=>x.setAttribute('aria-pressed',x===b));$('pVw').hidden=/x/.test(tipo);$('pVl').textContent=tipo==='pct'?'Porcentaje de descuento':tipo==='monto'?'Pesos menos por pieza':'Precio con promoción';};
  $('fP').onsubmit=async e=>{e.preventDefault();const g=id=>$(id).value,nxm=/x/.test(tipo),v=num(g('pV')),I=marcados('pI'),cs=marcados('pC'),n=limpio(g('pN'));
    const mal=!n?'Ponle nombre':!cs.length?'Elige dónde aplica':!I.length?'Elige los platillos':!nxm&&!(v>0)?'Falta el valor de la promoción':tipo==='pct'&&v>100?'El porcentaje no puede pasar de 100':g('pA')&&g('pB')&&g('pB')<g('pA')?'La fecha final va antes que la inicial':g('pE')&&g('pF')&&g('pF')<=g('pE')?'La hora final va antes que la inicial':'';if(mal)return toast(mal,true);
    const p={id:'p'+Date.now().toString(36),nombre:n,activa:true,canal:cs.length>1?'ambos':cs[0],tipo:nxm?'nxm':tipo,todo:I.includes('*'),ids:I.filter(x=>x!=='*'),dias:marcados('pD').map(Number),desde:g('pA'),hasta:g('pB'),hdesde:g('pE'),hhasta:g('pF')};if(nxm){p.lleva=+tipo[0];p.paga=+tipo[2];}else p.valor=v;
    if(await App.cambiar('promos',()=>{RM.promos[p.id]=p;},()=>[{accion:'Creó promoción',canal:p.canal==='ambos'?'Ambos':NC[p.canal],producto:n,ahora:RM.textoPromo(p)}],'Promoción creada')){promos();scrollTo(0,0);}};
}
vp.addEventListener('click',async e=>{const b=e.target.closest('[data-pr],[data-pd]');if(!b)return;const id=b.dataset.pr||b.dataset.pd,p=RM.promos[id];if(!p)return promos();
  if(b.dataset.pr){const on=!p.activa;await App.cambiar('promos',()=>{if(!RM.promos[id])throw new Error('ya no existe');RM.promos[id].activa=on;},()=>[{accion:on?'Activó promoción':'Apagó promoción',producto:p.nombre}],on?'Promoción prendida':'Promoción apagada');}
  else{if(!confirm('Borrar la promoción "'+p.nombre+'"?'))return;await App.cambiar('promos',()=>{delete RM.promos[id];},()=>[{accion:'Borró promoción',producto:p.nombre}],'Promoción borrada');}promos();});
// ── Ajustes ──
const va=$('v-ajustes');
function ajustes(){
  const mv=App.arg==='movs';
  va.innerHTML=`<header class="tit"><h1>Ajustes</h1></header><div class="chips"><a class="chip" href="#ajustes" style="text-decoration:none;color:${mv?'inherit':'#fff'};background:${mv?'#fff':'#0A0A0A'};display:flex;align-items:center" ${mv?'':'aria-current="page"'}>Ajustes</a><a class="chip" href="#ajustes/movs" style="text-decoration:none;color:${mv?'#fff':'inherit'};background:${mv?'#0A0A0A':'#fff'};display:flex;align-items:center" ${mv?'aria-current="page"':''}>Movimientos</a></div>${mv?'<div class="tarj" id="aL"><p class="vacio">Cargando</p></div>':`
  <div class="tarj pad form"><h2 style="margin:0">Este equipo</h2><p>Solo la compu de la caja imprime tickets y cierra el día. Préndelo nada más ahí.</p><div class="fila"><b class="crece">Es la compu de la caja</b><button class="disp" role="switch" aria-checked="${App.esCaja}" id="aEs" aria-label="Es la compu de la caja">${App.esCaja?'Sí':'No'}</button></div>
  ${App.esCaja?`<label>Dirección de la impresora<input class="campo" id="aIm" value="${esc(S.get('impresora')||'')}" placeholder="http://localhost:5000" autocapitalize="off"></label><div><p class="leg">Letra del ticket</p><div class="chips" id="aLe">${[['grande','Grande'],['normal','Normal']].map(([v,t])=>ch(v,t,(v==='grande')===TK.grande())).join('')}</div></div>${TK.grande()?`<div><p class="leg">QR de reseña en la cuenta</p><div class="chips" id="aQr">${[['si','Con QR'],['no','Sin QR']].map(([v,t])=>ch(v,t,(v==='si')===TK.conQR())).join('')}</div></div>`:''}<div class="acc" style="margin:0"><button class="btn" id="aIg">Guardar impresora</button><button class="btn" id="aIp">Imprimir prueba</button></div>`:''}</div>
  <form class="tarj pad form" id="fA"><h2 style="margin:0">Restaurante</h2><label>Meseros, un nombre por renglón<textarea class="campo" id="aM" rows="5">${esc((RM.config.meseros||[]).join('\n'))}</textarea></label><div><p class="leg">Lo que descuenta Uber de cada venta (%)</p><div class="form">${[['comision','Comisión con IVA'],['retenciones','Retenciones de ISR e IVA'],['anuncios','Anuncios']].map(([k,t])=>`<label>${t}<input class="campo" data-ub="${k}" inputmode="decimal" value="${esc(RM.config.uber[k])}" style="width:120px"></label>`).join('')}</div><p class="gris" style="margin-top:8px" id="aUt"></p></div><button class="btn rojo">Guardar ajustes</button></form>
  ${PRUEBA?'<div class="tarj pad form"><h2 style="margin:0">Prueba</h2><p>Estos botones solo mueven la copia de prueba.</p><button class="btn" id="aE">Cargar comandas de ejemplo</button><button class="btn" id="aR">Volver a copiar el menú real</button></div>':''}
  <button class="btn" id="aS">Cerrar sesión en este equipo</button>`}`;
  if(mv){App.json('/movimientos').then(d=>{const L=Object.values(d||{}).flat().filter(Boolean).sort((a,b)=>b.ts-a.ts).slice(0,100);if($('aL'))$('aL').innerHTML=L.map(m=>`<div class="mov"><b>${esc(m.accion)}</b> ${esc(m.producto||'')}${m.antes||m.ahora?': '+esc([m.antes,m.ahora].filter(Boolean).join(' a ')):''}<small>${esc([m.quien,m.canal,new Date(m.ts).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'})].filter(Boolean).join(', '))}</small></div>`).join('')||'<p class="vacio">Aquí aparece cada cambio de precio, promoción y cancelación.</p>';},()=>{if($('aL'))$('aL').innerHTML='<p class="vacio">No se pudieron cargar.</p>';});return;}
  $('aEs').onclick=()=>{S.set('es_caja',App.esCaja?'0':'1');if(App.esCaja&&S.get('impresora')===null)S.set('impresora','http://localhost:5000');App.estado(true);ajustes();};
  $('aS').onclick=()=>App.salir();
  if(App.esCaja){const g=()=>{const u=$('aIm').value.trim().replace(/\/+$/,'');if(u&&!/^https?:\/\/[\w.-]+(:\d+)?$/.test(u)){toast('Revisa la dirección de la impresora',true);return false;}S.set('impresora',u);return true;};$('aLe').onclick=e=>{const b=e.target.closest('.chip');if(b){localStorage.setItem('rolys_ticket',b.dataset.v);ajustes();}};if($('aQr'))$('aQr').onclick=e=>{const b=e.target.closest('.chip');if(b){localStorage.setItem('rolys_qr',b.dataset.v);ajustes();}};$('aIg').onclick=()=>{if(g())toast('Impresora guardada');};$('aIp').onclick=()=>{if(g())Caja.imprimir(TK.cuenta({mesa:'Prueba',mesero:'Mesero 1',fecha:fechaTxt(),hora:horaTxt(),total:170,personas:[{nombre:'Persona 1',items:[{qty:1,nombre:'Ramen de Birria',subtotal:170,comentario:'Sin cebolla'}]}]}));};}
  if(PRUEBA){$('aE').onclick=()=>Caja.ejemplo().then(()=>location.hash='#caja',()=>toast('No se pudieron cargar',true));$('aR').onclick=()=>App.copiar(true).then(()=>{cambios={};toast('Menú, promociones y ajustes copiados');ajustes();},()=>toast('No se pudo copiar',true));}
  const ubT=()=>RM.r2([...va.querySelectorAll('[data-ub]')].reduce((s,x)=>{const n=num(x.value);return s+(n===null?NaN:n);},0)),ubV=()=>{const t=ubT();$('aUt').textContent=t>=0&&t<100?`En total ${t}%. De $100 que paga el cliente, depositan ${pesos(100-t)}. Si lo cambias, cambia también el de Costos.`:'Revisa los porcentajes.';};ubV();$('fA').addEventListener('input',ubV);
  $('fA').onsubmit=async e=>{e.preventDefault();const M=$('aM').value.split('\n').map(limpio).filter(Boolean),ub={},c=ubT();va.querySelectorAll('[data-ub]').forEach(x=>ub[x.dataset.ub]=num(x.value));if(!M.length)return toast('Deja al menos un mesero',true);if(!(c>=0&&c<100))return toast('Revisa los porcentajes de Uber',true);const m=[];
    await App.cambiar('config',()=>{if(RM.config.comision!==c)m.push({accion:'Cambió descuentos de Uber',antes:RM.config.comision+'%',ahora:c+'%'});if(JSON.stringify(RM.config.meseros)!==JSON.stringify(M))m.push({accion:'Cambió meseros',antes:RM.config.meseros.join(', '),ahora:M.join(', ')});RM.config.meseros=M;RM.config.uber=ub;RM.uberNeto();},()=>m,'Ajustes guardados');};
}
App.vistas.menu={pintar:menu};App.vistas.promos={pintar:promos};App.vistas.ajustes={pintar:ajustes};
return{cambios:()=>cambios};
})();
