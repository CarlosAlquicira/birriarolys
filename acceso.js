// Acceso a la base de datos: una sola cuenta con contraseña para caja y meseros.
// Cada equipo la escribe una vez. Se guarda el permiso, nunca la contraseña.
// LLAVE es la clave web pública de Firebase: solo identifica el proyecto, no da acceso.
(()=>{
const LLAVE='AIzaSyDf8mtyaA2L7N0KLVeiXPSdY8AR21xPbog',CUENTA='caja@birriarolys.com',G='rolys_acceso',real=window.fetch.bind(window);
// La base cambió de proyecto. Los equipos que guardaron la dirección anterior pasan solos a la nueva.
const VIEJA='https://birriarolys-default-rtdb.firebaseio.com',NUEVA='https://rolys-caja-default-rtdb.firebaseio.com';
window.BASE_ROLYS=NUEVA;
const esBase=u=>{try{return/\.(firebaseio\.com|firebasedatabase\.app)$/i.test(new URL(u).hostname);}catch(e){return false;}};
const lee=()=>{try{return localStorage.getItem(G)||'';}catch(e){return'';}},pon=v=>{try{v?localStorage.setItem(G,v):localStorage.removeItem(G);}catch(e){}mem=v;};
let mem=lee(),pase='',vence=0,renovando=null,pidiendo=null;
const usar=(p,r,s)=>{pase=p;vence=Date.now()+(Number(s)-120)*1000;pon(r);};
// Cambia el permiso guardado por un pase de una hora. Sin internet no borra nada: solo falla y se reintenta.
function renovar(){return renovando=renovando||(async()=>{
  const r=await real('https://securetoken.googleapis.com/v1/token?key='+LLAVE,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(mem)});
  const d=await r.json().catch(()=>({}));if(r.ok){usar(d.id_token,d.refresh_token,d.expires_in);return true;}
  if(r.status===400){const m=d.error&&d.error.message||'';if(/TOKEN_EXPIRED|USER_|INVALID_REFRESH_TOKEN|INVALID_GRANT/.test(m)){pase='';pon('');return false;}}
  throw new TypeError('No se pudo renovar el acceso');
})().finally(()=>{renovando=null;});}
async function entrar(clave){
  const r=await real('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+LLAVE,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:CUENTA,password:clave,returnSecureToken:true})});
  const d=await r.json().catch(()=>({}));if(r.ok){usar(d.idToken,d.refreshToken,d.expiresIn);return'';}
  const m=d.error&&d.error.message||'';
  return/TOO_MANY/.test(m)?'Demasiados intentos. Espera unos minutos.':/PASSWORD|CREDENTIAL|EMAIL_NOT_FOUND/.test(m)?'Esa contraseña no es. Revisa mayúsculas.':'No se pudo entrar. Intenta otra vez.';
}
function pedir(){return pidiendo=pidiendo||new Promise(ok=>{
  const d=document.createElement('dialog');d.setAttribute('aria-labelledby','accT');
  d.style.cssText='margin:auto;border:0;border-radius:10px;padding:24px;width:min(92vw,400px);background:#fff;color:#111;font:18px/1.4 Barlow,system-ui,sans-serif;box-sizing:border-box';
  d.innerHTML='<form><h2 id="accT" style="margin:0 0 6px;font-size:26px;line-height:1.2">Contraseña del sistema</h2><p style="margin:0 0 16px">Se escribe una sola vez en este equipo.</p><input type="text" name="username" autocomplete="username" value="'+CUENTA+'" hidden><label style="display:block;font-weight:600">Contraseña<input type="password" name="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" required style="display:block;width:100%;box-sizing:border-box;min-height:52px;margin-top:6px;padding:0 12px;border:2px solid #111;border-radius:6px;font:inherit;font-size:20px;background:#fff;color:#111"></label><p role="alert" style="margin:10px 0 0;color:#B3001B;font-weight:600;min-height:1.4em"></p><button style="width:100%;min-height:52px;margin-top:8px;border:0;border-radius:6px;background:#C8102E;color:#fff;font:inherit;font-weight:700;cursor:pointer">Conectar</button></form>';
  const f=d.firstChild,i=f.password,a=f.querySelector('[role=alert]'),b=f.querySelector('button');
  d.addEventListener('cancel',e=>e.preventDefault());
  f.onsubmit=async e=>{e.preventDefault();if(!i.value)return;b.disabled=true;b.textContent='Conectando';a.textContent='';let m;
    try{m=await entrar(i.value);}catch(x){m='No hay internet. Revisa la conexión.';}
    b.disabled=false;b.textContent='Conectar';if(m){a.textContent=m;i.select();return;}i.value='';d.close();d.remove();pidiendo=null;ok();};
  document.body.append(d);d.showModal();i.focus();
});}
const con=(u,p)=>{const x=new URL(u);x.searchParams.set('auth',p);return x.href;};
window.fetch=async(u,o)=>{
  if(!LLAVE||typeof u!=='string'||!esBase(u))return real(u,o);
  if(NUEVA&&u.startsWith(VIEJA))u=NUEVA+u.slice(VIEJA.length);
  if(mem&&Date.now()>vence)await renovar();
  let r=await real(pase?con(u,pase):u,o);
  if(r.status!==401)return r;
  if(pase&&mem){pase='';vence=0;if(await renovar()){r=await real(con(u,pase),o);if(r.status!==401)return r;}}
  await pedir();return real(con(u,pase),o);
};
})();
