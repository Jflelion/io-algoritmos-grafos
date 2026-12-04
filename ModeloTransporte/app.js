/* =====================================================================
   app.js · Interfaz del Modelo de Transporte.
   Lee los datos, llama al núcleo (solver.js → window.TP) y dibuja tablas y resultados.
   ===================================================================== */
(function () {
'use strict';
var TP = window.TP, CASOS = window.TP_CASOS || [];
var $ = function (id) { return document.getElementById(id); };
var F = TP.fmtNum, V = TP.varName;
var MAXD = 12;

var state = {
    m: 3, n: 4, unit: '$',
    costs: [], supply: [], demand: [],
    allowDummy: false,
    p: null, sol: null, status: null,
    tab: 'pl', step: { nw: null, lc: null, vam: null }
};

/* ------------------------------------------------------------------ utilidades */
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function parseNum(s) {
    s = String(s == null ? '' : s).trim().replace(',', '.');
    if (s === '' || !/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return NaN;
    return Number(s);
}
function fz(v) { return F(v) + (state.unit ? ' ' + esc(state.unit) : ''); }
var toastTimer = null;
function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2600);
}
function resize(m, n) {
    var c = [];
    for (var i = 0; i < m; i++) { c.push([]); for (var j = 0; j < n; j++) c[i].push(state.costs[i] && state.costs[i][j] !== undefined ? state.costs[i][j] : ''); }
    state.costs = c;
    state.supply = Array.from({ length: m }, function (_, i) { return state.supply[i] !== undefined ? state.supply[i] : ''; });
    state.demand = Array.from({ length: n }, function (_, j) { return state.demand[j] !== undefined ? state.demand[j] : ''; });
    state.m = m; state.n = n;
}
function raw() {
    return {
        costs: state.costs.map(function (r) { return r.map(parseNum); }),
        supply: state.supply.map(parseNum), demand: state.demand.map(parseNum)
    };
}
function loadData(d) {
    state.m = d.supply.length; state.n = d.demand.length;
    state.costs = d.costs.map(function (r) { return r.map(String); });
    state.supply = d.supply.map(String); state.demand = d.demand.map(String);
    state.unit = d.unidad !== undefined ? d.unidad : (d.unit !== undefined ? d.unit : state.unit);
    state.allowDummy = false; state.p = null;
    state.step = { nw: null, lc: null, vam: null };
    $('in-m').value = state.m; $('in-n').value = state.n; $('in-unit').value = state.unit;
    renderEditor(); recompute();
}

/* ------------------------------------------------------------------ editor de datos */
var editorSig = '';
function renderEditor() {
    var p = state.p, dummy = p && p.dummy;
    var focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
    var m = state.m, n = state.n, i, j, h = '<thead><tr><th></th>';
    for (j = 0; j < n; j++) h += '<th>D' + (j + 1) + '</th>';
    if (dummy && dummy.type === 'col') h += '<th>D' + (n + 1) + '<span class="dummy-tag">ficticio</span></th>';
    h += '<th>Oferta aᵢ</th></tr></thead><tbody>';
    for (i = 0; i < m; i++) {
        h += '<tr><th class="rowh">O' + (i + 1) + '</th>';
        for (j = 0; j < n; j++) h += '<td><input type="text" inputmode="decimal" autocomplete="off" data-k="c,' + i + ',' + j + '" aria-label="Costo ' + TP.costName(i, j) + '" value="' + esc(state.costs[i][j]) + '"></td>';
        if (dummy && dummy.type === 'col') h += '<td class="ro" title="Costo 0: no se transporta realmente">0</td>';
        h += '<td class="sup"><input type="text" inputmode="decimal" autocomplete="off" data-k="a,' + i + '" aria-label="Oferta del origen ' + (i + 1) + '" value="' + esc(state.supply[i]) + '"></td></tr>';
    }
    if (dummy && dummy.type === 'row') {
        h += '<tr><th class="rowh">O' + (m + 1) + '<span class="dummy-tag">ficticio</span></th>';
        for (j = 0; j < n; j++) h += '<td class="ro">0</td>';
        h += '<td class="ro">' + F(dummy.amount) + '</td></tr>';
    }
    h += '<tr><th class="rowh">Demanda bⱼ</th>';
    for (j = 0; j < n; j++) h += '<td class="dem"><input type="text" inputmode="decimal" autocomplete="off" data-k="b,' + j + '" aria-label="Demanda del destino ' + (j + 1) + '" value="' + esc(state.demand[j]) + '"></td>';
    if (dummy && dummy.type === 'col') h += '<td class="ro">' + F(dummy.amount) + '</td>';
    h += '<td class="tot" id="tot-cell"></td></tr></tbody>';
    $('editor').innerHTML = h;
    editorSig = dummySig();
    if (focus) { var el = document.querySelector('[data-k="' + focus + '"]'); if (el) { el.focus(); var L = el.value.length; try { el.setSelectionRange(L, L); } catch (e) {} } }
    markBad();
}
function dummySig() { var d = state.p && state.p.dummy; return d ? d.type + F(d.amount) : ''; }
function markBad() {
    var r = raw();
    document.querySelectorAll('#editor input').forEach(function (el) {
        var k = el.dataset.k.split(','), v;
        if (k[0] === 'c') v = r.costs[+k[1]][+k[2]]; else if (k[0] === 'a') v = r.supply[+k[1]]; else v = r.demand[+k[1]];
        el.classList.toggle('bad', !(isFinite(v) && v >= 0));
    });
}
$('editor').addEventListener('input', function (e) {
    var k = e.target.dataset && e.target.dataset.k; if (!k) return;
    k = k.split(',');
    if (k[0] === 'c') state.costs[+k[1]][+k[2]] = e.target.value;
    else if (k[0] === 'a') state.supply[+k[1]] = e.target.value;
    else state.demand[+k[1]] = e.target.value;
    markBad(); schedule();
});
$('editor').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var all = Array.prototype.slice.call(document.querySelectorAll('#editor input'));
    var k = all.indexOf(e.target); if (k >= 0 && k < all.length - 1) { e.preventDefault(); all[k + 1].focus(); all[k + 1].select(); }
});
var timer = null;
function schedule() { clearTimeout(timer); timer = setTimeout(recompute, 220); }

