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
// QR para dejar reseña en Google. En la térmica lo dibuja la impresora (GS ( k); todos los bytes son menores a 128
// porque el servidor de impresión manda el texto en UTF-8. En la ventana del navegador va como dibujo.
const RESENA='https://g.page/r/CcMwXruhLvGoEBM/review';
const RESENA_SVG='<svg viewBox="-2 -2 33 33" shape-rendering="crispEdges"><path d="M0 0h7v1h-7zM12 0h4v1h-4zM19 0h1v1h-1zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h2v1h-2zM13 1h1v1h-1zM15 1h1v1h-1zM19 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h4v1h-4zM15 2h1v1h-1zM18 2h1v1h-1zM20 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM9 3h2v1h-2zM14 3h3v1h-3zM18 3h1v1h-1zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM8 4h2v1h-2zM14 4h2v1h-2zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h2v1h-2zM12 5h9v1h-9zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM9 7h2v1h-2zM13 7h6v1h-6zM20 7h1v1h-1zM0 8h1v1h-1zM2 8h1v1h-1zM4 8h1v1h-1zM6 8h1v1h-1zM10 8h4v1h-4zM16 8h2v1h-2zM24 8h1v1h-1zM27 8h1v1h-1zM0 9h2v1h-2zM4 9h2v1h-2zM7 9h4v1h-4zM12 9h3v1h-3zM16 9h1v1h-1zM20 9h3v1h-3zM25 9h1v1h-1zM28 9h1v1h-1zM0 10h2v1h-2zM4 10h4v1h-4zM9 10h3v1h-3zM13 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM21 10h4v1h-4zM26 10h3v1h-3zM0 11h1v1h-1zM2 11h3v1h-3zM10 11h1v1h-1zM12 11h3v1h-3zM17 11h1v1h-1zM19 11h2v1h-2zM22 11h2v1h-2zM27 11h1v1h-1zM0 12h5v1h-5zM6 12h2v1h-2zM9 12h2v1h-2zM12 12h1v1h-1zM14 12h1v1h-1zM19 12h4v1h-4zM25 12h1v1h-1zM27 12h2v1h-2zM1 13h1v1h-1zM7 13h1v1h-1zM10 13h4v1h-4zM16 13h1v1h-1zM19 13h4v1h-4zM25 13h1v1h-1zM28 13h1v1h-1zM0 14h11v1h-11zM14 14h1v1h-1zM21 14h2v1h-2zM24 14h2v1h-2zM27 14h2v1h-2zM0 15h3v1h-3zM5 15h1v1h-1zM7 15h7v1h-7zM16 15h2v1h-2zM23 15h1v1h-1zM25 15h1v1h-1zM27 15h1v1h-1zM4 16h1v1h-1zM6 16h1v1h-1zM8 16h2v1h-2zM11 16h1v1h-1zM14 16h4v1h-4zM20 16h1v1h-1zM22 16h2v1h-2zM25 16h1v1h-1zM27 16h2v1h-2zM1 17h3v1h-3zM8 17h1v1h-1zM11 17h2v1h-2zM17 17h2v1h-2zM20 17h3v1h-3zM25 17h2v1h-2zM28 17h1v1h-1zM0 18h1v1h-1zM2 18h2v1h-2zM6 18h1v1h-1zM8 18h1v1h-1zM10 18h1v1h-1zM12 18h2v1h-2zM17 18h1v1h-1zM21 18h1v1h-1zM27 18h2v1h-2zM1 19h1v1h-1zM4 19h1v1h-1zM7 19h1v1h-1zM10 19h1v1h-1zM15 19h3v1h-3zM22 19h1v1h-1zM24 19h2v1h-2zM27 19h1v1h-1zM0 20h1v1h-1zM2 20h2v1h-2zM5 20h6v1h-6zM15 20h2v1h-2zM20 20h5v1h-5zM8 21h1v1h-1zM12 21h2v1h-2zM15 21h3v1h-3zM19 21h2v1h-2zM24 21h1v1h-1zM26 21h3v1h-3zM0 22h7v1h-7zM9 22h2v1h-2zM12 22h1v1h-1zM14 22h1v1h-1zM16 22h2v1h-2zM20 22h1v1h-1zM22 22h1v1h-1zM24 22h2v1h-2zM27 22h2v1h-2zM0 23h1v1h-1zM6 23h1v1h-1zM9 23h1v1h-1zM11 23h1v1h-1zM13 23h2v1h-2zM17 23h2v1h-2zM20 23h1v1h-1zM24 23h2v1h-2zM28 23h1v1h-1zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM8 24h3v1h-3zM12 24h1v1h-1zM14 24h1v1h-1zM16 24h2v1h-2zM20 24h5v1h-5zM27 24h2v1h-2zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM10 25h7v1h-7zM20 25h1v1h-1zM23 25h2v1h-2zM26 25h3v1h-3zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM8 26h3v1h-3zM12 26h1v1h-1zM17 26h1v1h-1zM19 26h1v1h-1zM21 26h1v1h-1zM24 26h2v1h-2zM28 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM12 27h2v1h-2zM15 27h7v1h-7zM24 27h1v1h-1zM27 27h1v1h-1zM0 28h7v1h-7zM8 28h6v1h-6zM16 28h1v1h-1zM20 28h1v1h-1zM23 28h2v1h-2zM27 28h2v1h-2z"/></svg>';
const qrEsc=t=>{const k=x=>G+'(k'+x;return E+'a\x01'+k('\x04\x001A2\x00')+k('\x03\x001C\x06')+k('\x03\x001E1')+k(String.fromCharCode(t.length+3)+'\x001P0'+t)+k('\x03\x001Q0')+'\n'+E+'a\x00';};
function escpos(R){
  let s=E+'G\x01';                   // doble golpe: sale más negro
  for(const x of R){
    if(x.r){s+=CERO+E+'!\x08'+x.r.repeat(ANCHO)+'\n';continue;}
    if(x.e){s+=CERO+'\n';continue;}
    if(x.qr){s+=CERO+qrEsc(x.qr);continue;}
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
    if(x.r)return x.r.repeat(W);if(x.e||x.qr)return '';
    if(x.c!==undefined){const c=plano(x.c);return ' '.repeat(Math.max(0,Math.floor((W-c.length)/2)))+c;}
    const d=plano(x.d),iz=(x.q?plano(x.q)+' ':'')+plano(x.i),L=partir(iz,W-(d?d.length+1:0));
    if(d)L[L.length-1]=L[L.length-1].padEnd(W-d.length)+d;
    return L.join('\n');
  }).join('\n')+'\n\n\n\n';
}
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Rollo de 80 mm. No se declara tamaño de hoja: si no coincide con el papel de la impresora, Chrome centra el ticket y deja blanco arriba y abajo.
function html(R,titulo,grande){
  const P=grande?{1:12,2:15,3:18,4:30}:{1:11,2:11,3:12,4:15};
  const f=R.map(x=>x.r?`<hr class="${x.r==='='?'g':''}">`:x.e?'<br>':x.qr?`<div class="qr">${RESENA_SVG}</div>`:x.c!==undefined?`<p class="c" style="font-size:${P[x.t||1]}pt"><span class="${x.n?'n':''}">${esc(x.c)}</span></p>`
    :`<p class="f" style="font-size:${P[x.t||1]}pt"><span${x.f?' style="font-weight:400"':''}>${x.q?esc(x.q)+' ':''}${esc(x.i)}</span>${x.d?`<b>${esc(x.d)}</b>`:''}</p>`).join('');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>*{margin:0;padding:0;box-sizing:border-box}body{width:100%;max-width:80mm;padding:2mm 4mm 6mm;font:700 12pt/1.25 Arial,sans-serif;color:#000}p{margin:.8mm 0;break-inside:avoid}.c{text-align:center}.qr{text-align:center}.qr svg{width:34mm;height:34mm}.f{display:flex;justify-content:space-between;gap:3mm;align-items:baseline}.n{background:#000;color:#fff;padding:0 3mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}hr{border:0;border-top:.5mm dashed #000;margin:2mm 0}hr.g{border-top:.9mm solid #000}@page{margin:0}</style></head><body>${f}<script>onload=()=>{setTimeout(()=>print(),250)}<\/script></body></html>`;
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
  return R;
}
// Cuenta para el cliente. Junta lo repetido de toda la mesa y va en letra de un renglón, para que no crezca
// cada vez que agregan algo. Las indicaciones de cocina se quedan en la comanda; aquí solo salen las promociones.
function cuenta(c){
  if(c.canal==='ubereats')return comanda(c);
  const mesa=String(c.mesa??''),J=new Map(),R=[{c:"BIRRIA ROLY'S COAPA",t:2},{c:/^\d+$/.test(mesa)?'MESA '+mesa:mesa,t:3,n:1},{i:[c.fecha,c.hora].filter(Boolean).join(' '),d:c.mesero?'Atiende: '+c.mesero:'',t:1,td:1},{r:'='}];
  Object.values(c.personas&&Object.keys(c.personas).length?c.personas:[{items:c.items||[]}]).forEach(p=>Object.values(p&&p.items||[]).filter(Boolean).forEach(x=>{
    const promo=String(x.comentario||'').split(' | ').filter(t=>t.startsWith('Promo ')).map(t=>t.replace(/ \(-\$[\d.]+\)$/,''))[0]||'',k=[x.nombre,x.precio??'',promo].join('|'),y=J.get(k)||{nombre:x.nombre,q:0,s:0,d:0,promo};
    y.q+=+x.qty||0;y.s+=+x.subtotal||0;y.d+=+x.descuento||0;J.set(k,y);
  }));
  J.forEach(x=>{R.push({q:String(x.q),i:x.nombre,d:pesos(x.s),t:2,td:2});if(x.promo)R.push({q:'  >',i:x.promo+(x.d?' (-'+pesos(x.d)+')':''),t:1});});
  R.push({r:'='},{c:'TOTAL '+pesos(c.total),t:4},{r:'='},{c:'Gracias por venir',t:2});
  if(conQR())R.push({qr:RESENA},{c:'Cuéntanos cómo te fue en Google',t:1});else R.push({c:"Búscanos en Google: Birria Roly's",t:1});
  R.push({c:'River Plate 20, primer piso. Martes cerrado',t:1});
  return R;
}
// Pedido de Uber: el mismo papel sirve en cocina y se va en la bolsa. Lleva lo que dice y cobró Uber.
function uber(c){
  const p={...c.papel},v=String(p.nota||'').match(/^(?:(.*?)\. )?Desechables: (.*)$/);
  if(v){p.nota=v[1];p.desechables=v[2];} // pedidos guardados antes de separar los desechables
  p.nota=String(p.nota||'').replace(/^entrega a domicilio[,. ]*/i,'');
  const R=[{c:"BIRRIA ROLY'S COAPA",t:2},{e:1},{c:'UBER '+(c.codigoUE||''),t:4,n:1},{e:1}];
  if(c.cliente)R.push({c:c.cliente,t:2});
  R.push({c:p.recoge?'El cliente pasa por su pedido':'Entrega por repartidor de Uber',t:1},{i:c.fecha||'',d:c.hora||'',t:1},{r:'='});
  p.items.forEach(x=>{R.push({q:String(x.qty),i:x.nombre,d:pesos(x.subtotal),t:3,f:1});if(x.comentario)R.push({q:'  >',i:x.comentario,t:2});});
  R.push({r:'='});
  if(p.nota)R.push({c:'NOTA',t:2,n:1},{i:p.nota,t:3},{r:'='});
  if(p.desechables)R.push({i:'Desechables',d:p.desechables,t:2});
  R.push({i:'Pagado en Uber',d:pesos(p.total),t:3,td:3},{r:'='},{c:'Gracias por tu pedido',t:2});
  if(conQR())R.push({c:'Cuéntanos cómo te fue',t:1},{qr:RESENA},{c:'Escanea y opina en Google',t:1});
  R.push({c:'Y califícanos también en Uber Eats',t:1});
  return R;
}
// Se apaga en Ajustes si la impresora no sabe dibujar QR
const conQR=()=>grande()&&localStorage.getItem('rolys_qr')!=='no';
const grande=()=>localStorage.getItem('rolys_ticket')!=='normal';
w.TK={comanda,cuenta,uber,pesos,html:(R,t)=>html(R,t,grande()),texto:R=>grande()?escpos(R):simple(R),escpos,simple,grande,conQR};
})(window);
