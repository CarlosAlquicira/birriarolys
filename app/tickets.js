// Corte impreso y lectura del ticket de Uber: el mismo código de caja.html
const $m=TK.pesos;
// Cuánto entró en efectivo o con tarjeta. Una cuenta dividida puede traer de los dos.
const enMetodo=(c,m)=>!c.cobro?0:c.cobro.metodo==='mixto'?+c.cobro[m]||0:c.cobro.metodo===m?+c.cobro.totalCobrado||0:0;
function buildCorteTicket(dia){
  const vals=Object.values(comandas).filter(c=>!dia||(c.fecha||dia)===dia);
  const f=v=>parseFloat((v||0).toFixed(2));
  const sum=(arr,fn)=>f(arr.reduce((s,c)=>s+(parseFloat(fn(c))||0),0));
  const isUE=c=>c.canal==='ubereats';

  const total     = sum(vals, c=>c.total);
  const totalUE   = sum(vals.filter(isUE),        c=>c.total);
  const totalMesa = sum(vals.filter(c=>!isUE(c)), c=>c.total);
  const nUE       = vals.filter(isUE).length;
  const conCobro  = vals.filter(c=>c.cobro);
  const cEfectivo = conCobro.filter(c=>enMetodo(c,'efectivo'));
  const cTarjeta  = conCobro.filter(c=>enMetodo(c,'tarjeta'));
  const propinas  = f(conCobro.reduce((s,c)=>s+(parseFloat(c.cobro.propina)||0),0));
  const efectivo  = f(cEfectivo.reduce((s,c)=>s+enMetodo(c,'efectivo'),0));
  const tarjeta   = f(cTarjeta.reduce((s,c)=>s+enMetodo(c,'tarjeta'),0));
  const totalCobrado = f(efectivo+tarjeta+totalUE);

  const fecha=dia||new Date().toLocaleDateString('es-MX',{day:'2-digit',month:'2-digit',year:'numeric'});
  const hora=new Date().toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'});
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

  const R=[{c:"BIRRIA ROLY'S COAPA",t:2},{c:'CORTE DEL DÍA',t:3,n:1},{e:1},{i:fecha,d:hora},{r:'='}];
  const f2=(i,v)=>R.push({i,d:$m(v),t:2});
  f2('Mesas y para llevar',totalMesa);f2('Uber Eats ('+nUE+')',totalUE);R.push({r:'-'});
  f2('Efectivo ('+cEfectivo.length+')',efectivo);f2('Tarjeta ('+cTarjeta.length+')',tarjeta);f2('Propinas',propinas);R.push({r:'-'});
  Object.entries(prodMap).sort((a,b)=>b[1].qty-a[1].qty).forEach(([n,d])=>R.push({q:String(d.qty),i:n,d:$m(d.total),t:2,f:1}));
  R.push({r:'='},{i:'VENDIDO',d:$m(total),t:3,td:3},{i:'COBRADO',d:$m(totalCobrado),t:3,td:3});
  return R;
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