/* ------------------------------------------------------------------ cálculo */
function recompute() {
    var r = raw(), v = TP.validate(r);
    state.p = null; state.sol = null;
    if (!v.ok) state.status = { kind: 'invalid', errors: v.errors };
    else {
        var t = TP.totals(r);
        if (!t.balanced && !state.allowDummy) state.status = { kind: 'unbalanced', t: t, pPlain: TP.prepare(r, false) };
        else {
            if (t.balanced) state.allowDummy = false;
            state.p = TP.prepare(r, state.allowDummy);
            state.sol = TP.solveAll(state.p);
            state.status = { kind: 'ok', t: t };
            ['nw', 'lc', 'vam'].forEach(function (k) {
                var L = state.sol[k].steps.length;
                if (state.step[k] === null || state.step[k] >= L) state.step[k] = L - 1;
            });
        }
    }
    if (dummySig() !== editorSig) renderEditor();
    renderTotals(); renderBalance(); renderResult(); renderStats(); renderTab();
}
function renderTotals() {
    var r = raw(), S = 0, D = 0, ok = true;
    r.supply.forEach(function (x) { if (isFinite(x)) S += x; else ok = false; });
    r.demand.forEach(function (x) { if (isFinite(x)) D += x; else ok = false; });
    $('tot-cell').innerHTML = 'Σa = ' + F(S) + '<br>Σb = ' + F(D);
    var chip = $('balance-chip');
    if (!ok || state.status.kind === 'invalid') { chip.className = 'balance-chip bad'; chip.textContent = 'Datos incompletos o inválidos'; }
    else if (Math.abs(S - D) <= TP.EPS * (1 + S)) { chip.className = 'balance-chip ok'; chip.textContent = 'Balanceado: Σa = Σb = ' + F(S); }
    else { chip.className = 'balance-chip warn'; chip.textContent = 'Desequilibrado: Σa = ' + F(S) + ' ≠ Σb = ' + F(D) + (state.p && state.p.dummy ? ' · con ficticio' : ''); }
}

