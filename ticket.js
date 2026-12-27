// Ticket impreso. Se arma una sola vez y sale por la impresora térmica (ESC/POS) o por la ventana del navegador.
// Cada renglón: {i:izquierda, d:derecha, c:centrado, t:tamaño, n:negativo, f:nombre sin negritas, r:'-'|'='}
// Tamaños: 1 normal negrita, 2 doble alto, 3 doble alto y ancho, 4 triple
(function(w){
const ANCHO=46;                      // letras normales que caben por renglón en papel de 80 mm
const A={1:1,2:1,3:2,4:3};           // cuántas letras normales ocupa una letra de cada tamaño
const E='\x1b',G='\x1d';
const M={1:E+'!\x08',2:E+'!\x18',3:E+'!\x38',4:E+'!\x08'+G+'!\x22'};
const FINA={1:E+'!\x00',2:E+'!\x10',3:E+'!\x30'};
const CERO=G+'!\x00'+E+'!\x00';
// La impresora solo entiende letras sin acento
const plano=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,'');
function partir(s,n){
  const o=[];let l='';
  for(let p of s.split(' ')){
    while(p.length>n){if(l){o.push(l);l='';}o.push(p.slice(0,n));p=p.slice(n);}
    if(l&&(l+' '+p).length>n){o.push(l);l=p;}else l=l?l+' '+p:p;
  }
  if(l)o.push(l);return o;
}
function escpos(R){
  let s=E+'G\x01';                   // doble golpe: sale más negro
  for(const x of R){
    if(x.r){s+=CERO+E+'!\x08'+x.r.repeat(ANCHO)+'\n';continue;}
    if(x.e){s+=CERO+'\n';continue;}
    const t=x.t||1,a=A[t];
    if(x.c!==undefined){
      s+=E+'a\x01'+(x.n?G+'B\x01':'')+M[t]+partir(plano(x.c),Math.floor(ANCHO/a)-(x.n?2:0)).map(l=>x.n?' '+l+' ':l).join('\n')+'\n'+(x.n?G+'B\x00':'')+CERO+E+'a\x00';
      continue;
    }
    const d=plano(x.d),td=x.td||Math.min(t,2),ad=A[td]*d.length,iz=plano(x.i),q=x.q?plano(x.q)+' ':'';
    const L=partir(iz,Math.floor(ANCHO/a)-q.length).map((l,k)=>(k?' '.repeat(q.length):q)+l);
    const u=L[L.length-1];
    s+=x.f?E+'G\x00'+FINA[t]+L.join('\n')+E+'G\x01':M[t]+L.join('\n');
    if(d){
      const libre=ANCHO-u.length*a-ad;
      if(libre>=1)s+=CERO+M[td]+' '.repeat(Math.floor(libre/A[td]))+d;
      else s+='\n'+CERO+M[td]+' '.repeat(Math.max(0,Math.floor((ANCHO-ad)/A[td])))+d;
    }
    s+='\n'+CERO;
  }
  return s+E+'G\x00\n\n\n';
}
// Letra de antes, por si alguna impresora no acepta los tamaños
function simple(R){
  const W=42;
  return R.map(x=>{
    if(x.r)return x.r.repeat(W);if(x.e)return '';
    if(x.c!==undefined){const c=plano(x.c);return ' '.repeat(Math.max(0,Math.floor((W-c.length)/2)))+c;}
    const d=plano(x.d),iz=(x.q?plano(x.q)+' ':'')+plano(x.i),L=partir(iz,W-(d?d.length+1:0));
    if(d)L[L.length-1]=L[L.length-1].padEnd(W-d.length)+d;
    return L.join('\n');
  }).join('\n')+'\n\n\n\n';
}
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Rollo de 80 mm: 72 de letra y 4 de cada lado. La hoja lleva el largo exacto del ticket y nunca es más corta que ancha, porque Chrome la acostaría.
function html(R,titulo,grande){
  const P=grande?{1:12,2:15,3:18,4:30}:{1:11,2:11,3:12,4:15};
  const f=R.map(x=>x.r?`<hr class="${x.r==='='?'g':''}">`:x.e?'<br>':x.c!==undefined?`<p class="c" style="font-size:${P[x.t||1]}pt"><span class="${x.n?'n':''}">${esc(x.c)}</span></p>`
    :`<p class="f" style="font-size:${P[x.t||1]}pt"><span${x.f?' style="font-weight:400"':''}>${x.q?esc(x.q)+' ':''}${esc(x.i)}</span>${x.d?`<b>${esc(x.d)}</b>`:''}</p>`).join('');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>*{margin:0;padding:0;box-sizing:border-box}body{width:80mm;padding:3mm 4mm 12mm;font:700 12pt/1.25 Arial,sans-serif;color:#000}p{margin:.8mm 0}.c{text-align:center}.f{display:flex;justify-content:space-between;gap:3mm;align-items:baseline}.n{background:#000;color:#fff;padding:0 3mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}hr{border:0;border-top:.5mm dashed #000;margin:2mm 0}hr.g{border-top:.9mm solid #000}@page{margin:0}</style></head><body>${f}<script>onload=()=>{const h=Math.max(100,Math.ceil(document.body.offsetHeight*25.4/96)+1),e=document.createElement('style');e.textContent='@page{size:80mm '+h+'mm;margin:0}';document.head.append(e);setTimeout(()=>print(),250)}<\/script></body></html>`;
}
const pesos=n=>{const v=Math.round((Number(n)||0)*100)/100;return '$'+(Number.isInteger(v)?String(v):v.toFixed(2)).replace(/\B(?=(\d{3})+(?!\d))/g,',');};
function comanda(c){
  const ue=c.canal==='ubereats',R=[],mesa=String(c.mesa??'');
  R.push({c:"BIRRIA ROLY'S COAPA",t:2},{e:1});
  R.push({c:ue?'UBER '+(c.codigoUE||''):/^\d+$/.test(mesa)?'MESA '+mesa:mesa,t:4,n:1},{e:1});
  if(ue&&c.cliente)R.push({c:c.cliente,t:2});
  R.push({i:c.fecha||'',d:c.hora||'',t:1});
  if(!ue&&c.mesero)R.push({i:'Atiende: '+c.mesero,t:1});
  R.push({r:'='});
  const G=(c.personas&&c.personas.length?c.personas:[{nombre:'',items:c.items||[]}]).filter(p=>p.items&&p.items.length);
  G.forEach((p,k)=>{
    if(k)R.push({r:'-'});
    if(p.nombre&&!(ue&&p.nombre===c.cliente)&&(G.length>1||p.nombre!=='Persona 1'))R.push({i:p.nombre.toUpperCase(),t:1});
    p.items.forEach(x=>{
      R.push({q:String(x.qty),i:x.nombre,d:pesos(x.subtotal),t:3,f:1});
      if(x.comentario)R.push({q:'  >',i:x.comentario,t:2});
    });
  });
  R.push({r:'='});
  if(c.nota)R.push({c:'NOTA',t:2,n:1},{i:c.nota,t:3},{r:'='});
  R.push({c:'TOTAL '+pesos(c.total),t:4});
  if(c.cobro){
    if(c.cobro.propina>0)R.push({i:'Propina',d:pesos(c.cobro.propina),t:2});
    R.push({i:'Pagado con '+c.cobro.metodo,d:pesos(c.cobro.totalCobrado),t:2});
    if(c.cobro.cambio>0)R.push({i:'Cambio',d:pesos(c.cobro.cambio),t:2});
  }
  return R;
}
// Cuenta para el cliente: la comanda más el pie de la marca. En cocina y en Uber no lleva pie.
function cuenta(c){
  const R=comanda(c);
  if(c.canal!=='ubereats')R.push({r:'='},{c:'Gracias por venir',t:2},{c:'Cuéntanos cómo te fue',t:1},{c:"Búscanos en Google: Birria Roly's",t:1},{r:'-'},{c:'River Plate 20, primer piso',t:1},{c:'De 10 a 5. Martes cerrado',t:1});
  return R;
}
const grande=()=>localStorage.getItem('rolys_ticket')!=='normal';
w.TK={comanda,cuenta,pesos,html:(R,t)=>html(R,t,grande()),texto:R=>grande()?escpos(R):simple(R),escpos,simple,grande};
})(window);
