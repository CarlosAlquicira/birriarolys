// Panel: lee ventas y costos con la clave de Costos. Los gastos fijos se guardan en el mismo Sheet que usa Gastos.
(()=>{
const $=id=>document.getElementById(id),K=PX+'rolys_clave',Q=PX+'rolys_quien';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const limpio=s=>String(s).replace(/[<>"`\\|]/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
const lee=k=>{try{return localStorage.getItem(k)||'';}catch(e){return'';}};
const redondo=n=>(n<0?'-':'')+'$'+Math.abs(Math.round(n||0)).toLocaleString('es-MX'),pc=n=>Math.round(n*100)+'%';
const cifra=s=>{let t=String(s??'').replace(/[$\s]/g,'');if(/,\d{3}(\D|$)/.test(t))t=t.replace(/,/g,'');t=t.replace(',','.');return t!==''&&isFinite(t)&&+t>=0?+t:NaN;};
const numero=s=>{let t=String(s??'').replace(/[^\d,.\-]/g,'');if(t.includes(',')||/\.\d{3}$/.test(t))t=t.replace(/\./g,'');return Number(t.replace(',','.'))||0;};
const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const nomMes=m=>MESES[+m.slice(5)-1]+' '+m.slice(0,4),mesCorto=m=>MESES[+m.slice(5)-1].slice(0,3);
const mueve=(m,n)=>{const t=+m.slice(0,4)*12+ +m.slice(5)-1+n;return Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0');};
const hoyMes=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
function toast(t,e){const x=$('toast');x.textContent=t;x.className=e?'err':'';x.hidden=false;($('dlg').open?$('dlg'):document.body).append(x);clearTimeout(x._t);x._t=setTimeout(()=>x.hidden=true,e?5000:3000);}

// ── Servidor ──
let clave='',ocupado=false,dentro=false;
const guardaClave=v=>{try{v?sessionStorage.setItem(K,v):sessionStorage.removeItem(K);}catch(e){}};
async function servidor(o){
  let d;
  try{const r=await fetch(RM.SHEETS_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({clave,quien:lee(Q),...o})});d=await r.json();}
  catch(e){throw new Error('No hubo respuesta de Sheets. Revisa el internet e intenta otra vez.');}
  if(!d.ok){const e=new Error(d.error||'No se pudo');e.viejo=d.viejo;throw e;}
  return d;
}

// ── Cálculos y gráficas ──
let dash=null,dibujos=[],hechos=new Set(),V=[];
function motor(d){
  const iso=f=>f.slice(6)+'-'+f.slice(3,5)+'-'+f.slice(0,2),v=x=>({values:x}),fechaOk=r=>/^\d\d\/\d\d\/\d{4}$/.test(r[0]);
  const A={ventas:v(d.ventas),productos:v(d.productos),costoinsumos:v(d.Insumos),costopreps:v(d.Preparaciones),costosalidas:v(d.Salidas),costoplatillos:v(d.Platillos),costorenglones:v(d.Renglones),costoconfig:v(d.config)};
  const F={historial:d.historial.filter(fechaOk).map(r=>({fecha:iso(r[0]),local:numero(r[1]),apps:numero(r[2]),ordenes:numero(r[3])})),
    menuactual:d.menu.map(r=>({producto:r[2],canal:r[0]==='Local'?'Mesa':r[0],grupo:r[1]}))};
  const L={},C={},R={};dibujos=[];hechos=new Set();
  const data=i=>{
    if(R[i])return R[i];
    try{
      if(F[i])return R[i]={status:'ok',data:F[i]};
      if(L[i])return R[i]={status:'ok',data:L[i].fn({answer:A[i]})};
      return R[i]={status:'ok',data:C[i].fn(...C[i].inputs.map(x=>{const g=data(x);if(g.status!=='ok')throw new Error(x);return g.data;}))};
    }catch(e){console.error(i,e);return R[i]={status:'error'};}
  };
  dash={loader:(i,o)=>{L[i]=o;},calc:(i,o)=>{C[i]=o;},data,draw:(n,f)=>dibujos.push([n,f])};
  PanelDatos(dash);V=data('ventas').data||[];
}
// Solo se dibuja lo que está a la vista, para medir bien las gráficas
function dibuja(){dibujos.forEach(([n,f],i)=>document.querySelectorAll('[data-draw="'+n+'"]').forEach(e=>{const k=i+n;if(hechos.has(k)||!e.offsetParent)return;hechos.add(k);try{f(e);}catch(x){console.error(n,x);}}));}

// ── Gastos: mismos renglones que la página de Gastos ──
// fijo: nombre|periodo|desde|hasta|quién|tipo|costo total|meses. Los tres últimos son de este panel.
const PERI={mes:['al mes',1],bimestre:['al bimestre',.5],quincena:['a la quincena',2],semana:['a la semana',52/12],anio:['al año',1/12],meta:['al mes, aún no se paga',0]};
const TIPOS={sueldo:'Sueldos',renta:'Renta',servicio:'Servicios y otros pagos',equipo:'Equipo y reparaciones',propina:'Propinas que pone la casa',otro:'Otros'};
const COMIDA=['Carne','Tortillas','Queso','Verdura y chiles','Abarrotes','Bebidas','Empaque'];
let PRE=[],base=[],pend=[],cfg={tarjeta:3.5},mes='',sim={l:0,u:0,c:0},guardando=false;
const tipoDe=n=>/renta/i.test(n)?'renta':/persona|sueldo|cociner|meser|ayudante/i.test(n)?'sueldo':/propina/i.test(n)?'propina':/repara|equipo|refri|estufa|picadora/i.test(n)?'equipo':/luz|agua|gas|internet|filtro|chatgpt|tel[eé]fono|gasolina/i.test(n)?'servicio':'otro';
const fijo=r=>{const[n,p,d,h,,t,c,k]=String(r[2]).split('|');return{id:r[0],m:+r[3]||0,n,per:PERI[p]?p:'mes',desde:d||'',hasta:h||'',tipo:TIPOS[t]?t:tipoDe(n),costo:+c||0,meses:+k||0};};
const aFila=f=>[f.id,'fijo',[limpio(f.n),f.per,f.desde,f.hasta,limpio(lee(Q)),f.tipo,f.costo||'',f.meses||''].join('|'),f.m];
const compra=r=>{const[f,c,q]=String(r[2]).split('|');return{m:+r[3]||0,fecha:f,cat:c,que:q};};
const venta=r=>{const[m,l,u,b,c,ok]=String(r[2]).split('|');return{mes:m,local:+l||0,uber:+u||0,bruto:+b||0,receta:+c||0,ok:ok==='1'};};
const aplicar=(L,ops)=>{for(const o of ops){L=L.filter(r=>r[0]!==o.id);if(o.r)L=[...L,o.r];}return L;};
const de=(L,t,f)=>L.filter(r=>r[1]===t).map(f);
const nid=()=>'G-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const alMes=f=>f.m*PERI[f.per][1],activo=(f,m)=>(!f.desde||f.desde<=m)&&(!f.hasta||f.hasta>=m);

// Resultado de un mes. El mes en curso se proyecta al cierre con el pace.
function cuentas(m,L=aplicar(base,pend),s={l:0,u:0,c:0}){
  const x=V.filter(r=>r.fecha.startsWith(m)),S=(l,k='total')=>l.reduce((a,r)=>a+r[k],0),loc=x.filter(r=>r.canal!=='Uber Eats'),ub=x.filter(r=>r.canal==='Uber Eats');
  const av=(dash.data('avance').data||[]).find(a=>a.id==='mes'),parcial=av&&av.hasta.startsWith(m)&&av.cierre>av.venta+1,k=parcial?av.cierre/av.venta:1;
  const tasa=(cfg.tarjeta||0)*1.16/100,tar=r=>{const m=r.metodo.toLowerCase(),x=/^mixto.*tarjeta ([\d.]+)/.exec(m);return m==='tarjeta'?1:x?Math.min(1,x[1]/(r.total+r.propina||1)):0;},T=loc.filter(tar).map(r=>({total:r.total*tar(r),propina:r.propina*tar(r)})),con=loc.filter(r=>/tarjeta|efectivo/i.test(r.metodo));
  const local=S(loc)*k*(1+s.l),uber=S(ub)*k*(1+s.u),parte=S(con)?S(T)/S(con):0,prop=S(loc,'propina')*k,propT=S(T,'propina')*k;
  const Ve=de(L,'venta',venta),v=Ve.find(a=>a.mes===m),cerr=Ve.filter(a=>a.receta&&a.uber&&a.mes<(av?av.hasta.slice(0,7):'9')).sort((a,b)=>a.mes<b.mes?1:-1).slice(0,3),su=(l,q)=>l.reduce((a,b)=>a+b[q],0);
  const app=cerr.length?su(cerr,'bruto')/su(cerr,'uber'):2,rec=cerr.length?su(cerr,'receta')/(su(cerr,'local')+su(cerr,'bruto')):.36;
  const G=de(L,'gasto',compra).filter(g=>g.fecha.startsWith(m)),comprada=G.filter(g=>COMIDA.includes(g.cat)).reduce((a,g)=>a+g.m,0),otros=G.filter(g=>!COMIDA.includes(g.cat)).reduce((a,g)=>a+g.m,0);
  const real=!!(v&&v.ok&&comprada),receta=v&&v.receta&&cerr.includes(v)?v.receta*(v.local+v.bruto?(local+uber*v.bruto/v.uber)/(v.local+v.bruto):1):(local+uber*app)*rec;
  const comida=(real?comprada*(1+(s.l+s.u)/2):receta)*(1+s.c),terminal=(local*parte+propT)*tasa;
  const F=de(L,'fijo',fijo).filter(f=>activo(f,m)),fijos=F.reduce((a,f)=>a+alMes(f),0),meta=F.filter(f=>f.per==='meta').reduce((a,f)=>a+f.m,0);
  const entra=local+uber,queda=entra-comida-terminal,gasto=fijos+otros,n=x.length*k,dias=new Set(x.map(r=>r.fecha)).size,mar=entra?queda/entra:0;
  const ped=q=>entra&&mar>0&&dias?q/mar/entra*(x.length/dias):null;
  return{m,parcial,hasta:av&&av.hasta,local,uber,entra,comida,real,comprada,terminal,F,fijos,meta,otros,queda,gasto,res:queda-gasto,receta,parte,app,mar,n,pedDia:dias?x.length/dias:0,prop,propT,propCom:propT*tasa,tasa,para0:mar>0?gasto/mar:null,paraS:mar>0?(gasto+meta)/mar:null,ped0:ped(gasto),pedS:ped(gasto+meta)};
}
const meses=()=>[...new Set(V.map(r=>r.fecha.slice(0,7)))].sort();

// ── Resumen ──
function resumen(){
  const r=dash.data('resumen').data?.[0],a=(dash.data('avance').data||[]).find(x=>x.id==='mes'),c=cuentas(meses().pop()),sig=n=>(n>0?'+':'')+n.toFixed(1)+'%';
  if(!r||!a){$('tarjetas').innerHTML='<div><h2>Sin ventas todavía</h2></div>';return;}
  const av=c.para0?c.entra/c.para0:0,nm=MESES[+c.m.slice(5)-1];
  $('tarjetas').innerHTML=`<div><h2>Ventas de 4 semanas</h2><p class="anton">${redondo(r.ventas)}</p><p><b>${sig(r.cambioPct||0)}</b> contra las 4 previas</p></div>
  <a class="rk" href="#ventas"><h2>${nm[0].toUpperCase()+nm.slice(1)} ${c.parcial?'cerraría en':'cerró en'}</h2><p class="anton">${redondo(a.cierre)}</p><p><b class="${a.cierrePct<0?'baja':'sube'}">${sig(a.cierrePct||0)}</b> contra el mes pasado</p></a>
  <a class="rk" href="#dinero"><h2>${c.res<0?'Faltaría para no perder':'Quedaría en el mes'}</h2><p class="anton ${c.res<0?'baja':'sube'}">${redondo(Math.abs(c.res))}</p><p>Antes del sueldo de Chucho</p></a>
  <a class="rk" href="#dinero"><h2>Punto de equilibrio</h2><p class="anton">${pc(av)}</p><div class="avan"><i style="width:${Math.min(100,av*100)}%"></i></div><p>${c.ped0?`${Math.round(c.pedDia)} pedidos al día de ${Math.ceil(c.ped0)}`:'Sin dato'}</p></a>`;
  const R=document.querySelector('#v-resumen .rl-rec');R.querySelectorAll('.deP').forEach(x=>x.remove());oportunidades().filter(o=>o.v>=500).slice(0,2).reverse().forEach(o=>{const t=document.createElement('template');t.innerHTML=tarjO(o);const a=t.content.firstChild;a.className='deP';a.insertAdjacentHTML('beforeend','<a href="#precios" style="color:inherit">Ver precios</a>');R.prepend(a);});
  const A=[...R.querySelectorAll('article')],b=$('masRec');A.forEach((x,i)=>x.hidden=i>2);b.hidden=A.length<4;b.textContent='Ver las '+A.length;b.onclick=()=>{A.forEach(x=>x.hidden=false);b.hidden=true;};
}

// ── Dinero ──
const lin=(t,n,tot,o={})=>`<div class="lin ${o.t?'t':''}"><span>${t}${o.s?`<small>${o.s}</small>`:''}</span><b class="${o.t?(n<0?'baja':'sube'):''}">${o.menos?'-':''}${redondo(n)}</b><span>${tot?pc(n/tot):''}</span></div>`;
const detalle=f=>f.costo&&f.meses?`${redondo(f.costo)} en ${f.meses} meses, ${f.hasta<hoyMes()?'terminó':'termina'} en ${nomMes(f.hasta)}`:(f.per==='mes'||f.per==='meta'?'':redondo(f.m)+' '+PERI[f.per][0])+(f.hasta?`${f.per==='mes'?'H':', h'}asta ${nomMes(f.hasta)}`:'');
function dinero(){
  const M=meses();if(!M.length)return;if(!M.includes(mes))mes=M[M.length-1];
  const c=cuentas(mes),antes=pend.length?cuentas(mes,base):null,foco=document.activeElement?.id,nm=MESES[+mes.slice(5)-1],falta=c.res<0;
  const grupos=Object.entries(TIPOS).map(([k,t])=>[k,t,c.F.filter(f=>f.tipo===k).sort((a,b)=>alMes(b)-alMes(a))]).filter(g=>g[2].length);
  const T=M.map(m=>({m,...cuentas(m)})),mx=Math.max(1,...T.map(x=>x.res)),mn=Math.max(1,...T.map(x=>-x.res)),alto=mx+mn;
  const fila=f=>`<button class="gfi" data-fi="${esc(f.id)}"><span><b>${esc(f.n)}</b>${f.per==='meta'?'<span class="eti cobrar">Meta</span>':''}${pend.some(o=>o.id===f.id)?'<span class="eti nueva">Sin guardar</span>':''}${detalle(f)?`<small>${esc(detalle(f))}</small>`:''}</span><b>${redondo(f.per==='meta'?f.m:alMes(f))}</b></button>`;
  $('v-dinero').innerHTML=`<div class="chips" role="group" aria-label="Mes">${M.slice(-7).reverse().map(m=>`<button class="chip" data-mes="${m}" aria-pressed="${m===mes}">${mesCorto(m)[0].toUpperCase()+mesCorto(m).slice(1)}${m===M[M.length-1]&&c.parcial!==false&&cuentas(m).parcial?', proyección':''}</button>`).join('')}</div>
  <div class="vere"><div><p>${falta?(c.parcial?'Faltaría para no perder':'Faltó para no perder'):(c.parcial?'Quedaría':'Quedó')} en ${nm}</p><p class="anton ${falta?'m':'b'}">${redondo(Math.abs(c.res))}</p><p>${c.meta?(c.res>=c.meta?`Alcanza para el sueldo de Chucho, ${redondo(c.meta)}.`:`Para pagar también el sueldo de Chucho, ${redondo(c.meta)}, ${c.parcial?'faltarían':'faltaron'} ${redondo(c.meta-c.res)}.`):''}</p></div>
  <div class="par2">${[['Para no perder',c.para0,c.ped0],...(c.meta?[['Con el sueldo de Chucho',c.paraS,c.pedS]]:[])].map(([t,x,p])=>x?`<div><div class="fila"><span class="crece">${t}</span><b>${redondo(x)}</b></div><div class="avan"><i style="width:${Math.min(100,c.entra/x*100)}%"></i></div><p>${Math.ceil(p)} pedidos por día abierto. ${c.parcial?'Van':'Hubo'} ${Math.round(c.pedDia)}.</p></div>`:'').join('')}</div></div>
  ${c.parcial?`<p class="gris">Ventas hasta el ${+c.hasta.slice(8)} de ${nm}, proyectadas al cierre. Los gastos son del mes completo.</p>`:''}
  <div class="din"><div>
    <div class="tarj"><div class="pad" style="padding-bottom:10px"><div class="pt"><h2>Gastos del mes</h2><b style="font-size:20px">${redondo(c.fijos)}</b></div><p class="gris">Toca cualquiera para cambiarlo.</p></div>
    ${grupos.map(([k,t,l])=>`<div class="gru"><span>${t}</span><span>${redondo(l.reduce((a,f)=>a+alMes(f),0))}</span></div>${l.map(fila).join('')}`).join('')}
    <div class="pies"><p class="leg">Agregar</p><div class="chips tipo">${[['sueldo','Sueldo'],['equipo','Equipo a meses'],['servicio','Servicio'],['propina','Propinas'],['otro','Otro']].map(([k,t])=>`<button class="chip" data-nuevo="${k}">${t}</button>`).join('')}</div></div></div>
    <div class="tarj pad"><h2>Propinas</h2>${lin('Que dejaron los clientes',c.prop)}${lin('Con tarjeta',c.propT)}${lin('Lo que cobra la terminal por ellas',c.propCom)}<p class="gris" style="margin-top:10px">Son del equipo, así que no cuentan como venta ni como gasto. La comisión sí está en el resultado. Si la casa pone propina o bono extra, agrégalo arriba.</p></div>
  </div><div>
    <div class="tarj pad"><h2>De dónde sale</h2>${lin('Venta del local',c.local,c.entra)}${lin('Depósito de Uber',c.uber,c.entra)}${lin('Comida y empaque',c.comida,c.entra,{menos:1,s:c.real?'Lo que compraron':'Estimado con las recetas'})}${lin('Terminal',c.terminal,c.entra,{menos:1,s:(c.tasa*100).toFixed(2)+'% de lo pagado con tarjeta, propinas incluidas'})}${lin('Gastos del mes',c.fijos,c.entra,{menos:1})}${c.otros?lin('Otras compras capturadas',c.otros,c.entra,{menos:1}):''}${lin('Resultado',c.res,c.entra,{t:1})}${c.real?'':`<p class="gris" style="margin-top:8px">Para usar lo que de verdad gastan en comida, captura las compras del mes en <a href="./#gastos" style="color:inherit">Gastos</a> y marca que ya están todas.</p>`}</div>
    <div class="tarj pad sim"><h2>Probar un cambio</h2><p class="gris">Mueve las barras. Nada de esto se guarda.</p>${[['l','Venta del local'],['u','Venta de Uber'],['c','Costo de la comida']].map(([k,t])=>`<label>${t}<output id="o-${k}"></output><input type="range" id="s-${k}" min="-30" max="100" step="5" value="${sim[k]*100}"></label>`).join('')}<div class="alm" id="simR" role="status"></div></div>
    <div class="tarj pad"><h2>Resultado por mes</h2><p class="gris" style="margin-bottom:12px">Antes del sueldo de Chucho.</p><div class="mesb" style="--a:${Math.max(12,mx/alto*100)}fr;--b:${Math.max(12,mn/alto*100)}fr">${T.map(x=>`<button data-mes="${x.m}" aria-pressed="${x.m===mes}" aria-label="${nomMes(x.m)}, ${redondo(x.res)}"><span>${x.res>=0?`<i style="height:${x.res/mx*100}%;background:var(--verde)"></i>`:''}</span><span style="align-items:flex-start">${x.res<0?`<i style="height:${-x.res/mn*100}%;background:var(--marca)"></i>`:''}</span><em>${mesCorto(x.m)}</em></button>`).join('')}</div><p style="margin-top:8px;font-weight:600">${nomMes(mes)[0].toUpperCase()+nomMes(mes).slice(1)}: ${redondo(c.res)}</p></div>
  </div></div>
  ${antes?`<div class="guardar" id="guardaG"><p>Sin guardar. El resultado pasa de ${redondo(antes.res)} a ${redondo(c.res)}.</p><button class="btn" data-g="no" ${guardando?'disabled':''}>Descartar</button><button class="btn rojo" data-g="si" ${guardando?'disabled':''}>${guardando?'Guardando':'Guardar'}</button></div>`:''}`;
  simular();if(foco&&$(foco))$(foco).focus({preventScroll:true});
}
function simular(){
  const c=cuentas(mes),x=cuentas(mes,undefined,sim),sg=n=>(n>0?'+':'')+Math.round(n*100)+'%';['l','u','c'].forEach(k=>$('o-'+k).textContent=sg(sim[k]));
  $('simR').innerHTML=sim.l||sim.u||sim.c?`${x.res<0?'Faltarían':'Quedarían'} <span class="${x.res<0?'baja':'sube'}">${redondo(Math.abs(x.res))}</span><br><span style="font-weight:500;font-size:16px">${redondo(Math.abs(x.res-c.res))} ${x.res>=c.res?'mejor':'peor'} que hoy${c.meta?x.res>=c.meta?'. Alcanza para el sueldo de Chucho':'. Para el sueldo de Chucho faltarían '+redondo(c.meta-x.res):''}.</span>`:'<span style="font-weight:500">Sin cambios.</span>';
}
function abrirDlg(t,h){$('dlgT').textContent=t;$('dlgC').innerHTML=h;$('dlg').showModal();$('dlg').scrollTop=0;}
const cerrar=()=>$('dlg').open&&$('dlg').close();
function editar(id,tipo){
  const L=de(aplicar(base,pend),'fijo',fijo),f=L.find(x=>x.id===id)||{n:'',m:'',per:'mes',desde:'',hasta:'',tipo,costo:0,meses:0},nuevo=!id,eq=f.costo&&f.meses||nuevo&&tipo==='equipo',ej={sueldo:'Ej. Cocinero',equipo:'Ej. Refrigerador',servicio:'Ej. Teléfono',propina:'Ej. Bono de fin de semana',otro:'Ej. Publicidad'};
  const montoIni=eq?f.costo||'':f.m;
  abrirDlg(nuevo?{sueldo:'Agregar sueldo',equipo:'Agregar equipo',servicio:'Agregar servicio',propina:'Propina o bono que pone la casa',otro:'Agregar gasto'}[tipo]:'Cambiar gasto',`<form class="form" id="fG"><label>Qué es<input class="campo" id="gn" maxlength="60" value="${esc(f.n)}" placeholder="${ej[tipo]||''}" required></label>
  ${eq?`<div class="par"><label>Cuánto costó ($)<input class="campo" id="gm" inputmode="decimal" autocomplete="off" value="${montoIni}" required></label><label>En cuántos meses lo repartes<input class="campo" id="gk" type="number" inputmode="numeric" min="1" max="120" value="${f.meses||12}" required></label></div><label>Desde el mes<input class="campo" id="gd" type="month" value="${esc(f.desde||mes)}" required></label><p class="gris">Si ya lo capturaste como compra en Gastos, bórralo de ahí para no contarlo dos veces.</p>`
  :`<div class="par"><label>Cuánto ($)<input class="campo" id="gm" inputmode="decimal" autocomplete="off" value="${montoIni}" required></label><label>Cada cuándo<select class="campo" id="gp">${Object.entries(PERI).map(([k,x])=>`<option value="${k}" ${k===f.per?'selected':''}>${k==='meta'?'Al mes, es meta y aún no se paga':x[0][0].toUpperCase()+x[0].slice(1)}</option>`).join('')}</select></label></div>
  ${nuevo?`<div class="par"><label>Desde el mes<input class="campo" id="gd" type="month" value=""></label><label>Hasta el mes<input class="campo" id="gh" type="month"></label></div><p class="gris">Vacío quiere decir todos los meses.</p>`:`<label>El cambio aplica<select class="campo" id="ga"><option value="todos">En todos los meses, era un error</option><option value="desde" ${mes>meses()[0]?'selected':''}>Desde ${nomMes(mes)}. Antes queda igual</option></select></label><label>Termina en<input class="campo" id="gh" type="month" value="${esc(f.hasta)}"></label>`}`}
  ${nuevo?'':`<label>Grupo<select class="campo" id="gt">${Object.entries(TIPOS).map(([k,t])=>`<option value="${k}" ${k===f.tipo?'selected':''}>${t}</option>`).join('')}</select></label>`}
  <div class="alm" id="gr" role="status"></div><button class="btn rojo grande">${nuevo?'Agregar':'Aplicar'}</button>${nuevo?'':'<button type="button" class="btn liso" id="gb">Quitar este gasto</button>'}</form>`);
  const leer=()=>{const m=cifra($('gm').value);if(eq){const k=Math.round(+$('gk').value);return m>0&&k>=1&&k<=120?{m:Math.round(m/k*100)/100,costo:m,meses:k,per:'mes',desde:$('gd').value,hasta:$('gd').value?mueve($('gd').value,k-1):''}:null;}return m>=0?{m,per:$('gp').value,costo:0,meses:0}:null;};
  const ver=()=>{const x=leer();$('gr').textContent=x?(x.per==='meta'?'Meta de '+redondo(x.m)+' al mes. No se resta del resultado.':redondo(alMes(x))+' al mes'+(x.hasta?', hasta '+nomMes(x.hasta):'')):'Escribe cuánto es';};
  $('fG').oninput=ver;ver();
  $('fG').onsubmit=e=>{
    e.preventDefault();const x=leer(),n=limpio($('gn').value),mm=i=>$(i)&&/^\d{4}-\d{2}$/.test($(i).value)?$(i).value:'';
    if(!n||!x)return toast('Revisa el nombre y el monto',true);if(eq&&!mm('gd'))return toast('Falta el mes',true);
    const g={...f,...x,n,tipo:$('gt')?$('gt').value:tipo};if(!eq){g.hasta=mm('gh');if(nuevo)g.desde=mm('gd');}
    if(g.desde&&g.hasta&&g.hasta<g.desde)return toast('El mes final va antes que el inicial',true);
    if(nuevo){g.id=nid();poner([g]);}
    else if(!eq&&$('ga').value==='desde'&&(g.m!==f.m||g.per!==f.per)&&(!f.desde||f.desde<mes)){poner([{...f,hasta:mueve(mes,-1)},{...g,id:nid(),desde:mes}]);}
    else poner([g]);
    cerrar();
  };
  if(!nuevo)$('gb').onclick=()=>{
    if(!eq&&(!f.desde||f.desde<mes)&&!confirm('Se quita "'+f.n+'" de todos los meses. Si solo dejaron de pagarlo, cancela y pon en qué mes termina.'))return;
    pend=pend.filter(o=>o.id!==id);if(base.some(r=>r[0]===id))pend.push({id,que:f.n});cerrar();dinero();
  };
}
function poner(L){L.forEach(f=>{pend=pend.filter(o=>o.id!==f.id);pend.push({id:f.id,r:aFila(f)});});dinero();}
async function guardar(){
  if(guardando||!pend.length)return;guardando=true;dinero();
  try{
    let listo=false;
    for(let i=0;!listo&&i<5;i++){
      const ops=pend.slice(),d=await servidor({tipo:'costos',accion:'leer'}),t=d.tablas,nom=o=>String(o.r[2]).split('|')[0];
      t.Renglones=aplicar(t.Renglones,ops);
      try{await servidor({tipo:'costos',accion:'guardar',rev:d.rev,tablas:t,cfg:d.cfg,cambios:ops.map(o=>[(o.r?'Gasto fijo: '+nom(o):'Quitó '+o.que),'',o.r?'$'+o.r[3]:''])});tomar(d);pend=pend.filter(o=>!ops.includes(o));listo=true;}
      catch(e){if(!e.viejo)throw e;}
    }
    if(!listo)throw new Error('Alguien más está guardando. Intenta otra vez');
    toast('Gastos guardados');
  }catch(e){toast('No se guardó. '+e.message,true);}
  finally{guardando=false;dinero();resumen();}
}
function tomar(d){base=d.tablas.Renglones.filter(r=>['gasto','fijo','venta'].includes(r[1]));cfg=d.cfg;const n=v=>v===''||v==null?0:Number(v)||0;PRE=d.tablas.Platillos.map(p=>({id:p[0],n:String(p[1]).replace('Consome','Consomé'),local:n(p[2]),uber:n(p[3]),ml:String(p[6]),mu:String(p[7])}));}

// ── Precios: costo, lo que queda, volumen y competencia en un solo lugar ──
let PD=null,canal='uber',nuevos={uber:{},local:{}};
const med=l=>{const a=[...l].sort((x,y)=>x-y),n=a.length>>1;return a.length?a.length%2?a[n]:(a[n-1]+a[n])/2:null;};
const ESTADO={subir:['Subir','sub'],probar:['A prueba','pro'],no:['No subir','baj'],costo:['Revisar costo','baj'],ok:['Mantener','ok']};
// Hasta 40% de lo que entra en comida es buen margen, hasta 50% es justo, más de eso es bajo
const nivel=x=>x>.5?['Margen bajo',2]:x>.4?['Margen justo',1]:['Buen margen',0];
function precios(can){
  const G=n=>dash.data(n).data||[],ins=G('costoinsumos'),R=G('costorenglones'),P=G('costoplatillos'),pr=G('productos'),conf=Object.fromEntries(G('costoconfig').map(c=>[c.dato,c.valor])),U={},deQ=(id,t)=>R.filter(x=>x.de===id&&x.tipo===t&&x.ref);
  if(!P.length)return[];
  ins.forEach(i=>U[i.id]=i.cantidad?i.costo/i.cantidad:0);
  G('costopreps').forEach(p=>{const t=deQ(p.id,'ing').reduce((a,x)=>a+(U[x.ref]||0)*x.cantidad,0)*(1+p.merma/100);G('costosalidas').filter(x=>x.prep===p.id).forEach(x=>U[x.id]=t*x.pct/100/x.rinde);});
  // carne: lo que cuesta la carne que la receta pone dentro del consomé
  const consome=id=>/consom/i.test((P.find(p=>p.id===id)||{}).nombre||'');
  const parte=(id,cam={})=>{let a=0,e=0,c=0;deQ(id,'ing').forEach(x=>{if(P.some(p=>p.id===x.ref)){const y=parte(x.ref,cam);a+=y.a*x.cantidad;e+=y.e*x.cantidad;c+=y.c*x.cantidad;return;}const z=cam[x.ref],v=(z?U[z[0]]*z[1]:U[x.ref]||0)*x.cantidad;a+=v;if(x.ref==='CARNE'&&consome(id))c+=v;});deQ(id,'emp').forEach(x=>e+=(U[x.ref]||0)*x.cantidad);return{a,e,c};};
  const M=meses(),cr=M.map(m=>cuentas(m,base)).filter(c=>c.real&&!c.parcial).pop(),f=cr&&cr.receta?cr.comprada/cr.receta:1,ult=cuentas(M[M.length-1],base),mer=1+(conf.merma||0)/100;
  const neto=can==='uber'?1/ult.app:1-ult.parte*ult.tasa,sube=can==='uber'?(PD&&PD.sube||.6):neto;
  const hasta=pr.reduce((m,x)=>x.fecha>m?x.fecha:m,''),desde=hasta?new Date(Date.parse(hasta)-27*864e5).toISOString().slice(0,10):'',V28={};pr.forEach(x=>{if(x.fecha>=desde&&(x.canal==='Uber Eats')===(can==='uber'))V28[x.producto]=(V28[x.producto]||0)+x.cantidad;});
  const lista=PRE.map(p=>({id:p.id,n:p.n,precio:can==='uber'?p.uber:p.local,menu:can==='uber'?p.mu:p.ml,cam:{},de:p.id}));
  (PD&&PD.extra||[]).forEach(x=>{const b=lista.find(l=>l.id===x.de);if(b)lista.push({...b,id:x.id,n:x.n,menu:x.menu,cam:x.cambia});});
  return lista.filter(l=>l.precio).map(l=>{
    const q=parte(l.de,l.cam),costo=(q.a*mer+q.e)*f,info=(PD&&PD[can]||{})[l.id]||{},C=info.comp||[],m=med(C.map(x=>x[1])),pos=m?l.precio/m-1:null,entra=l.precio*neto,pct=costo/entra,nv=nivel(pct),pz=(V28[l.menu]||0)*365/12/28,prop=info.prop>l.precio?info.prop:0;
    const est=pos!==null&&pos>.05?(nv[1]?'no':'ok'):pos!==null&&C.length>1?(prop&&(nv[1]===2||pos<-.03)?'subir':'ok'):prop?'probar':nv[1]===2?'costo':'ok';
    const u=nuevos[can][l.id],nuevo=u===undefined?(est==='subir'||est==='probar'?prop:0):u,deja=entra-costo,gana=nuevo?pz*(nuevo-l.precio)*sube:0,dejaN=deja+(nuevo?(nuevo-l.precio)*sube:0);
    return{...l,costo,entra,deja,pct,nv,comp:C,m,pos,pz,est,nuevo,gana,dejaN,aguanta:nuevo>l.precio&&deja>0?1-deja/dejaN:null,carne:q.c*mer*f*pz};
  }).sort((a,b)=>b.pz*b.precio-a.pz*a.precio);
}
function oportunidades(){
  const u=precios('uber'),l=precios('local'),O=[],s=(L,k)=>L.reduce((a,x)=>a+x[k],0),sub=u.filter(x=>x.gana>0),loc=l.filter(x=>x.gana>0),carne=s(u,'carne')+s(l,'carne');
  if(carne>300)O.push({v:carne,t:'Revisa si el consomé lleva carne',p:'La receta le pone carne a cada consomé, también al de los combos, pero en su menú se llama "sin carne".',h:'Pregúntenle a quien sirve. Si la lleva, quitarla ahorra esto. Si no la lleva, hay que corregir la receta y el resultado real es mejor por esa cantidad.'});
  const top=sub.sort((a,b)=>b.gana-a.gana)[0];
  if(top)O.push({v:s(sub,'gana'),t:'Sube '+sub.length+(sub.length===1?' precio':' precios')+' en Uber',p:'Dejan poco y están abajo o en línea con la competencia.',h:`El que más aporta es ${top.n}, de ${redondo(top.precio)} a ${redondo(top.nuevo)}: ${redondo(top.gana)} al mes.`});
  if(loc.length)O.push({v:s(loc,'gana'),t:'Prueba '+loc.length+(loc.length===1?' precio':' precios')+' en el local',p:'Son aumentos chicos. Falta comparar con los menús de mostrador de los vecinos.',h:'Cambia primero los dos más vendidos y revisa 4 semanas.'});
  const no=u.filter(x=>x.est==='no'&&x.pz>=10).sort((a,b)=>b.pz*b.precio-a.pz*a.precio).slice(0,3);
  if(no.length)O.push({v:0,t:'No subas '+no.map(x=>x.n).join(', '),p:'En Uber ya cuestan más que la competencia y dejan poco.',h:'Ahí lo que ayuda es bajar el costo o darles más valor, como más consomé.'});
  return O.sort((a,b)=>b.v-a.v);
}
const tarjO=o=>`<article><h3>${esc(o.t)}</h3><p class="rl-m">${esc(o.p)}</p><p>${esc(o.h)}</p>${o.v?`<p class="rl-vale">Unos ${redondo(Math.round(o.v/100)*100)} al mes</p>`:''}</article>`;
function pintaPrecios(){
  const L=precios(canal),d=$('precios-vivo'),O=oportunidades(),u=canal==='uber';if(!L.length){d.innerHTML='';return;}
  const donde=x=>x.pos===null?'Sin dato':Math.abs(x.pos)<.03?'En línea':pc(Math.abs(x.pos))+(x.pos>0?' arriba':' abajo');
  d.innerHTML=`<section class="rl-sec"><h2>Oportunidades</h2><div class="rl-rec">${O.map(tarjO).join('')}</div></section>
  <section class="rl-sec"><div class="pt"><h2>Platillo por platillo</h2></div><div class="chips" role="group" aria-label="Canal"><button class="chip" data-can="uber" aria-pressed="${u}">Uber</button><button class="chip" data-can="local" aria-pressed="${!u}">Local</button></div>
  <p class="rl-m">${u?`De cada $100 que paga el cliente les han quedado ${redondo(100/cuentas(meses().pop(),base).app)} después de comisión, promociones, anuncios e impuestos.`:'Ya sin la comisión de la terminal.'} Buen margen es cuando la comida se lleva hasta 40% de lo que entra; justo, hasta 50%; bajo, más de 50%. Es una guía.</p>
  <div class="tarj" id="lpre">${L.map(x=>`<div class="ppr"><div class="ppn"><b>${esc(x.n)}</b><small>${Math.round(x.pz)?Math.round(x.pz)+' al mes':'Sin ventas en 4 semanas'}</small></div>
   <div class="ppd"><span>Precio<b>${redondo(x.precio)}</b></span><span>Cuesta<b>${redondo(x.costo)}</b></span><span>Deja<b class="${x.deja<0?'baja':''}">${redondo(x.deja)}</b></span><span>${x.nv[0]}<b class="${['sube','','baja'][x.nv[1]]}">${pc(x.pct)}</b></span><span>${x.m?'Otros '+redondo(x.m):'Otros'}<b class="t">${donde(x)}</b></span></div>
   <div class="ppq"><span class="est ${ESTADO[x.est][1]}">${ESTADO[x.est][0]}</span><label><span>Probar</span><span class="pre">$<input class="campo" inputmode="numeric" data-pn="${x.id}" value="${x.nuevo||''}" placeholder="${x.precio}" aria-label="Precio nuevo de ${esc(x.n)}"></span></label></div>
   <p class="ppe" data-ef="${x.id}"></p>${x.comp.length?`<details><summary>Ver ${x.comp.length===1?'el precio':'los '+x.comp.length+' precios'} de otros</summary><p>${x.comp.map(c=>esc(c[0])+' '+redondo(c[1])).join('. ')}.</p></details>`:''}</div>`).join('')}</div>
  <div class="alm" id="ptot" role="status"></div><p class="rl-m">Las cuentas suponen que venden lo mismo. Esto no cambia ningún precio: los del local se cambian en <a href="./#menu" style="color:inherit">Menú</a> y los de Uber en su página de Uber. ${PRE.some(p=>/combo/i.test(p.n))?'Los combos se costean sumando sus partes.':''} Combo Completo, Combo para Dos y las gringas no tienen receta, por eso no salen.</p></section>`;
  efectos();
}
function efectos(){
  const L=precios(canal);
  L.forEach(x=>{const e=document.querySelector('[data-ef="'+x.id+'"]');if(e)e.textContent=!x.nuevo||x.nuevo===x.precio?'':x.nuevo>x.precio?`A ${redondo(x.nuevo)} deja ${redondo(x.dejaN)}${Math.round(x.gana)?', '+redondo(x.gana)+' más al mes':''}.${x.aguanta?` Conviene si no pierden más de ${pc(x.aguanta)} de los pedidos.`:''}`:`A ${redondo(x.nuevo)} deja ${redondo(x.dejaN)}.${x.dejaN>0?` Para quedar igual tendrían que vender ${pc(x.deja/x.dejaN-1)} más.`:' Perderían en cada uno.'}`;});
  const t=L.reduce((a,x)=>a+x.gana,0);$('ptot').innerHTML=t?`Con estos precios ${t>0?'entrarían':'dejarían de entrar'} <span class="${t>0?'sube':'baja'}">${redondo(Math.abs(t))}</span> al mes en ${canal==='uber'?'Uber':'el local'}.`:'Escribe un precio para ver su efecto.';
}

// ── Navegación ──
const VISTAS={resumen:'Resumen',dinero:'Dinero',ventas:'Ventas',platillos:'Platillos',uber:'Uber',precios:'Precios'};
let sub='avance';
function ir(){
  if(!dentro)return;let[v,s]=location.hash.slice(1).split('/');if(!VISTAS[v])v='resumen';if(v==='ventas'&&s&&document.querySelector('[data-subde="'+CSS.escape(s)+'"]'))sub=s;cerrar();
  Object.keys(VISTAS).forEach(k=>$('v-'+k).hidden=k!==v);$('tit').textContent=VISTAS[v];
  document.querySelectorAll('#lado a').forEach(a=>a.getAttribute('href')==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  document.querySelectorAll('[data-subde]').forEach(e=>e.hidden=e.dataset.subde!==sub);document.querySelectorAll('[data-sub]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.sub===sub));
  if(v==='dinero')dinero();if(v==='precios')pintaPrecios();dibuja();if(v==='resumen')resumen();scrollTo(0,0);
}
// La competencia y las decisiones de Uber son análisis con números privados: viven en la pestaña Panel del Sheet
function analisis(html){
  const t=document.createElement('template');t.innerHTML=html;const j=t.content.querySelector('#precios-datos');try{PD=j?JSON.parse(j.textContent):null;}catch(e){PD=null;}
  [['uberdentro','uber'],['competencia','precios']].forEach(([id,v])=>{const s=t.content.querySelector('#'+id),d=id==='competencia'?$('precios-fijo'):$('v-'+v).firstElementChild;if(s)d.replaceChildren(s);else d.innerHTML='<p class="gris">No se encontró el análisis en el Sheet.</p>';});
}
async function abrir(){
  if(ocupado)return;ocupado=true;$('eIn').textContent='';$('bIn').disabled=$('act').disabled=true;$('bIn').textContent='Leyendo';$('estado').textContent='Leyendo ventas y costos';
  try{
    const d=await servidor({tipo:'panel'});if(!d.panel)throw new Error('Falta publicar el código nuevo en Apps Script.');
    const c=await servidor({tipo:'costos',accion:'leer'});
    motor(d);tomar(c);analisis(d.pagina||'');guardaClave(clave);dentro=true;$('entrada').hidden=true;$('cab').hidden=$('lado').hidden=false;$('clave').value='';
    $('estado').textContent='Leído '+new Date().toLocaleString('es-MX',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});ir();
  }catch(e){
    if(e.message==='Clave incorrecta'){clave='';guardaClave('');}
    if(!dentro){entrada();$('eIn').textContent=e.message;}else $('estado').textContent=e.message;
  }finally{ocupado=false;$('bIn').disabled=$('act').disabled=false;$('bIn').textContent='Entrar';}
}
function entrada(){$('lona').style.marginLeft=dentro?'':'0';$('entrada').hidden=false;$('quien').value=$('quien').value||lee(Q);($('quien').value?$('clave'):$('quien')).focus({preventScroll:true});}
$('fIn').onsubmit=e=>{e.preventDefault();clave=$('clave').value.trim();const q=limpio($('quien').value);if(!clave||!q)return;try{localStorage.setItem(Q,q);}catch(x){}$('lona').style.marginLeft='';abrir();};
$('act').onclick=abrir;$('dlgX').onclick=cerrar;$('dlg').addEventListener('click',e=>{if(e.target===$('dlg'))cerrar();});
$('subV').onclick=e=>{const b=e.target.closest('[data-sub]');if(!b)return;sub=b.dataset.sub;history.replaceState(null,'','#ventas/'+sub);const y=scrollY;ir();scrollTo(0,y);};
$('v-dinero').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.mes){mes=d.mes;const y=scrollY;dinero();scrollTo(0,y);}else if(d.fi)editar(d.fi);else if(d.nuevo)editar('',d.nuevo);else if(d.g==='no'){if(confirm('Descartar los cambios sin guardar?')){pend=[];dinero();}}else if(d.g==='si')guardar();});
$('v-dinero').addEventListener('input',e=>{const k=/^s-([luc])$/.exec(e.target.id);if(k){sim[k[1]]=+e.target.value/100;simular();}});
$('v-precios').addEventListener('click',e=>{const b=e.target.closest('[data-can]');if(b){canal=b.dataset.can;const y=scrollY;pintaPrecios();scrollTo(0,y);}});
$('v-precios').addEventListener('input',e=>{const k=e.target.dataset.pn;if(k){const n=cifra(e.target.value);nuevos[canal][k]=n>0?n:0;efectos();}});
addEventListener('hashchange',ir);addEventListener('beforeunload',e=>{if(pend.length)e.preventDefault();});
try{clave=sessionStorage.getItem(K)||'';}catch(e){}
if(clave&&lee(Q)){$('estado').textContent='';abrir();}else entrada();
})();