/* ------------------------------------------------------------------ panel derecho */
function renderBalance() {
    var st = state.status, h = '';
    if (st.kind === 'invalid') {
        h = '<span class="badge bad">Revise los datos</span>';
        st.errors.slice(0, 8).forEach(function (e) { h += '<div class="msg-err">• ' + esc(e.msg) + '</div>'; });
        if (st.errors.length > 8) h += '<div class="msg-err">… y ' + (st.errors.length - 8) + ' más.</div>';
    } else {
        var t = st.t;
        h = '<dl class="kv"><dt>Oferta total Σaᵢ</dt><dd>' + F(t.S) + '</dd><dt>Demanda total Σbⱼ</dt><dd>' + F(t.D) + '</dd><dt>Diferencia</dt><dd>' + F(t.S - t.D) + '</dd></dl>';
        if (t.balanced) h += '<span class="badge ok">✓ Problema balanceado</span><div class="hint-line">La oferta total coincide con la demanda total: las restricciones son igualdades.</div>';
        else if (st.kind === 'unbalanced') {
            var colCase = t.diff > 0;
            h += '<span class="badge warn">⚠ Problema desequilibrado</span>' +
                '<div class="explain">' + (colCase ? 'Sobran ' + F(t.diff) + ' unidades de oferta.' : 'Faltan ' + F(-t.diff) + ' unidades de oferta para cubrir la demanda.') +
                ' Para aplicar los métodos se agrega ' + (colCase ? 'un <b>destino ficticio</b> D' + (state.n + 1) + ' con demanda ' : 'un <b>origen ficticio</b> O' + (state.m + 1) + ' con oferta ') + F(Math.abs(t.diff)) +
                ' y costos 0 (' + (colCase ? 'lo asignado allí es oferta que no se envía' : 'lo asignado allí es demanda que queda sin atender') + ').</div>' +
                '<button class="warn-btn" id="btn-dummy">＋ Agregar ' + (colCase ? 'destino' : 'origen') + ' ficticio (' + F(Math.abs(t.diff)) + ' u.)</button>';
        } else {
            var d = state.p.dummy;
            h += '<span class="badge info">Se agregó un ' + (d.type === 'col' ? 'destino' : 'origen') + ' ficticio</span>' +
                '<div class="hint-line">' + (d.type === 'col' ? 'D' : 'O') + (d.index + 1) + ' con ' + (d.type === 'col' ? 'demanda ' : 'oferta ') + F(d.amount) + ' y costos 0. Su cantidad se recalcula si cambia la oferta o la demanda.</div>' +
                '<button class="full danger-btn" id="btn-undummy">Quitar ficticio</button>';
        }
    }
    $('balance').innerHTML = h;
    if ($('btn-dummy')) $('btn-dummy').onclick = function () { state.allowDummy = true; recompute(); toast('Se agregó el ficticio y se resolvieron los tres métodos.'); };
    if ($('btn-undummy')) $('btn-undummy').onclick = function () { state.allowDummy = false; recompute(); };
}
function renderResult() {
    var s = state.sol, h = '';
    if (!s) { $('result').innerHTML = '<div class="hint-line">' + (state.status.kind === 'unbalanced' ? 'Agregue el ficticio para resolver.' : 'Complete los datos para resolver.') + '</div>'; return; }
    s.list.forEach(function (r) {
        var best = s.best.indexOf(r) >= 0;
        h += '<div class="res-row' + (best ? ' best' : '') + '"><span>' + (best ? '★ ' : '') + r.name + (r.degenerate ? '<span class="deg">DEGENERADA</span>' : '') + '</span><span class="z">' + fz(r.z) + '</span></div>';
    });
    if (s.modi && !s.modi.error) h += '<div class="res-row opt" title="Fase de optimización opcional"><span>Óptimo (MODI)</span><span class="z">' + fz(s.modi.z) + '</span></div>';
    h += '<div class="explain">' + bestText(s) + '</div>';
    $('result').innerHTML = h;
}
function bestText(s) {
    var names = s.best.map(function (r) { return '<b>' + r.name + '</b>'; });
    var t = (names.length > 1 ? 'Empatan en el menor costo inicial ' + names.join(' y ') : 'Menor costo inicial: ' + names[0]) + ' con Z = ' + fz(s.minZ) + '.';
    if (s.modi && !s.modi.error) {
        t += Math.abs(s.minZ - s.modi.z) <= 1e-7 * (1 + s.modi.z) ? ' Esa solución inicial ya es óptima (verificado con MODI).' : ' No es óptima: MODI la mejora hasta Z* = ' + fz(s.modi.z) + '.';
    }
    return t;
}
function renderStats() {
    var m = state.p ? state.p.m : state.m, n = state.p ? state.p.n : state.n;
    $('st-m').textContent = m; $('st-n').textContent = n; $('st-vars').textContent = m * n; $('st-bas').textContent = m + n - 1;
}

/* ------------------------------------------------------------------ tablero de transporte */
/**
 * o: { X, sel:[i,j], rowsOn, colsOn, supply, demand, sideFmt(i), demFmt(j), pen, nb:'0'|'' ,
 *      rowCheck:[bool], colCheck:[bool], d (costos reducidos), u, v, cycle }
 */
