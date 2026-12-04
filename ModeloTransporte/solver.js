/* =====================================================================
   solver.js · Núcleo matemático del Modelo de Transporte (sin DOM).
   - Validación y balance (origen / destino ficticio)
   - Formulación automática del modelo de Programación Lineal
   - Soluciones básicas factibles iniciales: Esquina Noroeste, Costo Mínimo, Vogel (VAM)
   - Fase de optimización opcional: MODI (u–v) con ciclos de Stepping Stone
   Se usa en el navegador (window.TP) y en Node (module.exports) para las pruebas.
   ===================================================================== */
(function (root) {
'use strict';

var EPS = 1e-9;

/* ------------------------------------------------------------------ utilidades */
function fmtNum(v) {
    if (v === null || v === undefined || isNaN(v)) return '—';
    if (!isFinite(v)) return v > 0 ? '∞' : '−∞';
    var r = Math.round(v * 1e6) / 1e6;
    if (Math.abs(r) < 1e-12) r = 0;
    var s = String(r);
    return r < 0 ? '−' + s.slice(1) : s;
}
var SUB = '₀₁₂₃₄₅₆₇₈₉';
function sub(n) { return String(n).split('').map(function (d) { return SUB[+d]; }).join(''); }
/** Nombre de la variable X_ij con índices desde 1 (X₁₂; X₁,₁₀ si algún índice tiene 2 dígitos). */
function varName(i, j) {
    var a = i + 1, b = j + 1;
    return 'X' + sub(a) + (a > 9 || b > 9 ? ',' : '') + sub(b);
}
function costName(i, j) {
    var a = i + 1, b = j + 1;
    return 'c' + sub(a) + (a > 9 || b > 9 ? ',' : '') + sub(b);
}
function zeros(m, n, v) {
    var M = [];
    for (var i = 0; i < m; i++) { M.push([]); for (var j = 0; j < n; j++) M[i].push(v === undefined ? 0 : v); }
    return M;
}
function copyM(M) { return M.map(function (r) { return r.slice(); }); }
function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); }
function clean(x) { return Math.abs(x) < EPS ? 0 : x; }

/* ------------------------------------------------------------------ validación */
/**
 * raw = { costs: number[m][n], supply: number[m], demand: number[n] } (pueden venir NaN).
 * Devuelve { errors: [{msg, cell?}], ok }.
 */
function validate(raw) {
    var errors = [];
    var m = raw.supply ? raw.supply.length : 0, n = raw.demand ? raw.demand.length : 0;
    if (m < 1 || n < 1) errors.push({ msg: 'Debe haber al menos un origen y un destino.' });
    if (!raw.costs || raw.costs.length !== m || raw.costs.some(function (r) { return r.length !== n; }))
        errors.push({ msg: 'La matriz de costos debe tener ' + m + ' filas × ' + n + ' columnas.' });
    else {
        for (var i = 0; i < m; i++) for (var j = 0; j < n; j++) {
            var c = raw.costs[i][j];
            if (typeof c !== 'number' || !isFinite(c)) errors.push({ msg: 'Costo ' + costName(i, j) + ' vacío o no numérico.', cell: ['c', i, j] });
            else if (c < 0) errors.push({ msg: 'Costo ' + costName(i, j) + ' es negativo.', cell: ['c', i, j] });
        }
    }
    (raw.supply || []).forEach(function (a, i) {
        if (typeof a !== 'number' || !isFinite(a)) errors.push({ msg: 'Oferta a' + sub(i + 1) + ' vacía o no numérica.', cell: ['a', i] });
        else if (a < 0) errors.push({ msg: 'Oferta a' + sub(i + 1) + ' es negativa.', cell: ['a', i] });
    });
    (raw.demand || []).forEach(function (b, j) {
        if (typeof b !== 'number' || !isFinite(b)) errors.push({ msg: 'Demanda b' + sub(j + 1) + ' vacía o no numérica.', cell: ['b', j] });
        else if (b < 0) errors.push({ msg: 'Demanda b' + sub(j + 1) + ' es negativa.', cell: ['b', j] });
    });
    if (!errors.length) {
        if (sum(raw.supply) <= EPS) errors.push({ msg: 'La oferta total es 0: no hay nada que transportar.' });
        if (sum(raw.demand) <= EPS) errors.push({ msg: 'La demanda total es 0: no hay nada que transportar.' });
    }
    return { errors: errors, ok: errors.length === 0 };
}

