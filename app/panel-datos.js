// Cálculos y gráficas del panel. No trae números del negocio: todo llega del Sheet.
window.PanelDatos = (dash) => {
const DEP = {'2023-07':.818,'2023-08':.900,'2023-09':.971,'2023-10':.956,'2023-11':.962,'2023-12':.953,'2024-01':.866,'2024-02':.879,'2024-03':.853,'2024-04':.824,'2024-05':.848,'2024-06':.886,'2024-07':.843,'2024-08':.792,'2024-09':.770,'2024-10':.777,'2024-11':.846,'2024-12':.832,'2025-01':.784,'2025-02':.86,'2025-03':.828,'2025-04':.884,'2025-05':.915,'2025-06':.925,'2025-07':.904,'2025-08':.915,'2025-09':.883,'2025-10':.895,'2025-11':.894,'2025-12':.87,'2026-01':.841,'2026-02':.832,'2026-03':.852,'2026-04':.807,'2026-05':.849,'2026-06':.788,'2026-07':.692,'2026-08':.674,'2026-09':.668,'2026-10':.748,'2026-11':.711,'2026-12':.693};
const dep = (f) => f < '2026-12-27' && DEP[f.slice(0, 7)] || 1;
const limpia = {
  description: 'Convierte los renglones del Sheet en columnas y los montos en numeros.',
};
dash.loader('ventas', {description: limpia.description, fn: ({answer}) => {
  const num = (s) => { let t = String(s ?? '').replace(/[^\d,.\-]/g, ''); if (t.includes(',') || /\.\d{3}$/.test(t)) t = t.replace(/\./g, ''); return Number(t.replace(',', '.')) || 0; };
  const v = answer.values; if (!v) throw new Error('El Sheet no devolvio renglones');
  return v.filter((r) => /^\d\d\/\d\d\/\d{4}$/.test(r[0] || '')).map((r) => ({fecha: r[0].slice(6) + '-' + r[0].slice(3, 5) + '-' + r[0].slice(0, 2), hora: r[1], mesa: r[2], canal: r[3], total: num(r[7]), propina: num(r[10]), metodo: r[12] || ''})).map((r) => { if (r.canal === 'Uber Eats') { if ('total' in r) r.total *= dep(r.fecha); if ('importe' in r) r.importe *= dep(r.fecha); } return r; });
}});
dash.loader('productos', {description: limpia.description, fn: ({answer}) => {
  const num = (s) => { let t = String(s ?? '').replace(/[^\d,.\-]/g, ''); if (t.includes(',') || /\.\d{3}$/.test(t)) t = t.replace(/\./g, ''); return Number(t.replace(',', '.')) || 0; };
  const v = answer.values; if (!v) throw new Error('El Sheet no devolvio renglones');
  return v.filter((r) => /^\d\d\/\d\d\/\d{4}$/.test(r[0] || '')).map((r) => ({fecha: r[0].slice(6) + '-' + r[0].slice(3, 5) + '-' + r[0].slice(0, 2), hora: r[1], mesa: r[2], canal: r[3], producto: r[4], cantidad: num(r[5]), importe: num(r[7])})).map((r) => { if (r.canal === 'Uber Eats') { if ('total' in r) r.total *= dep(r.fecha); if ('importe' in r) r.importe *= dep(r.fecha); } return r; });
}});

const colsCosto = (fila) => ({answer}) => { const num = (s) => { let t = String(s ?? '').replace(/[^\d,.\-]/g, ''); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); return Number(t) || 0; }; if (!answer.values) throw new Error('El Sheet no devolvio renglones'); return answer.values.filter((r) => r[0]).map((r) => fila(r, num)); };
dash.loader('costoinsumos', {description: 'Costo por unidad de cada insumo.', fn: colsCosto((r, num) => ({id: r[0], nombre: r[1], costo: num(r[3]), cantidad: num(r[4])}))});
dash.loader('costopreps', {description: 'Merma de cada preparacion.', fn: colsCosto((r, num) => ({id: r[0], merma: num(r[2])}))});
dash.loader('costosalidas', {description: 'Lo que rinde cada preparacion.', fn: colsCosto((r, num) => ({prep: r[0], id: r[1], pct: num(r[3]), rinde: num(r[4])}))});
dash.loader('costoplatillos', {description: 'Platillos con receta y su nombre en el menu.', fn: colsCosto((r) => ({id: r[0], nombre: r[1], menuLocal: r[6] || '', menuUber: r[7] || ''}))});
dash.loader('costorenglones', {description: 'Ingredientes y empaque de cada receta.', fn: colsCosto((r, num) => ({de: r[0], tipo: r[1], ref: r[2], cantidad: num(r[3])}))});
dash.loader('costoconfig', {description: 'Porcentajes de tarjeta y merma.', fn: colsCosto((r, num) => ({dato: r[0], valor: num(r[1])}))});
dash.calc('resumen', {title: 'Resumen de 4 semanas', description: '28 dias hasta la ultima fecha con ventas, contra los 28 anteriores.', inputs: ['ventas'], fn: (ventas) => {
  if (!ventas.length) return [];
  const hasta = ventas.reduce((m, r) => r.fecha > m ? r.fecha : m, '');
  const menos = (n) => new Date(Date.parse(hasta) - n * 864e5).toISOString().slice(0, 10);
  const a = ventas.filter((r) => r.fecha >= menos(27)), b = ventas.filter((r) => r.fecha >= menos(55) && r.fecha < menos(27));
  const suma = (l) => l.reduce((s, r) => s + r.total, 0), u = a.filter((r) => r.canal === 'Uber Eats'), m = a.filter((r) => r.canal !== 'Uber Eats');
  return [{hasta, ventas: suma(a), previas: suma(b), cambioPct: suma(b) ? (suma(a) / suma(b) - 1) * 100 : null, pedidos: a.length, ticketMesa: m.length ? suma(m) / m.length : null, ticketUber: u.length ? suma(u) / u.length : null, uberPct: suma(u) / suma(a) * 100}];
}});
dash.calc('semanal', {title: 'Ventas por semana', description: 'Suma por semana de lunes a domingo y canal.', inputs: ['ventas'], fn: (ventas) => {
  const s = {};
  for (const r of ventas) { const t = Date.parse(r.fecha), k = new Date(t - (new Date(t).getUTCDay() + 6) % 7 * 864e5).toISOString().slice(0, 10); s[k] = s[k] || {semana: k, local: 0, uber: 0}; s[k][r.canal === 'Uber Eats' ? 'uber' : 'local'] += r.total; }
  return Object.values(s).sort((a, b) => a.semana < b.semana ? -1 : 1);
}});
dash.calc('pordia', {title: 'Promedio por dia de la semana', description: 'Venta del dia entre los dias con ventas. Los martes cierran y no se muestran.', inputs: ['ventas'], fn: (ventas) => {
  const d = {};
  for (const r of ventas) { const n = new Date(Date.parse(r.fecha)).getUTCDay(); d[n] = d[n] || {t: 0, f: new Set()}; d[n].t += r.total; d[n].f.add(r.fecha); }
  return [[1, 'Lunes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo']].filter(([n]) => d[n]).map(([n, dia]) => ({dia, promedio: d[n].t / d[n].f.size, dias: d[n].f.size}));
}});
dash.calc('revision', {title: 'Comandas repetidas', description: 'Renglones iguales en fecha, hora, mesa, total y forma de pago.', inputs: ['ventas'], fn: (ventas) => {
  const v = new Set(); let repetidas = 0, monto = 0;
  for (const r of ventas) { const k = [r.fecha, r.hora, r.mesa, r.total, r.propina, r.metodo].join('|'); if (v.has(k)) { repetidas++; monto += r.total; } else v.add(k); }
  return [{repetidas, monto}];
}});
dash.calc('diario', {title: 'Venta diaria completa', description: 'Historial de Wansoft hasta mayo de 2026 y el registro propio desde junio.', inputs: ['historial', 'ventas'], fn: (historial, ventas) => {
  const d = {};
  for (const r of ventas) if (r.fecha >= '2026-06-01') { const x = d[r.fecha] = d[r.fecha] || {fecha: r.fecha, local: 0, apps: 0, ordenes: 0}; x[r.canal === 'Uber Eats' ? 'apps' : 'local'] += r.total; x.ordenes++; }
  return historial.map((r) => ({...r, apps: (r.apps || 0) * dep(r.fecha)})).concat(Object.values(d).sort((a, b) => a.fecha < b.fecha ? -1 : 1));
}});
dash.calc('mensual', {title: 'Ventas por mes', description: 'Suma por mes y canal.', inputs: ['diario'], fn: (diario) => {
  const m = {};
  for (const r of diario) { const k = r.fecha.slice(0, 7); m[k] = m[k] || {mes: k, local: 0, apps: 0, ordenes: 0}; m[k].local += r.local; m[k].apps += r.apps; m[k].ordenes += r.ordenes || 0; }
  return Object.values(m).sort((a, b) => a.mes < b.mes ? -1 : 1);
}});
dash.calc('anual', {title: 'Ventas por año', description: 'El ticket solo usa dias con numero de ordenes.', inputs: ['diario'], fn: (diario) => {
  const y = {};
  for (const r of diario) { const k = r.fecha.slice(0, 4), v = r.local + r.apps; y[k] = y[k] || {anio: k, ventas: 0, ordenes: 0, apps: 0, con: 0}; y[k].ventas += v; y[k].apps += r.apps; if (r.ordenes) { y[k].ordenes += r.ordenes; y[k].con += v; } }
  return Object.values(y).map((x) => ({anio: x.anio, ventas: x.ventas, ordenes: x.ordenes, ticket: x.con / x.ordenes, appsPct: x.apps / x.ventas * 100}));
}});
dash.calc('mismafecha', {title: 'Año contra año', description: 'Del 1 de enero a la ultima fecha con ventas, contra los mismos dias del año anterior.', inputs: ['diario'], fn: (diario) => {
  if (!diario.length) return [];
  const f = diario[diario.length - 1].fecha, a = Number(f.slice(0, 4)), fin = f.slice(4);
  const s = (n) => diario.filter((r) => r.fecha >= n + '-01-01' && r.fecha <= n + fin).reduce((t, r) => [t[0] + r.local + r.apps, t[1] + (r.ordenes || 0)], [0, 0]);
  const x = s(a), y = s(a - 1);
  return [{este: x[0], anterior: y[0], cambioPct: (x[0] / y[0] - 1) * 100, ordenes: x[1], ordenesAnterior: y[1], ordenesPct: (x[1] / y[1] - 1) * 100}];
}});
dash.calc('avance', {title: 'Avance y pace', description: 'Dia, semana, mes y año hasta el ultimo dia con corte, contra el mismo avance del periodo anterior. El cierre suma el promedio por dia de la semana de las ultimas 8 semanas.', inputs: ['diario'], fn: (diario) => {
  if (!diario.length) return [];
  const dia = 864e5, iso = (t) => new Date(t).toISOString().slice(0, 10), T = {};
  for (const r of diario) T[r.fecha] = (T[r.fecha] || 0) + r.local + r.apps;
  const hasta = Object.keys(T).sort().pop(), h = Date.parse(hasta), [a, m, d] = hasta.split('-').map(Number), ds = (t) => new Date(t).getUTCDay();
  const suma = (x, y) => { let s = 0; for (let t = x; t <= y; t += dia) s += T[iso(t)] || 0; return s; };
  const tipico = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 56; i++) tipico[ds(h - i * dia)] += (T[iso(h - i * dia)] || 0) / 8;
  const falta = (fin) => { let s = 0; for (let t = h + dia; t <= fin; t += dia) s += tipico[ds(t)]; return s; };
  const u = (y, k, n) => Date.UTC(y, k, Math.min(n, new Date(Date.UTC(y, k + 1, 0)).getUTCDate())), lunes = h - (ds(h) + 6) % 7 * dia, pm = new Date(Date.UTC(a, m - 2, 1)), py = pm.getUTCFullYear(), pk = pm.getUTCMonth();
  return [['dia', h, h, h - 7 * dia, h - 7 * dia], ['semana', lunes, lunes + 6 * dia, lunes - 7 * dia, h - 7 * dia, lunes - dia], ['mes', u(a, m - 1, 1), u(a, m - 1, 31), u(py, pk, 1), u(py, pk, d), u(py, pk, 31)], ['anio', u(a, 0, 1), u(a, 11, 31), u(a - 1, 0, 1), u(a - 1, m - 1, d), u(a - 1, 11, 31)]].map(([id, ini, fin, pi, pf, pc]) => {
    const venta = suma(ini, h), antes = suma(pi, pf), cierre = pc ? venta + falta(fin) : null, antesCierre = pc ? suma(pi, pc) : null, cam = (x, y) => y ? (x / y - 1) * 100 : null;
    return {id, desde: iso(ini), hasta, venta, antesDesde: iso(pi), antesHasta: iso(pf), antes, cambioPct: cam(venta, antes), cierre, antesCierre, cierrePct: pc ? cam(cierre, antesCierre) : null};
  });
}});
dash.calc('canales', {title: 'Pedidos y ticket por canal', description: '28 dias hasta el ultimo corte, contra los 28 anteriores.', inputs: ['ventas'], fn: (ventas) => {
  const hasta = ventas.reduce((m, r) => r.fecha > m ? r.fecha : m, ''); if (!hasta) return [];
  const menos = (n) => new Date(Date.parse(hasta) - n * 864e5).toISOString().slice(0, 10), a = menos(27), b = menos(55), pct = (x, y) => y ? (x / y - 1) * 100 : null;
  return ['Local', 'Uber'].map((canal) => {
    const de = ventas.filter((r) => (r.canal === 'Uber Eats') === (canal === 'Uber')), x = de.filter((r) => r.fecha >= a), y = de.filter((r) => r.fecha >= b && r.fecha < a), s = (l) => l.reduce((t, r) => t + r.total, 0);
    const ticket = x.length ? s(x) / x.length : null, ticketAntes = y.length ? s(y) / y.length : null;
    return {canal, n: x.length, nAntes: y.length, nPct: pct(x.length, y.length), venta: s(x), ventaAntes: s(y), ventaPct: pct(s(x), s(y)), ticket, ticketAntes, ticketPct: pct(ticket, ticketAntes)};
  });
}});
dash.calc('puente', {title: 'Por que se movio la venta', description: 'El cambio de cada canal, separado en numero de pedidos (al ticket anterior) y ticket (con los pedidos de ahora).', inputs: ['canales'], fn: (canales) => {
  if (canales.length < 2) return []; const [l, u] = canales, ef = (c) => [(c.n - c.nAntes) * (c.ticketAntes || 0), ((c.ticket || 0) - (c.ticketAntes || 0)) * c.n];
  const [ln, lt] = ef(l), [un, ut] = ef(u);
  return [{paso: '4 semanas previas', valor: l.ventaAntes + u.ventaAntes, total: true}, {paso: 'Número de mesas', valor: ln}, {paso: 'Ticket en local', valor: lt}, {paso: 'Número de pedidos de Uber', valor: un}, {paso: 'Ticket en Uber', valor: ut}, {paso: 'Últimas 4 semanas', valor: l.venta + u.venta, total: true}];
}});
dash.calc('ticketsem', {title: 'Ticket promedio por semana', description: 'Venta entre comandas, por semana de lunes a domingo, ultimas 16.', inputs: ['ventas'], fn: (ventas) => {
  const s = {};
  for (const r of ventas) { const t = Date.parse(r.fecha), k = new Date(t - (new Date(t).getUTCDay() + 6) % 7 * 864e5).toISOString().slice(0, 10), x = s[k] = s[k] || {semana: k, l: [0, 0], u: [0, 0]}, c = x[r.canal === 'Uber Eats' ? 'u' : 'l']; c[0] += r.total; c[1]++; }
  return Object.values(s).sort((a, b) => a.semana < b.semana ? -1 : 1).slice(-16).map((x) => ({semana: x.semana, local: x.l[1] ? x.l[0] / x.l[1] : null, uber: x.u[1] ? x.u[0] / x.u[1] : null, mesas: x.l[1], pedidos: x.u[1]}));
}});
dash.calc('rangos', {title: 'Pedidos por monto', description: 'Cuantas comandas caen en cada rango, 28 dias.', inputs: ['ventas'], fn: (ventas) => {
  const hasta = ventas.reduce((m, r) => r.fecha > m ? r.fecha : m, ''); if (!hasta) return [];
  const a = new Date(Date.parse(hasta) - 27 * 864e5).toISOString().slice(0, 10), R = [['Menos de $100', 0, 100], ['$100 a $199', 100, 200], ['$200 a $299', 200, 300], ['$300 a $399', 300, 400], ['$400 a $599', 400, 600], ['$600 o más', 600, 1e9]];
  return R.map(([rango, x, y]) => { const v = ventas.filter((r) => r.fecha >= a && r.total >= x && r.total < y), u = v.filter((r) => r.canal === 'Uber Eats').length; return {rango, local: v.length - u, uber: u}; });
}});
dash.calc('calendario', {title: 'Venta por dia', description: 'Venta de cada dia de las ultimas 12 semanas.', inputs: ['ventas'], fn: (ventas) => {
  const T = {}; let hasta = ''; for (const r of ventas) { T[r.fecha] = (T[r.fecha] || 0) + r.total; if (r.fecha > hasta) hasta = r.fecha; } if (!hasta) return [];
  const h = Date.parse(hasta), lunes = h - (new Date(h).getUTCDay() + 6) % 7 * 864e5, o = [];
  for (let i = 0; i < 84; i++) { const t = lunes - 77 * 864e5 + i * 864e5, f = new Date(t).toISOString().slice(0, 10); o.push({fecha: f, venta: t > h ? null : T[f] || 0}); }
  return o;
}});
dash.calc('platillos', {title: 'Platillos vendidos', description: 'Piezas e importe por platillo, 28 dias contra los 28 anteriores. Junta los nombres que cambian entre local y Uber.', inputs: ['productos'], fn: (productos) => {
  const hasta = productos.reduce((m, r) => r.fecha > m ? r.fecha : m, ''); if (!hasta) return [];
  const menos = (n) => new Date(Date.parse(hasta) - n * 864e5).toISOString().slice(0, 10), a = menos(27), b = menos(55), P = {};
  const nombre = (s) => s.replace(/^Orden Tacos Suaves (\d) pzas$/, 'Taco Suave Orden $1').replace(/^Coca-Cola$/, 'Coca-Cola Regular').replace('Coca-Cola S/A', 'Coca-Cola Zero').replace('Sidral Mundet', 'Mundet').replace('Topo Chico 600ml', 'Topo Chico').replace('Consome', 'Consomé').replace('Maiz', 'Maíz').replace(/Orden (\d)$/, 'orden de $1').replace('Individual', 'individual').replace(/(\d+)ml$/, '$1 ml');
  const tipo = (s) => /^Extra/.test(s) ? 'extra' : /Coca|Sprite|Mundet|Valle|Topo|Electrolit|Agua|Cafe|Suero/.test(s) ? 'bebida' : 'comida';
  for (const r of productos) { if (r.fecha < b) continue; const n = nombre(r.producto), x = P[n] = P[n] || {producto: n, tipo: tipo(n), piezas: 0, antes: 0, importe: 0, local: 0, uber: 0, piezasLocal: 0, piezasUber: 0}, u = r.canal === 'Uber Eats'; if (r.fecha >= a) { x.piezas += r.cantidad; x.importe += r.importe; x[u ? 'uber' : 'local'] += r.importe; x[u ? 'piezasUber' : 'piezasLocal'] += r.cantidad; } else x.antes += r.cantidad; }
  return Object.values(P).map((x) => ({...x, cambioPct: x.antes ? (x.piezas / x.antes - 1) * 100 : null})).sort((p, q) => q.importe - p.importe);
}});
dash.calc('menos', {title: 'Menos vendidos', description: 'Comida del menu con menos piezas en 56 dias, tambien la que no se vendio.', inputs: ['platillos', 'menuactual'], fn: (platillos, menu) => {
  const nombre = (s) => s.replace(/^Orden Tacos Suaves (\d) pzas$/, 'Taco Suave Orden $1').replace('Consome', 'Consomé').replace('Maiz', 'Maíz').replace(/Orden (\d)$/, 'orden de $1').replace('Individual', 'individual').replace(/(\d+)ml$/, '$1 ml');
  const M = {}; for (const r of menu) if (r.grupo === 'Birria' && !/^Extra/.test(r.producto)) { const n = nombre(r.producto); M[n] = M[n] || {producto: n, piezas: 0, donde: []}; const c = r.canal === 'Uber Eats' ? 'Uber' : 'local'; if (!M[n].donde.includes(c)) M[n].donde.push(c); }
  for (const p of platillos) if (M[p.producto]) M[p.producto].piezas = p.piezas + p.antes;
  return Object.values(M).map((x) => ({producto: x.producto, piezas: x.piezas, donde: x.donde.join(' y ')})).sort((a, b) => a.piezas - b.piezas).slice(0, 8);
}});
dash.calc('ganancia', {title: 'Ganancia por platillo', description: 'Precio promedio registrado menos el costo de la receta, por las piezas de 28 dias. Misma formula que la pagina de Costos.', inputs: ['productos', 'costoplatillos', 'costorenglones', 'costoinsumos', 'costopreps', 'costosalidas', 'costoconfig'], fn: (productos, platillos, renglones, insumos, preps, salidas, config) => {
  const cfg = Object.fromEntries(config.map((c) => [c.dato, c.valor])), U = {}, de = (id, tipo) => renglones.filter((r) => r.de === id && r.tipo === tipo && r.ref);
  for (const i of insumos) U[i.id] = i.cantidad ? i.costo / i.cantidad : 0;
  for (const p of preps) { const t = de(p.id, 'ing').reduce((s, r) => s + (U[r.ref] || 0) * r.cantidad, 0) * (1 + p.merma / 100); for (const s of salidas) if (s.prep === p.id) U[s.id] = t * s.pct / 100 / s.rinde; }
  const costo = (id) => { let a = 0, e = 0; for (const r of de(id, 'ing')) { if (/^D\d/.test(r.ref)) { const [x, y] = costo(r.ref); a += x * r.cantidad; e += y * r.cantidad; } else a += (U[r.ref] || 0) * r.cantidad; } for (const r of de(id, 'emp')) e += (U[r.ref] || 0) * r.cantidad; return [a, e]; };
  const hasta = productos.reduce((m, r) => r.fecha > m ? r.fecha : m, ''); if (!hasta) return [];
  const desde = new Date(Date.parse(hasta) - 27 * 864e5).toISOString().slice(0, 10), igual = (s) => s.replace('Harina', 'Maiz');
  return platillos.filter((p) => !/^Refresco/.test(p.nombre)).map((p) => {
    const [a, e] = costo(p.id), c = (a + e + a * (cfg.merma || 0) / 100) * (1 + (cfg.tarjeta || 0) / 100), v = productos.filter((r) => r.fecha >= desde && igual(r.producto) === (r.canal === 'Uber Eats' ? p.menuUber : p.menuLocal));
    const piezas = v.reduce((s, r) => s + r.cantidad, 0), venta = v.reduce((s, r) => s + r.importe, 0), g = venta - c * piezas;
    return {platillo: p.nombre.replace('Consome', 'Consomé').replace('Litro', '1 litro').replace(/(\d+)ml/, '$1 ml'), piezas, costo: c, ganancia: g, porPieza: piezas ? g / piezas : null, margenPct: venta ? g / venta * 100 : null};
  }).filter((x) => x.piezas).sort((x, y) => y.ganancia - x.ganancia);
}});
dash.calc('bebidas', {title: 'Mesas que piden bebida', description: 'Comandas de local con al menos una bebida, 28 dias.', inputs: ['productos'], fn: (productos) => {
  const hasta = productos.reduce((m, r) => r.fecha > m ? r.fecha : m, ''); if (!hasta) return [];
  const a = new Date(Date.parse(hasta) - 27 * 864e5).toISOString().slice(0, 10), O = {}; let pz = 0, imp = 0;
  for (const r of productos) if (r.fecha >= a && r.canal !== 'Uber Eats') { const k = r.fecha + r.hora + r.mesa, b = /Coca|Sprite|Mundet|Valle|Topo|Electrolit|Agua|Cafe|Suero/.test(r.producto); O[k] = O[k] || b; if (b) { pz += r.cantidad; imp += r.importe; } }
  const n = Object.keys(O).length, con = Object.values(O).filter(Boolean).length; return [{mesas: n, con, pct: n ? con / n * 100 : null, precio: pz ? imp / pz : null}];
}});
dash.calc('semanafin', {title: 'Fin de semana contra entre semana', description: 'Venta de 28 dias por dia de la semana.', inputs: ['calendario'], fn: (calendario) => {
  const d = calendario.filter((r) => r.venta != null).slice(-28), dia = (f) => new Date(Date.parse(f)).getUTCDay(), s = (l) => l.reduce((t, r) => t + r.venta, 0), total = s(d); if (!total) return [];
  const N = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], fin = d.filter((r) => [0, 6].includes(dia(r.fecha))), entre = d.filter((r) => [1, 3, 4, 5].includes(dia(r.fecha)));
  const por = [1, 3, 4, 5].map((n) => ({n: N[n], v: s(d.filter((r) => dia(r.fecha) === n)) / 4})).sort((a, b) => a.v - b.v);
  return [{finPct: s(fin) / total * 100, finDia: s(fin) / 8, entreDia: s(entre) / 16, entreTotal: s(entre), flojo: por[0].n}];
}});
dash.calc('lectura', {title: 'Lectura', description: 'Frases armadas con los numeros de los otros calculos.', inputs: ['canales', 'puente', 'platillos', 'semanafin'], fn: (canales, puente, platillos, semanafin) => {
  if (canales.length < 2 || !platillos.length || !semanafin.length) return [];
  const $ = (n) => '$' + Math.round(Math.abs(n)).toLocaleString('es-MX'), p = (n) => Math.abs(n).toFixed(1) + '%', [l, u] = canales, sf = semanafin[0], o = [], v = l.venta + u.venta, a = l.ventaAntes + u.ventaAntes, sube = v >= a;
  const m = puente.slice(1, 5).filter((x) => sube ? x.valor > 0 : x.valor < 0).sort((x, y) => Math.abs(y.valor) - Math.abs(x.valor))[0];
  const frase = {'Número de mesas': 'el número de mesas', 'Ticket en local': 'el ticket en local', 'Número de pedidos de Uber': 'el número de pedidos de Uber', 'Ticket en Uber': 'el ticket de Uber'};
  o.push(`La venta ${sube ? 'subió' : 'bajó'} ${p((v / a - 1) * 100)}, ${$(v - a)} ${sube ? 'más' : 'menos'}. Lo que más pesó fue ${m ? frase[m.paso] : 'un poco de todo'}${m ? `, con ${$(m.valor)}` : ''}.`);
  o.push(`Uber trae ${Math.round(u.venta / v * 100)}% de la venta y ${u.ventaPct < 0 ? 'cayó' : 'creció'} ${p(u.ventaPct)}. El local ${l.ventaPct < 0 ? 'cayó' : 'creció'} ${p(l.ventaPct)}, con ${l.n} mesas contra ${l.nAntes}.`);
  const t = platillos[0]; o.push(`${t.producto} es ${Math.round(t.importe / v * 100)}% de la venta: ${Math.round(t.piezas)} piezas, contra ${Math.round(t.antes)} en las 4 semanas previas.`);
  const c = platillos.filter((x) => x.tipo === 'comida' && x.antes >= 15).sort((x, y) => (x.piezas - x.antes) - (y.piezas - y.antes))[0]; if (c && c.piezas < c.antes) o.push(`Lo que más cayó fue ${c.producto}: de ${Math.round(c.antes)} a ${Math.round(c.piezas)} piezas.`);
  o.push(`Sábado y domingo hacen ${Math.round(sf.finPct)}% de la venta. Un día de fin de semana vende ${$(sf.finDia)} y uno entre semana ${$(sf.entreDia)}.`);
  return o.map((texto) => ({texto}));
}});
dash.calc('recomendaciones', {title: 'Recomendaciones', description: 'Reglas fijas sobre los otros calculos. Cada una sale solo cuando sus numeros la justifican.', inputs: ['canales', 'platillos', 'semanafin', 'bebidas', 'menos'], fn: (canales, platillos, semanafin, bebidas, menos) => {
  if (canales.length < 2 || !platillos.length || !semanafin.length) return [];
  const $ = (n) => '$' + Math.round(n).toLocaleString('es-MX'), [l, u] = canales, sf = semanafin[0], b = bebidas[0], v = l.venta + u.venta, o = [], pz = (n, k) => { const x = platillos.find((q) => q.producto === n); return x ? Math.round(x[k]) : 0; };
  if (u.ticketPct < -3) o.push({titulo: 'Recupera el ticket de Uber', porque: `Bajó de ${$(u.ticketAntes)} a ${$(u.ticket)} por pedido, con ${u.n} pedidos contra ${u.nAntes}.`, hacer: `Sube Combo para Dos y Combo Completo al inicio del menú de Uber, con buena foto. En 4 semanas salieron ${pz('Combo para Dos', 'piezasUber')} y ${pz('Combo Completo', 'piezasUber')} por ahí.`, vale: (u.ticketAntes - u.ticket) * u.n, nota: 'si el ticket regresa a donde estaba'});
  if (l.ticketPct < -5) o.push({titulo: 'Sube el ticket en mesa', porque: `Bajó de ${$(l.ticketAntes)} a ${$(l.ticket)} por mesa, aunque hubo ${l.n} mesas contra ${l.nAntes}.`, hacer: 'Que el mesero ofrezca consomé y una orden al centro antes de cerrar la comanda.', vale: (l.ticketAntes - l.ticket) * l.n, nota: 'si el ticket regresa a donde estaba'});
  if (sf.entreDia < sf.finDia * .5) o.push({titulo: 'Mueve los días flojos', porque: `Un día entre semana vende ${$(sf.entreDia)} contra ${$(sf.finDia)} en fin de semana. El más flojo es el ${sf.flojo}.`, hacer: `Prueba en Uber el consomé gratis desde $400 solo el ${sf.flojo} durante 4 semanas y compárala aquí. No hagas descuentos en sábado o domingo: ya se venden solos.`, vale: sf.entreTotal * .15, nota: 'si entre semana sube 15%'});
  if (b && b.mesas >= 20 && b.pct < 75) o.push({titulo: 'Ofrece bebida en cada mesa', porque: `${Math.round(b.pct)}% de las mesas pidió algo de tomar. Quedaron ${b.mesas - b.con} sin bebida.`, hacer: 'Que sea la primera pregunta del mesero. Es lo más fácil de agregar a la cuenta.', vale: (b.mesas - b.con) / 2 * 2 * (b.precio || 0), nota: 'si la mitad de esas mesas pide dos'});
  const t = platillos[0]; if (t.importe / v > .25) o.push({titulo: `No dependas del ${t.producto}`, porque: `Es ${Math.round(t.importe / v * 100)}% de la venta. Si sube su costo o Uber lo esconde, lo resienten completo.`, hacer: 'Revisa su receta y su costo antes que los demás, y dale foto y lugar a un segundo platillo fuerte.', vale: null, nota: ''});
  const cero = menos.filter((x) => !x.piezas); if (cero.length) o.push({titulo: 'Limpia el menú', porque: `${cero.length === 1 ? 'Un platillo no vendió' : cero.length + ' platillos no vendieron'} nada en 8 semanas: ${cero.map((x) => x.producto).join(', ')}.`, hacer: 'Quítalos o relánzalos con foto y precio nuevo.', vale: null, nota: ''});
  return o.sort((x, y) => (y.vale || 0) - (x.vale || 0)).slice(0, 6);
}});
dash.calc('horas', {title: 'Comandas de local por hora', description: 'Mesas y para llevar por hora de captura, 84 dias. Sin Uber.', inputs: ['ventas'], fn: (ventas) => {
  const hasta = ventas.reduce((m, r) => r.fecha > m ? r.fecha : m, ''); if (!hasta) return [];
  const a = new Date(Date.parse(hasta) - 83 * 864e5).toISOString().slice(0, 10), H = {};
  for (const r of ventas) { if (r.fecha < a || r.canal === 'Uber Eats') continue; const m = /(\d+):(\d+)\s*([ap])/i.exec(r.hora || ''); if (!m) continue; const h = Number(m[1]) % 12 + (m[3].toLowerCase() === 'p' ? 12 : 0), x = H[h] = H[h] || {hora: h, semana: 0, fin: 0, venta: 0}; x[[0, 6].includes(new Date(Date.parse(r.fecha)).getUTCDay()) ? 'fin' : 'semana']++; x.venta += r.total; }
  return Object.values(H).sort((x, y) => x.hora - y.hora).map((x) => ({...x, ticket: x.venta / (x.semana + x.fin)}));
}});
const peso = (n) => '$' + Math.round(n).toLocaleString('es-MX');
const fecha = (s, o) => new Date(s).toLocaleDateString('es-MX', {timeZone: 'UTC', day: 'numeric', month: 'short', ...o});
const uno = (nombre, src, campo, f) => dash.draw(nombre, (el) => { const g = dash.data(src), x = g.status === 'ok' && g.data[0] ? g.data[0][campo] : null; el.textContent = x == null ? '—' : f(x); });
uno('k-ventas', 'resumen', 'ventas', peso);
uno('k-hasta', 'resumen', 'hasta', (s) => fecha(s, {month: 'long'}));
uno('k-rep', 'revision', 'repetidas', String); uno('k-repm', 'revision', 'monto', peso);
const signo = (n) => (n > 0 ? '+' : '') + Math.round(n) + '%';
for (const [id, k] of [['a-ano', 0], ['a-anterior', 1]]) dash.draw(id, (e) => { const h = (dash.data('avance').data || []).find((a) => a.id === 'anio'); if (h) e.textContent = h.hasta.slice(0, 4) - k; });
uno('a-hoy', 'mismafecha', 'este', peso); uno('a-antes', 'mismafecha', 'anterior', peso);
uno('a-cam', 'mismafecha', 'cambioPct', signo); uno('a-ord', 'mismafecha', 'ordenesPct', signo);
dash.draw('anios', (el) => {
  const g = dash.data('anual'); if (g.status !== 'ok') { el.replaceChildren(); return; }
  el.replaceChildren(...[...g.data].reverse().map((r) => { const t = document.createElement('tr'); [r.anio, peso(r.ventas), r.ordenes.toLocaleString('es-MX'), peso(r.ticket), r.appsPct ? Math.round(r.appsPct) + '%' : 'Sin dato'].forEach((v) => { const c = document.createElement('td'); c.textContent = v; t.append(c); }); return t; }));
});
dash.draw('meses', (el) => {
  const d = listo(el, 'mensual'); if (!d) return;
  const max = Math.max(...d.map((r) => r.local + r.apps), 1), tip = nodo('p', 'rl-tip'), w = nodo('div', 'rl-sem'), eje = nodo('div', 'rl-eje'); w.style.gap = '1px';
  const mes = (s) => new Date(s + '-15').toLocaleDateString('es-MX', {timeZone: 'UTC', month: 'long', year: 'numeric'});
  const ver = (r) => { tip.textContent = mes(r.mes) + ': ' + peso(r.local + r.apps) + (r.apps ? ' (local ' + peso(r.local) + ', apps ' + peso(r.apps) + ')' : ''); };
  d.forEach((r) => { const b = nodo('button', 'rl-col'), u = nodo('span'), m = nodo('span'); b.type = 'button'; b.setAttribute('aria-label', mes(r.mes) + ', ' + peso(r.local + r.apps)); u.style.cssText = 'background:var(--uber);height:' + r.apps / max * 100 + '%'; m.style.cssText = 'background:var(--mesa);height:' + r.local / max * 100 + '%'; b.append(u, m); b.onpointerenter = b.onfocus = b.onclick = () => ver(r); w.append(b); });
  if (d.length) { ver(d[d.length - 1]); [d[0], d[Math.floor(d.length / 2)], d[d.length - 1]].forEach((r) => eje.append(nodo('span', '', mes(r.mes)))); }
  el.replaceChildren(tip, w, eje);
});
const nodo = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
const listo = (el, src) => { const g = dash.data(src); if (g.status === 'ok') return g.data; el.replaceChildren(nodo('p', 'rl-m', g.status === 'error' ? 'No se pudo leer el Sheet.' : '—')); return null; };
dash.draw('semanas', (el) => {
  const d = listo(el, 'semanal'); if (!d) return;
  const max = Math.max(...d.map((r) => r.local + r.uber), 1), tip = nodo('p', 'rl-tip'), w = nodo('div', 'rl-sem'), eje = nodo('div', 'rl-eje');
  const ver = (r) => { tip.textContent = 'Semana del ' + fecha(r.semana) + ': ' + peso(r.local + r.uber) + ' (local ' + peso(r.local) + ', Uber ' + peso(r.uber) + ')'; };
  d.forEach((r) => { const b = nodo('button', 'rl-col'), u = nodo('span'), m = nodo('span'); b.type = 'button'; b.setAttribute('aria-label', 'Semana del ' + fecha(r.semana) + ', ' + peso(r.local + r.uber));
    u.style.cssText = 'background:var(--uber);height:' + r.uber / max * 100 + '%;border-radius:3px 3px 0 0'; m.style.cssText = 'background:var(--mesa);margin-top:1px;height:' + r.local / max * 100 + '%';
    b.append(u, m); b.onpointerenter = b.onfocus = b.onclick = () => ver(r); w.append(b); });
  if (d.length) { ver(d[d.length - 1]); [d[0], d[Math.floor(d.length / 2)], d[d.length - 1]].forEach((r) => eje.append(nodo('span', '', fecha(r.semana)))); }
  el.replaceChildren(tip, w, eje);
});
const barras = (nombre, src, a, b, extra) => dash.draw(nombre, (el) => {
  const d = listo(el, src); if (!d) return; const max = Math.max(...d.map((r) => r[b]), 1);
  el.replaceChildren(...d.map((r) => { const f = nodo('div', 'rl-b'), t = nodo('div'), c = nodo('div', 'rl-t'), s = nodo('span'); t.append(nodo('span', '', r[a] + (extra ? extra(r) : '')), nodo('b', '', peso(r[b]))); s.style.cssText = 'width:' + r[b] / max * 100 + '%;background:var(--mesa)'; c.append(s); f.append(t, c); return f; }));
});
barras('dias', 'pordia', 'dia', 'promedio');
const rango = (a, b) => a === b ? new Date(a).toLocaleDateString('es-MX', {timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long'}) : a.slice(5, 7) === b.slice(5, 7) ? 'del ' + Number(a.slice(8)) + ' al ' + fecha(b, {month: 'long'}) : 'del ' + fecha(a) + ' al ' + fecha(b);
const pct = (n) => (n > 0 ? '+' : '') + n.toFixed(1) + '%';
['dia', 'semana', 'mes', 'anio'].forEach((id) => {
  const pon = (n, f, color) => dash.draw('v-' + id + '-' + n, (el) => {
    const g = dash.data('avance'), r = g.status === 'ok' && g.data ? g.data.find((x) => x.id === id) : null, v = r ? f(r) : null;
    el.textContent = v == null ? '—' : v; if (color) el.style.color = r && r[color] != null ? (r[color] < 0 ? 'var(--color-bad)' : 'var(--color-ok)') : '';
  });
  const o = (k, f) => (r) => r[k] == null ? null : f(r[k]);
  pon('fechas', (r) => { const s = rango(r.desde, r.hasta); return s[0].toUpperCase() + s.slice(1); }); pon('previas', (r) => rango(r.antesDesde, r.antesHasta));
  pon('venta', o('venta', peso)); pon('antes', o('antes', peso)); pon('cambio', o('cambioPct', pct), 'cambioPct');
  if (id !== 'dia') { pon('cierre', o('cierre', peso)); pon('cierreant', o('antesCierre', peso)); pon('cierrecam', o('cierrePct', pct), 'cierrePct'); }
});
const DD = (src, id, campo) => { const g = dash.data(src), r = g.status === 'ok' && g.data ? g.data.find((x) => x.canal === id) : null; return r ? r[campo] : null; };
const canalK = (n, id, campo, f, color) => dash.draw(n, (el) => { const v = DD('canales', id, campo); el.textContent = v == null ? '—' : f(v); if (color) el.className = v == null ? '' : v < 0 ? 'rl-dn' : 'rl-up'; });
const ent = (n) => Math.round(n).toLocaleString('es-MX');
[['l', 'Local'], ['u', 'Uber']].forEach(([k, id]) => { canalK('p-' + k, id, 'n', ent); canalK('p-' + k + 'c', id, 'nPct', pct, 1); canalK('p-' + k + 'a', id, 'nAntes', ent); canalK('t-' + k, id, 'ticket', peso); canalK('t-' + k + 'c', id, 'ticketPct', pct, 1); canalK('t-' + k + 'a', id, 'ticketAntes', peso); });
dash.draw('k-cambio', (el) => { const g = dash.data('resumen'), x = g.status === 'ok' && g.data[0] ? g.data[0].cambioPct : null; el.textContent = x == null ? '—' : pct(x); });
dash.draw('lectura', (el) => { const d = listo(el, 'lectura'); if (d) el.replaceChildren(...d.map((r) => nodo('li', '', r.texto))); });
dash.draw('recs', (el) => { const d = listo(el, 'recomendaciones'); if (!d) return; el.replaceChildren(...d.map((r) => { const a = nodo('article'); a.append(nodo('h3', '', r.titulo), nodo('p', 'rl-m', r.porque), nodo('p', '', r.hacer)); if (r.vale) a.append(nodo('p', 'rl-vale', 'Unos ' + peso(Math.round(r.vale / 100) * 100) + ' ' + r.nota)); return a; })); });
dash.draw('puente', (el) => { const d = listo(el, 'puente'); if (!d || !d.length) return;
  let ac = 0; const P = d.map((r) => { const x = r.total ? [0, r.valor] : [ac, ac + r.valor]; ac = r.total ? r.valor : ac + r.valor; return {...r, lo: Math.min(...x), hi: Math.max(...x)}; });
  const max = Math.max(...P.map((r) => r.hi)), min = Math.min(...P.filter((r) => !r.total).map((r) => r.lo)) * .9, w = (n) => Math.max(0, (n - min) / (max - min) * 100);
  el.replaceChildren(...P.map((r) => { const f = nodo('div'), t = nodo('div', 'rl-t'), s = nodo('span'); s.style.cssText = 'left:' + w(r.lo) + '%;width:' + Math.max(.6, w(r.hi) - w(r.lo)) + '%;background:' + (r.total ? 'var(--color-fg)' : r.valor < 0 ? 'var(--mesa)' : 'var(--color-ok)'); t.append(s); f.append(nodo('span', '', r.paso), nodo('b', r.total ? '' : r.valor < 0 ? 'rl-dn' : 'rl-up', r.total ? peso(r.valor) : (r.valor < 0 ? '-' : '+') + peso(Math.abs(r.valor))), t); return f; }), nodo('p', 'rl-m', 'Las barras empiezan en ' + peso(min) + ' para que se note el cambio.'));
});
const linea = (el, d) => { const W = Math.max(280, el.clientWidth), H = 210, L = 46, B = 24, NS = 'http://www.w3.org/2000/svg', mk = (t, a, x) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; return e; };
  const max = Math.ceil(Math.max(...d.flatMap((r) => [r.local || 0, r.uber || 0])) / 100) * 100, x = (i) => L + i * (W - L - 8) / Math.max(1, d.length - 1), y = (v) => 8 + (H - B - 8) * (1 - v / max), s = mk('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Ticket promedio por semana en local y en Uber'}), tip = nodo('p', 'rl-tip');
  for (let k = 0; k <= 4; k++) { const v = max * k / 4; s.append(mk('line', {x1: L, x2: W, y1: y(v), y2: y(v), style: 'stroke:var(--cds-chart-grid)'}), mk('text', {x: L - 8, y: y(v) + 4, 'text-anchor': 'end', style: 'fill:var(--cds-text-secondary);font-size:var(--cds-font-size-caption)'}, peso(v))); }
  for (const [k, c] of [['uber', 'var(--uber)'], ['local', 'var(--mesa)']]) { const p = d.map((r, i) => r[k] == null ? null : [x(i), y(r[k])]).filter(Boolean); s.append(mk('path', {d: 'M' + p.map((q) => q.join(',')).join('L'), style: `fill:none;stroke:${c};stroke-width:3`})); p.forEach((q) => s.append(mk('circle', {cx: q[0], cy: q[1], r: 3.5, style: 'fill:' + c}))); }
  [0, d.length >> 1, d.length - 1].forEach((i, j) => s.append(mk('text', {x: x(i), y: H - 4, 'text-anchor': ['start', 'middle', 'end'][j], style: 'fill:var(--cds-text-secondary);font-size:var(--cds-font-size-caption)'}, fecha(d[i].semana))));
  const g = mk('line', {y1: 8, y2: H - B, style: 'stroke:var(--ama);stroke-width:2'}), ver = (i) => { const r = d[i]; g.setAttribute('x1', x(i)); g.setAttribute('x2', x(i)); tip.textContent = 'Semana del ' + fecha(r.semana) + ': local ' + (r.local == null ? 'sin ventas' : peso(r.local)) + ' en ' + r.mesas + ' mesas, Uber ' + (r.uber == null ? 'sin ventas' : peso(r.uber)) + ' en ' + r.pedidos + ' pedidos.'; }; s.append(g);
  s.onpointermove = s.onpointerdown = (e) => { const b = s.getBoundingClientRect(), i = Math.round(((e.clientX - b.left) / b.width * W - L) / ((W - L - 8) / Math.max(1, d.length - 1))); ver(Math.max(0, Math.min(d.length - 1, i))); }; ver(d.length - 1); el.replaceChildren(tip, s); };
