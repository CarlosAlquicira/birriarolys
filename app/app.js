// Lo común: conexión, clave, navegación y avisos.
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const limpio=s=>String(s).replace(/[<>"`\\]/g,'').replace(/\s+/g,' ').trim();
const num=s=>{let t=String(s??'').replace(/[$\s%]/g,'');t=/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)?t.replace(/,/g,''):t.replace(',','.');if(t==='')return null;const n=Number(t);return isFinite(n)&&n>=0?n:NaN;};
const pesos=n=>{n=RM.r2(n||0);return '$'+n.toLocaleString('es-MX',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2});};
const redondo=n=>'$'+Math.round(n||0).toLocaleString('es-MX');
const S={get:k=>{try{return localStorage.getItem(PX+'rolys_'+k);}catch(e){return null;}},set:(k,v)=>{try{localStorage.setItem(PX+'rolys_'+k,v);}catch(e){}},del:k=>{try{localStorage.removeItem(PX+'rolys_'+k);}catch(e){}}};
const horaTxt=()=>new Date().toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'});
const fechaTxt=()=>new Date().toLocaleDateString('es-MX',{day:'2-digit',month:'2-digit',year:'numeric'});
// Fechas de las comandas: dd/mm/aaaa. Lo que no es de hoy se cobra y se cierra aparte.
const esHoy=c=>!c.fecha||c.fecha===fechaTxt();
const diaDe=(f,corto)=>{const[d,m,a]=String(f).split('/');return new Date(a,m-1,d).toLocaleDateString('es-MX',corto?{weekday:'short',day:'numeric',month:'short'}:{weekday:'long',day:'numeric',month:'long'});};
function toast(t,e){const x=$('toast');x.textContent=t;x.className=e?'err':'';x.hidden=false;if($('dlg').open)$('dlg').append(x);else document.body.append(x);clearTimeout(x._t);x._t=setTimeout(()=>x.hidden=true,e?5000:3000);}
function abrirDlg(t,h){$('dlgT').textContent=t;$('dlgC').innerHTML=h;if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0;}
const cerrarDlg=()=>{if($('dlg').open){$('dlg').close();document.body.append($('toast'));}}; // el aviso sigue a la vista al cerrar