function totals(p) {
    var S = sum(p.supply), D = sum(p.demand);
    return { S: S, D: D, diff: clean(S - D), balanced: Math.abs(S - D) <= EPS * (1 + Math.abs(S)) };
}

/**
 * Construye el problema que se resuelve. Si está desequilibrado y allowDummy es true,
 * agrega un destino ficticio (oferta > demanda) o un origen ficticio (demanda > oferta) con costo 0.
 */
function prepare(raw, allowDummy) {
    var m = raw.supply.length, n = raw.demand.length;
    var p = {
        costs: copyM(raw.costs), supply: raw.supply.slice(), demand: raw.demand.slice(),
        rowLabels: (raw.rowLabels || []).slice(), colLabels: (raw.colLabels || []).slice(), dummy: null
    };
    for (var i = 0; i < m; i++) if (!p.rowLabels[i]) p.rowLabels[i] = 'O' + (i + 1);
    for (var j = 0; j < n; j++) if (!p.colLabels[j]) p.colLabels[j] = 'D' + (j + 1);
    p.rowLabels.length = m; p.colLabels.length = n;
    var t = totals(p);
    if (!t.balanced && allowDummy) {
        if (t.diff > 0) {            // sobra oferta → destino ficticio
            p.costs.forEach(function (r) { r.push(0); });
            p.demand.push(t.diff); p.colLabels.push('D' + (n + 1) + ' (ficticio)');
            p.dummy = { type: 'col', index: n, amount: t.diff };
        } else {                     // falta oferta → origen ficticio
            var row = []; for (j = 0; j < n; j++) row.push(0);
            p.costs.push(row); p.supply.push(-t.diff); p.rowLabels.push('O' + (m + 1) + ' (ficticio)');
            p.dummy = { type: 'row', index: m, amount: -t.diff };
        }
    }
    p.m = p.supply.length; p.n = p.demand.length;
    p.totals = totals(p);
    return p;
}

/* ------------------------------------------------------------------ formulación PL */
function term(c, i, j, first) {
    var cs = fmtNum(Math.abs(c));
    var sign = c < 0 ? (first ? '−' : ' − ') : (first ? '' : ' + ');
    return sign + (cs === '1' ? '' : cs) + varName(i, j);
}
function formulate(p) {
    var m = p.m, n = p.n, i, j, parts = [];
    for (i = 0; i < m; i++) for (j = 0; j < n; j++) parts.push(term(p.costs[i][j], i, j, parts.length === 0));
    var supplyCons = [], demandCons = [];
    for (i = 0; i < m; i++) {
        var s = []; for (j = 0; j < n; j++) s.push(varName(i, j));
        supplyCons.push({ lhs: s.join(' + '), rhs: fmtNum(p.supply[i]), label: p.rowLabels[i], text: s.join(' + ') + ' = ' + fmtNum(p.supply[i]) });
    }
    for (j = 0; j < n; j++) {
        var d = []; for (i = 0; i < m; i++) d.push(varName(i, j));
        demandCons.push({ lhs: d.join(' + '), rhs: fmtNum(p.demand[j]), label: p.colLabels[j], text: d.join(' + ') + ' = ' + fmtNum(p.demand[j]) });
    }
    return {
        objective: 'Min Z = ' + parts.join(''),
        supplyCons: supplyCons, demandCons: demandCons,
        nonneg: 'Xᵢⱼ ≥ 0   para i = 1, …, ' + m + ';  j = 1, …, ' + n,
        nVars: m * n, nCons: m + n, nIndependent: m + n - 1
    };
}

/* ------------------------------------------------------------------ motor común de asignación */
function Board(p) {
    this.p = p;
    this.s = p.supply.slice(); this.d = p.demand.slice();
    this.rowOn = p.supply.map(function () { return true; });
    this.colOn = p.demand.map(function () { return true; });
    this.X = zeros(p.m, p.n, null);       // null = no básica; número = variable básica (puede ser 0)
    this.steps = [];
}
Board.prototype.activeRows = function () { var r = []; this.rowOn.forEach(function (on, i) { if (on) r.push(i); }); return r; };
Board.prototype.activeCols = function () { var r = []; this.colOn.forEach(function (on, j) { if (on) r.push(j); }); return r; };
Board.prototype.done = function () { return !this.activeRows().length || !this.activeCols().length; };
/**
 * Asigna en (i, j) lo máximo posible y tacha UNA línea (regla estándar):
 *  - si se agota solo la oferta → se tacha la fila; si se agota solo la demanda → la columna;
 *  - si se agotan ambas a la vez → se tacha solo la fila (o la columna si es la última fila);
 *    la línea que queda tiene saldo 0 y más adelante recibe una asignación básica de 0 (degeneración).
 * Así toda solución termina con exactamente m + n − 1 variables básicas.
 */
