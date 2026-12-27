// Panel: pide los datos al Apps Script con la clave de Costos y dibuja la página que vive en el Sheet.
(()=>{
const $=id=>document.getElementById(id),K=PX+'rolys_clave';
let clave='',ocupado=false;
const guarda=v=>{try{v?sessionStorage.setItem(K,v):sessionStorage.removeItem(K);}catch(e){}};
async function pedir(){
  let d;
  try{const r=await fetch(RM.SHEETS_URL,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({tipo:'panel',clave})});d=await r.json();}
  catch(e){throw new Error('No hubo respuesta de Sheets. Revisa el internet e intenta otra vez.');}
  if(!d.ok)throw new Error(d.error||'No se pudo leer');
  if(!d.panel)throw new Error('Falta publicar el código nuevo en Apps Script.');
  if(!d.pagina)throw new Error('Falta la pestaña Panel en el Sheet de ventas.');
  return d;
}
// Lo mínimo que la página usa para leer, calcular y dibujar
function motor(d){
  const num=s=>{let t=String(s??'').replace(/[^\d,.\-]/g,'');if(t.includes(',')||/\.\d{3}$/.test(t))t=t.replace(/\./g,'');return Number(t.replace(',','.'))||0;};
  const iso=f=>f.slice(6)+'-'+f.slice(3,5)+'-'+f.slice(0,2),v=x=>({values:x});
  const A={ventas:v(d.ventas),productos:v(d.productos),costoinsumos:v(d.Insumos),costopreps:v(d.Preparaciones),costosalidas:v(d.Salidas),costoplatillos:v(d.Platillos),costorenglones:v(d.Renglones),costoconfig:v(d.config)};
  const F={historial:d.historial.map(r=>({fecha:iso(r[0]),local:num(r[1]),apps:num(r[2]),ordenes:num(r[3])})),
    menuactual:d.menu.map(r=>({producto:r[2],canal:r[0]==='Local'?'Mesa':r[0],grupo:r[1]}))};
  const L={},C={},D=[],R={};
  const data=i=>{
    if(R[i])return R[i];
    try{
      if(F[i])return R[i]={status:'ok',data:F[i]};
      if(L[i])return R[i]={status:'ok',data:L[i].fn({answer:A[i]})};
      const e=C[i].inputs.map(x=>{const g=data(x);if(g.status!=='ok')throw new Error(x);return g.data;});
      return R[i]={status:'ok',data:C[i].fn(...e)};
    }catch(e){console.error(i,e);return R[i]={status:'error'};}
  };
  window.dash={loader:(i,o)=>{L[i]=o;},calc:(i,o)=>{C[i]=o;},data,draw:(n,f)=>{D.push([n,f]);}};
  return()=>D.forEach(([n,f])=>document.querySelectorAll('[data-draw="'+n+'"]').forEach(e=>{try{f(e);}catch(x){console.error(n,x);}}));
}
function pintar(d){
  const t=document.createElement('template');t.innerHTML=d.pagina;
  const js=[...t.content.querySelectorAll('script')].map(s=>{s.remove();return s.textContent;});
  const dibuja=motor(d);$('panel').replaceChildren(t.content);
  // Cada quien en su propio espacio, para poder actualizar sin recargar
  js.forEach(c=>new Function(c)());dibuja();
}
async function abrir(){
  if(ocupado)return;ocupado=true;$('eIn').textContent='';$('bIn').disabled=$('act').disabled=true;$('estado').textContent='Leyendo ventas y costos';$('bIn').textContent='Leyendo';
  try{
    pintar(await pedir());guarda(clave);$('entrada').hidden=true;$('panel').hidden=false;$('clave').value='';
    $('estado').textContent='Leído '+new Date().toLocaleTimeString('es-MX',{hour:'numeric',minute:'2-digit'});$('act').hidden=false;
  }catch(e){
    if(e.message==='Clave incorrecta'){clave='';guarda('');}
    if($('panel').hidden){$('entrada').hidden=false;$('eIn').textContent=e.message;$('estado').textContent='';}else $('estado').textContent=e.message;
  }finally{ocupado=false;$('bIn').disabled=$('act').disabled=false;$('bIn').textContent='Entrar';}
}
$('fIn').onsubmit=e=>{e.preventDefault();clave=$('clave').value.trim();if(clave)abrir();};
$('act').onclick=abrir;
try{clave=sessionStorage.getItem(K)||'';}catch(e){}
if(clave)abrir();else{$('entrada').hidden=false;$('clave').focus({preventScroll:true});}
})();