const App={
  fb:'', clave:'', quien:S.get('quien')||'', dentro:false, vistas:{}, vista:'', arg:'',
  get esCaja(){return S.get('es_caja')==='1';},
  async json(ruta,opt){const r=await fetch(this.fb+ruta+'.json',opt&&{method:opt.m,headers:{'Content-Type':'application/json'},body:opt.v===undefined?undefined:JSON.stringify(opt.v)});if(!r.ok)throw new Error('HTTP '+r.status);return r.json();},
  // Bitácora de precios, promos y cancelaciones: Firebase y la pestaña Movimientos
  async anotar(L,conMenu){if(!L.length)return true;const ts=Date.now();L=L.map(m=>({quien:this.quien||'Caja',...m}));await this.json('/movimientos/'+ts,{m:'PUT',v:L.map(m=>({...m,ts}))}).catch(()=>{});return RM.registrar(L,conMenu);},
  // Guarda sobre lo último que haya en Firebase
  async cambiar(ruta,fn,movs,ok){
    if(this.ocupado)return false;this.ocupado=true;
    try{await RM.leer(this.fb);fn();await RM.guardar(this.fb,'/'+ruta,RM[ruta]);const s=await this.anotar(movs(),ruta==='menu');toast(ok+(s?'':'. Sheets se actualiza cuando vuelva internet'));return true;}
    catch(e){toast('No se guardó: '+e.message,true);await RM.leer(this.fb).catch(()=>{});return false;}
    finally{this.ocupado=false;}
  },
  ir(){
    let [v,...a]=decodeURIComponent(location.hash.slice(1)).split('/');if(!this.vistas[v])v='caja';
    this.vista=v;this.arg=a.join('/');cerrarDlg();
    const pide=!this.fb?'conectar':(v!=='caja'&&v!=='mas'&&!this.dentro)?'entrada':v;
    document.querySelectorAll('main>section').forEach(s=>s.hidden=s.id!=='v-'+pide);
    const act=innerWidth<=820&&['promos','ajustes','costos'].includes(v)?'mas':v;
    document.querySelectorAll('#lado a').forEach(x=>x.dataset.v===act?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current'));
    if(pide===v)this.vistas[v].pintar();else if(pide==='entrada'){$('quien').value=this.quien;(this.quien?$('clave'):$('quien')).focus({preventScroll:true});}
    scrollTo(0,0);
  },
  estado(ok){$('sinRed').hidden=ok||!this.fb;$('conn').textContent=!ok?'Sin conexión':this.esCaja?'Conectada, compu de la caja':'Conectada';},
  // Primera vez en la prueba: copia el menú, las promos y los ajustes de verdad. De ahí solo se lee.
  async copiar(forzar){
    if(!PRUEBA)return;if(!forzar&&await this.json('/menu'))return;
    for(const k of ['menu','promos','config']){const r=await fetch(this.real+'/'+k+'.json');if(!r.ok)throw new Error('HTTP '+r.status);const d=await r.json();if(k==='config'&&d)delete d.pin;await this.json('/'+k,{m:'PUT',v:d});}
    await RM.leer(this.fb);
  },
  async conectar(url){
    this.real=url;this.fb=url+(PRUEBA?'/prueba':'');
    try{await this.copiar();await RM.leer(this.fb);this.estado(true);}catch(e){this.estado(false);throw e;}
    finally{this.vistas.caja.empezar();RM.registrar([]);}
  },
  async entrar(){await Costos.entrar();this.dentro=true;setTimeout(()=>Gastos.subir());S.set('quien',this.quien);try{sessionStorage.setItem(PX+'rolys_clave',this.clave);}catch(e){}},
  salir(){this.dentro=false;this.clave='';try{sessionStorage.removeItem(PX+'rolys_clave');}catch(e){}location.hash='#caja';toast('Listo, se cerró en este equipo');},
  // El equipo que ya imprimía con la caja anterior sigue siendo la caja en la página nueva
  heredar(){if(PRUEBA)return;const p=S.get('print_server')||'';if(S.get('es_caja')===null&&p&&!p.includes('XXX')){S.set('es_caja','1');S.set('impresora',p);}if(!this.quien)this.quien=S.get('admin_quien')||'';},
  async arrancar(){
    this.heredar();
    $('avisoPrueba').hidden=!PRUEBA;$('dlgX').onclick=cerrarDlg;$('dlg').addEventListener('click',e=>{if(e.target===$('dlg'))cerrarDlg();});
    $('fFb').onsubmit=async e=>{e.preventDefault();const u=$('fbUrl').value.trim().replace(/\/+$/,'');if(!/^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)(\/[\w-]+)*$/i.test(u)){toast('Revisa la dirección. Termina en firebaseio.com',true);return;}
      try{const r=await fetch(u+'/menu.json');if(!r.ok)throw 0;}catch(x){toast('No se pudo conectar con esa dirección',true);return;}S.set('fb',u);await this.conectar(u).catch(()=>{});this.ir();};
    $('fIn').onsubmit=async e=>{e.preventDefault();this.quien=limpio($('quien').value);this.clave=$('clave').value.trim();if(!this.quien||!this.clave)return;const b=$('bIn');b.disabled=true;b.textContent='Entrando';
      try{await this.entrar();$('clave').value='';this.ir();}catch(x){toast(x.message,true);}finally{b.disabled=false;b.textContent='Entrar';}};
    addEventListener('hashchange',()=>{const f=()=>this.ir();if(document.startViewTransition&&!document.hidden&&!matchMedia('(prefers-reduced-motion:reduce)').matches)document.startViewTransition(f);else f();});
    addEventListener('beforeunload',e=>{if(Gastos.pendientes()||Costos.sucio()||Object.keys(Admin.cambios()).length)e.preventDefault();});
    // Lo que se quedó sin subir se vuelve a intentar solo
    const sube=()=>{RM.registrar([]);Gastos.subir();};addEventListener('online',sube);setInterval(sube,120000);
    let u=S.get('fb');if(!u)try{u=(localStorage.getItem('rolys_caja_fb')||localStorage.getItem('rolys_fb')||'').replace(/\/+$/,'');}catch(e){}
    try{this.clave=sessionStorage.getItem(PX+'rolys_clave')||'';}catch(e){}
    if(u){this.conectar(u).catch(()=>toast('No hay conexión con la base de datos',true));}
    this.ir();
    if(this.clave&&this.quien)this.entrar().then(()=>this.ir(),()=>{this.clave='';});
  }
};
App.vistas.mas={pintar(){$('v-mas').innerHTML=`<header class="tit"><h1>Más</h1></header><div class="tarj enlaces">${PRUEBA?'':'<a href="panel.html">Panel</a>'}<a href="#costos">Costos</a><a href="#promos">Promociones</a><a href="#ajustes">Ajustes</a><a href="#ajustes/movs">Movimientos</a></div>${App.dentro?'<button class="btn" id="salir">Cerrar sesión en este equipo</button>':''}`;if($('salir'))$('salir').onclick=()=>App.salir();}};
