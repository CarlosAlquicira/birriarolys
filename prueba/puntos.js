// Puntos por compra. Por ahora solo vive en la versión de prueba.
// Firebase: /clientes/{celular} = {nombre, alta, movs:{alta|idComanda:{ts,suma,usa,total,premio}}}. El saldo no se guarda: sale de sumar los movimientos.
// /saldos/{código} = {n,p,v}: lo único que lee la página del cliente (prueba/p). El código es su link y no dice el celular.
// /puntosPublico = las reglas sin costos. /puntos = reglas y premios. /puntosDias/{cierre} = cuántas cuentas del día llevaron cliente.
const Puntos=(()=>{
const BASE={pesos:10,bienvenida:20,meses:6,premios:[
  {id:'a',n:'Consomé de 300 ml',puntos:50,costo:13},{id:'b',n:'Quesabirria de maíz',puntos:50,costo:14},
  {id:'c',n:'Orden de 3 quesabirrias de maíz',puntos:120,costo:38},
  {id:'d',n:'Ramen de birria',puntos:200,costo:64},{id:'e',n:'Plato de birria',puntos:200,costo:61}]};
let R=BASE,busca='',listas=false;const cache={};
const v=$('v-puntos'),DIA=864e5;
const tel=s=>{let t=String(s||'').replace(/\D/g,'');if(t.length===12&&t.startsWith('52'))t=t.slice(2);return t;};
const verTel=t=>t.slice(0,2)+' '+t.slice(2,6)+' '+t.slice(6);
const malTel=t=>t.length!==10?'El celular lleva 10 números':PRUEBA?(t.startsWith('00')?'':'En la prueba usa un número inventado que empiece con 00'):/^0/.test(t)?'Revisa el celular':'';
const dia=ts=>new Date(ts).toLocaleDateString('en-CA');
const pts=n=>n.toLocaleString('es-MX')+(n===1?' punto':' puntos');
const suma=total=>Math.floor(RM.r2(total||0)/R.pesos);
const vence=ts=>{const d=new Date(ts);d.setMonth(d.getMonth()+R.meses);return+d;};
const movs=(c,sin)=>Object.entries(c&&c.movs||{}).filter(([k])=>k!==sin).map(([k,m])=>({k,...m})).sort((a,b)=>a.ts-b.ts);
function saldo(c,sin,ahora=Date.now()){let s=0,u=0;for(const m of movs(c,sin)){if(u&&m.ts>vence(u))s=0;s+=(m.suma||0)-(m.usa||0);u=m.ts;}return u&&ahora>vence(u)?0:s;}
const compras=(c,sin)=>movs(c,sin).filter(m=>m.k!=='alta');
// ── Lo que ve el cliente en su link ──
const nuevoCodigo=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>'abcdefghjkmnpqrstuvwxyz234567892'[b%32]).join('');
const ultimo=c=>movs(c).reduce((a,m)=>Math.max(a,m.ts),c.alta||0);
const resumen=c=>{const u=ultimo(c);return{n:String(c.nombre).split(' ')[0],p:saldo(c,undefined,u),v:vence(u)};};
// El cliente como queda después de poner o quitar (null) un movimiento, y su saldo público
function con(t,c,k,m){const n={...c,movs:{...c.movs}};if(m)n.movs[k]=m;else delete n.movs[k];return{[`clientes/${t}/movs/${k}`]:m,['saldos/'+c.codigo]:resumen(n)};}
const publicas=()=>({pesos:R.pesos,meses:R.meses,premios:R.premios.map(({n,puntos})=>({n,puntos}))});
const link=c=>location.origin+location.pathname.replace(/[^/]*$/,'')+'p/#'+c.codigo+(PRUEBA?'.'+new URL(window.BASE_ROLYS||App.real).host.replace(/\.firebaseio\.com$/,''):'');
const dibujo=t=>{const q=qrcode(0,'L');q.addData(t);q.make();return q.createSvgTag({cellSize:4,margin:0,scalable:true});};
const items=c=>Caja.personas(c).flatMap(p=>Object.values(p.items||[])).filter(Boolean);
const premio=c=>items(c).find(i=>i.premio);
const unUna=X=>(/^(orden|quesabirria|gringa|bebida|coca)/i.test(X)?'una ':'un ')+X;
const niveles=()=>[...new Set(R.premios.map(p=>p.puntos))].sort((a,b)=>a-b).map(n=>({n,t:R.premios.filter(p=>p.puntos===n).map(p=>unUna(p.n.toLowerCase())).join(' o ')}));
async function reglas(){const d=await App.json('/puntos').catch(()=>null);if(d)R={...BASE,...d,premios:Object.values(d.premios||BASE.premios).filter(Boolean)};
  if(!listas){listas=true;try{if(!await App.json('/puntosPublico'))await App.json('/puntosPublico',{m:'PUT',v:publicas()});}catch(e){listas=false;}}return R;} // sin esto el link del cliente sale vacío
async function traer(t){const [c]=await Promise.all([App.json('/clientes/'+t),reglas()]);if(!c){delete cache[t];return c;}if(!c.codigo){c.codigo=nuevoCodigo();await App.json('/',{m:'PATCH',v:{[`clientes/${t}/codigo`]:c.codigo,['saldos/'+c.codigo]:resumen(c)}});}return cache[t]=c;}
// La cuenta con su cliente: lo que había, lo que usa, lo que suma y cómo queda
function cuenta(k,c){const cli=c.lealtad&&cache[c.lealtad.tel];if(!cli)return null;const hay=saldo(cli,k),p=premio(c),usa=p?p.premio.puntos:0,mas=suma(c.total);return{cli,hay,p,usa,mas,queda:hay-usa+mas};}
function porque(k,c,otras){ // por qué no puede canjear, o vacío
  const x=cuenta(k,c);if(!x)return'';const ant=compras(x.cli,k);
  if(c.cobro)return'';if(x.p)return'';
  if(!ant.length)return'Los premios se usan desde la siguiente visita.';
  if(ant.some(m=>dia(m.ts)===dia(Date.now())))return'Ya sumó puntos hoy. El premio es para la siguiente visita.';
  if(Object.entries(otras).some(([j,o])=>j!==k&&!o.cobro&&o.lealtad&&o.lealtad.tel===c.lealtad.tel&&premio(o)))return'Ya lleva un premio en otra cuenta abierta.';
  const f=niveles()[0];return f&&x.hay<f.n?`Le faltan ${pts(f.n-x.hay)} para su primer premio.`:'';
}
// ── Bloque en el detalle de la comanda ──
function bloque(k,c){
  if(Caja.esUE(c))return'';const l=c.lealtad;
  if(!l)return`<div class="pun"><div class="crece"><b>Puntos</b><span>Esta cuenta suma ${pts(suma(c.total))}.</span></div><button class="btn" data-a="cliente">Agregar cliente</button></div>`;
  const x=cuenta(k,c);if(!x){if(!(l.tel in cache)){cache[l.tel]=null;traer(l.tel).then(()=>{if(App.vista==='caja')Caja.pintar();},()=>{delete cache[l.tel];});}return`<div class="pun"><div class="crece"><b>${esc(l.nombre)}</b><span>Buscando sus puntos</span></div><button class="lnk" data-a="sincliente">Quitar</button></div>`;}
  const no=porque(k,c,comandas),puede=!c.cobro&&!x.p&&!no;
  return`<div class="pun"><div class="crece"><b>${esc(l.nombre)}</b><span>${c.cobro?`Sumó ${pts(x.mas)}${x.usa?' y usó '+x.usa:''}. Le quedan ${x.queda}.`:`Tiene ${pts(x.hay)}. Con esta cuenta suma ${x.mas}${x.usa?' y usa '+x.usa:''}.`}</span>${no?`<span>${no}</span>`:''}</div>
  ${puede?'<button class="btn" data-a="premio">Canjear premio</button>':x.p&&!c.cobro?'<button class="btn" data-a="sinpremio">Quitar premio</button>':''}<button class="lnk" data-a="link">Su link</button>${c.cobro&&x.p?'':'<button class="lnk" data-a="sincliente">Quitar cliente</button>'}</div>`;
}
// ── Link del cliente: que lo escanee de la pantalla o mandarlo por WhatsApp ──
async function verLink(t){
  const c=await traer(t);if(!c)throw new Error('Ese cliente ya no existe');const u=link(c),m=`Hola ${resumen(c).n}, aquí puedes ver tus puntos de Birria Roly's: ${u} Guárdalo, siempre es el mismo.`;
  abrirDlg('Link de '+c.nombre,`<p>Que lo escanee de la pantalla con su celular.</p><div class="qrc" role="img" aria-label="QR con el link de ${esc(c.nombre)}">${dibujo(u)}</div><a class="btn rojo grande" href="https://wa.me/${PRUEBA?'':'52'+t}?text=${encodeURIComponent(m)}" target="_blank" rel="noopener">Mandar por WhatsApp</a>${PRUEBA?'<p class="gris">En la prueba no lleva número. Elige a quién mandarlo, por ejemplo a ti.</p>':''}<div class="par"><a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Abrir</a><button class="btn" id="lC">Copiar link</button></div>`);
  $('lC').onclick=()=>navigator.clipboard.writeText(u).then(()=>toast('Link copiado'),()=>toast('No se pudo copiar',true));
}
// ── Buscar o registrar ──
function cliente(k){
  sembrar().catch(()=>{});
  abrirDlg('Cliente',`<form class="form" id="pF"><label>Celular<input class="campo" id="pT" type="tel" inputmode="numeric" autocomplete="off" maxlength="16" required placeholder="10 números"></label>
  ${PRUEBA?'<p class="nota" style="margin:0">En la prueba solo se aceptan números inventados que empiecen con 00. Hay tres de ejemplo: 00 0000 0001, 00 0000 0002 y 00 0000 0003.</p>':''}<button class="btn rojo grande" id="pB">Buscar</button></form><div id="pR" class="form" aria-live="polite"></div>`);
  $('pT').focus();$('pT').oninput=()=>{$('pR').innerHTML='';};
  $('pF').onsubmit=async e=>{e.preventDefault();const t=tel($('pT').value),mal=malTel(t);if(mal)return toast(mal,true);$('pB').disabled=true;
    try{await reglas();const c=await traer(t),caja=$('pR');if(!caja)return;if(c){await poner(k,t,c.nombre);return;}
      caja.innerHTML=`<p><b>${esc(verTel(t))}</b> no está registrado.</p><label>Nombre<input class="campo" id="pN" maxlength="30" autocomplete="off"></label><p class="nota" style="margin:0">Léele esto: "Usamos tu celular solo para llevar tus puntos y mandarte tu link. Puedes pedir que lo borremos cuando quieras."</p><button class="btn rojo grande" id="pA">Aceptó. Registrar con ${pts(R.bienvenida)}</button>`;$('pN').focus();
      $('pA').onclick=async()=>{const n=limpio($('pN').value);if(!n)return toast('Falta el nombre',true);$('pA').disabled=true;try{const ts=Date.now(),ya=await traer(t);if(!ya){const d={nombre:n,alta:ts,codigo:nuevoCodigo(),movs:{alta:{ts,suma:R.bienvenida}}};await App.json('/',{m:'PATCH',v:{['clientes/'+t]:d,['saldos/'+d.codigo]:resumen(d),puntosPublico:publicas()}});cache[t]=d;}await poner(k,t,ya?ya.nombre:n);}catch(x){toast(aviso(x),true);if($('pA'))$('pA').disabled=false;}};
    }catch(x){toast(aviso(x),true);}finally{if($('pB'))$('pB').disabled=false;}};
}
const aviso=e=>/HTTP|fetch|network|Load/i.test(e.message)?'No se guardó. Revisa la conexión':e.message;
const mov=(k,c,x)=>({ts:(x.cli.movs&&x.cli.movs[k]||{}).ts||Date.now(),total:c.total,suma:x.mas,usa:x.usa,...(x.p?{premio:x.p.premio.n}:{})});
async function poner(k,t,n){
  const c=await Caja.fresca(k);if(c.lealtad)throw new Error('La cuenta ya tiene cliente');
  c.lealtad={tel:t,nombre:n};const v={['comandas/'+k+'/lealtad']:c.lealtad};
  if(c.cobro)Object.assign(v,con(t,cache[t],k,mov(k,c,cuenta(k,c)))); // lo pidió después de pagar
  await App.json('/',{m:'PATCH',v});if(c.cobro)await traer(t);comandas[k]=c;cerrarDlg();Caja.pintar();toast(c.cobro?'Puntos sumados a '+n:n+' quedó en la cuenta');
}
async function quitar(k){
  const c=await Caja.fresca(k);if(!c.lealtad)return Caja.pintar();const t=c.lealtad.tel;if(c.cobro&&premio(c))throw new Error('Esa cuenta ya usó un premio');
  const v={['comandas/'+k+'/lealtad']:null};if(c.cobro&&await traer(t))Object.assign(v,con(t,cache[t],k,null));
  await App.json('/',{m:'PATCH',v});delete c.lealtad;if(premio(c))await sinPremio(k,c);if(cache[t])await traer(t);comandas[k]=c;Caja.pintar();toast('Cliente quitado de la cuenta');
}
// ── Premio: entra a la cuenta en $0. Sin pid, para que ninguna promoción lo tome en cuenta ──
async function elegir(k){
  const c=await Caja.fresca(k);await reglas();if(!await traer(c.lealtad.tel))throw new Error('Ese cliente ya no existe');Caja.pintar();const x=cuenta(k,c),no=porque(k,c,comandas);if(no)throw new Error(no);
  abrirDlg('Premio para '+c.lealtad.nombre,`<p>Tiene ${pts(x.hay)}. Es un premio por cuenta.</p><div class="grid2">${[...R.premios].sort((a,b)=>a.puntos-b.puntos).map(p=>`<button class="prod" data-p="${esc(p.id)}" ${p.puntos>x.hay?'disabled':''}>${esc(p.n)}<b>${p.puntos>x.hay?'Le faltan '+(p.puntos-x.hay):pts(p.puntos)}</b></button>`).join('')}</div>`);
  $('dlgC').onclick=async e=>{const b=e.target.closest('[data-p]');if(!b||Caja.ocupado)return;Caja.ocupado=true;const p=R.premios.find(p=>p.id===b.dataset.p);
    try{const c=await Caja.fresca(k),x=cuenta(k,c);if(c.cobro||!x||x.p||p.puntos>x.hay)throw new Error('La cuenta cambió. Revísala');if(!(c.total>0))throw new Error('El premio va con consumo');
      c.personas.push({nombre:'Premio',items:[{nombre:'Premio: '+p.n,qty:1,precio:0,com:'Canje de '+p.puntos+' puntos',premio:{id:p.id,n:p.n,puntos:p.puntos}}]});await Caja.guardarItems(k,c);cerrarDlg();toast('Premio agregado. Avisa a cocina');}
    catch(x){toast(aviso(x),true);}finally{Caja.ocupado=false;}};
}
async function sinPremio(k,c){c.personas.forEach(p=>{p.items=p.items.filter(i=>!i.premio);});await Caja.guardarItems(k,c);}
// ── Al cobrar y al cancelar: todo en una sola escritura ──
async function alCobrar(k,c){
  if(!c.lealtad)return{};await reglas();const t=c.lealtad.tel;if(!await traer(t))throw new Error('Ese cliente ya no existe. Quítalo de la cuenta');
  const x=cuenta(k,c);if(x.usa>x.hay)throw new Error('Ya no le alcanzan los puntos. Quita el premio');
  return con(t,x.cli,k,mov(k,c,x));
}
const alCancelar=async(k,c)=>c.lealtad&&c.cobro&&await traer(c.lealtad.tel)?con(c.lealtad.tel,cache[c.lealtad.tel],k,null):{};
// ── Ticket ──
async function ticket(k,c){
  const T=TK.cuenta(c);if(Caja.esUE(c))return T;await reglas();if(c.lealtad)await traer(c.lealtad.tel).catch(()=>{});
  const x=cuenta(k,c),L=[{r:'='},{c:"PUNTOS ROLY'S",t:2,n:1}];
  if(x){L.push({c:c.lealtad.nombre,t:2},{i:'Tenías',d:String(x.hay),t:1});if(x.usa)L.push({i:'Usaste',d:'-'+x.usa,t:1});L.push({i:'Con esta cuenta sumas',d:String(x.mas),t:1},{i:'Te quedan al pagar',d:String(x.queda),t:2});
    const N=niveles(),ya=N.filter(n=>n.n<=x.queda).pop(),sig=N.find(n=>n.n>x.queda);
    // Un solo QR por ticket: al cliente registrado le toca el de sus puntos. La reseña está dentro de su página.
    const a=T.findIndex(r=>r.c==='Cuéntanos cómo te fue'),z=T.findIndex((r,i)=>i>a&&r.r);if(a>0&&z>a)T.splice(a,z-a);
    if(ya)L.push({c:'En tu próxima visita ya te alcanza para '+ya.t,t:1});else if(sig)L.push({c:`Te faltan ${sig.n-x.queda} para ${sig.t}`,t:1});
    if(TK.conQR())L.push({qr:link(x.cli)},{c:'Escanea y mira tus puntos',t:1});else L.push({c:'Pide en caja el link de tus puntos',t:1});}
  else L.push({c:`Esta cuenta vale ${pts(suma(c.total))}`,t:1},{c:`Da tu celular en caja y te damos ${R.bienvenida} más`,t:1});
  const i=T.findIndex(r=>r.c==='Gracias por venir');T.splice(i>0?i-1:T.length,0,...L);return T;
}
// ── Sección Puntos ──
// Crea los links que falten y corrige cualquier saldo público que no cuadre
async function alDia(D,S){ // S se lee antes que D, para no pisar un cobro que entre a la mitad
  const p=await App.json('/puntosPublico'),v={},vivos=new Set(),igual=(a,b)=>a&&a.n===b.n&&(a.p||0)===b.p&&a.v===b.v;
  for(const[t,c]of Object.entries(D)){if(!c.codigo){c.codigo=nuevoCodigo();v[`clientes/${t}/codigo`]=c.codigo;}vivos.add(c.codigo);const r=resumen(c);if(!igual(S[c.codigo],r))v['saldos/'+c.codigo]=r;}
  for(const k of Object.keys(S))if(!vivos.has(k))v['saldos/'+k]=null;
  if(JSON.stringify(p&&[p.pesos,p.meses,Object.values(p.premios||[]).map(x=>[x.n,x.puntos])])!==JSON.stringify([R.pesos,R.meses,R.premios.map(x=>[x.n,x.puntos])]))v.puntosPublico=publicas();
  if(Object.keys(v).length)await App.json('/',{m:'PATCH',v});
}
function tarjeta(t,n,p){return`<div class="tarj"><p>${t}</p><p class="anton">${n}</p><p>${p}</p></div>`;}
async function pintar(){
  if(!v.innerHTML)v.innerHTML='<header class="tit"><h1>Puntos</h1><p>Cargando</p></header>';let D,dias;
  try{await sembrar();await reglas();const S=await App.json('/saldos')||{};[D,dias]=await Promise.all([App.json('/clientes'),App.json('/puntosDias')]);await alDia(D||{},S);}catch(e){v.innerHTML='<header class="tit"><h1>Puntos</h1><p>No se pudieron cargar.</p></header>';return;}
  if(App.vista!=='puntos')return;D=D||{};Object.assign(cache,D);
  const C=Object.entries(D).map(([t,c])=>({t,c,s:saldo(c),co:compras(c)})),vuelta=x=>{const f=[...new Set(x.co.map(m=>dia(m.ts)))];return f.length>1&&(Date.parse(f[1])-Date.parse(f[0]))/DIA<=30;};
  const viejos=C.filter(x=>x.co.length&&Date.now()-x.co[0].ts>=30*DIA),vol=viejos.filter(vuelta).length,vivos=C.reduce((a,x)=>a+x.s,0),caro=Math.max(0,...R.premios.map(p=>(p.costo||0)/p.puntos));
  const hoy=Object.values(comandas).filter(c=>c.cobro&&!Caja.esUE(c)),q=Object.values(dias||{}).filter(d=>d.ts>Date.now()-90*DIA),cu=q.reduce((a,d)=>a+d.cuentas,hoy.length),con=q.reduce((a,d)=>a+d.con,hoy.filter(c=>c.lealtad).length);
  v.innerHTML=`<header class="tit"><h1>Puntos</h1><p>${R.pesos===1?'Un punto por peso':'Un punto por cada '+pesos(R.pesos)}. Solo local, sin propina.</p></header>
  <div class="kpi">${tarjeta('Clientes',C.length,C.filter(x=>x.co.length>1).length+' con más de una compra')}${tarjeta('Cuentas con cliente',cu?Math.round(con/cu*100)+'%':'Sin datos',cu?`${con} de ${cu} en 90 días. Meta: 50%`:'Se llena al cobrar')}${tarjeta('Vuelven en 30 días',viejos.length?Math.round(vol/viejos.length*100)+'%':'Sin datos',viejos.length?`${vol} de ${viejos.length} clientes`:'Faltan 30 días desde la primera compra')}${tarjeta('Puntos sin usar',vivos.toLocaleString('es-MX'),'Canjearlos costaría hasta '+redondo(vivos*caro))}</div>
  <div class="dos"><div class="lista"><label>Buscar cliente<input class="campo" id="pQ" value="${esc(busca)}" placeholder="Nombre o celular" autocomplete="off"></label><div class="tarj" id="pL"></div></div>
  <form class="tarj pad form" id="pG"><h2 style="margin:0">Reglas</h2><div class="par"><label>Pesos por punto<input class="campo" id="gP" inputmode="numeric" value="${R.pesos}"></label><label>Puntos al registrarse<input class="campo" id="gB" inputmode="numeric" value="${R.bienvenida}"></label></div><label>Vencen tras estos meses sin venir<input class="campo" id="gM" inputmode="numeric" value="${R.meses}" style="width:120px"></label>
  <div><p class="leg">Premios</p>${R.premios.map((p,i)=>`<div class="pl2"><span class="n">${esc(p.n)}<small>Cuesta unos ${redondo(p.costo)}</small></span><span class="pre"><input class="campo" data-g="${i}" inputmode="numeric" value="${p.puntos}" aria-label="Puntos para ${esc(p.n)}"> puntos</span></div>`).join('')}</div><button class="btn rojo">Guardar reglas</button></form></div>`;
  const lista=()=>{const b=busca.toLowerCase(),n=tel(b),L=C.filter(x=>!b||x.c.nombre.toLowerCase().includes(b)||n&&x.t.includes(n)).sort((a,b)=>((b.co[b.co.length-1]||{}).ts||b.c.alta)-((a.co[a.co.length-1]||{}).ts||a.c.alta)).slice(0,60);
    $('pL').innerHTML=L.map(x=>`<button class="gfi" data-c="${x.t}"><span><b>${esc(x.c.nombre)}</b><small>${verTel(x.t)}, ${x.co.length} compra${x.co.length===1?'':'s'}</small></span><b>${pts(x.s)}</b></button>`).join('')||'<p class="vacio">No hay clientes con esa búsqueda.</p>';};lista();
  $('pQ').oninput=e=>{busca=e.target.value;lista();};
  $('pL').onclick=e=>{const b=e.target.closest('[data-c]');if(b)ficha(b.dataset.c);};
  $('pG').onsubmit=async e=>{e.preventDefault();const N=id=>Number($(id).value),n={pesos:N('gP'),bienvenida:N('gB'),meses:N('gM'),premios:R.premios.map((p,i)=>({...p,puntos:Number(v.querySelector(`[data-g="${i}"]`).value)}))},ok=x=>Number.isInteger(x)&&x>0;
    if(!ok(n.pesos)||!ok(n.meses)||!(Number.isInteger(n.bienvenida)&&n.bienvenida>=0)||!n.premios.every(p=>ok(p.puntos)))return toast('Usa números enteros mayores a cero',true);
    try{R=n;await App.json('/',{m:'PATCH',v:{puntos:n,puntosPublico:publicas()}});toast('Reglas guardadas');pintar();}catch(x){toast(aviso(x),true);}};
}
function ficha(t){
  const c=cache[t],L=movs(c).reverse();
  abrirDlg(c.nombre,`<p class="gris">${verTel(t)}. Cliente desde ${new Date(c.alta).toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'})}</p><p class="anton" style="font-size:40px">${pts(saldo(c))}</p><div>${L.map(m=>`<div class="sum"><span>${m.k==='alta'?'Registro':'Compra de '+pesos(m.total)}${m.premio?'<br>Premio: '+esc(m.premio):''}<br><small class="gris">${new Date(m.ts).toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'})}</small></span><b>+${m.suma||0}${m.usa?' −'+m.usa:''}</b></div>`).join('')}</div><button class="btn" id="pV">Ver su link</button><button class="btn liso" id="pX">Borrar cliente</button>`);
  $('pV').onclick=()=>verLink(t).catch(x=>toast(aviso(x),true));
  $('pX').onclick=async()=>{if(Object.values(comandas).some(o=>o.lealtad&&o.lealtad.tel===t&&!o.cobro))return toast('Tiene una cuenta abierta. Quítalo de ahí primero',true);if(!confirm('Borrar a '+c.nombre+' con todo y puntos? No se puede recuperar.'))return;try{await App.json('/',{m:'PATCH',v:{['clientes/'+t]:null,...(c.codigo?{['saldos/'+c.codigo]:null}:{})}});delete cache[t];cerrarDlg();toast('Cliente borrado');pintar();}catch(x){toast(aviso(x),true);}};
}
// Clientes de ejemplo, solo en la prueba y solo si no hay ninguno
async function sembrar(){
  if(!PRUEBA||!App.fb||await App.json('/clientes'))return;const h=d=>Date.now()-d*DIA,m=(d,total,o)=>({ts:h(d),total,suma:suma(total),usa:0,...o});
  await App.json('/clientes',{m:'PATCH',v:{
    '0000000001':{nombre:'Ana (ejemplo)',alta:h(12),movs:{alta:{ts:h(12),suma:20},e1:m(12,383)}},
    '0000000002':{nombre:'Luis (ejemplo)',alta:h(70),movs:{alta:{ts:h(70),suma:20},e1:m(70,640),e2:m(49,520),e3:m(20,780)}},
    '0000000003':{nombre:'Vero (ejemplo)',alta:h(260),movs:{alta:{ts:h(260),suma:20},e1:m(260,900)}}}});
}
const mas=App.vistas.mas.pintar;App.vistas.mas.pintar=()=>{mas();$('v-mas').querySelector('.enlaces').insertAdjacentHTML('afterbegin','<a href="#puntos">Puntos</a>');};
App.vistas.puntos={pintar};
return{verLink,dibujo,bloque,cliente,quitar,elegir,sinPremio,alCobrar,alCancelar,ticket,suma,pts,saldo};
})();
