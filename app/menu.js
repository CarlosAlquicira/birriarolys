// Birria Roly's: menu, precios y promociones que comparten mesero.html, caja.html y admin.html.
// El menu vivo se guarda en Firebase (/menu, /promos, /config). Lo de abajo es solo el punto de partida.
(function(w){
const BASE_LOCAL = [
  {cat:"Birria", items:[
    {id:"c1", n:"Plato de Birria con Carne", p:180},
    {id:"c2", n:"Consome sin Carne", v:[{l:"300ml",p:34},{l:"500ml",p:54},{l:"1 Litro",p:100}]},
    {id:"r1", n:"Ramen de Birria", p:170},
    {id:"r2", n:"Ramen de Birria con Huevo Duro", p:180},
    {id:"t1", n:"Taco Suave", v:[{l:"Individual",p:40},{l:"Orden 3",p:115},{l:"Orden 5",p:195}]},
    {id:"q1", n:"Quesabirria Maiz", v:[{l:"Individual",p:45},{l:"Orden 3",p:130},{l:"Orden 5",p:220}]},
    {id:"q2", n:"Quesabirria Harina", v:[{l:"Individual",p:45},{l:"Orden 3",p:130},{l:"Orden 5",p:220}]},
    {id:"q3", n:"Gringa de Birria", v:[{l:"Maiz",p:130},{l:"Harina",p:130}]},
    {id:"cb1", n:"Combo Ramen",         p:199},
    {id:"cb2", n:"Combo Taquero",       p:139},
    {id:"cb3", n:"Combo Quesabirrias",  p:149},
    {id:"cb4", n:"Combo Completo",      p:199},
    {id:"cb5", n:"Combo para Dos",      p:319}
  ]},
  {cat:"Bebidas", items:[
    {id:"b1", n:"Agua Fresca", v:[{l:"Medio Litro",p:35},{l:"1 Litro",p:60}]},
    {id:"b2", n:"Coca-Cola Regular", s:"355ml", p:35},
    {id:"b3", n:"Coca-Cola Zero", s:"355ml", p:35},
    {id:"b4", n:"Sprite", s:"355ml", p:35},
    {id:"b5", n:"Mundet", s:"355ml", p:35},
    {id:"b6", n:"Del Valle Guayaba", s:"355ml", p:35},
    {id:"b7", n:"Del Valle Mango", s:"355ml", p:35},
    {id:"b8", n:"Topo Chico", s:"355ml", p:35},
    {id:"b9", n:"Electrolit", s:"625ml", p:45, sabores:["Ponche de Fruta","Naranja","Limon","Uva","Mora Azul","Manzana","Maracuya"]},
    {id:"b10", n:"Cafe Americano", v:[{l:"180ml",p:40},{l:"280ml",p:50}]}
  ]}
];
// pub = precio que ve el cliente en Uber. p = lo que depositan: se calcula solo con RM.config.uber.
// El p escrito aqui es el de antes (27%) y nada mas sirve para sacar pub cuando falta.
const BASE_UBER = [
  {cat:"Birria", items:[
    {id:"ue_bg",  n:"Plato de Birria con Carne",        p:181.77},
    {id:"ue_cc",  n:"Consome sin Carne 300ml",           p:35.77},
    {id:"ue_cm",  n:"Consome sin Carne 500ml",           p:55.48},
    {id:"ue_cg",  n:"Consome sin Carne 1 Litro",         p:101.47},
    {id:"ue_rc",  n:"Ramen de Birria",                   p:171.55},
    {id:"ue_rh",  n:"Ramen de Birria con Huevo Duro",    p:181.77},
    {id:"ue_eb",  n:"Extra Birria 100g",                 p:54.59},
    {id:"ue_eh",  n:"Extra Huevo",                       p:14.72},
    {id:"ue_et",  n:"Extra Tortillas",                   p:8.59},
    {id:"ue_t1",  n:"Taco Suave Individual",             p:40.15},
    {id:"ue_t3",  n:"Orden Tacos Suaves 3 pzas",         p:120.45},
    {id:"ue_t5",  n:"Orden Tacos Suaves 5 pzas",         p:200.75},
    {id:"ue_qa",  n:"Quesabirria Maiz Individual",       p:45.26},
    {id:"ue_qh",  n:"Quesabirria Harina Individual",     p:45.26},
    {id:"ue_qa3", n:"Quesabirria Maiz Orden 3",          p:130.67},
    {id:"ue_qh3", n:"Quesabirria Harina Orden 3",        p:130.67},
    {id:"ue_qa5", n:"Quesabirria Maiz Orden 5",          p:218.27},
    {id:"ue_qh5", n:"Quesabirria Harina Orden 5",        p:218.27},
    {id:"ue_cb1", n:"Combo Ramen",        p:203.67},
    {id:"ue_cb2", n:"Combo Taquero",      p:145.27},
    {id:"ue_cb3", n:"Combo Quesabirrias", p:152.57},
    {id:"ue_cb4", n:"Combo Completo",     p:203.67},
    {id:"ue_cb5", n:"Combo para Dos",     p:327.77}
  ]},
  {cat:"Bebidas", items:[
    {id:"ue_cafe", n:"Cafe del Dia",                     p:28.35},
    {id:"ue_coca", n:"Coca-Cola",                        p:32.85},
    {id:"ue_cocs", n:"Coca-Cola S/A",                    p:32.85},
    {id:"ue_mun",  n:"Sidral Mundet",                    p:36.19},
    {id:"ue_top",  n:"Topo Chico 600ml",                 p:36.19},
    {id:"ue_sm",   n:"Suero Manzana",                    p:40.43},
    {id:"ue_su",   n:"Suero Uva",                        p:40.43}
  ]}
];
const SHEETS_URL = 'https://script.google.com/macros/s/AKfycbwx78hpXgSCvv8iEXFg1wSkgk9rpNTn0Evijp-C2Cettw4eIEg3hyf1Wu0dHsfoggwv/exec';
const r2 = n => Math.round((Number(n)+Number.EPSILON)*100)/100;
const DIAS = ['Dom','Lun','Mar','Mie','Jue','Vie','Sab'];

const RM = {
  r2, DIAS, SHEETS_URL,
  menu:{local:BASE_LOCAL, uber:BASE_UBER}, promos:{}, config:{comision:48, uber:{comision:30.5,retenciones:9,anuncios:8.5}, meseros:['Mesero 1','Mesero 2','Mesero 3']},
  fb:'', enFirebase:false,

  limpiar(m){ // Firebase no guarda listas vacias
    const f = l => (l||[]).map(x=>({cat:x.cat, items:(x.items||[]).filter(Boolean)}));
    return {local:f(m.local), uber:f(m.uber)};
  },
  usar(d){
    if(d.menu){ this.menu=this.limpiar(d.menu); this.enFirebase=true; }
    this.promos=d.promos||{};
    this.config=Object.assign({}, this.config, d.config||{});
    this.uberNeto();
  },
  // Lo que Uber descuenta de cada venta: comision con IVA, retenciones de ISR e IVA y anuncios.
  // Medido con Uber Eats Manager. Las promociones no van aqui, se capturan en Promociones.
  uberNeto(){
    const u=this.config.uber||{}; this.config.comision=r2((+u.comision||0)+(+u.retenciones||0)+(+u.anuncios||0));
    for(const c of this.menu.uber) for(const i of c.items){ if(!(i.pub>0)) i.pub=Math.round(i.p/0.73); i.p=r2(i.pub*(1-this.config.comision/100)); }
  },
  arrancar(){
    try{ const g=JSON.parse(localStorage.getItem(PX+'rolys_menu')||'null'); if(g) this.usar(g); }catch(e){}
  },
  async leer(fb){
    const g = async p => { const r=await fetch(fb+p+'.json'); if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); };
    const [menu,promos,config] = await Promise.all([g('/menu'),g('/promos'),g('/config')]);
    const d={menu,promos,config};
    this.usar(d);
    try{ localStorage.setItem(PX+'rolys_menu',JSON.stringify(d)); }catch(e){}
    return d;
  },
  async guardar(fb,ruta,valor){
    const r=await fetch(fb+ruta+'.json',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(valor)});
    if(!r.ok) throw new Error('HTTP '+r.status);
  },

  // Movimientos (precios, altas, bajas, promos, cancelaciones) a la pestaña Movimientos de Sheets.
  // Si no hay internet se quedan en cola en este equipo.
  async registrar(movs, conMenu){
    if(PRUEBA) return true; // la prueba no escribe en Sheets
    const ahora=new Date();
    const fecha=ahora.toLocaleDateString('es-MX',{day:'2-digit',month:'2-digit',year:'numeric'});
    const hora=ahora.toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'});
    const cola=JSON.parse(localStorage.getItem(PX+'rolys_cola')||'[]');
    movs.forEach(x=>cola.push([fecha,hora,x.quien||'',x.accion,x.canal||'',x.producto||'',String(x.antes??''),String(x.ahora??'')]));
    localStorage.setItem(PX+'rolys_cola',JSON.stringify(cola));
    if(!cola.length&&!conMenu||this._sube) return !cola.length;
    this._sube=true;
    const cuerpo={tipo:'admin', comandas:[], movimientos:cola};
    if(conMenu) cuerpo.menu=this.filasMenu();
    try{
      await fetch(SHEETS_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:JSON.stringify(cuerpo)});
      const queda=JSON.parse(localStorage.getItem(PX+'rolys_cola')||'[]').slice(cola.length);
      localStorage.setItem(PX+'rolys_cola',JSON.stringify(queda));
      return true;
    }catch(e){ return false; }
    finally{ this._sube=false; }
  },
  filasMenu(){
    const f=[];
    for(const canal of ['local','uber']) for(const c of this.menu[canal]) for(const i of c.items)
      for(const v of (i.v||[{l:'',p:i.p,pub:i.pub,off:i.off}]))
        f.push([canal==='uber'?'Uber Eats':'Local',c.cat,(i.n+' '+v.l).trim(),v.p,v.pub||'',(i.off||v.off)?'Agotado':'Disponible']);
    return f;
  },

  // ── PROMOCIONES ──
  vigente(p,canal,d){
    d=d||new Date();
    if(!p||!p.activa) return false;
    if(p.canal!=='ambos' && p.canal!==canal) return false;
    if(p.dias&&p.dias.length&&!p.dias.includes(d.getDay())) return false;
    const dos=n=>String(n).padStart(2,'0');
    const hoy=d.getFullYear()+'-'+dos(d.getMonth()+1)+'-'+dos(d.getDate()), hm=dos(d.getHours())+':'+dos(d.getMinutes());
    if(p.desde&&hoy<p.desde) return false;
    if(p.hasta&&hoy>p.hasta) return false;
    if(p.hdesde&&hm<p.hdesde) return false;
    if(p.hhasta&&hm>=p.hhasta) return false;
    return true;
  },
  vigentes(canal){ return Object.values(this.promos).filter(p=>this.vigente(p,canal)); },
  // Cada renglón guarda las promociones que había cuando se pidió (pv). Sin ese dato, aplican las de la comanda.
  toca(p,i){ return this.incluye(p,i.pid) && (i.pv===undefined || i.pv.includes(','+p.id+',')); },
  incluye(p,pid){ return !!pid && (p.todo || (p.ids||[]).includes(pid)); },
  porPieza(p,precio){
    if(p.tipo==='pct') return precio*p.valor/100;
    if(p.tipo==='monto') return Math.min(p.valor,precio);
    if(p.tipo==='precio') return Math.max(0,precio-p.valor);
    return 0;
  },
  textoPromo(p){
    return p.tipo==='pct'?p.valor+'% de descuento':p.tipo==='monto'?'$'+p.valor+' menos':p.tipo==='precio'?'a $'+p.valor:p.lleva+'x'+p.paga;
  },
  // Pone subtotal y comentario a cada renglon. Una sola promo por renglon: la que mas descuenta.
  // En 2x1 o 3x2 cuentan juntas las piezas de toda la comanda y sale gratis la mas barata de cada grupo.
  aplicar(items,promos){
    promos=promos||[];
    const d=items.map(i=>{
      let mejor={desc:0,p:null};
      for(const p of promos) if(p.tipo!=='nxm'&&this.toca(p,i)){
        const x=r2(this.porPieza(p,i.precio)*i.qty);
        if(x>mejor.desc) mejor={desc:x,p};
      }
      return mejor;
    });
    const tomado=new Set();
    for(const p of promos.filter(p=>p.tipo==='nxm')){
      const idx=items.map((i,k)=>k).filter(k=>this.toca(p,items[k])&&!tomado.has(k));
      const pz=[]; idx.forEach(k=>{for(let q=0;q<items[k].qty;q++)pz.push(k);});
      pz.sort((a,b)=>items[b].precio-items[a].precio);
      const desc={}; let total=0;
      for(let g=0;g+p.lleva<=pz.length;g+=p.lleva)
        for(let q=p.paga;q<p.lleva;q++){const k=pz[g+q];desc[k]=(desc[k]||0)+items[k].precio;total+=items[k].precio;}
      if(total>0 && total>=idx.reduce((s,k)=>s+d[k].desc,0))
        idx.forEach(k=>{d[k]={desc:r2(desc[k]||0),p};tomado.add(k);});
    }
    items.forEach((i,k)=>{
      if(i.com===undefined) i.com=i.comentario||'';
      const x=d[k];
      i.descuento=x.desc;
      i.subtotal=r2(i.precio*i.qty-x.desc);
      i.comentario=[i.com, x.desc>0?'Promo '+x.p.nombre+' (-$'+x.desc.toFixed(2)+')':''].filter(Boolean).join(' | ');
    });
    return r2(items.reduce((s,i)=>s+i.subtotal,0));
  }
};
// Precio al cliente de Uber donde la cuenta con 27% da exacta
BASE_UBER.forEach(c=>c.items.forEach(i=>{const x=i.p/0.73,e=Math.round(x);if(Math.abs(r2(e*0.73)-i.p)<0.006)i.pub=e;}));
RM.uberNeto();
RM.arrancar();
w.RM=RM;
})(window);