function tableau(p, o) {
    var m = p.m, n = p.n, i, j;
    var cyc = {};
    (o.cycle || []).forEach(function (c) { cyc[c.i + ',' + c.j] = c.sign; });
    var h = '<table class="tab-t"><thead><tr><th></th>';
    for (j = 0; j < n; j++) h += '<th>' + esc(p.colLabels[j]) + '</th>';
    h += '<th>Oferta aᵢ</th>' + (o.pen ? '<th>Penal. fila</th>' : '') + (o.u ? '<th>uᵢ</th>' : '') + '</tr></thead><tbody>';
    for (i = 0; i < m; i++) {
        h += '<tr><th>' + esc(p.rowLabels[i]) + '</th>';
        for (j = 0; j < n; j++) {
            var x = o.X ? o.X[i][j] : null, cls = ['cell'], inner;
            var isDummy = p.dummy && ((p.dummy.type === 'row' && i === p.dummy.index) || (p.dummy.type === 'col' && j === p.dummy.index));
            if (isDummy) cls.push('dummy');
            if (o.rowsOn && (!o.rowsOn[i] || !o.colsOn[j])) cls.push('out');
            if (o.sel && o.sel[0] === i && o.sel[1] === j) cls.push('sel');
            var sg = cyc[i + ',' + j];
            if (sg) cls.push(sg === '+' ? 'plus' : 'minus');
            if (x !== null && x !== undefined) {
                if (x <= TP.EPS) cls.push('zero');
                inner = '<span class="x"><small>' + V(i, j) + '=</small>' + F(x) + '</span>';
            } else if (o.d && o.d[i][j] !== null) {
                inner = '<span class="d' + (o.d[i][j] < -1e-9 ? ' neg' : '') + '" title="Costo reducido dᵢⱼ = cᵢⱼ − uᵢ − vⱼ">d=' + F(o.d[i][j]) + '</span>';
            } else { cls.push('nb'); inner = '<span class="x">' + (o.nb || '') + '</span>'; }
            h += '<td class="' + cls.join(' ') + '"><span class="c">' + F(p.costs[i][j]) + '</span>' + (sg ? '<span class="sgn">' + sg + '</span>' : '') + inner + '</td>';
        }
        h += '<td class="side' + (o.rowsOn && !o.rowsOn[i] ? ' out' : '') + '">' + (o.sideFmt ? o.sideFmt(i) : F(p.supply[i])) +
            (o.rowCheck ? (o.rowCheck[i] ? '<span class="ok">✓</span>' : '<span class="no">✗</span>') : '') + '</td>';
        if (o.pen) h += '<td class="pen' + (o.pen.chosen && o.pen.chosen.type === 'row' && o.pen.chosen.idx === i ? ' max' : '') + '">' + (o.pen.row[i] === null ? '—' : F(o.pen.row[i])) + '</td>';
        if (o.u) h += '<td class="uv">u' + TP.sub(i + 1) + '=' + F(o.u[i]) + '</td>';
        h += '</tr>';
    }
    h += '<tr><th>Demanda bⱼ</th>';
    for (j = 0; j < n; j++) h += '<td class="side' + (o.colsOn && !o.colsOn[j] ? ' out' : '') + '">' + (o.demFmt ? o.demFmt(j) : F(p.demand[j])) +
        (o.colCheck ? (o.colCheck[j] ? '<span class="ok">✓</span>' : '<span class="no">✗</span>') : '') + '</td>';
    h += '<td class="corner">' + F(p.totals.S) + '</td>' + (o.pen ? '<td class="corner"></td>' : '') + (o.u ? '<td class="corner"></td>' : '') + '</tr>';
    if (o.pen) {
        h += '<tr><th>Penal. columna</th>';
        for (j = 0; j < n; j++) h += '<td class="pen' + (o.pen.chosen && o.pen.chosen.type === 'col' && o.pen.chosen.idx === j ? ' max' : '') + '">' + (o.pen.col[j] === null ? '—' : F(o.pen.col[j])) + '</td>';
        h += '<td class="corner" colspan="2"></td></tr>';
    }
    if (o.v) {
        h += '<tr><th>vⱼ</th>';
        for (j = 0; j < n; j++) h += '<td class="uv">v' + TP.sub(j + 1) + '=' + F(o.v[j]) + '</td>';
        h += '<td class="corner" colspan="2"></td></tr>';
    }
    return h + '</tbody></table>';
}

/* ------------------------------------------------------------------ pestañas */
document.querySelectorAll('.tab').forEach(function (b) {
    b.addEventListener('click', function () {
        state.tab = b.dataset.tab;
        document.querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('active', x === b); });
        renderTab();
    });
});
function renderTab() {
    var body = $('tab-body'), t = state.tab, keep = body.scrollTop;
    if (t === 'pl') body.innerHTML = tabPL();
    else if (!state.sol) body.innerHTML = '<div class="empty">' + (state.status.kind === 'unbalanced' ? '⚠ El problema está desequilibrado. Agregue el origen o destino ficticio (panel derecho) para ejecutar los métodos.' : 'Complete correctamente la matriz de costos, la oferta y la demanda para ejecutar los métodos.') + '</div>';
    else if (t === 'cmp') body.innerHTML = tabCmp();
    else if (t === 'modi') body.innerHTML = tabModi();
    else { body.innerHTML = tabMethod(t); bindStepper(t); }
    body.scrollTop = keep;
}

