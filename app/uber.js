// Tickets de Uber: en la compu de la caja se imprime el pedido como PDF en una carpeta y de ahí se lee,
// sale en la térmica y se registra. Nada de esto entra a la página de Uber.
const TicketUber=(()=>{
const llano=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
// "$1,194.00", "MXN 85.00" y "264,00 MXN": el último separador con dos cifras es el decimal
const dinero=s=>{const t=String(s||'').replace(/[^\d.,-]/g,''),m=t.match(/^(-?)([\d.,]*?)(?:[.,](\d{2}))?$/);if(!m||!/\d/.test(t))return null;return Number(m[1]+(m[2].replace(/[.,]/g,'')||'0')+'.'+(m[3]||'0'));};
const PESOS=/^-?\s*(?:MXN|\$)?\s*-?\$?\s*[\d.,]*\d\s*(?:MXN)?$/i;
const MES={ene:0,jan:0,feb:1,mar:2,abr:3,apr:3,may:4,jun:5,jul:6,ago:7,aug:7,sep:8,oct:9,nov:10,dic:11,dec:11};
function fecha(s,hoy){
  const t=llano(s).replace(/\./g,''),h=t.match(/(\d{1,2}):(\d{2})\s*([ap])?/),d=t.match(/([a-z]{3})[a-z]*\s+(\d{1,2})\b/)||t.match(/(\d{1,2})\s+(?:de\s+)?([a-z]{3})/);
  if(!h||!d)return null;const m=/\d/.test(d[1])?[d[2],d[1]]:[d[1],d[2]];if(MES[m[0]]===undefined)return null;
  let H=+h[1]%(h[3]?12:24);if(h[3]==='p')H+=12;
  const f=new Date(hoy.getFullYear(),MES[m[0]],+m[1],H,+h[2]);if(f-hoy>864e5*2)f.setFullYear(f.getFullYear()-1);return f;
}
// Renglones del PDF: [{x: sangría en puntos, t: texto, d: lo que va a la derecha}]
async function renglones(datos){
  if(!window.pdfjsLib){await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';s.onload=ok;s.onerror=()=>{s.remove();no(new TypeError('fetch: no cargó el lector de PDF'));};document.head.append(s);});
    pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';}
  const pdf=await pdfjsLib.getDocument({data:datos,isEvalSupported:false}).promise,R=[];
  try{for(let n=1;n<=Math.min(pdf.numPages,6);n++){
    const p=(await (await pdf.getPage(n)).getTextContent()).items.filter(i=>i.str.trim()).map(i=>({x:i.transform[4],y:i.transform[5],w:i.width,s:i.str})).sort((a,b)=>b.y-a.y),F=[];
    for(const i of p){const f=F[F.length-1];if(f&&Math.abs(f.y-i.y)<4)f.L.push(i);else F.push({y:i.y,L:[i]});}
    for(const f of F){f.L.sort((a,b)=>a.x-b.x);let t='',fin=null;for(const i of f.L){if(fin!==null)t+=i.x-fin>25?'\t':i.x-fin>1?' ':'';t+=i.s;fin=i.x+i.w;}
      const[a,...b]=t.split('\t').map(s=>s.replace(/\s+/g,' ').trim());R.push({x:f.L[0].x,t:a,d:b.join(' ')});}
  }}finally{pdf.destroy();}
  return R;
}
function leer(R,hoy=new Date()){
  R=R.filter(r=>!/https?:\/\/|merchant order workflow/i.test(r.t+r.d));
  const T={codigo:'',cliente:'',recoge:false,cubiertos:'',items:[],notas:[],ajustes:[],subtotal:null,pagado:null,cuando:null},x0=Math.min(...R.map(r=>r.x));
  T.esUber=R.some(r=>/^(importe pagado|art[ií]culos desechables|gracias por hacer un pedido)/i.test(r.t));
  let it=null,fin=false,cab=true;
  for(const r of R){
    const t=r.t,n=llano(t),sang=r.x-x0;let m;
    if(/^subtotal\b/.test(n)){T.subtotal=dinero(r.d);fin=true;continue;}
    if(/^importe pagado|^total\b/.test(n)){T.pagado=dinero(r.d);fin=true;continue;}
    if(/^fecha de la transaccion/.test(n)){T.cuando=fecha(t.replace(/^.*?transacci[oó]n/i,''),hoy);continue;}
    if(/^previsto|^gracias por hacer/.test(n))continue;
    if(fin){if(r.d&&dinero(r.d))T.ajustes.push(t+' '+r.d);continue;}
    if((m=t.match(/^(\d+)\s+x\s+(.+)$/i))&&sang<8){cab=false;it={qty:+m[1],nombre:m[2],total:dinero(r.d),mods:[],notas:[]};T.items.push(it);continue;}
    if(cab){
      if(!r.d&&/^(entrega( a domicilio)?|delivery)$/.test(n))continue;
      if(/^(recoger|recogida|retiro|para llevar|pickup)\b/.test(n)){T.recoge=true;continue;}
      if(/^(recoger|recogida|retiro|para llevar|pickup)\b/.test(llano(r.d)))T.recoge=true; // puede venir a la derecha del código
      if(!T.codigo&&/^#?[0-9A-F]{4,6}$/i.test(t)){T.codigo=t.replace('#','').toUpperCase();continue;}
      if(/^articulos desechables/.test(n)){T.cubiertos=t.split(':').slice(1).join(':').trim();continue;}
      if(T.codigo&&!T.cliente){T.cliente=t;continue;}
      if(!/^uber eats$/.test(n))T.notas.push([t,r.d].filter(Boolean).join(' '));continue;
    }
    if((m=t.match(/^(\d+)\s*x\s+(.+)$/i))&&sang>=8){it.mods.push({qty:+m[1],nombre:m[2],precio:PESOS.test(r.d)?dinero(r.d)||0:0});continue;}
    if(sang<8&&!it.mods.length&&!it.notas.length&&!it.grupo){it.nombre+=' '+t;if(it.total===null&&r.d)it.total=dinero(r.d);continue;} // nombre en dos renglones
    if(sang>=8&&t===t.toUpperCase()){it.grupo=t;continue;} // "ELIGE TU TORTILLA FAVORITA"
    it.notas.push([t,r.d].filter(Boolean).join(' '));
  }
  return T;
}
// Del nombre en Uber al producto de Menú, canal Uber. Se busca por lo que dice el nombre, no por el texto exacto.
function producto(nombre,mods,L){
  const n=llano(nombre),tiene=(...p)=>L.find(x=>p.every(q=>typeof q==='string'?x.k.includes(q):q.test(x.k)));
  const c=n.match(/\bcombo (?:de )?(ramen|taquero|quesabirrias?|completo|para dos|molletes)/);if(c)return tiene('combo '+c[1].replace(/a$/,'as'))||null;
  if(/\bcombo\b|\bkit\b/.test(n))return L.find(x=>x.k===n)||null;
  const exacto=L.find(x=>x.k===n);if(exacto)return exacto;
  const num=+(n.match(/\b([135])\b(?!\s*(?:0|litro|lt|l\b|ml|g))/)||[])[1]||0,talla=num===5?'5':num===3?'3':'individual';
  const mas=n+' '+mods.map(m=>llano(m.nombre)).join(' ');
  if(/quesabirria/.test(n)){const to=/harina/.test(mas)?'harina':/maiz/.test(mas)?'maiz':'';return to?tiene('quesabirria',to,talla)||null:null;}
  if(/\btacos?\b/.test(n))return /dorado/.test(n)?tiene('taco','dorado',talla)||null:tiene('taco','suave',talla)||null;
  if(/molletes/.test(n))return tiene('molletes sencillos')||null;
  if(/galletas/.test(n))return tiene('galletas')||null;
  if(/ramen|birriamen/.test(n))return /con huevo/.test(n)?tiene('ramen','huevo')||null:L.find(x=>x.k==='ramen de birria')||null;
  if(/^(plato|orden) de birria/.test(n))return tiene('plato de birria')||null;
  if(/consome/.test(n)){const z=/500|medio|1\/2/.test(n)?'500ml':/300/.test(n)?'300ml':/\b1 ?(l|lt|litro)\b/.test(n)?'1 litro':'';return z?tiene('consome',z)||null:null;}
  if(/extra|adicional|^birria/.test(n)){if(/huevo/.test(n))return tiene('extra huevo')||null;if(/tortilla/.test(n))return tiene('extra tortillas')||null;if(/birria/.test(n))return tiene('extra birria')||null;}
  if(/^huevo/.test(n))return tiene('extra huevo')||null;
  if(/coca/.test(n))return /sin azucar|s\/a|zero|light/.test(n)?tiene('coca-cola s/a')||tiene('coca-cola zero')||null:L.find(x=>/^coca-cola( regular)?$/.test(x.k))||null;
  if(/mundet|sidral/.test(n))return tiene('mundet')||null;
  if(/topo/.test(n))return tiene('topo chico')||null;
  if(/valle/.test(n))return tiene('del valle')||null;
  if(/^cafe/.test(n))return tiene('cafe')||null;
  return null;
}
const menuUber=()=>RM.menu.uber.flatMap(c=>c.items.map(i=>({pid:i.id,n:i.n,pub:i.pub,k:llano(i.n)})));
// Arma los renglones de la comanda con lo que cobró Uber en el ticket, ya con el descuento de Uber de Ajustes
function armar(T,L=menuUber(),com=RM.config.comision){
  const r2=RM.r2,neto=x=>r2(x*(1-com/100)),mal=[],I=[];
  if(!T.codigo)mal.push('no se leyó el código');
  const base=r2(T.items.reduce((s,i)=>s+(i.total||0),0)),conMods=r2(T.items.reduce((s,i)=>s+(i.total||0)+i.mods.reduce((a,m)=>a+m.precio*i.qty,0),0)),conMods1=r2(T.items.reduce((s,i)=>s+(i.total||0)+i.mods.reduce((a,m)=>a+m.precio,0),0));
  // Los extras con precio pueden venir incluidos en el platillo o aparte: manda lo que cuadre con el subtotal
  const sub=T.subtotal??T.pagado,modo=sub===null||base===sub?'dentro':conMods===sub?'porpieza':conMods1===sub?'total':'';
  if(!modo)mal.push('los platillos suman $'+base+' y el ticket dice $'+sub);
  for(const i of T.items){
    const p=producto(i.nombre,i.mods,L),frac=m=>modo==='total'?m.precio:m.precio*i.qty,aparte=[];
    let total=(i.total||0)+(modo==='dentro'||!modo?0:i.mods.reduce((s,m)=>s+frac(m),0));
    for(const m of i.mods){
      const q=m.precio>0&&producto(m.nombre,[...i.mods.filter(x=>/tortilla/i.test(x.nombre)&&x!==m),m],L);
      // Un extra pagado se registra como producto aparte. Si solo es un ajuste (Coca regular por $5 más) se queda en el platillo.
      if(q&&m.precio/m.qty>=q.pub*.6&&frac(m)<total){const qty=m.qty*(modo==='total'?1:i.qty),t=r2(frac(m));total=r2(total-t);aparte.push({pid:q.pid,nombre:q.n,qty,precio:neto(t/qty),pub:t,com:'Con '+i.nombre.split(':')[0]});m.ap=1;}
    }
    const deta=i.mods.filter(m=>!m.ap).map(m=>(m.qty>1?m.qty+' ':'')+m.nombre+(m.precio?' (+$'+m.precio+')':'')).concat(i.notas).join(', ');
    if(!p)mal.push('no está en Menú: '+i.nombre);
    I.push({pid:p?p.pid:'',nombre:p?p.n:i.nombre,qty:i.qty,precio:neto(total/i.qty),pub:r2(total),com:deta},...aparte);
  }
  if(T.ajustes.length)mal.push('trae descuento o cargo: '+T.ajustes.join(', '));
  if(!T.items.length)mal.push('no se leyeron los platillos');
  return{I,mal,sub};
}
const clave=T=>{const d=T.cuando||new Date(),z=n=>String(n).padStart(2,'0');return'ue'+d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+'-'+(T.codigo||'X'+Date.now());};
function comanda(T,A){
  const d=T.cuando||new Date(),promos=RM.vigentes('uber'),L=A.I.map(({pub,...x})=>({...x})),total=RM.aplicar(L,promos),cl=limpio(T.cliente)||'Cliente UE';
  const c={mesa:'Uber Eats',mesero:'UberEats',cliente:cl,codigoUE:T.codigo||'Sin código',canal:'ubereats',hora:d.toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'}),fecha:d.toLocaleDateString('es-MX',{day:'2-digit',month:'2-digit',year:'numeric'}),timestamp:+d,total,nota:limpio(T.notas.join(', ')),promos,personas:[{nombre:cl,items:L.map(i=>({...i,nombre:limpio(i.nombre),com:limpio(i.com),comentario:limpio(i.comentario)}))}],estado:'entregado',ticketUber:A.sub??0};
  c.papel=papel(T,A,c);
  if(A.mal.length)c.revisar=limpio(A.mal.join('. '));
  return c;
}
// El papel lleva los nombres y precios del ticket de Uber, no lo que depositan
const papel=(T,A,c)=>({total:T.pagado??A.sub??0,nota:c.nota,desechables:limpio(T.cubiertos),recoge:T.recoge,items:T.items.map(i=>({qty:i.qty+' x',nombre:i.nombre,subtotal:i.total||0,comentario:i.mods.map(m=>(m.qty>1?m.qty+' ':'')+m.nombre+(m.precio?' (+$'+m.precio+')':'')).concat(i.notas).join(', ')}))});
const dePapel=c=>TK.uber(c);
// Registra una sola vez por código y día, aunque se reimprima o ya lo hayan capturado a mano
const reg=()=>{try{return JSON.parse(S.get('uber_ya')||'[]');}catch(e){return[];}};
const apunta=k=>S.set('uber_ya',JSON.stringify([...reg(),k].slice(-400)));
const llave=(f,co)=>'ue'+orden8(f)+'-'+String(co).toUpperCase(),orden8=f=>String(f).split('/').reverse().join(''),visto=(f,co)=>reg().includes(llave(f,co)),olvida=(k,c)=>S.set('uber_ya',JSON.stringify([...reg()].filter(x=>x!==k&&x!==llave(c.fecha,c.codigoUE))));
const capturado=c=>apunta(llave(c.fecha,c.codigoUE)); // los capturados a mano tampoco se repiten
async function registrar(T){
  const A=armar(T),k=clave(T),c=comanda(T,A);
  if(!T.items.length)throw new Error('No se leyeron los platillos');
  // Un ticket de días pasados entra con su propia fecha y queda por revisar, por si ese día ya lo habían capturado a mano
  const otro=!esHoy(c),dias=(Date.now()-c.timestamp)/864e5;
  if(otro){if(dias>7||dias<-1)return{c,A,viejo:true};c.revisar=[c.revisar,'es del '+diaDe(c.fecha,true)+', confirma que no esté ya en el corte de ese día'].filter(Boolean).join('. ');}
  if(T.codigo){const d=await App.json('/comandas')||{};if(reg().includes(k)||d[k]||Object.values(d).some(x=>x.canal==='ubereats'&&String(x.codigoUE).toUpperCase()===T.codigo&&x.fecha===c.fecha))return{c,A,ya:true};}
  await App.json('/comandas/'+k,{m:'PUT',v:c});apunta(k);return{c,A,otro};
}
const avisar=r=>r.viejo?(mal='El pedido '+r.c.codigoUE+' es del '+diaDe(r.c.fecha,true)+' y no se registró por ser muy viejo',App.vista==='caja'&&Caja.pintar()):r.otro&&!r.ya?toast('El pedido '+r.c.codigoUE+' se registró en el '+diaDe(r.c.fecha,true)+'. Revísalo',true):r.ya?toast('El pedido '+r.c.codigoUE+' ya estaba registrado'):toast('Uber '+r.c.codigoUE+' registrado'+(r.c.revisar?'. Hay algo por revisar':''),!!r.c.revisar);
async function archivo(f){const T=leer(await renglones(new Uint8Array(await f.arrayBuffer())));if(!T.esUber)throw new Error('Ese PDF no es un ticket de Uber');if(App.esCaja)await sacar(comanda(T,armar(T)));const r=await registrar(T);avisar(r);await Caja.poll();return r;}

// ── La carpeta que vigila la compu de la caja ──
let dir=null,estado='',mal='',ocup=false,quejas=0,mira=null,vistos={};
try{vistos=JSON.parse(S.get('uber_pdf')||'{}');}catch(e){}
const marca=(k,v)=>{vistos[k]=v;const K=Object.keys(vistos);if(K.length>400)K.slice(0,K.length-400).forEach(x=>delete vistos[x]);S.set('uber_pdf',JSON.stringify(vistos));};
const db=(modo,fn)=>new Promise((ok,no)=>{const r=indexedDB.open('rolys_uber',1);r.onupgradeneeded=()=>r.result.createObjectStore('c');r.onerror=()=>no(r.error);r.onsuccess=()=>{const t=r.result.transaction('c',modo),q=fn(t.objectStore('c'));t.oncomplete=()=>{r.result.close();ok(q.result);};t.onerror=()=>no(t.error);};});
// Si el papel no sale, el pedido se queda en pantalla con un botón para imprimirlo
let sinPapel=[];
async function sacar(c){if(await Caja.imprimir(dePapel(c),true))return;sinPapel.push(c);if(App.vista==='caja')Caja.pintar();}
const pone=e=>{if(estado===e)return;estado=e;if(App.vista==='caja'&&App.fb)Caja.pintar();};
async function pdfs(){const L=[];for await(const h of dir.values())if(h.kind==='file'&&/\.pdf$/i.test(h.name)){const f=await h.getFile();L.push([f.name+'|'+f.lastModified+'|'+f.size,f]);}return L.sort((a,b)=>a[1].lastModified-b[1].lastModified);}
async function revisar(){
  if(!dir||ocup||!App.fb||!App.esCaja||estado!=='bien')return;ocup=true;
  try{
    for(const[k,f]of await pdfs()){
      if(vistos[k]==='listo')continue;
      let T;const b=new Uint8Array(await f.arrayBuffer());
      if(!new TextDecoder('latin1').decode(b.slice(-1024)).includes('%%EOF')){if(Date.now()-f.lastModified<15000)continue;} // todavía se está guardando
      try{T=leer(await renglones(b));}catch(e){if(/fetch|network|Load/i.test(e.message))throw e;T=null;}
      if(!T||!T.esUber||!T.items.length){marca(k,'listo');mal='No se pudo leer "'+f.name+'". Imprímelo normal y regístralo a mano';Caja.pintar();continue;}
      if(vistos[k]!=='impreso'){marca(k,'impreso');await sacar(comanda(T,armar(T)));}
      const r=await registrar(T);marca(k,'listo');avisar(r);await Caja.poll(); // sin internet se queda en "impreso" y se vuelve a intentar
    }
  }catch(e){if(e.name==='NotAllowedError')pone('permiso');else if(e.name==='NotFoundError')pone('perdida');else if(Date.now()-quejas>3e4){quejas=Date.now();toast('Hay un ticket de Uber sin registrar. Se vuelve a intentar solo',true);}}
  finally{ocup=false;}
}
// Chrome frena los relojes de una página tapada por otra ventana. El de un worker no, y Uber suele quedar encima.
const pulso=()=>{revisar();if(document.hidden)Caja.poll();};
function vigilar(){
  revisar();if(mira)return;
  try{mira=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),2000)'],{type:'text/javascript'})));mira.onmessage=pulso;}catch(e){mira=setInterval(pulso,2000);}
}
async function conectar(){ // necesita un clic
  if(!window.showDirectoryPicker)throw new Error('Esto solo funciona en Chrome o Edge de computadora');
  if(dir&&estado==='permiso'){if(await dir.requestPermission({mode:'read'})==='granted'){pone('bien');vigilar();}return;}
  let d;try{d=await showDirectoryPicker({id:'uber',mode:'read'});}catch(e){if(e.name==='AbortError')return;throw e;}
  dir=d;for(const[k]of await pdfs())if(!vistos[k])marca(k,'listo'); // lo que ya estaba ahí no se registra ni se imprime
  await db('readwrite',s=>s.put(d,'carpeta'));mal='';estado='';pone('bien');vigilar();toast('Listo. Los tickets que guardes en "'+d.name+'" se registran solos');
}
async function arrancar(){
  if(!App.esCaja||!window.indexedDB)return;
  try{dir=await db('readonly',s=>s.get('carpeta'))||null;if(!dir)return;if(await dir.queryPermission({mode:'read'})==='granted'){pone('bien');vigilar();}else pone('permiso');}catch(e){}
}
function banner(){
  if(!App.esCaja)return'';const f=(t,a,b)=>`<div class="aviso" role="status"><span>${esc(t)}</span><button class="btn" data-a="${a}">${b}</button></div>`;
  return(sinPapel.length?f('No salió el papel de Uber '+sinPapel.map(c=>c.codigoUE).join(', ')+'. '+(S.get('impresora')?'Revisa que la impresora y su programa estén prendidos':'Falta la dirección de la impresora en Ajustes'),'ubPapel','Imprimir'):'')+(mal?f(mal,'ubVisto','Entendido'):'')+(estado==='permiso'?f('Los tickets de Uber no se están leyendo','ubCon','Volver a leer'):estado==='perdida'?f('No se encuentra la carpeta de los tickets de Uber','ubCon','Elegir carpeta'):'');
}
async function reimprimir(){const L=sinPapel;sinPapel=[];Caja.pintar();for(const c of L)if(!await Caja.imprimir(dePapel(c)))sinPapel.push(c);Caja.pintar();}
const accion=a=>{if(a==='ubPapel')reimprimir();else if(a==='ubVisto'){mal='';Caja.pintar();}else conectar().catch(e=>toast(e.message,true));};
return{capturado,visto,olvida,leer,renglones,armar,comanda,papel,dePapel,producto,fecha,dinero,archivo,revisar,conectar,arrancar,banner,accion,get estado(){return estado;},get carpeta(){return dir&&dir.name;}};
})();
TicketUber.arrancar();
