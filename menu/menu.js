/* =====================================================================
menu.js · Menú general: construye las tarjetas desde modulos.js y abre
cada programa en su propio marco (iframe). Los marcos ya abiertos se
conservan ocultos, así al cambiar de programa no se pierden los datos.
La dirección guarda el programa activo (index.html#transporte).
   ===================================================================== */
(function () {
'use strict';
var MODS = window.IO_MODULOS || [];
var $ = function (id) { return document.getElementById(id); };
var frames = {};          // id → iframe ya creado
var current = null;

function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function byId(id) { return MODS.filter(function (m) { return m.id === id; })[0]; }
function url(m, page) { return encodeURI(m.carpeta) + '/' + (page || 'index.html'); }

/* ---- vista de inicio: tarjetas agrupadas ---- */
function renderHome() {
    var groups = [], h = '';
    MODS.forEach(function (m) { if (groups.indexOf(m.grupo) < 0) groups.push(m.grupo); });
    groups.forEach(function (g) {
        h += '<section class="group"><h2>' + esc(g) + '</h2><div class="cards">';
        MODS.forEach(function (m, k) {
            if (m.grupo !== g) return;
            h += '<button class="card" data-id="' + esc(m.id) + '">' + (k < 9 ? '<span class="num" title="Tecla ' + (k + 1) + '">' + (k + 1) + '</span>' : '') + '<span class="ico">' + esc(m.icono || '•') + '</span>' +
                '<h3>' + esc(m.nombre) + '</h3><p>' + esc(m.descripcion || '') + '</p><span class="folder">' + esc(m.carpeta) + '/</span></button>';
        });
        h += '</div></section>';
    });
    $('groups').innerHTML = h;
    // Atajos de teclado: solo existen para los programas 1 a 9 (una tecla por programa).
    var nk = Math.min(MODS.length, 9);
    $('keys-hint').innerHTML = nk === 0 ? '' : nk === 1 ? 'Atajo: tecla <kbd>1</kbd> en este menú.' :
        'Atajo: teclas <kbd>1</kbd>–<kbd>' + nk + '</kbd> en este menú, una por programa.';
    document.querySelectorAll('.card').forEach(function (c) { c.onclick = function () { go(c.dataset.id); }; });
}

/* ---- pestañas de la barra superior ---- */
function renderTabs() {
    $('mod-tabs').innerHTML = MODS.map(function (m) {
        return '<button class="mod-tab' + (m.id === current ? ' active' : '') + '" data-id="' + esc(m.id) + '" title="' + esc(m.descripcion || '') + '">' +
            (frames[m.id] ? '<span class="open-dot" title="Abierto"></span>' : '') + esc(m.nombre) + '</button>';
    }).join('');
    document.querySelectorAll('.mod-tab').forEach(function (b) { b.onclick = function () { go(b.dataset.id); }; });
}

/* ---- mostrar un programa o el inicio ---- */
function show(id) {
    var m = id ? byId(id) : null;
    current = m ? m.id : null;
    $('home').classList.toggle('hidden', !!m);
    $('frames').classList.toggle('hidden', !m);
    if (m && !frames[m.id]) {
        var f = document.createElement('iframe');
        f.src = url(m); f.title = m.nombre;
        $('frames').appendChild(f);
        frames[m.id] = f;
    }
    Object.keys(frames).forEach(function (k) { frames[k].classList.toggle('hidden', k !== current); });
    var nt = $('btn-newtab'), ts = $('btn-tests');
    nt.classList.toggle('hidden', !m); ts.classList.toggle('hidden', !(m && m.pruebas));
    if (m) { nt.href = url(m); ts.href = url(m, 'pruebas.html'); }
    document.title = (m ? m.nombre + ' · ' : '') + 'Investigación de Operaciones';
    renderTabs();
    if (m) frames[m.id].focus();
}
function go(id) {
    var h = id ? '#' + id : '#';
    if (location.hash === h || (!id && !location.hash)) show(id); else location.hash = h;
}
window.addEventListener('hashchange', function () { show(location.hash.slice(1) || null); });

$('btn-home').onclick = function () { go(null); };
document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input,textarea,select')) return;
    if (e.key === 'Escape' && current) { go(null); return; }
    if (!current && /^[1-9]$/.test(e.key) && MODS[+e.key - 1]) go(MODS[+e.key - 1].id);
});

renderHome();
show(byId(location.hash.slice(1)) ? location.hash.slice(1) : null);
})();