/* ---- Modelo PL ---- */
function tabPL() {
    var st = state.status;
    if (st.kind === 'invalid') return '<div class="empty">El modelo se formula automáticamente cuando los datos son válidos.</div>';
    var p = state.p || st.pPlain, f = TP.formulate(p), unb = st.kind === 'unbalanced';
    var opS = unb && st.t.diff > 0 ? ' ≤ ' : ' = ', opD = unb && st.t.diff < 0 ? ' ≤ ' : ' = ';
    var h = '<div class="sec"><h3>Formulación del modelo de Programación Lineal</h3>';
    if (unb) h += '<p class="note">⚠ Como Σaᵢ ' + (st.t.diff > 0 ? '>' : '<') + ' Σbⱼ, las restricciones de ' + (st.t.diff > 0 ? 'oferta' : 'demanda') + ' se escriben con ≤. Al agregar el ficticio todas pasan a ser igualdades.</p>';
    if (p.dummy) h += '<p class="note">Incluye el ' + (p.dummy.type === 'col' ? 'destino' : 'origen') + ' ficticio con costos 0.</p>';
    h += '<div class="pl-box"><div class="pl-h">Variables de decisión</div><div class="pl-row">xᵢⱼ = cantidad enviada del origen i al destino j  (' + f.nVars + ' variables: ' + V(0, 0) + ' … ' + V(p.m - 1, p.n - 1) + ')</div>' +
        '<div class="pl-h">Función objetivo</div><div class="pl-row pl-obj">' + esc(f.objective) + '</div>' +
        '<div class="pl-h">Restricciones de oferta (' + p.m + ')</div>';
    f.supplyCons.forEach(function (c) { h += '<div class="pl-row">' + c.lhs + opS + c.rhs + '<span class="pl-lab">oferta de ' + esc(c.label) + '</span></div>'; });
    h += '<div class="pl-h">Restricciones de demanda (' + p.n + ')</div>';
    f.demandCons.forEach(function (c) { h += '<div class="pl-row">' + c.lhs + opD + c.rhs + '<span class="pl-lab">demanda de ' + esc(c.label) + '</span></div>'; });
    h += '<div class="pl-h">No negatividad</div><div class="pl-row">' + f.nonneg + '</div></div></div>';
    h += '<div class="sec"><h3>Lectura del modelo</h3><p class="note">' + f.nVars + ' variables y ' + f.nCons + ' restricciones de igualdad. Como Σaᵢ = Σbⱼ, una de ellas es redundante: el sistema tiene ' + f.nIndependent +
        ' ecuaciones independientes, por eso toda solución básica tiene m + n − 1 = ' + f.nIndependent + ' variables básicas. Los coeficientes de Z son los costos cᵢⱼ de la matriz (en ' + esc(state.unit || 'unidades de costo') + ').</p></div>';
    return h;
}