Board.prototype.allocate = function (i, j, reason, extra) {
    var sBefore = this.s.slice(), dBefore = this.d.slice();
    var rowsBefore = this.rowOn.slice(), colsBefore = this.colOn.slice();
    var q = Math.min(this.s[i], this.d[j]);
    this.X[i][j] = clean(q);
    this.s[i] = clean(this.s[i] - q); this.d[j] = clean(this.d[j] - q);
    var nr = this.activeRows().length, nc = this.activeCols().length, crossed;
    var sz = this.s[i] <= EPS, dz = this.d[j] <= EPS;
    if (nr === 1 && nc === 1) { this.rowOn[i] = false; this.colOn[j] = false; crossed = 'both'; }
    else if (sz && dz) {
        if (nr > 1) { this.rowOn[i] = false; crossed = 'row-tie'; }
        else { this.colOn[j] = false; crossed = 'col-tie'; }
    } else if (sz) { this.rowOn[i] = false; crossed = 'row'; }
    else { this.colOn[j] = false; crossed = 'col'; }
    var st = {
        n: this.steps.length + 1, i: i, j: j, cost: this.p.costs[i][j], amount: clean(q), reason: reason,
        supplyBefore: sBefore, demandBefore: dBefore, supplyAfter: this.s.slice(), demandAfter: this.d.slice(),
        rowsBefore: rowsBefore, colsBefore: colsBefore, crossed: crossed, X: copyM(this.X)
    };
    if (extra) for (var k in extra) st[k] = extra[k];
    this.steps.push(st);
    return st;
};
function crossText(st, p) {
    var r = p.rowLabels[st.i], c = p.colLabels[st.j];
    switch (st.crossed) {
        case 'row': return 'Se agota la oferta de ' + r + ': se tacha la fila.';
        case 'col': return 'Se satisface la demanda de ' + c + ': se tacha la columna.';
        case 'row-tie': return 'Se agotan a la vez la oferta de ' + r + ' y la demanda de ' + c + ': se tacha solo la fila; la columna sigue con demanda 0 (degeneración).';
        case 'col-tie': return 'Se agotan a la vez la oferta de ' + r + ' y la demanda de ' + c + ': se tacha solo la columna; la fila sigue con oferta 0 (degeneración).';
        default: return 'Se tachan la última fila y la última columna.';
    }
}

/** Mejor celda por costo mínimo entre las celdas dadas. Empates: mayor cantidad asignable, luego menor i, luego menor j. */
function pickMinCost(b, cells) {
    var best = null;
    cells.forEach(function (c) {
        var cost = b.p.costs[c[0]][c[1]], q = Math.min(b.s[c[0]], b.d[c[1]]);
        if (!best || cost < best.cost - EPS || (Math.abs(cost - best.cost) <= EPS && q > best.q + EPS)) best = { i: c[0], j: c[1], cost: cost, q: q };
    });
    var ties = cells.filter(function (c) { return Math.abs(b.p.costs[c[0]][c[1]] - best.cost) <= EPS; }).length;
    best.ties = ties;
    return best;
}
function activeCells(b) {
    var cells = [], R = b.activeRows(), C = b.activeCols();
    R.forEach(function (i) { C.forEach(function (j) { cells.push([i, j]); }); });
    return cells;
}

