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
const RESENA='https://search.google.com/local/writereview?placeid=ChIJfQwyPe8BzoURwzBeu6Eu8ag';
const RESENA_SVG='<svg viewBox="-2 -2 41 41" shape-rendering="crispEdges"><path d="M0 0h7v1h-7zM8 0h1v1h-1zM11 0h1v1h-1zM14 0h1v1h-1zM16 0h1v1h-1zM20 0h3v1h-3zM25 0h1v1h-1zM27 0h2v1h-2zM30 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM10 1h1v1h-1zM16 1h4v1h-4zM22 1h1v1h-1zM28 1h1v1h-1zM30 1h1v1h-1zM36 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM13 2h2v1h-2zM16 2h2v1h-2zM20 2h2v1h-2zM23 2h2v1h-2zM26 2h3v1h-3zM30 2h1v1h-1zM32 2h3v1h-3zM36 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h2v1h-2zM12 3h2v1h-2zM18 3h1v1h-1zM20 3h1v1h-1zM22 3h2v1h-2zM25 3h4v1h-4zM30 3h1v1h-1zM32 3h3v1h-3zM36 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM8 4h1v1h-1zM10 4h2v1h-2zM14 4h2v1h-2zM17 4h2v1h-2zM23 4h1v1h-1zM25 4h4v1h-4zM30 4h1v1h-1zM32 4h3v1h-3zM36 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM8 5h4v1h-4zM14 5h1v1h-1zM18 5h2v1h-2zM21 5h1v1h-1zM30 5h1v1h-1zM36 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM26 6h1v1h-1zM28 6h1v1h-1zM30 6h7v1h-7zM8 7h3v1h-3zM13 7h5v1h-5zM19 7h4v1h-4zM24 7h1v1h-1zM26 7h1v1h-1zM0 8h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM16 8h2v1h-2zM19 8h1v1h-1zM21 8h3v1h-3zM27 8h7v1h-7zM36 8h1v1h-1zM0 9h1v1h-1zM3 9h1v1h-1zM9 9h2v1h-2zM12 9h1v1h-1zM14 9h1v1h-1zM17 9h2v1h-2zM21 9h2v1h-2zM28 9h2v1h-2zM31 9h2v1h-2zM35 9h1v1h-1zM1 10h6v1h-6zM8 10h1v1h-1zM10 10h2v1h-2zM13 10h1v1h-1zM15 10h1v1h-1zM17 10h1v1h-1zM20 10h1v1h-1zM23 10h7v1h-7zM33 10h2v1h-2zM0 11h1v1h-1zM3 11h2v1h-2zM7 11h1v1h-1zM9 11h1v1h-1zM11 11h1v1h-1zM15 11h4v1h-4zM20 11h2v1h-2zM24 11h1v1h-1zM26 11h1v1h-1zM30 11h2v1h-2zM34 11h2v1h-2zM5 12h3v1h-3zM9 12h2v1h-2zM13 12h2v1h-2zM17 12h1v1h-1zM19 12h1v1h-1zM21 12h4v1h-4zM29 12h2v1h-2zM34 12h3v1h-3zM1 13h3v1h-3zM5 13h1v1h-1zM7 13h2v1h-2zM14 13h3v1h-3zM23 13h1v1h-1zM26 13h2v1h-2zM32 13h2v1h-2zM35 13h1v1h-1zM0 14h1v1h-1zM2 14h2v1h-2zM6 14h3v1h-3zM10 14h1v1h-1zM12 14h2v1h-2zM15 14h1v1h-1zM17 14h1v1h-1zM20 14h1v1h-1zM23 14h2v1h-2zM27 14h2v1h-2zM30 14h5v1h-5zM0 15h1v1h-1zM2 15h1v1h-1zM8 15h1v1h-1zM10 15h1v1h-1zM12 15h2v1h-2zM15 15h7v1h-7zM26 15h3v1h-3zM31 15h2v1h-2zM34 15h1v1h-1zM36 15h1v1h-1zM1 16h2v1h-2zM4 16h1v1h-1zM6 16h3v1h-3zM10 16h2v1h-2zM13 16h3v1h-3zM17 16h1v1h-1zM20 16h3v1h-3zM24 16h2v1h-2zM27 16h1v1h-1zM29 16h3v1h-3zM33 16h3v1h-3zM0 17h1v1h-1zM11 17h1v1h-1zM14 17h1v1h-1zM16 17h1v1h-1zM18 17h2v1h-2zM21 17h3v1h-3zM27 17h2v1h-2zM30 17h1v1h-1zM32 17h4v1h-4zM2 18h3v1h-3zM6 18h1v1h-1zM9 18h1v1h-1zM12 18h1v1h-1zM16 18h3v1h-3zM21 18h1v1h-1zM23 18h1v1h-1zM25 18h4v1h-4zM31 18h1v1h-1zM33 18h2v1h-2zM0 19h1v1h-1zM3 19h1v1h-1zM7 19h5v1h-5zM14 19h1v1h-1zM17 19h1v1h-1zM19 19h4v1h-4zM26 19h1v1h-1zM28 19h1v1h-1zM32 19h1v1h-1zM34 19h2v1h-2zM0 20h1v1h-1zM2 20h2v1h-2zM6 20h2v1h-2zM9 20h4v1h-4zM15 20h1v1h-1zM17 20h1v1h-1zM19 20h6v1h-6zM27 20h1v1h-1zM29 20h3v1h-3zM34 20h1v1h-1zM0 21h2v1h-2zM4 21h1v1h-1zM7 21h1v1h-1zM9 21h2v1h-2zM15 21h2v1h-2zM18 21h1v1h-1zM20 21h2v1h-2zM23 21h1v1h-1zM25 21h4v1h-4zM31 21h2v1h-2zM35 21h1v1h-1zM1 22h3v1h-3zM6 22h3v1h-3zM10 22h7v1h-7zM18 22h1v1h-1zM22 22h2v1h-2zM27 22h1v1h-1zM29 22h1v1h-1zM31 22h5v1h-5zM0 23h3v1h-3zM11 23h3v1h-3zM17 23h2v1h-2zM20 23h3v1h-3zM24 23h1v1h-1zM28 23h1v1h-1zM30 23h3v1h-3zM34 23h1v1h-1zM36 23h1v1h-1zM0 24h1v1h-1zM6 24h1v1h-1zM10 24h1v1h-1zM13 24h2v1h-2zM16 24h1v1h-1zM18 24h1v1h-1zM22 24h2v1h-2zM29 24h3v1h-3zM33 24h4v1h-4zM0 25h6v1h-6zM7 25h2v1h-2zM13 25h2v1h-2zM18 25h1v1h-1zM20 25h2v1h-2zM23 25h1v1h-1zM25 25h2v1h-2zM28 25h1v1h-1zM32 25h1v1h-1zM2 26h3v1h-3zM6 26h3v1h-3zM10 26h2v1h-2zM15 26h1v1h-1zM17 26h2v1h-2zM20 26h1v1h-1zM23 26h1v1h-1zM25 26h3v1h-3zM29 26h1v1h-1zM31 26h1v1h-1zM34 26h1v1h-1zM3 27h1v1h-1zM5 27h1v1h-1zM8 27h2v1h-2zM11 27h2v1h-2zM14 27h5v1h-5zM20 27h2v1h-2zM26 27h3v1h-3zM31 27h1v1h-1zM34 27h1v1h-1zM36 27h1v1h-1zM0 28h2v1h-2zM4 28h1v1h-1zM6 28h2v1h-2zM12 28h3v1h-3zM16 28h2v1h-2zM19 28h4v1h-4zM24 28h1v1h-1zM27 28h6v1h-6zM34 28h2v1h-2zM8 29h1v1h-1zM10 29h4v1h-4zM15 29h2v1h-2zM23 29h4v1h-4zM28 29h1v1h-1zM32 29h1v1h-1zM35 29h1v1h-1zM0 30h7v1h-7zM8 30h1v1h-1zM10 30h2v1h-2zM14 30h2v1h-2zM17 30h1v1h-1zM20 30h1v1h-1zM22 30h3v1h-3zM26 30h1v1h-1zM28 30h1v1h-1zM30 30h1v1h-1zM32 30h1v1h-1zM0 31h1v1h-1zM6 31h1v1h-1zM9 31h2v1h-2zM13 31h3v1h-3zM17 31h1v1h-1zM21 31h4v1h-4zM26 31h1v1h-1zM28 31h1v1h-1zM32 31h3v1h-3zM0 32h1v1h-1zM2 32h3v1h-3zM6 32h1v1h-1zM8 32h1v1h-1zM11 32h1v1h-1zM13 32h1v1h-1zM18 32h2v1h-2zM21 32h2v1h-2zM24 32h1v1h-1zM26 32h1v1h-1zM28 32h9v1h-9zM0 33h1v1h-1zM2 33h3v1h-3zM6 33h1v1h-1zM12 33h1v1h-1zM16 33h1v1h-1zM18 33h1v1h-1zM28 33h4v1h-4zM36 33h1v1h-1zM0 34h1v1h-1zM2 34h3v1h-3zM6 34h1v1h-1zM9 34h1v1h-1zM13 34h2v1h-2zM16 34h1v1h-1zM20 34h1v1h-1zM22 34h2v1h-2zM26 34h3v1h-3zM30 34h1v1h-1zM0 35h1v1h-1zM6 35h1v1h-1zM10 35h2v1h-2zM13 35h2v1h-2zM17 35h1v1h-1zM20 35h2v1h-2zM23 35h1v1h-1zM27 35h4v1h-4zM32 35h1v1h-1zM34 35h2v1h-2zM0 36h7v1h-7zM8 36h3v1h-3zM15 36h1v1h-1zM17 36h1v1h-1zM19 36h6v1h-6zM27 36h1v1h-1zM30 36h2v1h-2zM34 36h3v1h-3z"/></svg>';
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
// Rollo de 80 mm: 72 de letra y 4 de cada lado. La hoja lleva el largo exacto del ticket y nunca es más corta que ancha, porque Chrome la acostaría.
function html(R,titulo,grande){
  const P=grande?{1:12,2:15,3:18,4:30}:{1:11,2:11,3:12,4:15};
  const f=R.map(x=>x.r?`<hr class="${x.r==='='?'g':''}">`:x.e?'<br>':x.qr?`<div class="qr">${RESENA_SVG}</div>`:x.c!==undefined?`<p class="c" style="font-size:${P[x.t||1]}pt"><span class="${x.n?'n':''}">${esc(x.c)}</span></p>`
    :`<p class="f" style="font-size:${P[x.t||1]}pt"><span${x.f?' style="font-weight:400"':''}>${x.q?esc(x.q)+' ':''}${esc(x.i)}</span>${x.d?`<b>${esc(x.d)}</b>`:''}</p>`).join('');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>*{margin:0;padding:0;box-sizing:border-box}body{width:80mm;padding:3mm 4mm 12mm;font:700 12pt/1.25 Arial,sans-serif;color:#000}p{margin:.8mm 0}.c{text-align:center}.qr{text-align:center}.qr svg{width:34mm;height:34mm}.f{display:flex;justify-content:space-between;gap:3mm;align-items:baseline}.n{background:#000;color:#fff;padding:0 3mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}hr{border:0;border-top:.5mm dashed #000;margin:2mm 0}hr.g{border-top:.9mm solid #000}@page{margin:0}</style></head><body>${f}<script>onload=()=>{const h=Math.max(100,Math.ceil(document.body.offsetHeight*25.4/96)+1),e=document.createElement('style');e.textContent='@page{size:80mm '+h+'mm;margin:0}';document.head.append(e);setTimeout(()=>print(),250)}<\/script></body></html>`;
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
// Cuenta para el cliente: la comanda más el pie de la marca. En cocina y en Uber no lleva pie.
function cuenta(c){
  const R=comanda(c);
  if(c.canal!=='ubereats')R.push({r:'='},{c:'Gracias por venir',t:2},{c:'Cuéntanos cómo te fue',t:1},...(conQR()?[{qr:RESENA},{c:'Escanea y opina en Google',t:1}]:[{c:"Búscanos en Google: Birria Roly's",t:1}]),{r:'-'},{c:'River Plate 20, primer piso',t:1},{c:'De 10 a 5. Martes cerrado',t:1});
  return R;
}
// Se apaga en Ajustes si la impresora no sabe dibujar QR
const conQR=()=>grande()&&localStorage.getItem('rolys_qr')!=='no';
const grande=()=>localStorage.getItem('rolys_ticket')!=='normal';
w.TK={comanda,cuenta,pesos,html:(R,t)=>html(R,t,grande()),texto:R=>grande()?escpos(R):simple(R),escpos,simple,grande,conQR};
})(window);