/* ---- Métodos ---- */
function tabMethod(k) {
    var p = state.p, r = state.sol[k];
    var h = '<div class="summary-row">' +
        pill('Z total', fz(r.z)) + pill('Asignaciones > 0', r.positive.length) + pill('Básicas / m+n−1', r.nBasics + ' / ' + r.expectedBasics) +
        pill('Degenerada', r.degenerate ? '<span class="tag-warn">Sí</span>' : '<span class="tag-ok">No</span>') + pill('Factible', r.feasible ? '<span class="tag-ok">Sí</span>' : '<span class="tag-no">No</span>') + '</div>';
    h += '<div class="sec"><h3>Matriz final X = [xᵢⱼ] · ' + r.name + '</h3><p class="note">Cada celda muestra el costo cᵢⱼ (esquina) y el valor de la variable. Las celdas en gris claro son no básicas (xᵢⱼ = 0).</p>' +
        tableau(p, { X: r.X, nb: '0', rowCheck: r.rowsOk, colCheck: r.colsOk }) + '</div>';
    // variables y Z
    h += '<div class="sec"><h3>Valores de las variables y cálculo de Z</h3><div class="two-col"><table class="t"><thead><tr><th>Variable</th><th>Ruta</th><th>cᵢⱼ</th><th>xᵢⱼ</th><th>cᵢⱼ·xᵢⱼ</th></tr></thead><tbody>';
    r.terms.forEach(function (t) {
        h += '<tr' + (t.x <= TP.EPS ? ' class="zero" title="Variable básica con valor 0 (degeneración)"' : '') + '><td>' + t.name + '</td><td>' + esc(p.rowLabels[t.i]) + ' → ' + esc(p.colLabels[t.j]) + '</td><td>' + F(t.c) + '</td><td>' + F(t.x) + (t.x <= TP.EPS ? ' (básica)' : '') + '</td><td>' + F(t.cx) + '</td></tr>';
    });
    h += '<tr class="total"><td colspan="4">Z = Σ cᵢⱼ·xᵢⱼ</td><td>' + fz(r.z) + '</td></tr></tbody></table>';
    var nonb = []; for (var i = 0; i < p.m; i++) for (var j = 0; j < p.n; j++) if (r.X[i][j] === null) nonb.push(V(i, j));
    h += '<div class="note" style="max-width:420px">Variables no básicas (valen 0): ' + (nonb.length ? nonb.join(', ') : 'ninguna') + '.</div></div>';
    h += '<div class="zline" style="margin-top:10px">Z = ' + r.positive.map(function (t) { return F(t.c) + '·' + t.name; }).join(' + ') + '<br>Z = ' + r.zText + ' = <b>' + fz(r.z) + '</b></div></div>';
    // procedimiento
    var s = state.step[k], st = r.steps[s];
    h += '<div class="sec"><h3>Procedimiento de asignación paso a paso</h3>' +
        '<div class="stepper"><button class="small-btn" id="st-first">⏮</button><button class="small-btn" id="st-prev">◀ Anterior</button><span class="count">Paso ' + (s + 1) + ' de ' + r.steps.length + '</span>' +
        '<button class="small-btn" id="st-next">Siguiente ▶</button><button class="small-btn" id="st-last">⏭</button></div>' +
        '<div class="step-explain"><b>Paso ' + st.n + ':</b> ' + st.reason + '<span class="cross">' + st.crossText + '</span></div>' +
        tableau(p, {
            X: st.X, sel: [st.i, st.j], rowsOn: st.rowsBefore, colsOn: st.colsBefore, pen: st.penalties ? { row: st.penalties.row, col: st.penalties.col, chosen: st.chosen } : null,
            sideFmt: function (i) { return st.supplyBefore[i] !== st.supplyAfter[i] ? F(st.supplyBefore[i]) + ' → ' + F(st.supplyAfter[i]) : F(st.supplyBefore[i]); },
            demFmt: function (j) { return st.demandBefore[j] !== st.demandAfter[j] ? F(st.demandBefore[j]) + ' → ' + F(st.demandAfter[j]) : F(st.demandBefore[j]); }
        }) +
        '<p class="note" style="margin-top:8px">Las líneas rayadas ya estaban tachadas antes de este paso. La oferta / demanda muestra «antes → después».' + (k === 'vam' ? ' En morado, las penalizaciones del paso; la mayor está resaltada.' : '') + '</p>';
    h += '<table class="t"><thead><tr><th>#</th><th>Celda</th><th>cᵢⱼ</th><th>Asignado</th><th>Motivo</th></tr></thead><tbody>';
    r.steps.forEach(function (x, idx) {
        h += '<tr style="cursor:pointer' + (idx === s ? ';background:var(--focus-soft)' : '') + '" data-step="' + idx + '"><td>' + x.n + '</td><td>' + V(x.i, x.j) + '</td><td>' + F(x.cost) + '</td><td>' + F(x.amount) + '</td><td class="wrap">' + x.reason + ' ' + x.crossText + '</td></tr>';
    });
    h += '</tbody></table></div>';
    // verificaciones
    h += '<div class="sec"><h3>Verificaciones</h3><div class="check-list">';
    p.supply.forEach(function (a, i) { h += chkRow(r.rowsOk[i], 'Oferta de ' + esc(p.rowLabels[i]) + ': Σⱼ x = ' + F(r.rowSums[i]) + ' = ' + F(a)); });
    p.demand.forEach(function (b, j) { h += chkRow(r.colsOk[j], 'Demanda de ' + esc(p.colLabels[j]) + ': Σᵢ x = ' + F(r.colSums[j]) + ' = ' + F(b)); });
    h += chkRow(true, 'No negatividad: todas las xᵢⱼ ≥ 0');
    h += chkRow(r.nBasics === r.expectedBasics, 'Variables básicas: ' + r.nBasics + ' = m + n − 1 = ' + p.m + ' + ' + p.n + ' − 1 = ' + r.expectedBasics);
    h += chkRow(!r.degenerate, r.degenerate ? 'Solución DEGENERADA: solo ' + r.positive.length + ' asignaciones positivas; ' + r.zeroBasics.map(function (t) { return t.name; }).join(', ') + ' se mantiene(n) como básica(s) con valor 0 para completar m + n − 1.' : 'Solución no degenerada: ' + r.positive.length + ' asignaciones positivas = m + n − 1.', true);
    h += '</div><p class="note" style="margin-top:10px"><b>Regla de empates aplicada:</b> ' + r.tieRule + '</p></div>';
    return h;
}
function pill(label, val) { return '<div class="pill"><span class="stat-label">' + label + '</span><span class="stat-value">' + val + '</span></div>'; }
function chkRow(ok, text, warn) { return '<div><span class="' + (ok ? 'tag-ok' : (warn ? 'tag-warn' : 'tag-no')) + '">' + (ok ? '✓' : (warn ? '⚠' : '✗')) + '</span><span>' + text + '</span></div>'; }
function bindStepper(k) {
    var L = state.sol[k].steps.length;
    var go = function (s) { state.step[k] = Math.max(0, Math.min(L - 1, s)); renderTab(); };
    $('st-first').onclick = function () { go(0); };
    $('st-prev').onclick = function () { go(state.step[k] - 1); };
    $('st-next').onclick = function () { go(state.step[k] + 1); };
    $('st-last').onclick = function () { go(L - 1); };
    document.querySelectorAll('[data-step]').forEach(function (tr) { tr.onclick = function () { go(+tr.dataset.step); }; });
}