/* ------------------------------------------------------------------ resumen de una solución */
function finish(key, name, p, b, tieRule) {
    var m = p.m, n = p.n, terms = [], basics = [], z = 0;
    for (var i = 0; i < m; i++) for (var j = 0; j < n; j++) if (b.X[i][j] !== null) {
        basics.push([i, j]);
        var x = b.X[i][j], c = p.costs[i][j];
        z += c * x;
        terms.push({ i: i, j: j, c: c, x: x, cx: c * x, name: varName(i, j) });
    }
    var rowSums = [], colSums = [];
    for (i = 0; i < m; i++) { var rs = 0; for (j = 0; j < n; j++) rs += b.X[i][j] || 0; rowSums.push(clean(rs)); }
    for (j = 0; j < n; j++) { var cs = 0; for (i = 0; i < m; i++) cs += b.X[i][j] || 0; colSums.push(clean(cs)); }
    var tol = function (a, bb) { return Math.abs(a - bb) <= 1e-7 * (1 + Math.abs(bb)); };
    var rowsOk = rowSums.map(function (v, i) { return tol(v, p.supply[i]); });
    var colsOk = colSums.map(function (v, j) { return tol(v, p.demand[j]); });
    var zeroBasics = terms.filter(function (t) { return t.x <= EPS; });
    var positive = terms.filter(function (t) { return t.x > EPS; });
    return {
        key: key, name: name, X: b.X, steps: b.steps, basics: basics, terms: terms, positive: positive,
        z: clean(z), rowSums: rowSums, colSums: colSums, rowsOk: rowsOk, colsOk: colsOk,
        feasible: rowsOk.every(Boolean) && colsOk.every(Boolean) && terms.every(function (t) { return t.x >= -EPS; }),
        nBasics: basics.length, expectedBasics: m + n - 1,
        degenerate: positive.length < m + n - 1, zeroBasics: zeroBasics, tieRule: tieRule,
        zText: positive.map(function (t) { return fmtNum(t.c) + '·' + fmtNum(t.x); }).join(' + ') || '0'
    };
}

/* ------------------------------------------------------------------ Esquina Noroeste */
function northwest(p) {
    var b = new Board(p);
    while (!b.done()) {
        var i = b.activeRows()[0], j = b.activeCols()[0];
        var st = b.allocate(i, j, '');
        st.reason = 'Celda noroeste disponible: ' + varName(i, j) + ' = min(a=' + fmtNum(st.supplyBefore[i]) + ', b=' + fmtNum(st.demandBefore[j]) + ') = ' + fmtNum(st.amount) + '. El costo no se considera.';
        st.crossText = crossText(st, p);
    }
    return finish('nw', 'Esquina Noroeste', p, b,
        'No hay empates: el orden es fijo (arriba-izquierda hacia abajo-derecha). Si oferta y demanda se agotan a la vez, se tacha solo la fila y se continúa hacia abajo con una asignación básica de 0.');
}

/* ------------------------------------------------------------------ Costo Mínimo */
function minCost(p) {
    var b = new Board(p);
    while (!b.done()) {
        var pick = pickMinCost(b, activeCells(b));
        var st = b.allocate(pick.i, pick.j, '', { ties: pick.ties });
        st.reason = 'Menor costo disponible: ' + costName(pick.i, pick.j) + ' = ' + fmtNum(pick.cost) +
            (pick.ties > 1 ? ' (empate entre ' + pick.ties + ' celdas: se elige la que permite asignar más; si persiste, la de menor fila y columna)' : '') +
            '. ' + varName(pick.i, pick.j) + ' = min(' + fmtNum(st.supplyBefore[pick.i]) + ', ' + fmtNum(st.demandBefore[pick.j]) + ') = ' + fmtNum(st.amount) + '.';
        st.crossText = crossText(st, p);
    }
    return finish('lc', 'Costo Mínimo', p, b,
        'Empate de costos: se elige la celda que permite la mayor asignación; si persiste, la de menor índice de fila y luego de columna.');
}

