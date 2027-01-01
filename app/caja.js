// Caja: comandas en vivo, cobro, Uber, tickets y corte.
let comandas={}; // tickets.js la usa para el ticket de corte
const Caja=(()=>{
let filtro='todas',ultima='',editar='',firma='',poleo=null,vistas=new Set(JSON.parse(S.get('vistas')||S.get('seen_keys')||'[]')),primera=true,aviso=null,sinPapel=new Set(JSON.parse(S.get('sinpapel')||'[]'));const saliendo=new Set();
const v=$('v-caja'), esUE=c=>c.canal==='ubereats';
const nombre=c=>esUE(c)?'Uber '+(c.codigoUE||''):/^\d+$/.test(String(c.mesa))?'Mesa '+c.mesa:String(c.mesa||'Sin mesa');
const quien=c=>[esUE(c)?c.cliente||'Uber Eats':c.mesero,esHoy(c)?'':diaDe(c.fecha,true),c.hora].filter(Boolean).join(', ');
function estado(c){
  if(c.cobro)return['Cobrada','ok'];
  if(esUE(c))return c.revisar?['Revisar','nueva']:['Entregada','ok']; // Uber se captura cuando ya se entregó
  return c.estado==='pendiente'?['Nueva','nueva']:['Por cobrar','cobrar'];
}
const [cdaDe,masDe]=[t=>comandas[t.split('|')[0]],t=>((cdaDe(t)||{}).cocina||{})[t.split('|')[1]]];
const hay=t=>cdaDe(t)&&(!t.includes('|')||masDe(t)),faltaPapel=()=>[...sinPapel].filter(t=>hay(t)&&!saliendo.has(t)&&(esHoy(cdaDe(t))||!cdaDe(t).cobro));
const orden=f=>String(f).split('/').reverse().join(''),viejos=()=>[...new Set(Object.values(comandas).filter(c=>!esHoy(c)).map(c=>c.fecha))].sort((a,b)=>orden(a)<orden(b)?-1:1);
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
  const todas=Object.values(comandas),hoy=todas.filter(esHoy),ue=hoy.filter(esUE),lo=hoy.filter(c=>!esUE(c)),k=elegida();
  const L=lista().filter(([,c])=>filtro==='todas'||(filtro==='abiertas')===abierta(c)),n=todas.filter(abierta).length;
  v.className=App.arg&&k?'con-detalle':'';
  v.innerHTML=`<header class="tit"><h1>Caja</h1><p>${hoy.length?`Hoy van <b>${pesos(suma(hoy,c=>c.total))}</b> en <b>${hoy.length} comanda${hoy.length>1?'s':''}</b>. Local ${pesos(suma(lo,c=>c.total))}, Uber ${pesos(suma(ue,c=>c.total))}.`:'Las comandas de mesero llegan solas.'}</p>
  <button class="btn" data-a="uber">Registrar Uber</button><button class="btn negro" data-a="corte">${App.esCaja?'Hacer corte':'Ver corte'}</button></header>
  ${[...new Set(todas.filter(c=>duda(c)&&esHoy(c)).map(c=>c.fecha))].map(f=>`<div class="aviso" role="alert"><span>Falta confirmar el cierre de hoy. Mientras, no cobren ni cambien esas comandas</span>${App.esCaja?`<button class="btn" data-a="corte" data-dia="${esc(f)}">Revisar</button>`:''}</div>`).join('')}${viejos().map(f=>{const L=todas.filter(c=>c.fecha===f);return`<div class="aviso" role="alert"><span>Falta cerrar el ${esc(diaDe(f))}: ${L.length} comanda${L.length>1?'s':''}, ${pesos(suma(L,c=>c.total))}</span><button class="btn" data-a="corte" data-dia="${esc(f)}">${App.esCaja?'Cerrar ese día':'Ver corte'}</button></div>`;}).join('')}${TicketUber.banner()}${faltaPapel().length?`<div class="aviso" role="alert"><span>No salió en papel: ${faltaPapel().map(t=>esc(nombre(cdaDe(t)))+(t.includes('|')?' (lo agregado)':'')).join(', ')}</span><button class="btn" data-a="papel">Imprimir</button><button class="btn liso" data-a="papelNo">Ya no hace falta</button></div>`:''}${aviso&&comandas[aviso]?`<div class="aviso" role="status"><span>Nueva: ${esc(nombre(comandas[aviso]))}, ${pesos(comandas[aviso].total)}</span><button class="btn" data-a="ver">Ver</button></div>`:''}
  ${todas.length?`<div class="chips filtros">${[['todas','Todas'],['abiertas','Pendientes ('+n+')'],['cerradas','Cerradas']].map(([f,t])=>`<button class="chip" data-f="${f}" aria-pressed="${f===filtro}">${t}</button>`).join('')}</div>`:''}
  <div class="${todas.length?'dos':''} ${App.arg&&k?'abre':''}"><div class="lista">${L.map(([id,c])=>{const[t,cl]=estado(c);return`<a class="cmd ${cl==='nueva'?'nueva':''}" href="#caja/${esc(encodeURIComponent(id))}" ${id===k?'aria-current="true"':''}><span class="m"><b>${esc(nombre(c))}</b><span>${esc(quien(c))}</span></span><span class="d"><b>${pesos(c.total)}</b><span class="eti ${cl}">${t}</span></span></a>`;}).join('')||`<div class="tarj vacio">${todas.length?'No hay comandas aquí.':'Todavía no hay comandas.'+(PRUEBA?'<br>Para probar, carga unas de ejemplo.<br><br><button class="btn" data-a="ejemplo">Cargar comandas de ejemplo</button>':'')}</div>`}</div>${k?detalle(k):''}</div>`;
}
function detalle(k){
  const c=comandas[k],ed=editar===k&&!c.cobro,G=grupo(k),gt=suma(G,x=>comandas[x].total),ot=c.cobro||esUE(c)?[]:Object.values(comandas).filter(x=>abierta(x)&&misma(x,c,true)),dv=c.cobro&&c.cobro.division;
  return`<section class="det" aria-label="Detalle"><div class="cab"><a class="volver" href="#caja" aria-label="Ver todas las comandas"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><h2>${esc(nombre(c))}</h2><span>${esc(quien(c))}</span></div><div class="cue">
  ${personas(c).map((p,pi,A)=>`${A.length>1&&p.nombre?`<p class="per">${esc(p.nombre)}</p>`:''}${(p.items||[]).map((i,ii)=>`<div class="it">${ed?`<span class="mm"><button data-q="-1" data-pi="${pi}" data-ii="${ii}" aria-label="Quitar uno de ${esc(i.nombre)}">−</button><b>${esc(i.qty)}</b><button data-q="1" data-pi="${pi}" data-ii="${ii}" aria-label="Agregar uno de ${esc(i.nombre)}">+</button></span>`:`<b>${esc(i.qty)}</b>`}<span class="n">${esc(i.nombre)}${i.comentario?`<small>${esc(i.comentario)}</small>`:''}</span><b>${pesos(i.subtotal)}</b></div>`).join('')}`).join('')}
  ${c.nota?`<p class="nota">${esc(c.nota)}</p>`:''}
  ${ot.map(x=>`<p class="nota">${esc(nombre(x))} también quedó sin cobrar el ${esc(diaDe(x.fecha||fechaTxt()))}: ${pesos(x.total)}. Se cobra aparte.</p>`).join('')}
  ${c.revisar?`<p class="nota">Revisa este pedido: ${esc(c.revisar)}.</p><button class="btn" style="width:100%;margin-top:8px" data-a="revisado">Ya lo revisé</button>`:''}
  <div class="tot"><span>${c.ticketUber?'Lo que deposita Uber':'Total'}</span><span class="anton">${pesos(c.total)}</span></div>${c.ticketUber?`<p class="gris">El cliente pagó ${pesos(c.ticketUber)} en Uber.</p>`:''}
  ${c.cobro?`<p class="nota" style="background:#DDF0E3;margin:0 0 4px">Cobrada con ${esc(conQue(c.cobro.metodo))} a las ${esc(c.cobro.hora)}: ${pesos(c.cobro.totalCobrado)}${c.cobro.propina?', con '+pesos(c.cobro.propina)+' de propina':''}${G.length>1?'. Se cobró junto con '+(G.length-1)+' comanda'+(G.length>2?'s':'')+' más de la mesa, '+pesos(suma(G,x=>comandas[x].cobro.totalCobrado))+' en total':''}${dv?'<small style="display:block;font-weight:500">Dividida: '+dv.partes.map(p=>esc(p.n)+' '+pesos(p.total)+' '+esc(p.metodo)).join(', ')+'</small>':''}</p><button class="btn" style="width:100%" data-a="cobrar">Corregir cobro</button>`:esUE(c)?'':`${G.length>1?`<p class="gris" style="margin:0 0 8px">La mesa tiene ${G.length} comandas sin cobrar.</p>`:''}<button class="btn rojo grande" data-a="cobrar">${G.length>1?'Cobrar toda la mesa':'Cobrar'} ${pesos(gt)}</button>`}
  ${esUE(c)?'':`<div class="seg" role="group" aria-label="Estado">${[['pendiente','Pendiente'],['lista','Lista'],['entregado','Entregada']].map(([e,t])=>`<button data-e="${e}" aria-pressed="${c.estado===e}">${t}</button>`).join('')}</div>`}
  <div class="acc">${c.cobro||esUE(c)?'':'<button class="btn" data-a="dividir">Dividir cuenta</button>'}${c.cobro?'':`<button class="btn" data-a="agregar">Agregar</button><button class="btn ${ed?'negro':''}" data-a="editar">${ed?'Listo':'Editar'}</button>`}${App.esCaja?esUE(c)?'<button class="btn" data-a="imprimir">Imprimir</button>':'<button class="btn" data-a="imprimir">Imprimir cuenta</button><button class="btn" data-a="comanda">Imprimir comanda</button>':''}<button class="btn liso" data-a="cancelar">Cancelar</button></div></div></section>`;
}
// Trae la comanda como está ahora, por si otro equipo la movió
// Mientras no se sepa si el Sheet guardó ese cierre, sus comandas no se cobran ni se cambian: lo que se mandó tiene que seguir igual
const duda=c=>!!(c.cierre&&c.cierre.duda),reciente=c=>!!c.cierre&&Math.abs(Date.now()-c.cierre.ts)<6e5;
const libre=c=>{if(duda(c))throw new Error('Falta confirmar el cierre de ese día. Háganlo en la compu de la caja antes de cobrar o cambiar algo');if(reciente(c))throw new Error('La caja está cerrando ese día. Intenta en unos minutos');};
async function fresca(k){const c=await App.json('/comandas/'+k);if(!c){delete comandas[k];pintar();throw new Error('Esa comanda ya no está en caja');}libre(c);c.personas=personas(c).map(p=>({...p,items:Object.values(p.items||[]).filter(Boolean)}));comandas[k]=c;return c;}
const items=c=>c.personas.flatMap(p=>p.items);
async function guardarItems(k,c){c.personas=c.personas.filter(p=>p.items.length);c.total=RM.aplicar(items(c),c.promos||[]);await App.json('/comandas/'+k,{m:'PATCH',v:{personas:c.personas,total:c.total,promos:c.promos||[]}});comandas[k]=c;pintar();}
const falla=(e,t='No se guardó. Revisa la conexión')=>toast(/HTTP|fetch|network|Load/i.test(e.message)?t:e.message,true);
const intenta=f=>async(...a)=>{if(Caja.ocupado)return;Caja.ocupado=true;try{await f(...a);}catch(e){falla(e);}finally{Caja.ocupado=false;}};
// Lo que se agrega desde Caja se manda a cocina en un solo papel, cuando terminan de agregar. Queda en la comanda para que lo imprima
// la compu de la caja aunque lo agreguen desde un celular.
const nuevo=JSON.parse(S.get('nuevo')||'{}'),guardaNuevo=()=>S.set('nuevo',JSON.stringify(nuevo,(k,v)=>k==='t'?undefined:v)); // aguanta una recarga
function apuntar(k,i,d,espera){
  if(esUE(comandas[k]||{}))return;const N=nuevo[k]=nuevo[k]||{I:{}},x=N.I[i.nombre]=N.I[i.nombre]||{nombre:i.nombre,qty:0,precio:i.precio,comentario:i.com||''};
  x.qty+=d;clearTimeout(N.t);N.t=setTimeout(()=>aCocina(k),espera);guardaNuevo();
}
async function aCocina(k){
  const N=nuevo[k];if(!N)return;clearTimeout(N.t);delete nuevo[k];guardaNuevo();
  const L=Object.values(N.I).filter(x=>x.qty>0).map(x=>({...x,subtotal:RM.r2(x.qty*x.precio)}));if(!L.length||!comandas[k])return;
  const id='n'+Date.now();
  try{if(!await App.json('/comandas/'+k+'/timestamp')){toast('Esa comanda ya se cerró. Lo último no se mandó a cocina',true);return;}
    await App.json('/comandas/'+k+'/cocina/'+id,{m:'PUT',v:{hora:horaTxt(),items:L}});if(comandas[k])(comandas[k].cocina=comandas[k].cocina||{})[id]={hora:horaTxt(),items:L};setTimeout(poll);}
  catch(e){const M=nuevo[k]=nuevo[k]||{I:{}};L.forEach(x=>{const y=M.I[x.nombre];if(y)y.qty+=x.qty;else M.I[x.nombre]=x;});clearTimeout(M.t);M.t=setTimeout(()=>aCocina(k),5000);guardaNuevo();}
}
const cantidad=intenta(async(k,pi,ii,d)=>{
  const antes=personas(comandas[k])[pi].items[ii],c=await fresca(k);if(c.cobro){pintar();throw new Error('Ya está cobrada');}
  const i=c.personas[pi]&&c.personas[pi].items[ii];if(!i||i.nombre!==antes.nombre){pintar();throw new Error('La comanda cambió. Revísala y vuelve a intentar');}
  if(i.qty+d<=0&&items(c).length===1)throw new Error('Es lo único que lleva. Usa Cancelar');
  // Si ya cambió la promoción o el precio, lo que se suma va en su propio renglón
  let j=i;if(d>0&&!esUE(c)){
    const pv=promosDe(c),x=opciones('local').flatMap(o=>o.L).find(x=>x.pid===i.pid&&x.n===i.nombre),p=x?x.p:i.precio,I=c.personas[pi].items;if(x&&x.off)throw new Error(i.nombre+' está agotado');
    if(i.pv!==pv||i.precio!==p){j=I.find(y=>y.nombre===i.nombre&&y.pv===pv&&y.precio===p&&(y.com??y.comentario??'')===(i.com??i.comentario??''));if(!j){j={...i,qty:0,precio:p,pv};delete j.subtotal;I.splice(ii+1,0,j);}}
  }
  j.qty+=d;if(j.qty<=0)c.personas[pi].items.splice(c.personas[pi].items.indexOf(j),1);await guardarItems(k,c);apuntar(k,j,d,8000);
});
const ponEstado=intenta(async(k,e)=>{await fresca(k);await App.json('/comandas/'+k+'/estado',{m:'PUT',v:e});comandas[k].estado=e;pintar();});
const revisado=intenta(async k=>{await fresca(k);await App.json('/comandas/'+k+'/revisar',{m:'DELETE'});delete comandas[k].revisar;pintar();});
const cancelar=intenta(async k=>{
  const c=await fresca(k),m=(prompt('Motivo para cancelar '+nombre(c)+' por '+pesos(c.total)+':')||'').trim();if(!m){toast('No se canceló, falta el motivo',true);return;}
  await App.json('/comandas/'+k,{m:'DELETE'});delete comandas[k];if(esUE(c))TicketUber.olvida(k,c);
  App.anotar([{quien:App.dentro?App.quien:'Caja',accion:'Cancelación',canal:esUE(c)?'Uber Eats':'Local',producto:[nombre(c),c.mesero,c.hora].filter(Boolean).join(', '),antes:'$'+c.total,ahora:m}]);
  if(App.arg)location.hash='#caja';else pintar();toast('Comanda cancelada');
});
// ── Agregar productos ──
// Lo ya pedido conserva sus promociones; lo nuevo lleva las que estén vigentes ahora
function promosDe(c){
  const P=Object.values(c.promos||{}),L=P=>','+P.map(p=>p.id).join(',')+',',V=RM.vigentes(esUE(c)?'uber':'local');
  items(c).forEach(i=>{if(i.pv===undefined)i.pv=L(P);});c.promos=[...P,...V.filter(v=>!P.some(p=>p.id===v.id))];return L(V);
}
const opciones=canal=>RM.menu[canal].map(c=>({cat:c.cat,L:c.items.flatMap(i=>i.v?i.v.map(x=>({pid:i.id,n:i.n+' '+x.l,p:x.p,off:i.off||x.off})):i.sabores?i.sabores.map(s=>({pid:i.id,n:i.n+' '+s,p:i.p,off:i.off})):[{pid:i.id,n:i.n,p:i.p,off:i.off}])}));
function agregar(k){
  const O=opciones(esUE(comandas[k])?'uber':'local');
  abrirDlg('Agregar a '+nombre(comandas[k]),O.map((c,a)=>`<p class="leg">${esc(c.cat)}</p><div class="grid2">${c.L.map((x,b)=>`<button class="prod" data-x="${a}|${b}" ${x.off?'disabled':''}>${esc(x.n)}<b>${x.off?'Agotado':pesos(x.p)}</b></button>`).join('')}</div>`).join('')+`<div class="listo"><button class="btn negro" id="dlgL">${esUE(comandas[k])?'Listo':'Listo, mandar a cocina'}</button></div>`);
  $('dlgC').onclick=intenta(async e=>{const b=e.target.closest('[data-x]');if(!b)return;const[a,j]=b.dataset.x.split('|'),x=O[a].L[j],c=await fresca(k);if(c.cobro)throw new Error('Ya está cobrada');
    let p=c.personas.find(p=>p.nombre==='Agregado en caja');if(!p){p={nombre:'Agregado en caja',items:[]};c.personas.push(p);}
    const pv=promosDe(c),y=p.items.find(i=>i.nombre===x.n&&i.precio===x.p&&i.pv===pv);if(y)y.qty++;else p.items.push({pid:x.pid,nombre:x.n,qty:1,precio:x.p,com:'',pv});
    await guardarItems(k,c);apuntar(k,{nombre:x.n,precio:x.p},1,20000);toast('Agregado: '+x.n);});
  $('dlg').addEventListener('close',()=>aCocina(k),{once:true});$('dlgL').onclick=cerrarDlg;
}
// ── Cobro ──
// Lo que una mesa pidió en varias veces se cobra junto. Al corregir se abren las mismas comandas que se cobraron juntas.
const misma=(a,b,otro)=>!esUE(a)&&!esUE(b)&&nombre(a).toLowerCase()===nombre(b).toLowerCase()&&((a.fecha||fechaTxt())!==(b.fecha||fechaTxt()))===!!otro;
function grupo(k,D=comandas){
  const c=D[k];if(!c)return[];if(esUE(c))return[k];
  const L=Object.keys(D).filter(x=>c.cobro?c.cobro.grupo&&D[x].cobro&&D[x].cobro.grupo===c.cobro.grupo:!D[x].cobro&&misma(D[x],c));
  return(L.length?L:[k]).sort((a,b)=>(D[a].timestamp||0)-(D[b].timestamp||0));
}
const conQue=m=>m==='mixto'?'efectivo y tarjeta':m;
// Reparte sin que se pierda ni un centavo: lo que sobra del redondeo va en las últimas partes
function repartir(total,pesosDe){
  const S0=pesosDe.reduce((a,b)=>a+b,0),C=Math.round(total*100);let ac=0,ya=0;
  return pesosDe.map(p=>{ac+=S0?p:1;const h=Math.round(C*ac/(S0||pesosDe.length)),x=h-ya;ya=h;return x/100;});
}
async function cobrar(k,o={}){
  await Promise.all(Object.keys(nuevo).map(aCocina)); // lo que se acaba de agregar sale a cocina antes de cobrar
  const corrige=!!(comandas[k]||{}).cobro;let K,D={};
  try{const T=await App.json('/comandas')||{};if(!T[k]){delete comandas[k];pintar();throw new Error('Esa comanda ya no está en caja');}
    libre(T[k]);if(T[k].cobro&&!corrige){comandas[k]=T[k];pintar();throw new Error('Ya estaba cobrada');}
    K=o.solo?[k]:grupo(k,T);K.forEach(x=>D[x]=comandas[x]=T[x]);
  }catch(e){falla(e,'No se pudo abrir el cobro. Revisa la conexión');return;}
  const C=K.map(x=>D[x]),base=suma(C,c=>c.total),an=corrige?C.map(c=>c.cobro):[],prAn=corrige?suma(C,c=>c.cobro.propina):0,div0=(an[0]||{}).division;
  let met=an[0]&&an[0].metodo==='tarjeta'?'tarjeta':'efectivo',modo=o.dividir?'iguales':div0?div0.modo:'no';
  // Una pieza por renglón para poder repartirlas. Quien pidió en dos veces sigue siendo la misma persona.
  const Z=[];C.forEach(c=>personas(c).forEach(p=>(p.items||[]).filter(Boolean).forEach(i=>{const q=Math.max(1,Math.round(+i.qty||1));repartir(+i.subtotal||0,Array(q).fill(1)).forEach(m=>Z.push({n:i.nombre,m,de:p.nombre}));})));
  const quienes=[...new Set(Z.map(z=>z.de).filter(n=>/^Persona \d+$/.test(n)))].sort((a,b)=>a.slice(8)-b.slice(8));
  let N=div0?div0.partes.length:Math.max(2,quienes.length),P=Array.from({length:Math.max(2,N)},(_,i)=>({met:div0?div0.partes[i].metodo:'efectivo',con:''}));
  Z.forEach((z,i)=>{const q=quienes.indexOf(z.de);z.a=div0&&div0.quien&&div0.quien.length===Z.length?div0.quien[i]:q;}); // -1 es entre todos
  abrirDlg((corrige?'Corregir ':'Cobrar ')+nombre(C[0]),`<p class="anton" style="font-size:46px">${pesos(base)}</p>
  ${K.length>1?`<div><p class="gris">Junta ${K.length} comandas: ${C.map(c=>esc(c.hora||'')+' '+pesos(c.total)).join(', ')}.</p>${corrige?'':'<button class="lnk" id="cSolo">Cobrar solo la de '+esc(D[k].hora||'')+'</button>'}</div>`:''}
  <div class="seg" id="cD" style="margin:0" role="group" aria-label="Dividir la cuenta">${[['no','Sin dividir'],['iguales','Partes iguales'],['quien','Lo de cada quien']].map(([v,t])=>`<button data-d="${v}">${t}</button>`).join('')}</div>
  <div><p class="leg">Propina</p><div class="chips" id="cP">${[0,10,15,20].map(x=>`<button class="chip" data-p="${x}" aria-pressed="${!x&&!prAn}">${x?x+'%':'Sin propina'}</button>`).join('')}</div></div>
  <label>Otra propina ($)<input class="campo" id="cPr" inputmode="decimal" value="${prAn||''}"></label>
  <div id="cUno" class="par"><div class="seg" id="cM" style="margin:0;align-self:end"><button data-m="efectivo">Efectivo</button><button data-m="tarjeta">Tarjeta</button></div><label id="cEw">Paga con ($)<input class="campo" id="cEf" inputmode="decimal" value="${an.length?suma(an,x=>x.pagoCon)||'':''}"></label></div>
  <div id="cDi"></div>
  <div><div class="sum"><span>Subtotal sin IVA</span><span>${pesos(base/1.16)}</span></div><div class="sum"><span>IVA</span><span>${pesos(base-RM.r2(base/1.16))}</span></div><div class="sum"><span>Propina</span><span id="cS"></span></div><div class="sum t" style="font-size:20px"><span>Total a cobrar</span><span id="cT"></span></div><div class="sum" id="cCw" style="font-size:20px;font-weight:700;color:#0F5C2E" aria-live="polite"><span>Cambio</span><span id="cC"></span></div></div>
  ${App.esCaja?'<button class="btn" id="cIm">Imprimir cuenta dividida</button>':''}<button class="btn rojo grande" id="cOk">Confirmar cobro</button>`);
  // Cuánto le toca a cada parte, ya con su propina
  const nom=i=>modo==='quien'&&quienes[i]||'Persona '+(i+1);
  const partes=pr=>{
    const W=Array.from({length:N},()=>0);
    if(modo==='iguales')repartir(base,Array(N).fill(1)).forEach((x,i)=>W[i]=x);
    else{const todos=RM.r2(Z.filter(z=>z.a<0||z.a>=N).reduce((s,z)=>s+z.m,0)),E=repartir(todos,Array(N).fill(1));Z.forEach(z=>{if(z.a>=0&&z.a<N)W[z.a]+=z.m;});E.forEach((x,i)=>W[i]=RM.r2(W[i]+x));}
    const R=modo==='iguales'?repartir(RM.r2(base+pr),Array(N).fill(1)).map((t,i)=>RM.r2(t-W[i])):repartir(pr,W);return W.map((x,i)=>({n:nom(i),cuenta:x,propina:R[i],total:RM.r2(x+R[i]),metodo:P[i].met}));
  };
  const leer=()=>{const p=num($('cPr').value),e=num($('cEf').value);return{p:p||0,e:modo==='no'&&met==='efectivo'?e||0:0,mal:Number.isNaN(p)||modo==='no'&&Number.isNaN(e)};};
  const calc=()=>{
    const x=leer(),t=RM.r2(base+x.p);$('cS').textContent=pesos(x.p);$('cT').textContent=pesos(t);$('cCw').hidden=!(x.e>=t);$('cC').textContent=pesos(x.e-t);
    [...$('cD').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.d===modo));[...$('cM').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===met));
    $('cEw').style.visibility=met==='efectivo'?'':'hidden';$('cUno').hidden=modo!=='no';$('cDi').hidden=modo==='no';if($('cIm'))$('cIm').hidden=modo==='no';
    if(modo!=='no')partes(x.p).forEach((y,i)=>{const e=document.querySelector('[data-pt="'+i+'"]');if(!e)return;const con=num(P[i].con);e.querySelector('.pm').textContent=pesos(y.total);e.querySelector('.pc').textContent=P[i].met==='efectivo'&&con!==null?Number.isNaN(con)?'Revisa la cantidad':con>=y.total?'Cambio '+pesos(con-y.total):'Faltan '+pesos(y.total-con):y.propina?'Con '+pesos(y.propina)+' de propina':'';});
  };
  const dibuja=()=>{
    while(P.length<N)P.push({met:'efectivo',con:''});
    if(modo!=='no')$('cDi').innerHTML=`<div class="fila"><span class="crece"><b>Entre cuántos</b></span><span class="mm"><button type="button" data-n="-1" aria-label="Quitar una persona">−</button><b>${N}</b><button type="button" data-n="1" aria-label="Agregar una persona">+</button></span></div>
    ${Array.from({length:N},(_,i)=>`<div class="pte" data-pt="${i}"><div class="fila"><b class="crece">${esc(nom(i))}</b><b class="pm anton"></b></div><div class="par"><div class="seg" style="margin:0">${[['efectivo','Efectivo'],['tarjeta','Tarjeta']].map(([m,t])=>`<button type="button" data-pm="${m}" aria-pressed="${P[i].met===m}">${t}</button>`).join('')}</div>${P[i].met==='efectivo'?`<input class="campo" data-pc inputmode="decimal" placeholder="Paga con ($)" aria-label="Con cuánto paga ${esc(nom(i))}" value="${esc(P[i].con)}">`:''}</div><small class="pc" aria-live="polite"></small></div>`).join('')}
    ${modo==='quien'?`<p class="leg">Quién paga cada cosa</p>${Z.map((z,i)=>`<div class="fila pz"><span class="crece">${esc(z.n)}<small>${pesos(z.m)}</small></span><select class="campo" data-z="${i}" aria-label="Quién paga ${esc(z.n)}">${Array.from({length:N},(_,q)=>`<option value="${q}" ${z.a===q?'selected':''}>${esc(nom(q))}</option>`).join('')}<option value="-1" ${z.a<0||z.a>=N?'selected':''}>Entre todos</option></select></div>`).join('')}`:''}`;
    calc();
  };dibuja();
  $('cD').onclick=e=>{const b=e.target.closest('button');if(!b)return;modo=b.dataset.d;if(modo==='quien'&&N<quienes.length)N=quienes.length;dibuja();};
  $('cDi').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.n){N=Math.min(20,Math.max(2,N+ +b.dataset.n));dibuja();$('cDi').querySelector(`[data-n="${b.dataset.n}"]`).focus({preventScroll:true});}else if(b.dataset.pm){P[b.closest('[data-pt]').dataset.pt].met=b.dataset.pm;dibuja();}};
  $('cDi').oninput=e=>{const t=e.target;if('pc'in t.dataset)P[t.closest('[data-pt]').dataset.pt].con=t.value;else if(t.dataset.z)Z[t.dataset.z].a=+t.value;calc();};
  $('cM').onclick=e=>{const b=e.target.closest('button');if(!b)return;met=b.dataset.m;calc();};
  $('cP').onclick=e=>{const b=e.target.closest('button');if(!b)return;[...$('cP').children].forEach(x=>x.setAttribute('aria-pressed',x===b));$('cPr').value=+b.dataset.p?RM.r2(base*b.dataset.p/100):'';calc();};
  $('cPr').oninput=()=>{[...$('cP').children].forEach(x=>x.setAttribute('aria-pressed',false));calc();};$('cEf').oninput=calc;
  if($('cSolo'))$('cSolo').onclick=()=>cobrar(k,{solo:true,dividir:modo!=='no'});
  if($('cIm'))$('cIm').onclick=()=>{const x=leer();if(x.mal)return toast('Revisa la propina',true);imprimir(cuentaDe(C,partes(x.p),x.p,modo==='iguales'));};
  $('cOk').onclick=intenta(async()=>{
    const x=leer(),t=RM.r2(base+x.p);if(x.mal)throw new Error('Revisa las cantidades');if(x.e&&x.e<t)throw new Error('Faltan '+pesos(t-x.e)+' para cubrir la cuenta');
    const L=modo==='no'?null:partes(x.p);if(L)L.forEach((y,i)=>{const con=y.metodo==='efectivo'?num(P[i].con):null;if(Number.isNaN(con))throw new Error('Revisa con cuánto paga '+y.n);if(con!==null&&con<y.total)throw new Error('A '+y.n+' le faltan '+pesos(y.total-con));});
    $('cOk').disabled=true;
    try{
      const T=await App.json('/comandas')||{},H=o.solo?[k]:grupo(k,T);
      const cierra=m=>{comandas=T;cerrarDlg();pintar();throw new Error(m);};
      if(K.some(y=>!T[y]))cierra('Esa comanda ya no está en caja');K.forEach(y=>libre(T[y]));if(!corrige&&K.some(y=>T[y].cobro))cierra('Otro equipo ya la cobró');
      if(H.join()!==K.join()||K.some(y=>T[y].total!==D[y].total))cierra('La cuenta cambió. Vuelve a abrir el cobro');
      // Cada comanda guarda su parte, para que el corte y el Sheet sumen igual que siempre. Primero se llena con el efectivo.
      let ef=L?suma(L.filter(y=>y.metodo==='efectivo'),y=>y.total):met==='efectivo'?t:0;const pr=repartir(x.p,C.map(c=>c.total)),g=K.length>1?K[0]+'-'+Date.now():null,hora=horaTxt(),v={};
      const con=L?L.reduce((s,y,i)=>s+(y.metodo==='efectivo'?num(P[i].con)??y.total:0),0):x.e,cam=con?Math.max(0,RM.r2(con-ef)):0;
      K.forEach((y,i)=>{
        const c=D[y],to=RM.r2(c.total+pr[i]),e=RM.r2(Math.min(ef,to)),ta=RM.r2(to-e),sin=RM.r2(c.total/1.16),ca=i?0:cam;ef=RM.r2(ef-e);
        const cobro={metodo:e&&ta?'mixto':ta?'tarjeta':e?'efectivo':L?'efectivo':met,subtotal:sin,iva:RM.r2(c.total-sin),totalProductos:c.total,propina:pr[i],totalCobrado:to,pagoCon:con&&e?RM.r2(e+ca):0,cambio:ca,hora};
        if(e&&ta){cobro.efectivo=e;cobro.tarjeta=ta;}if(g)cobro.grupo=g;if(L)cobro.division={modo,partes:L,...(modo==='quien'?{quien:Z.map(z=>z.a>=N?-1:z.a)}:{})};
        v[y+'/cobro']=cobro;v[y+'/estado']='entregado';
      });
      await App.json('/comandas',{m:'PATCH',v});      const q=await Promise.all(K.map(y=>App.json('/comandas/'+y)));
      if(q.some(c=>!c||!c.timestamp||c.cierre)){const S0=K.filter((y,i)=>q[i]&&!q[i].timestamp);if(S0.length)await App.json('/comandas',{m:'PATCH',v:Object.fromEntries(S0.map(y=>[y,null]))});cerrarDlg();poll();throw new Error('La caja estaba cerrando ese día y este cobro pudo no llegar al Sheet. Revísenlo en la pestaña Ventas');}
      K.forEach(y=>comandas[y]={...T[y],cobro:v[y+'/cobro'],estado:'entregado'});
      const m=[...new Set(K.map(y=>v[y+'/cobro'].metodo))];cerrarDlg();if(App.arg)location.hash='#caja';else pintar();toast('Cobro registrado, '+conQue(m.length>1?'mixto':m[0])+(x.p?', propina '+pesos(x.p):''));
    }finally{if($('cOk'))$('cOk').disabled=false;}});
}
// La cuenta de la mesa con todo lo que pidió. Si va dividida, abajo dice cuánto le toca a cada quien.
function cuentaDe(C,L,pr,iguales){
  const R=TK.cuenta({...C[0],personas:C.flatMap(personas),total:suma(C,c=>c.total)});if(!L)return R;
  const i=R.findIndex(x=>String(x.c||'').startsWith('TOTAL '))+1,mismo=iguales&&L.every(y=>y.total===L[0].total);
  R.splice(i,0,{r:'-'},...(pr?[{i:'Propina',d:pesos(pr),t:2,td:2},{i:'Total con propina',d:pesos(suma(L,y=>y.total)),t:2,td:2}]:[]),...(mismo?[{i:'Entre '+L.length+', cada quien',d:pesos(L[0].total),t:2,td:2}]:L.map(y=>({i:y.n,d:pesos(y.total),t:2,td:2}))));
  return R;
}
// ── Uber ──
function uber(){
  const O=opciones('uber'),car={};
  abrirDlg('Registrar Uber',`<div class="par"><label>Cliente<input class="campo" id="uCl"></label><label>Código<input class="campo" id="uCo" autocapitalize="characters"></label></div>
  <div class="par"><label>Día<input class="campo" type="date" id="uDi" max="${orden(fechaTxt()).replace(/(....)(..)(..)/,'$1-$2-$3')}" value="${orden(fechaTxt()).replace(/(....)(..)(..)/,'$1-$2-$3')}"></label><label>Hora<input class="campo" id="uHo" value="${esc(horaTxt())}"></label></div>
  <div class="par"><label>Foto del ticket<button type="button" class="btn" id="uFo">Leer foto</button></label></div>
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
    const di=$('uDi').value;if(!/^\d{4}-\d\d-\d\d$/.test(di)||di>$('uDi').max)throw new Error('Revisa el día');const fe=di.split('-').reverse().join('/');
    const co=limpio($('uCo').value).toUpperCase();if(co&&Object.values(comandas).some(c=>esUE(c)&&String(c.codigoUE).toUpperCase()===co&&(c.fecha||fechaTxt())===fe)&&!confirm('El pedido '+co+' ya está registrado. ¿Registrarlo otra vez?'))return;
    if(co&&TicketUber.visto(fe,co)&&!Object.values(comandas).some(c=>esUE(c)&&String(c.codigoUE).toUpperCase()===co)&&!confirm('El pedido '+co+' de ese día ya se había registrado, quizá en un día que ya cerraron. ¿Registrarlo otra vez?'))return;
    const promos=RM.vigentes('uber'),total=RM.aplicar(L,promos),cl=limpio($('uCl').value)||'Cliente UE';$('uOk').disabled=true;
    try{const nv={mesa:'Uber Eats',mesero:'UberEats',cliente:cl,codigoUE:limpio($('uCo').value)||'UE'+String(Date.now()).slice(-4),canal:'ubereats',hora:limpio($('uHo').value)||horaTxt(),fecha:fe,timestamp:fe===fechaTxt()?Date.now():+new Date(di+'T12:00'),total,nota:'',promos,personas:[{nombre:cl,items:L}],estado:'entregado'};await App.json('/comandas',{m:'POST',v:nv});TicketUber.capturado(nv);cerrarDlg();toast('Pedido de Uber registrado'+(fe===fechaTxt()?'':' en el '+diaDe(fe,true)));setTimeout(poll);}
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
function corte(dia){
  const V=viejos();dia=dia||V[0]||fechaTxt();const D=[...V,...(Object.values(comandas).some(esHoy)||!V.length?[fechaTxt()]:[])];
  const T=Object.values(comandas).filter(c=>(c.fecha||fechaTxt())===dia),ue=T.filter(esUE),lo=T.filter(c=>!esUE(c)),co=lo.filter(c=>c.cobro),ef=co.filter(c=>enMetodo(c,'efectivo')),ta=co.filter(c=>enMetodo(c,'tarjeta')),f=c=>c.cobro.totalCobrado,falta=lo.filter(c=>!c.cobro),tot=suma(T,c=>c.total);
  const r=(a,b,t)=>`<div class="sum ${t?'t':''}"><span>${a}</span><b>${b}</b></div>`,n=(x,u)=>x+' '+u+(x===1?'':'s');
  const productos=L=>{const P={};L.forEach(c=>personas(c).forEach(p=>(p.items||[]).forEach(i=>{const x=P[i.nombre]=P[i.nombre]||{q:0,t:0};x.q+=i.qty||1;x.t+=+i.subtotal||0;})));return Object.entries(P).sort((a,b)=>b[1].q-a[1].q||b[1].t-a[1].t);};
  const canal=(t,L,u,sub,filas)=>{const v=suma(L,c=>c.total),P=productos(L);return`<section class="cor"><h3>${t}</h3><p class="anton">${pesos(v)}</p><p class="gris">${L.length?`${sub}, ${Math.round(tot?v/tot*100:0)}% del día`:'Sin ventas'}</p>${L.length?`<div>${r(u[0].toUpperCase()+u.slice(1)+'s',L.length)}${r('Promedio por '+u,pesos(RM.r2(v/L.length)))}${r('Más vendido',P[0]?P[0][1].q+' × '+esc(P[0][0]):'')}${filas}</div><details><summary>Productos vendidos</summary>${P.map(([k,x])=>r(x.q+' × '+esc(k),pesos(x.t))).join('')}</details>`:''}</section>`;};
  abrirDlg('Corte del día',`<p class="gris">${esc(diaDe(dia))}</p>${D.length>1?`<div class="chips" id="kD" role="group" aria-label="Día">${D.map(f=>`<button class="chip" data-dia="${esc(f)}" aria-pressed="${f===dia}">${esc(f===fechaTxt()?'Hoy':diaDe(f,true))}</button>`).join('')}</div>`:''}${falta.length?`<p class="nota" style="margin:0">Faltan por cobrar: ${falta.map(c=>esc(nombre(c))+' '+pesos(c.total)).join(', ')}</p>`:''}
  <div class="cors">${canal('Local',lo,'comanda','Venta sin propinas',r('Efectivo, '+ef.length,pesos(suma(ef,c=>enMetodo(c,'efectivo'))))+r('Tarjeta, '+ta.length,pesos(suma(ta,c=>enMetodo(c,'tarjeta'))))+r('Propinas incluidas',pesos(suma(co,c=>c.cobro.propina)))+(falta.length?r('Por cobrar, '+falta.length,pesos(suma(falta,c=>c.total))):'')+r('Cobrado en local',pesos(suma(co,f)),1))}${canal('Uber',ue,'pedido','Lo que deposita','')}</div>
  <div>${r('Total vendido, '+n(T.length,'venta'),pesos(tot),1)}${r('Total cobrado con Uber',pesos(suma(co,f)+suma(ue,c=>c.total)))}</div>
  ${App.esCaja?'<button class="btn" id="kI">Imprimir corte</button><button class="btn rojo grande" id="kC">Guardar y cerrar el día</button>':'<p class="gris">El día se cierra desde la compu de la caja.</p>'}<a class="btn" href="#inventario/contar">Contar inventario</a>`);
  if($('kD'))$('kD').onclick=e=>{const b=e.target.closest('button');if(b)corte(b.dataset.dia);};
  if(App.esCaja){$('kI').onclick=()=>imprimir(buildCorteTicket(dia));$('kC').onclick=()=>cerrarDia(dia);}
}
// El día se quita de la caja solo cuando el Sheet contesta que guardó todas las ventas
let cerrando=false,vuelta=0; // vuelta: una lectura que salió antes de quitar comandas ya no sirve
const lista0=k=>JSON.parse(S.get(k)||'[]'),quita=async K=>{vuelta++;await App.json('/comandas',{m:'PATCH',v:Object.fromEntries(K.map(k=>[k,null]))});S.set('enviadas',JSON.stringify(lista0('enviadas').filter(k=>!K.includes(k))));vuelta++;},marca=(K,c)=>App.json('/comandas',{m:'PATCH',v:Object.fromEntries(K.map(k=>[k+'/cierre',c]))});
// En una cuenta con efectivo y tarjeta, el Sheet recibe cuánto fue con tarjeta
const paraSheet=({cierre,...c})=>c.cobro&&c.cobro.metodo==='mixto'?{...c,cobro:{...c.cobro,metodo:'mixto, tarjeta '+(+c.cobro.tarjeta||0).toFixed(2)}}:c;
// true: ya están todas, false: no está ninguna, undefined: no se pudo saber
async function estanEnSheet(L){
  try{
    const r=await fetch(RM.SHEETS_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({tipo:'panel',solo:'ventas',clave:App.clave}),signal:AbortSignal.timeout(60000)}),d=await r.json();if(!d.ok||!d.ventas)return;
    const n=s=>{let t=String(s??'').replace(/[^\d,.\-]/g,'');if(t.includes(',')||/\.\d{3}$/.test(t))t=t.replace(/\./g,'');return Math.round((Number(t.replace(',','.'))||0)*100);},M={},ll=(f,h,t)=>[f,String(h).replace(/\s/g,''),t].join('|');
    d.ventas.forEach(r=>{const k=ll(r[0],r[1],n(r[7]));M[k]=(M[k]||0)+1;});
    const hay=L.filter(c=>{const k=ll(c.fecha,c.hora,Math.round(c.total*100));return M[k]>0&&M[k]--;}).length;return hay===L.length?true:hay?undefined:false;
  }catch(e){}
}
function preguntaSheet(dia,n){
  abrirDlg('Falta confirmar el cierre',`<p>La vez pasada el Sheet no contestó si guardó ${n===1?'la venta':'las '+n+' ventas'} del ${esc(diaDe(dia))}.</p><p>Abre el Google Sheet, pestaña Ventas, y revisa los últimos renglones. Así no se guardan dos veces.</p><button class="btn" id="kSi">Ya están en el Sheet</button><button class="btn" id="kNo">No están, mandarlas</button>`);
  const va=x=>{corte(dia);cerrarDia(dia,x);};$('kSi').onclick=()=>va(true);$('kNo').onclick=()=>va(false);
}
async function cerrarDia(dia,ya){
  if(!App.esCaja||cerrando)return;cerrando=true;const b=$('kC'),pon=(t,x)=>{if(b){b.disabled=x;b.textContent=t;}};let K=[],mio=false;
  const lee=async()=>{const T=await App.json('/comandas')||{};return Object.fromEntries(Object.entries(T).filter(([,c])=>(c.fecha||fechaTxt())===dia));},sin=D=>JSON.stringify(Object.entries(D).map(([k,{cierre,...c}])=>[k,c]));
  const suelta=()=>mio?marca(K,null).catch(()=>{}):0;
  try{
    pon('Revisando',true);const D=await lee();K=Object.keys(D);if(!K.length)throw new Error('No hay comandas para guardar');
    const env=new Set(lista0('enviadas')),dud=K.filter(k=>duda(D[k])&&!env.has(k));
    if(dud.length){
      if(ya===undefined&&App.dentro)ya=await estanEnSheet(dud.map(k=>D[k]));
      if(ya===undefined){preguntaSheet(dia,dud.length);return;}
      if(ya){dud.forEach(k=>env.add(k));S.set('enviadas',JSON.stringify([...env]));}
      else{
        // El Sheet puede tardar unos minutos en escribir: que todavía no estén no quiere decir que no lleguen
        const fa=Math.ceil((24e4-Math.min(...dud.map(k=>Math.abs(Date.now()-D[k].cierre.ts))))/6e4);
        if(fa>0)throw new Error('El Sheet todavía puede estar guardando. Espera '+fa+' minuto'+(fa>1?'s':'')+' y vuelve a cerrar el día');
        await marca(dud,null);dud.forEach(k=>delete D[k].cierre);
      }
    }
    const falta=K.filter(k=>!esUE(D[k])&&!D[k].cobro);
    if(!confirm((falta.length?'Ojo: faltan '+falta.length+' por cobrar ('+falta.map(k=>nombre(D[k])+' $'+D[k].total).join(', ')+').\n\n':'')+'Cerrar el '+diaDe(dia)+' con '+K.length+' comandas? '+(PRUEBA?'En la prueba no se guarda en Sheets, solo se limpia.':'Se guardan en Google Sheets y se quitan de la caja.')))return;
    pon('Guardando',true);
    // Aparta las comandas para que nadie las cobre ni les agregue mientras se guardan, y confirma que nada cambió
    let eq=S.get('equipo');if(!eq){eq=Math.random().toString(36).slice(2,8);S.set('equipo',eq);}
    let E=await lee();if(Object.entries(E).some(([k,c])=>c.cierre&&!env.has(k)&&(duda(c)||c.cierre.eq!==eq&&reciente(c))))throw new Error('Otra compu está cerrando este día');
    mio=true;await marca(K,{eq,ts:Date.now()});await new Promise(r=>setTimeout(r,1500));E=await lee(); // da tiempo a ver si otra compu también lo está cerrando
    if(Object.values(E).some(c=>c.cierre&&c.cierre.eq!==eq)){mio=false;throw new Error('Otra compu está cerrando este día');}
    if(sin(E)!==sin(D)){await suelta();mio=false;Object.assign(comandas,E);corte(dia);throw new Error('Algo cambió mientras confirmabas. Revisa el corte y ciérralo otra vez');}
    if(!PRUEBA){
      try{const r=lista0('respaldos');r.push({cuando:new Date().toISOString(),comandas:D});S.set('respaldos',JSON.stringify(r.slice(-15)));}catch(e){}
      const N=K.filter(k=>!env.has(k));
      if(N.length){
        // Desde aquí y hasta que conteste, el cierre queda en duda para todos los equipos
        await marca(N,{eq,ts:Date.now(),duda:true});mio=false;let termino=false;
        try{const r=await fetch(RM.SHEETS_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({comandas:N.map(k=>paraSheet(D[k]))}),signal:AbortSignal.timeout(90000)}),d=await r.json();termino=true;if(!d.ok||d.ventas!==undefined&&d.ventas!==N.length)throw new Error(d.error);}
        catch(e){if(termino)await marca(N,{eq,ts:0,duda:true}).catch(()=>{});throw new Error('El Sheet no confirmó que guardó las ventas. No se borró nada. Vuelve a cerrar el día en unos minutos');}
        N.forEach(k=>env.add(k));S.set('enviadas',JSON.stringify([...env]));
      }
    }
    mio=false;let limpio=true;try{await quita(K);K.forEach(k=>delete comandas[k]);}catch(e){limpio=false;}
    cerrarDlg();location.hash='#caja';pintar();toast(PRUEBA?'Día cerrado en la prueba. No se mandó a Sheets':limpio?'Día cerrado. El Sheet confirmó '+K.length+' venta'+(K.length>1?'s':''):'Las ventas ya están en el Sheet. La caja se limpia sola cuando vuelva internet',!limpio);
  }catch(e){await suelta();falla(e);}
  finally{cerrando=false;pon('Guardar y cerrar el día',false);}
}
// ── En vivo ──
function pitido(){try{const c=new(window.AudioContext||webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=880;g.gain.setValueAtTime(.3,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.4);o.start();o.stop(c.currentTime+.4);}catch(e){}}
// Comandas a cocina, una por una. La que no sale se queda en el aviso de Caja hasta que se imprima.
// Si la comanda completa sigue sin salir, lo agregado ya va incluido en ella
const conTodo=t=>{const k=t.split('|')[0];return t!==k&&sinPapel.has(k)&&!saliendo.has(k);};
const guardaPapel=()=>{for(const t of sinPapel)if(!hay(t)||conTodo(t))sinPapel.delete(t);S.set('sinpapel',JSON.stringify([...sinPapel]));};
function ticketDe(t){
  const c=cdaDe(t);if(!t.includes('|'))return TK.comanda(c);
  const n=masDe(t),R=TK.comanda({...c,hora:n.hora,nota:'',personas:[{nombre:'',items:Object.values(n.items||{})}]});R.splice(3,0,{c:'SE AGREGA',t:3,n:1});return R.slice(0,-1);
}
let turno=Promise.resolve();
function papel(K){
  K=K.filter(k=>hay(k)&&!saliendo.has(k)&&!conTodo(k));K.forEach(k=>{sinPapel.add(k);saliendo.add(k);});guardaPapel();
  return turno=turno.then(async()=>{for(const k of K){if(!hay(k)||await imprimir(ticketDe(k),true))sinPapel.delete(k);saliendo.delete(k);guardaPapel();}if(App.vista==='caja')pintar();});
}
async function poll(){
  if(!App.fb||Caja.ocupado)return;let d;const g=vuelta;
  try{d=await App.json('/comandas')||{};}catch(e){App.estado(false);return;}
  if(Caja.ocupado||g!==vuelta)return;App.estado(true);
  // Ventas que el Sheet ya confirmó pero no se alcanzaron a quitar de la caja
  if(App.esCaja&&!cerrando){const L=JSON.parse(S.get('enviadas')||'[]').filter(k=>d[k]);if(L.length)try{await quita(L);L.forEach(k=>delete d[k]);}catch(e){return;}}
  const nuevas=Object.keys(d).filter(k=>!vistas.has(k)),f=fechaTxt()+JSON.stringify(d);
  comandas=d;
  if(nuevas.length){
    // Solo se imprimen solas las comandas de local; las de Uber se capturan ya entregadas, así que no avisan ni gastan papel.
    // La caja imprime lo que no haya visto, aunque se haya recargado. Los demás equipos solo avisan de lo que va llegando.
    const locales=nuevas.filter(k=>!esUE(d[k]));
    if(locales.length&&(App.esCaja||!primera)){aviso=locales[locales.length-1];if(App.esCaja){pitido();if(S.get('impresora')){
      // Solo sale lo de hoy que falta servir. Lo ya cobrado hace rato, como cuando la compu estuvo apagada, se ofrece en el aviso.
      const H=locales.filter(k=>!primera||esHoy(d[k])),va=k=>!primera||!d[k].cobro||Date.now()-(d[k].timestamp||0)<6e5;
      H.filter(k=>!va(k)).forEach(k=>sinPapel.add(k));guardaPapel();papel(H.filter(va));
    }}}
    // Se marcan antes de imprimir: si la impresora tarda, la siguiente vuelta no las manda otra vez
    nuevas.forEach(k=>vistas.add(k));for(const k of vistas)if(!d[k])vistas.delete(k);S.set('vistas',JSON.stringify([...vistas]));
  }
  if(App.esCaja){ // lo agregado después; si la comanda apenas llegó, ya va incluido en su papel
    const T=Object.keys(d).flatMap(k=>esUE(d[k])?[]:Object.keys(d[k].cocina||{}).map(n=>k+'|'+n)),ya=new Set(JSON.parse(S.get('agregados')||'[]')),X=T.filter(t=>!ya.has(t));
    if(X.length||ya.size>T.length){S.set('agregados',JSON.stringify(T));const P=X.filter(t=>{const k=t.split('|')[0];return!nuevas.includes(k)&&(!primera||esHoy(d[k]));}),va=t=>!primera||!d[t.split('|')[0]].cobro||Date.now()-t.split('|n')[1]<6e5;if(P.length&&S.get('impresora')){P.filter(t=>!va(t)).forEach(t=>sinPapel.add(t));guardaPapel();papel(P.filter(va));}}
  }
  if(primera)Object.keys(nuevo).forEach(k=>setTimeout(()=>aCocina(k)));
  primera=false;if(f!==firma||nuevas.length){firma=f;if(App.vista==='caja')pintar();if(App.vista==='ventas'&&App.dentro)App.vistas.ventas.hoy();}
}
v.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const k=elegida(),a=b.dataset.a,d=b.dataset;
  if(d.f){filtro=d.f;pintar();}else if(d.e)ponEstado(k,d.e);else if(d.q)cantidad(k,+d.pi,+d.ii,+d.q);
  else if(a==='uber')uber();else if(a==='corte')Promise.race([poll(),new Promise(r=>setTimeout(r,2500))]).then(()=>corte(d.dia));else if(a==='papel'){papel(faltaPapel());pintar();}else if(a==='papelNo'){faltaPapel().forEach(k=>sinPapel.delete(k));guardaPapel();pintar();}else if(a==='comanda')imprimir(TK.comanda(comandas[k]));else if(a==='cobrar')cobrar(k);else if(a==='dividir')cobrar(k,{dividir:true});else if(a==='agregar')agregar(k);else if(a==='editar'){if(editar===k)aCocina(k);editar=editar===k?'':k;pintar();}
  else if(a==='imprimir')imprimir(comandas[k].papel?TicketUber.dePapel(comandas[k]):esUE(comandas[k])?TK.cuenta(comandas[k]):cuentaDe(grupo(k).map(x=>comandas[x])));else if(a==='cancelar')cancelar(k);else if(a==='ubCon'||a==='ubVisto'||a==='ubPapel')TicketUber.accion(a);else if(a==='revisado')revisado(k);else if(a==='ver'){const x=aviso;aviso=null;location.hash='#caja/'+encodeURIComponent(x);pintar();}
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
