// Tickets y lectura del ticket de Uber: el mismo código de caja.html
function buildTicket(c){
  const W=42;
  const center=s=>' '.repeat(Math.max(0,Math.floor((W-s.length)/2)))+s;
  const row=(l,r)=>{const sp=Math.max(1,W-l.length-r.length);return l.length+r.length>=W?l.slice(0,W-r.length-1)+' '+r:l+' '.repeat(sp)+r;};
  let L=[];
  L.push('==========================================');
  L.push(center('BIRRIA ROLYS COAPA'));
  L.push('==========================================');
  L.push(`Fecha: ${c.fecha||''}  Hora: ${c.hora||''}`);
  L.push(`Mesa: ${c.mesa}  Mesero: ${c.mesero||''}`);
  L.push('------------------------------------------');
  if(c.personas&&c.personas.length){
    for(const p of c.personas){
      if(!p.items||!p.items.length)continue;
      L.push(`[${p.nombre}]`);
      for(const item of p.items){
        const nm=`${item.qty}x ${item.nombre}`;
        const pr=`$${item.subtotal}`;
        L.push(row(nm,pr));
        if(item.comentario)L.push(`  > ${item.comentario}`);
      }
    }
  } else if(c.items){
    for(const item of c.items){L.push(row(`${item.qty}x ${item.nombre}`,`$${item.subtotal}`));}
  }
  L.push('==========================================');
  L.push(center(`TOTAL: $${c.total}`));
  L.push('==========================================');
  if(c.nota){L.push('NOTA: '+c.nota);L.push('------------------------------------------');}
  L.push('');L.push('');L.push('');
  return L.join('\n');
}

function buildCorteTicket(){
  const vals=Object.values(comandas);
  const f=v=>parseFloat((v||0).toFixed(2));
  const sum=(arr,fn)=>f(arr.reduce((s,c)=>s+(parseFloat(fn(c))||0),0));
  const isUE=c=>c.canal==='ubereats';

  const total     = sum(vals, c=>c.total);
  const totalUE   = sum(vals.filter(isUE),        c=>c.total);
  const totalMesa = sum(vals.filter(c=>!isUE(c)), c=>c.total);
  const nUE       = vals.filter(isUE).length;
  const conCobro  = vals.filter(c=>c.cobro);
  const cEfectivo = conCobro.filter(c=>c.cobro.metodo==='efectivo');
  const cTarjeta  = conCobro.filter(c=>c.cobro.metodo==='tarjeta');
  const propinas  = f(conCobro.reduce((s,c)=>s+(parseFloat(c.cobro.propina)||0),0));
  const efectivo  = f(cEfectivo.reduce((s,c)=>s+(parseFloat(c.cobro.totalCobrado)||0),0));
  const tarjeta   = f(cTarjeta.reduce((s,c)=>s+(parseFloat(c.cobro.totalCobrado)||0),0));
  const totalCobrado = f(efectivo+tarjeta+totalUE);

  const fecha=new Date().toLocaleDateString('es-MX',{day:'2-digit',month:'2-digit',year:'numeric'});
  const hora=new Date().toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'});
  const W=42;
  const center=s=>' '.repeat(Math.max(0,Math.floor((W-s.length)/2)))+s;
  const row=(l,r)=>{const sp=Math.max(1,W-l.length-r.length);return l.length+r.length>=W?l.slice(0,W-r.length-1)+' '+r:l+' '.repeat(sp)+r;};

  const prodMap={};
  vals.forEach(c=>{
    (c.personas||[]).forEach(p=>(p.items||[]).forEach(item=>{
      const k=item.nombre||'';
      if(!prodMap[k])prodMap[k]={qty:0,total:0};
      prodMap[k].qty+=item.qty||1; prodMap[k].total+=parseFloat(item.subtotal)||0;
    }));
    (c.items||[]).forEach(item=>{
      const k=item.nombre||'';
      if(!prodMap[k])prodMap[k]={qty:0,total:0};
      prodMap[k].qty+=item.qty||1; prodMap[k].total+=parseFloat(item.subtotal)||0;
    });
  });

  let L=[];
  L.push('==========================================');
  L.push(center('BIRRIA ROLYS COAPA'));
  L.push(center('CORTE DEL DIA'));
  L.push('==========================================');
  L.push('Fecha: '+fecha+'   Hora: '+hora);
  L.push('------------------------------------------');
  L.push('VENTAS POR CANAL:');
  L.push(row('  Mesas / Para llevar','$'+totalMesa.toFixed(2)));
  L.push(row('  Uber Eats ('+nUE+' pedidos)','$'+totalUE.toFixed(2)));
  L.push('------------------------------------------');
  L.push('FORMA DE PAGO:');
  L.push(row('  Efectivo ('+cEfectivo.length+')','$'+efectivo.toFixed(2)));
  L.push(row('  Tarjeta ('+cTarjeta.length+')','$'+tarjeta.toFixed(2)));
  L.push(row('  Propinas','$'+propinas.toFixed(2)));
  L.push('------------------------------------------');
  L.push('PRODUCTOS VENDIDOS:');
  Object.entries(prodMap).sort((a,b)=>b[1].qty-a[1].qty).forEach(function(entry){
    var nombre=entry[0]; var d=entry[1];
    var nm=('  '+d.qty+'x '+nombre).slice(0,W-8);
    L.push(row(nm,'$'+d.total.toFixed(2)));
  });
  L.push('==========================================');
  L.push(center('TOTAL VENTAS: $'+total.toFixed(2)));
  L.push(center('TOTAL COBRADO: $'+totalCobrado.toFixed(2)));
  L.push('==========================================');
  L.push(''); L.push(''); L.push('');
  return L.join('\n');
}