/* ------------------------------------------------------------------ Vogel (VAM) */
function penalty(costs) {
    var s = costs.slice().sort(function (a, b) { return a - b; });
    return s.length >= 2 ? s[1] - s[0] : (s.length ? s[0] : 0);
}
function vogel(p) {
    var b = new Board(p);
    while (!b.done()) {
        var R = b.activeRows(), C = b.activeCols(), st, pick;
        if (R.length === 1 || C.length === 1) {
            pick = pickMinCost(b, activeCells(b));
            st = b.allocate(pick.i, pick.j, '', { penalties: null });
            st.reason = 'Solo queda ' + (R.length === 1 ? 'una fila (' + p.rowLabels[R[0]] + ')' : 'una columna (' + p.colLabels[C[0]] + ')') +
                ': no se calculan penalizaciones y se asigna por costo mínimo. ' + varName(pick.i, pick.j) + ' = ' + fmtNum(st.amount) + '.';
            st.crossText = crossText(st, p);
            continue;
        }
        var rowPen = p.supply.map(function () { return null; }), colPen = p.demand.map(function () { return null; });
        var lines = [];
        R.forEach(function (i) {
            var cs = C.map(function (j) { return p.costs[i][j]; });
            rowPen[i] = penalty(cs);
            var cell = pickMinCost(b, C.map(function (j) { return [i, j]; }));
            lines.push({ type: 'row', idx: i, pen: rowPen[i], cell: cell });
        });
        C.forEach(function (j) {
            var cs = R.map(function (i) { return p.costs[i][j]; });
            colPen[j] = penalty(cs);
            var cell = pickMinCost(b, R.map(function (i) { return [i, j]; }));
            lines.push({ type: 'col', idx: j, pen: colPen[j], cell: cell });
        });
        // Mayor penalización; empates: menor costo mínimo en la línea → mayor asignación → filas antes que columnas → menor índice.
        var best = lines[0];
        lines.forEach(function (L) {
            if (L === best) return;
            var d = L.pen - best.pen;
            if (d > EPS) { best = L; return; }
            if (d < -EPS) return;
            var dc = L.cell.cost - best.cell.cost;
            if (dc < -EPS) { best = L; return; }
            if (dc > EPS) return;
            if (L.cell.q > best.cell.q + EPS) best = L;
        });
        var nTie = lines.filter(function (L) { return Math.abs(L.pen - best.pen) <= EPS; }).length;
        var lineName = best.type === 'row' ? 'fila ' + p.rowLabels[best.idx] : 'columna ' + p.colLabels[best.idx];
        st = b.allocate(best.cell.i, best.cell.j, '', {
            penalties: { row: rowPen, col: colPen }, chosen: { type: best.type, idx: best.idx, pen: best.pen }, ties: nTie
        });
        st.reason = 'Mayor penalización = ' + fmtNum(best.pen) + ' en la ' + lineName +
            (nTie > 1 ? ' (empate entre ' + nTie + ' líneas: se elige la de menor costo mínimo; luego la de mayor asignación; luego filas antes que columnas)' : '') +
            '. Menor costo en esa línea: ' + costName(best.cell.i, best.cell.j) + ' = ' + fmtNum(best.cell.cost) + ' → ' +
            varName(best.cell.i, best.cell.j) + ' = min(' + fmtNum(st.supplyBefore[best.cell.i]) + ', ' + fmtNum(st.demandBefore[best.cell.j]) + ') = ' + fmtNum(st.amount) + '.';
        st.crossText = crossText(st, p);
    }
    return finish('vam', 'Vogel (VAM)', p, b,
        'Penalización = diferencia entre los dos menores costos disponibles de la fila o columna. Empate de penalizaciones: se elige la línea cuyo costo mínimo es menor; si persiste, la que permite mayor asignación; si persiste, filas antes que columnas y menor índice. Cuando queda una sola fila o columna se completa por costo mínimo.');
}

