// Navegación compartida de caja, admin y costos
(function(){
const V='https://claude.ai/artifact/F8YadLVhfALv6mrN8FjeAh';
const S=[['caja','Caja','Caja','caja.html','M3 8h18v12H3zM7 8V4h10v4M7 13h10'],
['menu','Menú','Menú','admin.html#menu','M5 4h14v16H5zM9 9h6M9 13h6'],
['promos','Promociones','Promos','admin.html#promos','M4 12V4h8l8 8-8 8zM8 8h.01'],
['costos','Costos','Costos','costos.html','M12 3v18M16 7H10a2.5 2.5 0 0 0 0 5h4a2.5 2.5 0 0 1 0 5H8'],
['ventas','Ventas','Ventas',V,'M4 20V11M10 20V5M16 20v-7M21 20H2'],
['ajustes','Ajustes','Ajustes','admin.html#ajustes','M4 7h16M4 12h16M4 17h16']];
window.marco=function(activo){
  document.getElementById('lado').innerHTML='<img class="logo" src="logo-rolys.svg" alt="Birria Roly\'s">'+S.map(([k,l,c,h,d])=>
    `<a href="${h}" data-tab="${k}" ${k===activo?'aria-current="page"':''} ${k==='ventas'?'target="_blank" rel="noopener"':''}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="${d}"/></svg><span class="largo">${l}</span><span class="corto">${c}</span></a>`).join('')+'<span class="pie" id="pieLado"></span>';
};
})();