/* ---- Comparación ---- */
function tabCmp() {
    var s = state.sol, p = state.p;
    var h = '<div class="sec"><h3>Tabla comparativa de soluciones iniciales</h3><table class="t"><thead><tr><th>Algoritmo</th><th>Valores de Xᵢⱼ (asignaciones no nulas)</th><th>Cálculo de Z = Σ cᵢⱼ·Xᵢⱼ</th><th>Z total</th></tr></thead><tbody>';
    s.list.forEach(function (r) {
        var best = s.best.indexOf(r) >= 0;
        h += '<tr' + (best ? ' class="best"' : '') + '><td>' + (best ? '★ ' : '') + r.name + (r.degenerate ? '<br><span class="tag-warn" style="font-size:.72rem">degenerada</span>' : '') + '</td>' +
            '<td class="wrap mono">' + r.positive.map(function (t) { return t.name + ' = ' + F(t.x); }).join(', ') +
            (r.zeroBasics.length ? '<br><span style="color:var(--pivot)">Básicas en 0: ' + r.zeroBasics.map(function (t) { return t.name; }).join(', ') + '</span>' : '') + '</td>' +
            '<td class="wrap mono">' + r.zText + '</td><td>' + fz(r.z) + '</td></tr>';
    });
    h += '</tbody></table><p class="note" style="margin-top:8px">Las demás variables Xᵢⱼ valen 0. Z se expresa en ' + esc(state.unit || 'las unidades de la matriz de costos') + '.</p></div>';
    // justificación
    var nw = s.nw, worst = Math.max(nw.z, s.lc.z, s.vam.z);
    h += '<div class="sec"><h3>Método con menor costo inicial</h3><div class="explain" style="max-width:900px">' + bestText(s) + '<br><br>';
    s.list.forEach(function (r) {
        if (s.best.indexOf(r) >= 0) return;
        var diff = r.z - s.minZ;
        h += '• ' + r.name + ' cuesta ' + fz(diff) + ' más' + (r.z > 0 ? ' (' + F(Math.round(diff / r.z * 1000) / 10) + ' % por encima)' : '') + '.<br>';
    });
    h += '<br><b>¿Por qué?</b> La Esquina Noroeste asigna por posición sin mirar los costos, por eso suele dar el Z más alto. El Costo Mínimo elige siempre la celda más barata disponible, pero sin prever lo que pierde después. ' +
        'Vogel calcula la penalización (diferencia entre los dos menores costos de cada fila y columna), que mide cuánto se pierde si no se usa la ruta más barata, y asigna primero donde esa pérdida es mayor; por eso suele quedar más cerca del óptimo.' +
        (worst === s.minZ ? '' : '') + '</div></div>';
    if (s.modi && !s.modi.error) {
        h += '<div class="sec"><h3>Referencia: distancia al óptimo (MODI)</h3><table class="t"><thead><tr><th>Método</th><th>Z inicial</th><th>Z óptimo</th><th>Diferencia</th></tr></thead><tbody>';
        s.list.forEach(function (r) { h += '<tr><td>' + r.name + '</td><td>' + fz(r.z) + '</td><td>' + fz(s.modi.z) + '</td><td>' + fz(r.z - s.modi.z) + '</td></tr>'; });
        h += '</tbody></table><p class="note" style="margin-top:8px">Nota matemática: los tres métodos generan soluciones básicas factibles iniciales, pero no garantizan el óptimo global. El óptimo se obtiene con la fase de optimización MODI (u–v) — ver la pestaña «Optimización (MODI)».</p></div>';
    }
    return h;
}