/* ------------------------------------------------------------------ MODI (u–v) + Stepping Stone */
function computeUV(p, basics) {
    var m = p.m, n = p.n, u = new Array(m).fill(null), v = new Array(n).fill(null);
    u[0] = 0;
    var changed = true, guard = 0;
    while (changed && guard++ < m + n + 5) {
        changed = false;
        basics.forEach(function (c) {
            var i = c[0], j = c[1], cost = p.costs[i][j];
            if (u[i] !== null && v[j] === null) { v[j] = cost - u[i]; changed = true; }
            else if (v[j] !== null && u[i] === null) { u[i] = cost - v[j]; changed = true; }
        });
    }
    return { u: u, v: v, ok: u.every(function (x) { return x !== null; }) && v.every(function (x) { return x !== null; }) };
}
/** Camino en el árbol de básicas desde la fila r hasta la columna c (lista de celdas). */
function treePath(basics, r, c, m) {
    // Nodos: filas 0..m-1, columnas m..m+n-1. Aristas: celdas básicas.
    var start = r, goal = m + c, prev = {}, edge = {}, queue = [start], seen = {};
    seen[start] = true;
    while (queue.length) {
        var node = queue.shift();
        if (node === goal) break;
        basics.forEach(function (cell) {
            var a = cell[0], b = m + cell[1], nb = null;
            if (a === node) nb = b; else if (b === node) nb = a;
            if (nb !== null && !seen[nb]) { seen[nb] = true; prev[nb] = node; edge[nb] = cell; queue.push(nb); }
        });
    }
    if (!seen[goal]) return null;
    var path = [], cur = goal;
    while (cur !== start) { path.unshift(edge[cur]); cur = prev[cur]; }
    return path;
}
function modi(p, initial) {
    var X = copyM(initial.X), basics = initial.basics.map(function (c) { return c.slice(); });
    var iterations = [], maxIt = 200;
    for (var it = 0; it < maxIt; it++) {
        var uv = computeUV(p, basics);
        if (!uv.ok) return { error: 'Las variables básicas no forman un árbol: no se pudo calcular u y v.', iterations: iterations };
        var dmat = zeros(p.m, p.n, null), enter = null;
        for (var i = 0; i < p.m; i++) for (var j = 0; j < p.n; j++) if (X[i][j] === null) {
            var dij = clean(p.costs[i][j] - uv.u[i] - uv.v[j]);
            dmat[i][j] = dij;
            if (dij < -1e-9 && (!enter || dij < enter.d - EPS)) enter = { i: i, j: j, d: dij };
        }
        var z = 0; basics.forEach(function (c) { z += p.costs[c[0]][c[1]] * X[c[0]][c[1]]; });
        var rec = { n: it, X: copyM(X), u: uv.u, v: uv.v, d: dmat, z: clean(z), enter: enter };
        iterations.push(rec);
        if (!enter) break;
        var path = treePath(basics, enter.i, enter.j, p.m);
        if (!path) return { error: 'No se encontró el ciclo para ' + varName(enter.i, enter.j) + '.', iterations: iterations };
        var cycle = [{ i: enter.i, j: enter.j, sign: '+' }];
        path.forEach(function (c, k) { cycle.push({ i: c[0], j: c[1], sign: k % 2 === 0 ? '−' : '+' }); });
        var theta = Infinity, leave = null;
        cycle.forEach(function (c) { if (c.sign === '−' && X[c.i][c.j] < theta - EPS) { theta = X[c.i][c.j]; leave = c; } });
        rec.cycle = cycle; rec.theta = clean(theta); rec.leave = leave;
        cycle.forEach(function (c) {
            var x = c.i === enter.i && c.j === enter.j ? 0 : X[c.i][c.j];
            X[c.i][c.j] = clean(c.sign === '+' ? x + theta : x - theta);
        });
        X[leave.i][leave.j] = null;
        basics = basics.filter(function (c) { return !(c[0] === leave.i && c[1] === leave.j); });
        basics.push([enter.i, enter.j]);
    }
    var last = iterations[iterations.length - 1];
    var b = { X: X, steps: [] };
    var res = finish('modi', 'Óptimo (MODI)', p, b, '');
    res.iterations = iterations; res.optimal = !last.enter; res.from = initial.key;
    // Óptimos alternativos: alguna d_ij = 0 en una no básica
    res.alternative = !!last.d && last.d.some(function (r) { return r.some(function (x) { return x !== null && Math.abs(x) <= 1e-9; }); });
    return res;
}

/* ------------------------------------------------------------------ todo junto */
function solveAll(p) {
    var nw = northwest(p), lc = minCost(p), vam = vogel(p);
    var list = [nw, lc, vam];
    var minZ = Math.min(nw.z, lc.z, vam.z);
    var best = list.filter(function (r) { return Math.abs(r.z - minZ) <= 1e-7 * (1 + Math.abs(minZ)); });
    var start = vam.z <= lc.z ? vam : lc;
    start = start.z <= nw.z ? start : nw;
    var opt = modi(p, start);
    return { nw: nw, lc: lc, vam: vam, list: list, best: best, minZ: minZ, modi: opt, formulation: formulate(p) };
}

var TP = {
    EPS: EPS, fmtNum: fmtNum, varName: varName, costName: costName, sub: sub,
    validate: validate, totals: totals, prepare: prepare, formulate: formulate,
    northwest: northwest, minCost: minCost, vogel: vogel, modi: modi, solveAll: solveAll
};
if (typeof module !== 'undefined' && module.exports) module.exports = TP;
else root.TP = TP;
})(this);