dash.draw('ticketsem', (el) => { const d = listo(el, 'ticketsem'); if (d && d.length) linea(el, d); });
const doble = (el, filas, max, f) => el.replaceChildren(...filas.map((r) => { const o = nodo('div', 'rl-b'), t = nodo('div'), c = nodo('div', 'rl-t'); const n = nodo('span', '', r.t); if (r.s) n.append(nodo('small', '', r.s)); if (r.c != null) n.append(' ', nodo('b', r.c < 0 ? 'rl-dn' : 'rl-up', (r.c > 0 ? '+' : '') + Math.round(r.c) + '%')); t.append(n, nodo('b', '', f(r))); [[r.l, 'var(--mesa)'], [r.u, 'var(--uber)']].forEach(([v, k]) => { const s = nodo('span'); s.style.cssText = 'width:' + (v || 0) / max * 100 + '%;background:' + k; c.append(s); }); o.append(t, c); return o; }));
dash.draw('rangos', (el) => { const d = listo(el, 'rangos'); if (d) doble(el, d.map((r) => ({t: r.rango, l: r.local, u: r.uber})), Math.max(1, ...d.map((r) => r.local + r.uber)), (r) => r.l + r.u + (r.l + r.u === 1 ? ' pedido' : ' pedidos')); });
dash.draw('top', (el) => { const d = listo(el, 'platillos'); if (!d) return; const x = d.slice(0, 10); doble(el, x.map((r) => ({t: r.producto, s: ', ' + ent(r.piezas) + ' pzas', c: r.antes >= 5 ? r.cambioPct : null, l: r.local, u: r.uber})), Math.max(1, ...x.map((r) => r.importe)), (r) => peso(r.l + r.u)); });
dash.draw('horas', (el) => { const d = listo(el, 'horas'); if (!d) return; const h12 = (h) => (h % 12 || 12) + (h < 12 ? ' am' : ' pm'); doble(el, d.map((r) => ({t: h12(r.hora) + ' a ' + h12(r.hora + 1), s: ', ticket de ' + peso(r.ticket), l: r.semana, u: r.fin})), Math.max(1, ...d.map((r) => r.semana + r.fin)), (r) => r.l + r.u + (r.l + r.u === 1 ? ' comanda' : ' comandas')); });
dash.draw('menos', (el) => { const d = listo(el, 'menos'); if (!d) return; const max = Math.max(1, ...d.map((r) => r.piezas)); el.replaceChildren(...d.map((r) => { const o = nodo('div', 'rl-b'), t = nodo('div'), c = nodo('div', 'rl-t'), s = nodo('span'), n = nodo('span', '', r.producto); n.append(nodo('small', '', ', en ' + r.donde)); t.append(n, nodo('b', r.piezas ? '' : 'rl-dn', r.piezas ? ent(r.piezas) + (r.piezas === 1 ? ' pza' : ' pzas') : 'Ninguna')); s.style.cssText = 'width:' + r.piezas / max * 100 + '%;background:var(--ama)'; c.append(s); o.append(t, c); return o; })); });
dash.draw('ganancia', (el) => { const d = listo(el, 'ganancia'); if (!d) return; const max = Math.max(1, ...d.map((r) => Math.abs(r.ganancia))); el.replaceChildren(...d.map((r) => { const o = nodo('div', 'rl-b'), t = nodo('div'), c = nodo('div', 'rl-t'), s = nodo('span'), n = nodo('span', '', r.platillo); n.append(nodo('small', '', ', deja ' + peso(r.porPieza) + ' por pieza, ' + Math.round(r.margenPct) + '%')); t.append(n, nodo('b', r.ganancia < 0 ? 'rl-dn' : '', peso(r.ganancia))); s.style.cssText = 'width:' + Math.abs(r.ganancia) / max * 100 + '%;background:' + (r.ganancia < 0 ? 'var(--mesa)' : 'var(--color-ok)'); c.append(s); o.append(t, c); return o; })); });
dash.draw('calendario', (el) => { const d = listo(el, 'calendario'); if (!d) return; const max = Math.max(1, ...d.map((r) => r.venta || 0)), tip = nodo('p', 'rl-tip'), g = nodo('div', 'rl-cal'); g.append(nodo('span'), ...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => nodo('span', '', x)));
  const largo = (f) => { const s = new Date(f).toLocaleDateString('es-MX', {timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long'}); return s[0].toUpperCase() + s.slice(1); }, ver = (r) => { tip.textContent = largo(r.fecha) + ': ' + (r.venta ? peso(r.venta) : 'sin ventas'); };
  d.forEach((r, i) => { if (i % 7 === 0) g.append(nodo('span', '', fecha(r.fecha))); const b = nodo('button', '', r.venta ? (r.venta / 1000).toFixed(1) : ''), k = r.venta ? .12 + .88 * r.venta / max : 0; b.type = 'button'; b.setAttribute('aria-label', largo(r.fecha) + ', ' + (r.venta == null ? 'pendiente' : peso(r.venta))); b.style.background = r.venta ? 'color-mix(in srgb, #D9102A ' + Math.round(k * 100) + '%, var(--color-panel))' : 'var(--cds-chart-grid)'; b.style.color = k > .7 ? '#fff' : 'var(--color-fg)'; if (r.venta == null) b.style.visibility = 'hidden'; b.onpointerenter = b.onfocus = b.onclick = () => ver(r); g.append(b); });
  ver(d.filter((r) => r.venta).pop()); el.replaceChildren(tip, g); });
['semana', 'mes', 'anio'].forEach((id) => dash.draw('v-' + id + '-barra', (el) => { const g = dash.data('avance'), r = g.status === 'ok' && g.data ? g.data.find((x) => x.id === id) : null; el.replaceChildren(); if (!r) return; const m = Math.max(r.antesCierre || 0, r.cierre), a = nodo('i'), b = nodo('i'); a.style.cssText = 'background:var(--mesa);width:' + r.venta / m * 100 + '%'; b.style.cssText = 'background:var(--ama);width:4px;top:-4px;bottom:-4px;left:calc(' + r.cierre / m * 100 + '% - 4px)'; el.append(a, b); }));
};