function parseUETicket(text){
  const lines = text.split('\n').map(l=>l.trim()).filter(Boolean);

  // Normalizar: quitar MX$ → $, puntos de miles
  const normText = text.replace(/MX\$/g,'$').replace(/(\d)\.(\d{3})/g,'$1$2');
  const normLines = normText.split('\n').map(l=>l.trim()).filter(Boolean);

  const skipWords = ['MXN','UBER','EATS','ENTREGA','SUBTOTAL','IMPORTE','FECHA','HORA',
    'PREVISTO','GRACIAS','ARTÍCULO','ARTICULO','PERSONALIZA','SELECCIONA','ELIGE',
    'NUEVO','CLIENTE','ANTOJO','NO','AM','PM','ALGO'];

  // ── CÓDIGO UE ──
  // Primera línea alfanumérica corta después de "Uber Eats"
  let codigo = '';
  for(let i=0; i<Math.min(normLines.length,6); i++){
    const l = normLines[i];
    if(/^[A-Z0-9]{4,6}$/.test(l) && !skipWords.includes(l)){
      codigo = l; break;
    }
  }

  // ── CLIENTE ──
  // Línea inmediatamente después del código
  let cliente = '';
  const codigoIdx = normLines.findIndex(l=>l===codigo);
  if(codigoIdx >= 0){
    for(let i=codigoIdx+1; i<Math.min(normLines.length, codigoIdx+4); i++){
      const l = normLines[i];
      // Debe parecer nombre: tiene letras, no tiene $ ni :, no es palabra clave
      if(l.length > 2 && l.length < 50 &&
         !l.includes('$') && !l.includes(':') &&
         !skipWords.some(w => l.toUpperCase().startsWith(w)) &&
         /[A-Za-záéíóúüñÁÉÍÓÚÜÑ]/.test(l)){
        cliente = l; break;
      }
    }
  }

  // ── PRODUCTOS ──
  // Líneas con "N x Nombre" y precio MX$XXX o $XXX mayor a 0
  // El ticket UE a veces tiene el producto en dos líneas: "1 x Orden de\nQuesabirrias (3)"
  const itemLines = [];
  for(let i=0; i<normLines.length; i++){
    const l = normLines[i];
    const m = l.match(/^(\d+)\s*[xX×]\s*(.+)/);
    if(!m) continue;

    let nombre = m[2].trim();
    let precio = 0;

    // Precio en la misma línea: $179.00 o MX$179.00
    const priceInLine = nombre.match(/\$\s*([\d,]+(?:\.\d{2})?)/);
    if(priceInLine){
      precio = parseFloat(priceInLine[1].replace(',','.'));
      nombre = nombre.replace(/\s*\$[\d,.]+.*$/,'').trim();
    }

    // Si el nombre es muy corto, el producto continúa en la siguiente línea
    // Ej: "1 x Orden de" + "Quesabirrias (3)  $179.00"
    if(!precio && nombre.length < 15 && i+1 < normLines.length){
      const nextL = normLines[i+1];
      // Si la siguiente línea no empieza con número, es continuación
      if(!/^\d+\s*[xX×]/.test(nextL) && !nextL.match(/^(ELIGE|SELECCIONA|PERSONALIZA|ANTOJO|Subtotal|Importe)/i)){
        const priceNext = nextL.match(/\$\s*([\d,]+(?:\.\d{2})?)/);
        if(priceNext){
          precio = parseFloat(priceNext[1].replace(',','.'));
          nombre = (nombre + ' ' + nextL.replace(/\$[\d,.]+/,'').trim()).trim();
        } else {
          nombre = (nombre + ' ' + nextL).trim();
          // Buscar precio en línea i+2
          if(i+2 < normLines.length){
            const l2 = normLines[i+2];
            const p2 = l2.match(/\$\s*([\d,]+(?:\.\d{2})?)/);
            if(p2) precio = parseFloat(p2[1].replace(',','.'));
          }
        }
      }
    }

    // Limpiar nombre: quitar paréntesis con número "(3)", "(5)"
    nombre = nombre.replace(/\s*\(\d+\)\s*$/, '').trim();
    nombre = nombre.replace(/\s*\$[\d,.]+.*$/,'').trim();

    // Ignorar: precio $0, secciones en mayúsculas, modificadores
    if(precio <= 0) continue;
    if(nombre.length < 2) continue;

    itemLines.push(`${m[1]}x ${nombre} $${precio}`);
  }

  // ── TOTAL ──
  // "Importe pagado  462,00 MXN" — coma es separador decimal en MX
  let total = 0;
  for(const l of normLines){
    // Buscar "Importe pagado" primero
    const mImporte = l.match(/importe\s+pagado[:\s]*([\d,.]+)/i);
    if(mImporte){
      // 462,00 → 462.00 o 4620,00 → 4620.00
      const raw = mImporte[1].replace(/\.(?=\d{3})/g,'').replace(',','.');
      total = parseFloat(raw)||0;
      break;
    }
  }
  // Fallback: mayor valor numérico con MXN
  if(!total){
    const mxnRe = /([\d,.]+)\s*MXN/g;
    let m;
    while((m=mxnRe.exec(normText))!==null){
      const raw = m[1].replace(/\.(?=\d{3})/g,'').replace(',','.');
      const val = parseFloat(raw)||0;
      if(val>total) total=val;
    }
  }

  // ── HORA ──
  let hora = new Date().toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'});
  const horaMatch = text.match(/(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm))/);
  if(horaMatch) hora = horaMatch[1];

  showUEForm(cliente, codigo, itemLines.join('\n'), total, hora);
}