/* ---- MODI ---- */
function tabModi() {
    var s = state.sol, p = state.p, M = s.modi;
    if (M.error) return '<div class="empty">' + esc(M.error) + '</div>';
    var from = s[M.from];
    var h = '<div class="sec"><h3>Fase de optimización · Método MODI (u–v)</h3><p class="note" style="max-width:900px">Parte de la mejor solución inicial (' + from.name + ', Z = ' + fz(from.z) + '). ' +
        'En cada iteración: (1) con u₁ = 0 se resuelve uᵢ + vⱼ = cᵢⱼ para las celdas básicas; (2) para cada celda no básica se calcula el costo reducido dᵢⱼ = cᵢⱼ − uᵢ − vⱼ; ' +
        '(3) si todos los dᵢⱼ ≥ 0 la solución es óptima; si no, entra la celda con el dᵢⱼ más negativo, se forma su ciclo (+/−) y se desplaza θ = mínimo de las celdas «−».</p></div>';
    M.iterations.forEach(function (it, k) {
        h += '<div class="sec"><h3>Iteración ' + k + ' · Z = ' + fz(it.z) + '</h3>';
        if (it.enter) {
            h += '<div class="step-explain">Entra <b>' + V(it.enter.i, it.enter.j) + '</b> (d = ' + F(it.enter.d) + ', el más negativo). Ciclo: ' +
                it.cycle.map(function (c) { return c.sign + V(c.i, c.j); }).join(' → ') + '. θ = ' + F(it.theta) + '; sale <b>' + V(it.leave.i, it.leave.j) + '</b>. Z disminuye en ' + F(-it.enter.d) + '·' + F(it.theta) + ' = ' + F(-it.enter.d * it.theta) + '.</div>';
        } else h += '<div class="step-explain"><span class="tag-ok">✓ Todos los dᵢⱼ ≥ 0: solución óptima.</span>' + (M.alternative ? ' Hay algún dᵢⱼ = 0 en una celda no básica: existen óptimos alternativos con el mismo Z.' : '') + '</div>';
        h += tableau(p, { X: it.X, d: it.d, u: it.u, v: it.v, cycle: it.cycle }) + '</div>';
    });
    h += '<div class="sec"><h3>Solución óptima</h3><div class="zline">Z* = ' + M.zText + ' = <b>' + fz(M.z) + '</b><br>' +
        M.positive.map(function (t) { return t.name + ' = ' + F(t.x); }).join(', ') + '</div></div>';
    return h;
}

/* ------------------------------------------------------------------ controles */
$('btn-dims').onclick = function () {
    var m = parseInt($('in-m').value, 10), n = parseInt($('in-n').value, 10);
    if (!(m >= 1 && m <= MAXD && n >= 1 && n <= MAXD)) { toast('Las dimensiones deben estar entre 1 y ' + MAXD + '.'); return; }
    resize(m, n); state.allowDummy = false; state.p = null; state.step = { nw: null, lc: null, vam: null };
    renderEditor(); recompute(); toast('Matriz de ' + m + ' × ' + n + '.');
};
$('in-unit').addEventListener('input', function (e) { state.unit = e.target.value.trim(); renderResult(); renderTab(); });
$('btn-solve').onclick = function () {
    recompute();
    if (state.sol) { document.querySelector('.tab[data-tab="cmp"]').click(); toast('Se ejecutaron los tres métodos.'); }
    else if (state.status.kind === 'unbalanced') toast('El problema está desequilibrado: agregue el ficticio en el panel derecho.');
    else toast('Revise los datos marcados en rojo.');
};
$('btn-clear').onclick = function () {
    if (!confirm('¿Borrar todos los costos, ofertas y demandas?')) return;
    state.costs = []; state.supply = []; state.demand = []; resize(state.m, state.n);
    state.allowDummy = false; state.p = null; renderEditor(); recompute();
};
var sel = $('example-select');
CASOS.forEach(function (c) { var o = document.createElement('option'); o.value = c.id; o.textContent = c.id + '. ' + c.nombre; sel.appendChild(o); });
$('btn-load').onclick = function () {
    var c = CASOS.filter(function (x) { return String(x.id) === sel.value; })[0];
    if (c) { loadData(c); toast('Ejemplo ' + c.id + ' cargado.'); }
};
$('btn-export').onclick = function () {
    var r = raw();
    var data = { tipo: 'modelo-transporte', unidad: state.unit, costs: r.costs, supply: r.supply, demand: r.demand };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'transporte.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
};
$('btn-import').onclick = function () { $('file-import').click(); };
$('file-import').onchange = function (e) {
    var f = e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
        try {
            var d = JSON.parse(rd.result);
            if (!Array.isArray(d.costs) || !Array.isArray(d.supply) || !Array.isArray(d.demand)) throw new Error('faltan costs, supply o demand');
            if (d.supply.length < 1 || d.supply.length > MAXD || d.demand.length < 1 || d.demand.length > MAXD) throw new Error('dimensiones fuera de rango');
            if (d.costs.length !== d.supply.length || d.costs.some(function (r) { return !Array.isArray(r) || r.length !== d.demand.length; })) throw new Error('la matriz no coincide con oferta y demanda');
            loadData(d); toast('Datos cargados desde ' + f.name + '.');
        } catch (err) { toast('Archivo no válido: ' + err.message); }
        e.target.value = '';
    };
    rd.readAsText(f);
};

$('cartouche-date').textContent = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
if (CASOS.length) loadData(CASOS[0]); else { resize(3, 4); renderEditor(); recompute(); }
})();
