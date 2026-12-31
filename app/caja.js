// Caja: comandas en vivo, cobro, Uber, tickets y corte.
let comandas={}; // tickets.js la usa para el ticket de corte
const Caja=(()=>{
let filtro='todas',ultima='',editar='',firma='',poleo=null,vistas=new Set(JSON.parse(S.get('vistas')||S.get('seen_keys')||'[]')),primera=true,aviso=null,sinPapel=new Set(JSON.parse(S.get('sinpapel')||'[]'));const saliendo=new Set();
const v=$('v-caja'), esUE=c=>c.canal==='ubereats';
const nombre=c=>esUE(c)?'Uber '+(c.codigoUE||''):/^\d+$/.test(String(c.mesa))?'Mesa '+c.mesa:String(c.mesa||'Sin mesa');
const quien=c=>[esUE(c)?c.cliente||'Uber Eats':c.mesero,c.hora].filter(Boolean).join(', ');
function estado(c){
  if(c.cobro)return['Cobrada','ok'];
  if(esUE(c))return c.revisar?['Revisar','nueva']:['Entregada','ok']; // Uber se captura cuando ya se entregó
  return c.estado==='pendiente'?['Nueva','nueva']:['Por cobrar','cobrar'];
}
const faltaPapel=()=>[...sinPapel].filter(k=>comandas[k]&&!saliendo.has(k));
const abierta=c=>!esUE(c)&&!c.cobro;
const lista=()=>Object.entries(comandas).sort(([,a],[,b])=>(b.timestamp||0)-(a.timestamp||0));
const suma=(L,f)=>RM.r2(L.reduce((s,c)=>s+(parseFloat(f(c))||0),0));
const personas=c=>Object.values(c.personas||(c.items?[{nombre:'',items:c.items}]:[])).filter(Boolean);
function elegida(){
  if(App.arg&&comandas[App.arg])return ultima=App.arg;
  if(innerWidth<=820)return'';
  if(comandas[ultima])return ultima; // una comanda nueva no quita la que está en pantalla
  const L=lista();return ultima=(L.find(([,c])=>abierta(c))||L[0]||[''])[0];
}
function pintar(){
  const todas=Object.values(comandas),ue=todas.filter(esUE),lo=todas.filter(c=>!esUE(c)),k=elegida();
  const L=lista().filter(([,c])=>filtro==='todas'||(filtro==='abiertas')===abierta(c)),n=todas.filter(abierta).length;
  v.className=App.arg&&k?'con-detalle':'';
  v.innerHTML=`<header class="tit"><h1>Caja</h1><p>${todas.length?`Hoy van <b>${pesos(suma(todas,c=>c.total))}</b> en <b>${todas.length} comanda${todas.length>1?'s':''}</b>. Local ${pesos(suma(lo,c=>c.total))}, Uber ${pesos(suma(ue,c=>c.total))}.`:'Las comandas de mesero llegan solas.'}</p>
  <button class="btn" data-a="uber">Registrar Uber</button><button class="btn negro" data-a="corte">${App.esCaja?'Hacer corte':'Ver corte'}</button></header>
  ${TicketUber.banner()}${faltaPapel().length?`<div class="aviso" role="alert"><span>No salió en papel: ${faltaPapel().map(k=>esc(nombre(comandas[k]))).join(', ')}</span><button class="btn" data-a="papel">Imprimir</button><button class="btn liso" data-a="papelNo">Ya no hace falta</button></div>`:''}${aviso&&comandas[aviso]?`<div class="aviso" role="status"><span>Nueva: ${esc(nombre(comandas[aviso]))}, ${pesos(comandas[aviso].total)}</span><button class="btn" data-a="ver">Ver</button></div>`:''}
  ${todas.length?`<div class="chips filtros">${[['todas','Todas'],['abiertas','Pendientes ('+n+')'],['cerradas','Cerradas']].map(([f,t])=>`<button class="chip" data-f="${f}" aria-pressed="${f===filtro}">${t}</button>`).join('')}</div>`:''}
  <div class="${todas.length?'dos':''} ${App.arg&&k?'abre':''}"><div class="lista">${L.map(([id,c])=>{const[t,cl]=estado(c);return`<a class="cmd ${cl==='nueva'?'nueva':''}" href="#caja/${esc(encodeURIComponent(id))}" ${id===k?'aria-current="true"':''}><span class="m"><b>${esc(nombre(c))}</b><span>${esc(quien(c))}</span></span><span class="d"><b>${pesos(c.total)}</b><span class="eti ${cl}">${t}</span></span></a>`;}).join('')||`<div class="tarj vacio">${todas.length?'No hay comandas aquí.':'Todavía no hay comandas.'+(PRUEBA?'<br>Para probar, carga unas de ejemplo.<br><br><button class="btn" data-a="ejemplo">Cargar comandas de ejemplo</button>':'')}</div>`}</div>${k?detalle(k):''}</div>`;
}
function detalle(k){
  const c=comandas[k],ed=editar===k&&!c.cobro;
  return`<section class="det" aria-label="Detalle"><div class="cab"><a class="volver" href="#caja" aria-label="Ver todas las comandas"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><h2>${esc(nombre(c))}</h2><span>${esc(quien(c))}</span></div><div class="cue">
  ${personas(c).map((p,pi,A)=>`${A.length>1&&p.nombre?`<p class="per">${esc(p.nombre)}</p>`:''}${(p.items||[]).map((i,ii)=>`<div class="it">${ed?`<span class="mm"><button data-q="-1" data-pi="${pi}" data-ii="${ii}" aria-label="Quitar uno de ${esc(i.nombre)}">−</button><b>${esc(i.qty)}</b><button data-q="1" data-pi="${pi}" data-ii="${ii}" aria-label="Agregar uno de ${esc(i.nombre)}">+</button></span>`:`<b>${esc(i.qty)}</b>`}<span class="n">${esc(i.nombre)}${i.comentario?`<small>${esc(i.comentario)}</small>`:''}</span><b>${pesos(i.subtotal)}</b></div>`).join('')}`).join('')}
  ${c.nota?`<p class="nota">${esc(c.nota)}</p>`:''}
  ${c.revisar?`<p class="nota">Revisa este pedido: ${esc(c.revisar)}.</p><button class="btn" style="width:100%;margin-top:8px" data-a="revisado">Ya lo revisé</button>`:''}
  <div class="tot"><span>${c.ticketUber?'Lo que deposita Uber':'Total'}</span><span class="anton">${pesos(c.total)}</span></div>${c.ticketUber?`<p class="gris">El cliente pagó ${pesos(c.ticketUber)} en Uber.</p>`:''}
  ${c.cobro?`<p class="nota" style="background:#DDF0E3;margin:0 0 4px">Cobrada con ${esc(c.cobro.metodo)} a las ${esc(c.cobro.hora)}: ${pesos(c.cobro.totalCobrado)}${c.cobro.propina?', con '+pesos(c.cobro.propina)+' de propina':''}</p><button class="btn" style="width:100%" data-a="cobrar">Corregir cobro</button>`:esUE(c)?'':`<button class="btn rojo grande" data-a="cobrar">Cobrar ${pesos(c.total)}</button>`}
  ${esUE(c)?'':`<div class="seg" role="group" aria-label="Estado">${[['pendiente','Pendiente'],['lista','Lista'],['entregado','Entregada']].map(([e,t])=>`<button data-e="${e}" aria-pressed="${c.estado===e}">${t}</button>`).join('')}</div>`}
  <div class="acc">${c.cobro?'':`<button class="btn" data-a="agregar">Agregar</button><button class="btn ${ed?'negro':''}" data-a="editar">${ed?'Listo':'Editar'}</button>`}${App.esCaja?esUE(c)?'<button class="btn" data-a="imprimir">Imprimir</button>':'<button class="btn" data-a="imprimir">Imprimir cuenta</button><button class="btn" data-a="comanda">Imprimir comanda</button>':''}<button class="btn liso" data-a="cancelar">Cancelar</button></div></div></section>`;
}
// Trae la comanda como está ahora, por si otro equipo la movió
async function fresca(k){const c=await App.json('/comandas/'+k);if(!c){delete comandas[k];pintar();throw new Error('Esa comanda ya no está en caja');}c.personas=personas(c).map(p=>({...p,items:Object.values(p.items||[]).filter(Boolean)}));comandas[k]=c;return c;}
const items=c=>c.personas.flatMap(p=>p.items);
async function guardarItems(k,c){c.personas=c.personas.filter(p=>p.items.length);c.total=RM.aplicar(items(c),c.promos||[]);await App.json('/comandas/'+k,{m:'PATCH',v:{personas:c.personas,total:c.total,promos:c.promos||[]}});comandas[k]=c;pintar();}
const falla=(e,t='No se guardó. Revisa la conexión')=>toast(/HTTP|fetch|network|Load/i.test(e.message)?t:e.message,true);
const intenta=f=>async(...a)=>{if(Caja.ocupado)return;Caja.ocupado=true;try{await f(...a);}catch(e){falla(e);}finally{Caja.ocupado=false;}};
const cantidad=intenta(async(k,pi,ii,d)=>{
  const antes=personas(comandas[k])[pi].items[ii],c=await fresca(k);if(c.cobro){pintar();throw new Error('Ya está cobrada');}
  const i=c.personas[pi]&&c.personas[pi].items[ii];if(!i||i.nombre!==antes.nombre){pintar();throw new Error('La comanda cambió. Revísala y vuelve a intentar');}
  if(i.qty+d<=0&&items(c).length===1)throw new Error('Es lo único que lleva. Usa Cancelar');
  i.qty+=d;if(i.qty<=0)c.personas[pi].items.splice(ii,1);await guardarItems(k,c);
});
const ponEstado=intenta(async(k,e)=>{await fresca(k);await App.json('/comandas/'+k+'/estado',{m:'PUT',v:e});comandas[k].estado=e;pintar();});
const revisado=intenta(async k=>{await fresca(k);await App.json('/comandas/'+k+'/revisar',{m:'DELETE'});delete comandas[k].revisar;pintar();});
const cancelar=intenta(async k=>{
  const c=await fresca(k),m=(prompt('Motivo para cancelar '+nombre(c)+' por '+pesos(c.total)+':')||'').trim();if(!m){toast('No se canceló, falta el motivo',true);return;}
  await App.json('/comandas/'+k,{m:'DELETE'});delete comandas[k];
  App.anotar([{quien:App.dentro?App.quien:'Caja',accion:'Cancelación',canal:esUE(c)?'Uber Eats':'Local',producto:[nombre(c),c.mesero,c.hora].filter(Boolean).join(', '),antes:'$'+c.total,ahora:m}]);
  if(App.arg)location.hash='#caja';else pintar();toast('Comanda cancelada');
});
// ── Agregar productos ──
const opciones=canal=>RM.menu[canal].map(c=>({cat:c.cat,L:c.items.flatMap(i=>i.v?i.v.map(x=>({pid:i.id,n:i.n+' '+x.l,p:x.p,off:i.off||x.off})):i.sabores?i.sabores.map(s=>({pid:i.id,n:i.n+' '+s,p:i.p,off:i.off})):[{pid:i.id,n:i.n,p:i.p,off:i.off}])}));
function agregar(k){
  const O=opciones(esUE(comandas[k])?'uber':'local');
  abrirDlg('Agregar a '+nombre(comandas[k]),O.map((c,a)=>`<p class="leg">${esc(c.cat)}</p><div class="grid2">${c.L.map((x,b)=>`<button class="prod" data-x="${a}|${b}" ${x.off?'disabled':''}>${esc(x.n)}<b>${x.off?'Agotado':pesos(x.p)}</b></button>`).join('')}</div>`).join(''));
  $('dlgC').onclick=intenta(async e=>{const b=e.target.closest('[data-x]');if(!b)return;const[a,j]=b.dataset.x.split('|'),x=O[a].L[j],c=await fresca(k);if(c.cobro)throw new Error('Ya está cobrada');
    let p=c.personas.find(p=>p.nombre==='Agregado en caja');if(!p){p={nombre:'Agregado en caja',items:[]};c.personas.push(p);}
    const y=p.items.find(i=>i.nombre===x.n&&i.precio===x.p);if(y)y.qty++;else p.items.push({pid:x.pid,nombre:x.n,qty:1,precio:x.p,com:''});
    if(!c.promos)c.promos=RM.vigentes(esUE(c)?'uber':'local');await guardarItems(k,c);toast('Agregado: '+x.n);});
}
// ── Cobro ──
async function cobrar(k){
  const corrige=!!(comandas[k]||{}).cobro;
  let c;try{c=await fresca(k);}catch(e){falla(e,'No se pudo abrir el cobro. Revisa la conexión');return;}
  if(c.cobro&&!corrige){pintar();toast('Ya estaba cobrada',true);return;}
  const base=c.total,an=corrige&&c.cobro||{};let met=an.metodo||'efectivo'; // al corregir abre con lo que ya se había puesto
  abrirDlg((corrige?'Corregir ':'Cobrar ')+nombre(c),`<p class="anton" style="font-size:46px">${pesos(base)}</p>
  <div class="seg" id="cM" style="margin:0"><button data-m="efectivo" aria-pressed="${met==='efectivo'}">Efectivo</button><button data-m="tarjeta" aria-pressed="${met==='tarjeta'}">Tarjeta</button></div>
  <div><p class="leg">Propina</p><div class="chips" id="cP">${[0,10,15,20].map(x=>`<button class="chip" data-p="${x}" aria-pressed="${!x&&!an.propina}">${x?x+'%':'Sin propina'}</button>`).join('')}</div></div>
  <div class="par"><label>Otra propina ($)<input class="campo" id="cPr" inputmode="decimal" value="${an.propina||''}"></label><label id="cEw" style="${met==='efectivo'?'':'visibility:hidden'}">Paga con ($)<input class="campo" id="cEf" inputmode="decimal" value="${an.pagoCon||''}"></label></div>
  <div><div class="sum"><span>Subtotal sin IVA</span><span>${pesos(base/1.16)}</span></div><div class="sum"><span>IVA</span><span>${pesos(base-RM.r2(base/1.16))}</span></div><div class="sum"><span>Propina</span><span id="cS"></span></div><div class="sum t" style="font-size:20px"><span>Total a cobrar</span><span id="cT"></span></div><div class="sum" id="cCw" style="font-size:20px;font-weight:700;color:#0F5C2E" aria-live="polite"><span>Cambio</span><span id="cC"></span></div></div>
  <button class="btn rojo grande" id="cOk">Confirmar cobro</button>`);
  const leer=()=>{const p=num($('cPr').value),e=num($('cEf').value);return{p:p||0,e:met==='efectivo'?e||0:0,mal:Number.isNaN(p)||Number.isNaN(e)};};
  const calc=()=>{const x=leer(),t=RM.r2(base+x.p);$('cS').textContent=pesos(x.p);$('cT').textContent=pesos(t);$('cCw').hidden=!(x.e>=t);$('cC').textContent=pesos(x.e-t);};calc();
  $('cM').onclick=e=>{const b=e.target.closest('button');if(!b)return;met=b.dataset.m;[...$('cM').children].forEach(x=>x.setAttribute('aria-pressed',x===b));$('cEw').style.visibility=met==='efectivo'?'':'hidden';calc();};
  $('cP').onclick=e=>{const b=e.target.closest('button');if(!b)return;[...$('cP').children].forEach(x=>x.setAttribute('aria-pressed',x===b));$('cPr').value=+b.dataset.p?RM.r2(base*b.dataset.p/100):'';calc();};
  $('cPr').oninput=()=>{[...$('cP').children].forEach(x=>x.setAttribute('aria-pressed',false));calc();};$('cEf').oninput=calc;
  $('cOk').onclick=intenta(async()=>{
    const x=leer(),t=RM.r2(base+x.p);if(x.mal)throw new Error('Revisa las cantidades');if(x.e&&x.e<t)throw new Error('Faltan '+pesos(t-x.e)+' para cubrir la cuenta');
    $('cOk').disabled=true;
    try{const c=await fresca(k);if(c.cobro&&!corrige){cerrarDlg();pintar();throw new Error('Otro equipo ya la cobró');}if(c.total!==base){cerrarDlg();pintar();throw new Error('El total cambió. Vuelve a abrir el cobro');}
      const sin=RM.r2(base/1.16),cobro={metodo:met,subtotal:sin,iva:RM.r2(base-sin),totalProductos:base,propina:x.p,totalCobrado:t,pagoCon:x.e,cambio:x.e?RM.r2(x.e-t):0,hora:horaTxt()};
      await App.json('/comandas/'+k,{m:'PATCH',v:{cobro,estado:'entregado'}});Object.assign(comandas[k],{cobro,estado:'entregado'});cerrarDlg();if(App.arg)location.hash='#caja';else pintar();toast('Cobro registrado, '+met+(x.p?', propina '+pesos(x.p):''));
    }finally{if($('cOk'))$('cOk').disabled=false;}});
}
// ── Uber ──
function uber(){
  const O=opciones('uber'),car={};
  abrirDlg('Registrar Uber',`<div class="par"><label>Cliente<input class="campo" id="uCl"></label><label>Código<input class="campo" id="uCo" autocapitalize="characters"></label></div>
  <div class="par"><label>Hora<input class="campo" id="uHo" value="${esc(horaTxt())}"></label><label>Foto del ticket<button type="button" class="btn" id="uFo">Leer foto</button></label></div>
  <div class="par"><label>Ticket en PDF<button type="button" class="btn" id="uPd">Registrar PDF</button></label>${App.esCaja?`<label>${TicketUber.estado==='bien'?'Leyendo '+esc(TicketUber.carpeta):'Registro automático'}<button type="button" class="btn" id="uCa">${TicketUber.estado==='bien'?'Cambiar carpeta':'Elegir carpeta'}</button></label>`:''}</div><input type="file" id="uPi" accept="application/pdf,.pdf" multiple hidden>
  <input type="file" id="uFi" accept="image/*" hidden><p class="nota" id="uSt" role="status" style="white-space:pre-line;margin:0" hidden></p><div id="uMe"></div>
  <div class="tot" style="padding:4px 0"><span>Lo que deposita Uber</span><span class="anton" id="uTo"></span></div><button class="btn rojo grande" id="uOk">Registrar pedido</button>`);
  const lineas=()=>Object.values(car).map(x=>({...x}));
  const pinta=()=>{$('uMe').innerHTML=O.map((c,a)=>`<p class="leg" style="margin-top:8px">${esc(c.cat)}</p><div class="grid2">${c.L.map((x,b)=>{const q=(car[x.pid]||{}).qty;return`<div class="fila" style="gap:4px"><button type="button" class="prod crece" data-m="${a}|${b}" aria-pressed="${!!q}" ${x.off?'disabled':''}>${q?q+' × ':''}${esc(x.n)}<b>${x.off?'Agotado':pesos(x.p)}</b></button>${q?`<span class="mm"><button type="button" data-r="${esc(x.pid)}" aria-label="Quitar uno de ${esc(x.n)}">−</button></span>`:''}</div>`;}).join('')}</div>`).join('');$('uTo').textContent=pesos(RM.aplicar(lineas(),RM.vigentes('uber')));};pinta();
  $('uMe').onclick=e=>{const m=e.target.closest('[data-m]'),r=e.target.closest('[data-r]');if(m){const[a,b]=m.dataset.m.split('|'),x=O[a].L[b];if(!car[x.pid])car[x.pid]={pid:x.pid,nombre:x.n,qty:0,precio:x.p,com:''};car[x.pid].qty++;}else if(r){if(--car[r.dataset.r].qty<=0)delete car[r.dataset.r];}else return;pinta();};
  $('uFo').onclick=()=>$('uFi').click();$('uPd').onclick=()=>$('uPi').click();if($('uCa'))$('uCa').onclick=()=>TicketUber.conectar().then(()=>{if(TicketUber.estado==='bien')cerrarDlg();},e=>toast(e.message,true));
  $('uPi').onchange=async()=>{const F=[...$('uPi').files];if(!F.length)return;$('uPd').disabled=true;let ok=true;for(const f of F)try{await TicketUber.archivo(f);}catch(e){ok=false;toast(/HTTP|fetch|network|Load/i.test(e.message)?'No se registró. Revisa la conexión':e.message,true);}if(ok)cerrarDlg();else if($('uPd')){$('uPd').disabled=false;$('uPi').value='';}};
  $('uFi').onchange=async()=>{const f=$('uFi').files[0],st=$('uSt');if(!f)return;st.hidden=false;st.textContent='Leyendo el ticket, tarda unos 20 segundos';
    try{if(!window.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/4.1.1/tesseract.min.js';s.onload=ok;s.onerror=no;document.head.append(s);});
      const r=await Tesseract.recognize(f,'spa');if($('uSt')===st)parseUETicket(r.data.text);}catch(e){st.textContent='No se pudo leer la foto. Captura los datos a mano.';}};
  $('uOk').onclick=intenta(async()=>{const L=lineas();if(!L.length)throw new Error('Marca los productos primero');
    const co=limpio($('uCo').value).toUpperCase();if(co&&Object.values(comandas).some(c=>esUE(c)&&String(c.codigoUE).toUpperCase()===co)&&!confirm('El pedido '+co+' ya está registrado. ¿Registrarlo otra vez?'))return;
    const promos=RM.vigentes('uber'),total=RM.aplicar(L,promos),cl=limpio($('uCl').value)||'Cliente UE';$('uOk').disabled=true;
    try{await App.json('/comandas',{m:'POST',v:{mesa:'Uber Eats',mesero:'UberEats',cliente:cl,codigoUE:limpio($('uCo').value)||'UE'+String(Date.now()).slice(-4),canal:'ubereats',hora:limpio($('uHo').value)||horaTxt(),fecha:fechaTxt(),timestamp:Date.now(),total,nota:'',promos,personas:[{nombre:cl,items:L}],estado:'entregado'}});cerrarDlg();toast('Pedido de Uber registrado');setTimeout(poll);}
    finally{if($('uOk'))$('uOk').disabled=false;}});
}
window.showUEForm=(cl,co,it,tot,h)=>{if(!$('uCl'))return;$('uCl').value=cl;$('uCo').value=co;$('uHo').value=h;$('uSt').hidden=false;$('uSt').textContent=it?'El ticket dice:\n'+it+(tot?'\nTotal: $'+tot:'')+'\nMarca los productos abajo.':'No se leyeron los productos. Márcalos abajo.';};
// ── Impresión: solo la compu de la caja ──
async function imprimir(R,auto){
  const srv=S.get('impresora');
  if(srv)try{const r=await fetch(srv+'/print',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket:TK.texto(R)}),signal:AbortSignal.timeout(8000)}),d=await r.json();if(!d.ok)throw new Error(d.error||'falló');toast('Ticket impreso');return true;}
  catch(e){if(auto){toast('No salió el ticket. Revisa la impresora y toca Imprimir',true);return false;}}
  if(auto)return false;
  const w=open('','_blank','width=340,height=620');if(!w){toast('Permite ventanas emergentes para imprimir',true);return;}
  w.document.write(TK.html(R,'Ticket'));w.document.close();return true;
}
// ── Corte ──
function corte(){
  const T=Object.values(comandas),ue=T.filter(esUE),lo=T.filter(c=>!esUE(c)),co=lo.filter(c=>c.cobro),ef=co.filter(c=>c.cobro.metodo==='efectivo'),ta=co.filter(c=>c.cobro.metodo==='tarjeta'),f=c=>c.cobro.totalCobrado,falta=lo.filter(c=>!c.cobro),tot=suma(T,c=>c.total);
  const r=(a,b,t)=>`<div class="sum ${t?'t':''}"><span>${a}</span><b>${b}</b></div>`,n=(x,u)=>x+' '+u+(x===1?'':'s');
  const productos=L=>{const P={};L.forEach(c=>personas(c).forEach(p=>(p.items||[]).forEach(i=>{const x=P[i.nombre]=P[i.nombre]||{q:0,t:0};x.q+=i.qty||1;x.t+=+i.subtotal||0;})));return Object.entries(P).sort((a,b)=>b[1].q-a[1].q||b[1].t-a[1].t);};
  const canal=(t,L,u,sub,filas)=>{const v=suma(L,c=>c.total),P=productos(L);return`<section class="cor"><h3>${t}</h3><p class="anton">${pesos(v)}</p><p class="gris">${L.length?`${sub}, ${Math.round(tot?v/tot*100:0)}% del día`:'Sin ventas hoy'}</p>${L.length?`<div>${r(u[0].toUpperCase()+u.slice(1)+'s',L.length)}${r('Promedio por '+u,pesos(RM.r2(v/L.length)))}${r('Más vendido',P[0]?P[0][1].q+' × '+esc(P[0][0]):'')}${filas}</div><details><summary>Productos vendidos</summary>${P.map(([k,x])=>r(x.q+' × '+esc(k),pesos(x.t))).join('')}</details>`:''}</section>`;};
  abrirDlg('Corte del día',`<p class="gris">${esc(new Date().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'}))}</p>${falta.length?`<p class="nota" style="margin:0">Faltan por cobrar: ${falta.map(c=>esc(nombre(c))+' '+pesos(c.total)).join(', ')}</p>`:''}
  <div class="cors">${canal('Local',lo,'comanda','Venta sin propinas',r('Efectivo, '+ef.length,pesos(suma(ef,f)))+r('Tarjeta, '+ta.length,pesos(suma(ta,f)))+r('Propinas incluidas',pesos(suma(co,c=>c.cobro.propina)))+(falta.length?r('Por cobrar, '+falta.length,pesos(suma(falta,c=>c.total))):'')+r('Cobrado en local',pesos(suma(co,f)),1))}${canal('Uber',ue,'pedido','Lo que deposita','')}</div>
  <div>${r('Total vendido, '+n(T.length,'venta'),pesos(tot),1)}${r('Total cobrado con Uber',pesos(suma(co,f)+suma(ue,c=>c.total)))}</div>
  ${App.esCaja?'<button class="btn" id="kI">Imprimir corte</button><button class="btn rojo grande" id="kC">Guardar y cerrar el día</button>':'<p class="gris">El día se cierra desde la compu de la caja.</p>'}<a class="btn" href="#inventario/contar">Contar inventario</a>`);
  if(App.esCaja){$('kI').onclick=()=>imprimir(buildCorteTicket());$('kC').onclick=intenta(cerrarDia);}
}
async function cerrarDia(){
  if(!App.esCaja)return;const dia=await App.json('/comandas')||{},K=Object.keys(dia);if(!K.length)throw new Error('No hay comandas para guardar');
  const falta=K.filter(k=>!esUE(dia[k])&&!dia[k].cobro);
  if(!confirm((falta.length?'Ojo: faltan '+falta.length+' por cobrar ('+falta.map(k=>nombre(dia[k])+' $'+dia[k].total).join(', ')+').\n\n':'')+'Cerrar el día con '+K.length+' comandas? '+(PRUEBA?'En la prueba no se guarda en Sheets, solo se limpia.':'Se guardan en Google Sheets y se limpia la caja.')))return;
  const b=$('kC');b.disabled=true;b.textContent='Guardando';
  try{
    if(!PRUEBA){
      try{const r=JSON.parse(S.get('respaldos')||'[]');r.push({cuando:new Date().toISOString(),comandas:dia});S.set('respaldos',JSON.stringify(r.slice(-15)));}catch(e){}
      const ya=new Set(JSON.parse(S.get('enviadas')||'[]')),N=K.filter(k=>!ya.has(k));
      if(N.length){await fetch(RM.SHEETS_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:JSON.stringify({comandas:N.map(k=>dia[k])})});N.forEach(k=>ya.add(k));S.set('enviadas',JSON.stringify([...ya]));}
    }
    await App.json('/comandas',{m:'PATCH',v:Object.fromEntries(K.map(k=>[k,null]))});S.del('enviadas');K.forEach(k=>{delete comandas[k];vistas.delete(k);});S.set('vistas',JSON.stringify([...vistas]));
    cerrarDlg();location.hash='#caja';pintar();toast(PRUEBA?'Día cerrado en la prueba. No se mandó a Sheets':'Día cerrado. Revisa Google Sheets');
  }finally{if($('kC')){$('kC').disabled=false;$('kC').textContent='Guardar y cerrar el día';}}
}
// ── En vivo ──
function pitido(){try{const c=new(window.AudioContext||webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=880;g.gain.setValueAtTime(.3,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.4);o.start();o.stop(c.currentTime+.4);}catch(e){}}
// Comandas a cocina, una por una. La que no sale se queda en el aviso de Caja hasta que se imprima.
const guardaPapel=()=>{for(const k of sinPapel)if(!comandas[k])sinPapel.delete(k);S.set('sinpapel',JSON.stringify([...sinPapel]));};
let turno=Promise.resolve();
function papel(K){
  K=K.filter(k=>comandas[k]&&!saliendo.has(k));K.forEach(k=>{sinPapel.add(k);saliendo.add(k);});guardaPapel();
  return turno=turno.then(async()=>{for(const k of K){if(!comandas[k]||await imprimir(TK.comanda(comandas[k]),true))sinPapel.delete(k);saliendo.delete(k);guardaPapel();}if(App.vista==='caja')pintar();});
}
async function poll(){
  if(!App.fb||Caja.ocupado)return;let d;
  try{d=await App.json('/comandas')||{};}catch(e){App.estado(false);return;}
  if(Caja.ocupado)return;App.estado(true);
  const nuevas=Object.keys(d).filter(k=>!vistas.has(k)),f=JSON.stringify(d);
  comandas=d;
  if(nuevas.length){
    // Solo se imprimen solas las comandas de local; las de Uber se capturan ya entregadas, así que no avisan ni gastan papel.
    // La caja imprime lo que no haya visto, aunque se haya recargado. Los demás equipos solo avisan de lo que va llegando.
    const locales=nuevas.filter(k=>!esUE(d[k]));
    if(locales.length&&(App.esCaja||!primera)){aviso=locales[locales.length-1];if(App.esCaja){pitido();if(S.get('impresora'))papel(locales);}}
    // Se marcan antes de imprimir: si la impresora tarda, la siguiente vuelta no las manda otra vez
    nuevas.forEach(k=>vistas.add(k));for(const k of vistas)if(!d[k])vistas.delete(k);S.set('vistas',JSON.stringify([...vistas]));
  }
  primera=false;if(f!==firma||nuevas.length){firma=f;if(App.vista==='caja')pintar();if(App.vista==='ventas'&&App.dentro)App.vistas.ventas.hoy();}
}
v.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const k=elegida(),a=b.dataset.a,d=b.dataset;
  if(d.f){filtro=d.f;pintar();}else if(d.e)ponEstado(k,d.e);else if(d.q)cantidad(k,+d.pi,+d.ii,+d.q);
  else if(a==='uber')uber();else if(a==='corte')Promise.race([poll(),new Promise(r=>setTimeout(r,2500))]).then(corte);else if(a==='papel'){papel(faltaPapel());pintar();}else if(a==='papelNo'){faltaPapel().forEach(k=>sinPapel.delete(k));guardaPapel();pintar();}else if(a==='comanda')imprimir(TK.comanda(comandas[k]));else if(a==='cobrar')cobrar(k);else if(a==='agregar')agregar(k);else if(a==='editar'){editar=editar===k?'':k;pintar();}
  else if(a==='imprimir')imprimir(comandas[k].papel?TicketUber.dePapel(comandas[k]):TK.cuenta(comandas[k]));else if(a==='cancelar')cancelar(k);else if(a==='ubCon'||a==='ubVisto'||a==='ubPapel')TicketUber.accion(a);else if(a==='revisado')revisado(k);else if(a==='ver'){const x=aviso;aviso=null;location.hash='#caja/'+encodeURIComponent(x);pintar();}
  else if(a==='ejemplo')ejemplo().catch(()=>toast('No se pudieron cargar',true));
});
async function ejemplo(){
  const n=Date.now(),h=m=>new Date(n-m*6e4).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'});
  const O={local:opciones('local').flatMap(c=>c.L),uber:opciones('uber').flatMap(c=>c.L)};
  const hacer=(canal,min,L,o)=>{const promos=RM.vigentes(canal),it=L.map(([t,q,com])=>{const x=O[canal].find(x=>x.n.startsWith(t))||O[canal][0];return{pid:x.pid,nombre:x.n,qty:q,precio:x.p,com:com||''};});return{hora:h(min),fecha:fechaTxt(),timestamp:n-min*6e4,nota:'',promos,estado:'pendiente',canal:canal==='uber'?'ubereats':'local',mesero:'Mesero 1',total:RM.aplicar(it,promos),personas:[{nombre:'Persona 1',items:it}],...o};};
  const D={};D['ej'+n+'a']=hacer('local',4,[['Ramen de Birria',2],['Quesabirria Maiz Orden 3',1],['Taco Suave Individual',1,'Sin cebolla'],['Coca-Cola',1]],{mesa:'5'});
  D['ej'+n+'b']=hacer('local',1,[['Combo Quesabirrias',1]],{mesa:'Para llevar',mesero:'Mesero 2',nota:'Pasa en 10 minutos'});
  D['ej'+n+'c']=hacer('local',35,[['Combo para Dos',1],['Sprite',2]],{mesa:'7',estado:'lista'});
  D['ej'+n+'d']=hacer('uber',20,[['Combo Quesabirrias',1]],{mesa:'Uber Eats',mesero:'UberEats',cliente:'Cliente de ejemplo',codigoUE:'9D110'});
  await App.json('/comandas',{m:'PATCH',v:D});await poll();
}
const C={ocupado:false,ejemplo,imprimir,pintar,poll,suma,esUE,personas,empezar(){clearInterval(poleo);poll();poleo=setInterval(()=>{if(!document.hidden||App.esCaja)poll();},3000);clearInterval(C.m);C.m=setInterval(()=>RM.leer(App.fb).catch(()=>{}),20000);}};
return C;
})();
App.vistas.caja=Caja;
addEventListener('visibilitychange',()=>{if(!document.hidden)Caja.poll();});
let ancho=innerWidth<=820;addEventListener('resize',()=>{const a=innerWidth<=820;if(a!==ancho){ancho=a;if(App.vista==='caja'&&App.fb)Caja.pintar();}});
