/* =====================================================================
   app.js · Interfaz del método gráfico
   Toda la matemática está en solver.js (objeto global PL); aquí solo se
   lee el modelo, se llama a PL.solve() y se dibuja el resultado.
   Secciones: 1) Estado y lectura del modelo · 2) Filas de restricciones
              3) Gráfica (SVG) · 4) Tablas y resultados · 5) Eventos
   ===================================================================== */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var NS = 'http://www.w3.org/2000/svg';
var COLORS = ['#2563EB', '#D97706', '#059669', '#9333EA', '#DB2777', '#0891B2', '#65A30D', '#B45309'];
var OPTC = '#E11D48';

/* ===================== 1) ESTADO Y LECTURA DEL MODELO ===================== */
// Se guardan las cadenas tal como se escriben; se convierten a número al resolver.
var S = { sense: 'max', c1: '', c2: '', sx: true, sy: true, cons: [] };
var lastRes = null, view = null, showHalf = true, showReject = true, tab = 'vertices';

function parseNum(s) {
    s = String(s === undefined || s === null ? '' : s).trim().replace(',', '.');
    if (s === '' || !/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null;
    return Number(s);
}
function readModel() {
    var bad = false;
    var m = { sense: S.sense, xNonNeg: S.sx, yNonNeg: S.sy, constraints: [] };
    m.c1 = parseNum(S.c1); m.c2 = parseNum(S.c2);
    $('c1').classList.toggle('bad', m.c1 === null && S.c1.trim() !== '');
    $('c2').classList.toggle('bad', m.c2 === null && S.c2.trim() !== '');
    if (m.c1 === null || m.c2 === null) bad = true;
    S.cons.forEach(function (c, i) {
        var o = { a: parseNum(c.a), b: parseNum(c.b), op: c.op, rhs: parseNum(c.rhs) };
        var row = $('cons-list').children[i];
        if (row) {
            var ins = row.querySelectorAll('input');
            [['a', 0], ['b', 1], ['rhs', 2]].forEach(function (k) { ins[k[1]].classList.toggle('bad', o[k[0]] === null && String(c[k[0]]).trim() !== ''); });
        }
        if (o.a === null || o.b === null || o.rhs === null) bad = true;
        m.constraints.push(o);
    });
    return { model: m, incomplete: bad };
}

/* ===================== 2) FILAS DE RESTRICCIONES ===================== */
function renderRows() {
    var box = $('cons-list'); box.innerHTML = '';
    S.cons.forEach(function (c, i) {
        var row = document.createElement('div'); row.className = 'con-row';
        row.innerHTML = '<span class="rn">R' + (i + 1) + '</span>' +
            '<input type="text" inputmode="decimal" autocomplete="off" aria-label="Coeficiente de x en R' + (i + 1) + '">' +
            '<span class="var">x +</span>' +
            '<input type="text" inputmode="decimal" autocomplete="off" aria-label="Coeficiente de y en R' + (i + 1) + '">' +
            '<span class="var">y</span>' +
            '<select aria-label="Signo de R' + (i + 1) + '"><option value="<=">≤</option><option value=">=">≥</option><option value="=">=</option></select>' +
            '<input type="text" inputmode="decimal" autocomplete="off" aria-label="Lado derecho de R' + (i + 1) + '">' +
            '<button class="del" title="Eliminar R' + (i + 1) + '" aria-label="Eliminar R' + (i + 1) + '">✕</button>';
        var ins = row.querySelectorAll('input'), sel = row.querySelector('select');
        ins[0].value = c.a; ins[1].value = c.b; ins[2].value = c.rhs; sel.value = c.op;
        ins[0].oninput = function () { c.a = this.value; refresh(); };
        ins[1].oninput = function () { c.b = this.value; refresh(); };
        ins[2].oninput = function () { c.rhs = this.value; refresh(); };
        sel.onchange = function () { c.op = this.value; refresh(); };
        row.querySelector('.del').onclick = function () { S.cons.splice(i, 1); renderRows(); refresh(); };
        box.appendChild(row);
    });
}
function loadModelIntoState(m) {
    S.sense = m.sense; S.c1 = String(m.c1); S.c2 = String(m.c2); S.sx = !!m.xNonNeg; S.sy = !!m.yNonNeg;
    S.cons = m.constraints.map(function (c) { return { a: String(c.a), b: String(c.b), op: c.op, rhs: String(c.rhs) }; });
    $('sense').value = S.sense; $('c1').value = S.c1; $('c2').value = S.c2; $('sx').checked = S.sx; $('sy').checked = S.sy;
    renderRows(); refresh();
}

/* ===================== 3) GRÁFICA (SVG) ===================== */
var svg = $('plot');
var VW = 1000, VH = 600;
var PX0 = 66, PX1 = VW - 24, PY0 = 18, PY1 = VH - 52;
function fitPlot() {
    var r = svg.getBoundingClientRect();
    if (r.width < 200 || r.height < 150) return false;
    var w = Math.round(r.width), h = Math.round(r.height);
    if (w === VW && h === VH) return false;
    VW = w; VH = h; PX1 = VW - 24; PY1 = VH - 52;
    svg.setAttribute('viewBox', '0 0 ' + VW + ' ' + VH);
    return true;
}
function sx(x) { return PX0 + (x - view.xmin) / (view.xmax - view.xmin) * (PX1 - PX0); }
function sy(y) { return PY1 - (y - view.ymin) / (view.ymax - view.ymin) * (PY1 - PY0); }
function ix(px) { return view.xmin + (px - PX0) / (PX1 - PX0) * (view.xmax - view.xmin); }
function iy(py) { return view.ymin + (PY1 - py) / (PY1 - PY0) * (view.ymax - view.ymin); }
function el(name, attrs, parent, text) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
}
function niceStep(range, target) {
    var raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}
function fc(v) { return PL.fmtFrac(v); }

function autoView(res) {
    var base = [{ x: 0, y: 0 }];
    if (res && res.ok) {
        res.vertices.forEach(function (p) { base.push(p); });
        var bb = bounds(base), span = Math.max(bb.xmax - bb.xmin, bb.ymax - bb.ymin, 1);
        var extra = [];
        res.lines.forEach(function (L) { if (L.xInt) extra.push(L.xInt); if (L.yInt) extra.push(L.yInt); });
        res.candidates.forEach(function (p) { extra.push(p); });
        var lim = res.vertices.length ? span * 0.5 : 1e9;
        extra.forEach(function (p) {
            if (!isFinite(p.x) || !isFinite(p.y)) return;
            if (res.vertices.length === 0) { if (Math.abs(p.x) < 1e5 && Math.abs(p.y) < 1e5) base.push(p); }
            else if (p.x >= bb.xmin - lim && p.x <= bb.xmax + lim && p.y >= bb.ymin - lim && p.y <= bb.ymax + lim) base.push(p);
        });
        if (res.regionBounded === false) {
            var sp = Math.max(bounds(base).xmax - bounds(base).xmin, bounds(base).ymax - bounds(base).ymin, 1) * 0.7;
            var vs = res.vertices.length ? res.vertices : [{ x: 0, y: 0 }];
            vs.forEach(function (v) { res.recDirs.forEach(function (d) { base.push({ x: v.x + d.x * sp, y: v.y + d.y * sp }); }); });
        }
    }
    var b = bounds(base), w = b.xmax - b.xmin, h = b.ymax - b.ymin;
    if (w < 1e-9) { b.xmin -= 5; b.xmax += 5; w = 10; }
    if (h < 1e-9) { b.ymin -= 5; b.ymax += 5; h = 10; }
    if (base.length === 1) { b = { xmin: -2, xmax: 10, ymin: -2, ymax: 10 }; w = 12; h = 12; }
    return { xmin: b.xmin - 0.14 * w, xmax: b.xmax + 0.14 * w, ymin: b.ymin - 0.14 * h, ymax: b.ymax + 0.14 * h };
}
function bounds(pts) {
    var b = { xmin: Infinity, xmax: -Infinity, ymin: Infinity, ymax: -Infinity };
    pts.forEach(function (p) { b.xmin = Math.min(b.xmin, p.x); b.xmax = Math.max(b.xmax, p.x); b.ymin = Math.min(b.ymin, p.y); b.ymax = Math.max(b.ymax, p.y); });
    return b;
}

// Recorta un polígono con el semiplano a·x + b·y ≤ r (Sutherland–Hodgman)
function clipHalf(poly, a, b, r, eps) {
    var out = [], n = poly.length;
    for (var i = 0; i < n; i++) {
        var P = poly[i], Q = poly[(i + 1) % n];
        var fp = a * P.x + b * P.y - r, fq = a * Q.x + b * Q.y - r;
        var inP = fp <= eps, inQ = fq <= eps;
        if (inP) out.push(P);
        if (inP !== inQ) { var t = fp / (fp - fq); out.push({ x: P.x + t * (Q.x - P.x), y: P.y + t * (Q.y - P.y) }); }
    }
    return out;
}
function clipCons(poly, c) {
    var eps = 1e-9 * (1 + Math.abs(c.rhs) + Math.hypot(c.a, c.b) * Math.max(Math.abs(view.xmax), Math.abs(view.xmin), Math.abs(view.ymax), Math.abs(view.ymin)));
    if (c.op === '<=') return clipHalf(poly, c.a, c.b, c.rhs, eps);
    if (c.op === '>=') return clipHalf(poly, -c.a, -c.b, -c.rhs, eps);
    return clipHalf(clipHalf(poly, c.a, c.b, c.rhs, eps), -c.a, -c.b, -c.rhs, eps);
}
function bigRect() {
    var w = view.xmax - view.xmin, h = view.ymax - view.ymin;
    return [{ x: view.xmin - w, y: view.ymin - h }, { x: view.xmax + w, y: view.ymin - h }, { x: view.xmax + w, y: view.ymax + h }, { x: view.xmin - w, y: view.ymax + h }];
}
// Segmento visible de la recta a·x + b·y = r dentro de la vista (o null)
function lineInView(a, b, r) {
    var pts = [], e = 1e-9, w = view.xmax - view.xmin, h = view.ymax - view.ymin;
    if (Math.abs(b) > 1e-12) [view.xmin, view.xmax].forEach(function (x) { var y = (r - a * x) / b; if (y >= view.ymin - e * h && y <= view.ymax + e * h) pts.push({ x: x, y: y }); });
    if (Math.abs(a) > 1e-12) [view.ymin, view.ymax].forEach(function (y) { var x = (r - b * y) / a; if (x >= view.xmin - e * w && x <= view.xmax + e * w) pts.push({ x: x, y: y }); });
    if (pts.length < 2) return null;
    var best = [pts[0], pts[1]], d = -1;
    for (var i = 0; i < pts.length; i++) for (var j = i + 1; j < pts.length; j++) {
        var dd = Math.hypot(sx(pts[i].x) - sx(pts[j].x), sy(pts[i].y) - sy(pts[j].y));
        if (dd > d) { d = dd; best = [pts[i], pts[j]]; }
    }
    return d < 1 ? null : best;
}
function halo(parent, x, y, text, color, opts) {
    opts = opts || {};
    return el('text', { x: x, y: y, fill: color, 'font-family': 'JetBrains Mono, monospace', 'font-size': opts.size || 12, 'font-weight': opts.weight || 600,
        'text-anchor': opts.anchor || 'start', stroke: '#fff', 'stroke-width': 3.5, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }, parent, text);
}

function drawPlot() {
    svg.innerHTML = '';
    if (!view) view = autoView(lastRes);
    var res = lastRes && lastRes.ok ? lastRes : null;
    var defs = el('defs', {}, svg);
    var cp = el('clipPath', { id: 'clip' }, defs);
    el('rect', { x: PX0, y: PY0, width: PX1 - PX0, height: PY1 - PY0 }, cp);
    el('rect', { x: 0, y: 0, width: VW, height: VH, fill: '#fff' }, svg);

    // cuadrícula y marcas
    var gx = niceStep(view.xmax - view.xmin, 9), gy = niceStep(view.ymax - view.ymin, 7);
    var gridG = el('g', { 'clip-path': 'url(#clip)' }, svg);
    var v;
    for (v = Math.ceil(view.xmin / gx) * gx; v <= view.xmax + 1e-9; v += gx) el('line', { x1: sx(v), y1: PY0, x2: sx(v), y2: PY1, stroke: '#EDE9DF', 'stroke-width': 1 }, gridG);
    for (v = Math.ceil(view.ymin / gy) * gy; v <= view.ymax + 1e-9; v += gy) el('line', { x1: PX0, y1: sy(v), x2: PX1, y2: sy(v), stroke: '#EDE9DF', 'stroke-width': 1 }, gridG);
    for (v = Math.ceil(view.xmin / gx) * gx; v <= view.xmax + 1e-9; v += gx) halo(svg, sx(v), PY1 + 17, PL.fmtNum(Math.round(v / gx * 1e6) / 1e6 * gx, 6), '#64748B', { anchor: 'middle', size: 11, weight: 500 });
    for (v = Math.ceil(view.ymin / gy) * gy; v <= view.ymax + 1e-9; v += gy) halo(svg, PX0 - 7, sy(v) + 4, PL.fmtNum(Math.round(v / gy * 1e6) / 1e6 * gy, 6), '#64748B', { anchor: 'end', size: 11, weight: 500 });

    var g = el('g', { 'clip-path': 'url(#clip)' }, svg);

    if (res) {
        // semiplanos de cada restricción
        if (showHalf) res.constraints.forEach(function (c, i) {
            if (Math.hypot(c.a, c.b) === 0 || c.op === '=') return;
            var poly = clipCons(bigRect(), c);
            if (poly.length < 3) return;
            var col = c.kind === 'sign' ? '#64748B' : COLORS[c.index % COLORS.length];
            el('polygon', { points: poly.map(function (p) { return sx(p.x) + ',' + sy(p.y); }).join(' '), fill: col, 'fill-opacity': c.kind === 'sign' ? 0.035 : 0.055 }, g);
        });
        // región factible
        if (res.regionNonEmpty) {
            var poly = bigRect();
            res.constraints.forEach(function (c) { if (poly.length) poly = clipCons(poly, c); });
            if (poly.length >= 2) {
                var pts = poly.map(function (p) { return sx(p.x) + ',' + sy(p.y); }).join(' ');
                var area = 0; poly.forEach(function (p, i) { var q = poly[(i + 1) % poly.length]; area += sx(p.x) * sy(q.y) - sx(q.x) * sy(p.y); });
                var thin = Math.abs(area / 2) < 4;
                el('polygon', { points: pts, fill: thin ? 'none' : '#2563EB', 'fill-opacity': 0.3, stroke: '#1D4ED8', 'stroke-width': thin ? 5 : 2.6, 'stroke-linejoin': 'round' }, g);
            }
        }
    }

    // ejes coordenados
    if (view.ymin <= 0 && view.ymax >= 0) el('line', { x1: PX0, y1: sy(0), x2: PX1, y2: sy(0), stroke: '#334155', 'stroke-width': 1.8 }, g);
    if (view.xmin <= 0 && view.xmax >= 0) el('line', { x1: sx(0), y1: PY0, x2: sx(0), y2: PY1, stroke: '#334155', 'stroke-width': 1.8 }, g);

    var labelsG = el('g', {}, svg), ptsG = el('g', { 'clip-path': 'url(#clip)' }, svg);
    if (res) {
        // rectas límite con su ecuación
        var nUser = res.constraints.filter(function (c) { return c.kind === 'user'; }).length;
        res.constraints.forEach(function (c) {
            if (c.kind !== 'user' || Math.hypot(c.a, c.b) === 0) return;
            var col = COLORS[c.index % COLORS.length], seg = lineInView(c.a, c.b, c.rhs);
            if (!seg) return;
            el('line', { x1: sx(seg[0].x), y1: sy(seg[0].y), x2: sx(seg[1].x), y2: sy(seg[1].y), stroke: col, 'stroke-width': 2.4, 'stroke-linecap': 'round' }, g);
            var fr = [0.82, 0.18, 0.5, 0.68, 0.32, 0.9, 0.1, 0.58][c.index % 8];
            var mx = seg[0].x + (seg[1].x - seg[0].x) * fr, my = seg[0].y + (seg[1].y - seg[0].y) * fr;
            if (showHalf && c.op !== '=') arrow(g, c, mx, my, col, seg);
            var lx = sx(mx), ly = sy(my);
            var t = halo(ptsG, Math.min(Math.max(lx + 6, PX0 + 4), PX1 - 150), Math.min(Math.max(ly - 9, PY0 + 14), PY1 - 6), c.label + ': ' + c.text, col, { size: 12, weight: 700 });
            t.setAttribute('data-eq', '1');
        });

        // conjunto óptimo
        var opt = res.optimalVertices || [];
        if (res.status === 'OPTIMAS_MULTIPLES' && opt.length >= 2) {
            var o1 = opt[0], o2 = opt[opt.length - 1];
            el('line', { x1: sx(o1.x), y1: sy(o1.y), x2: sx(o2.x), y2: sy(o2.y), stroke: OPTC, 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.85 }, g);
        }
        if (res.optimalRay && opt.length) {
            var o = opt[0], far = (view.xmax - view.xmin + view.ymax - view.ymin) * 3;
            el('line', { x1: sx(o.x), y1: sy(o.y), x2: sx(o.x + res.optimalRay.x * far), y2: sy(o.y + res.optimalRay.y * far), stroke: OPTC, 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.85 }, g);
        }
        if (res.z !== undefined) {   // recta de la función objetivo en el óptimo
            var c1 = res.model.c1, c2 = res.model.c2;
            if (Math.hypot(c1, c2) > 0) {
                var s2 = lineInView(c1, c2, res.z);
                if (s2) {
                    el('line', { x1: sx(s2[0].x), y1: sy(s2[0].y), x2: sx(s2[1].x), y2: sy(s2[1].y), stroke: OPTC, 'stroke-width': 2, 'stroke-dasharray': '8 6' }, g);
                    halo(ptsG, sx(s2[1].x) - 8, sy(s2[1].y) + 16, 'Z = ' + PL.fmtNum(res.z, 3), OPTC, { anchor: 'end', size: 12, weight: 700 });
                }
            }
        }
        if (res.status === 'NO_ACOTADO') drawGradient(ptsG, res);

        // intersecciones descartadas
        if (showReject) res.candidates.forEach(function (p) {
            if (p.feasible || !p.vertexCandidate) return;
            var cc = el('circle', { cx: sx(p.x), cy: sy(p.y), r: 4.5, fill: '#fff', stroke: '#94A3B8', 'stroke-width': 1.8 }, ptsG);
            el('title', {}, cc, PL.fmtPoint(p.x, p.y) + ' no es factible (viola ' + p.violated.join(', ') + ')');
        });
        // vértices factibles
        res.vertices.forEach(function (p) {
            var isOpt = !!p.optimal;
            var cc = el('circle', { cx: sx(p.x), cy: sy(p.y), r: 5, fill: '#1E293B', stroke: '#fff', 'stroke-width': 1.5 }, ptsG);
            el('title', {}, cc, 'Vértice ' + PL.fmtPoint(p.x, p.y) + ' · Z = ' + PL.fmtNum(p.z));
            if (!isOpt) halo(ptsG, sx(p.x) + 8, sy(p.y) - 8, '(' + fc(p.x) + ', ' + fc(p.y) + ')', '#1E293B', { size: 11.5 });
        });
        // punto(s) óptimo(s)
        if (opt.length) opt.forEach(function (p, i) {
            el('circle', { cx: sx(p.x), cy: sy(p.y), r: 11, fill: 'none', stroke: OPTC, 'stroke-width': 2.5 }, ptsG);
            el('circle', { cx: sx(p.x), cy: sy(p.y), r: 5.5, fill: OPTC, stroke: '#fff', 'stroke-width': 1.5 }, ptsG);
            halo(ptsG, sx(p.x) + 14, sy(p.y) + (i % 2 ? 22 : -14), 'Óptimo (' + fc(p.x) + ', ' + fc(p.y) + ')', OPTC, { size: 12.5, weight: 700 });
        });
    }

    // ejes: etiquetas
    halo(labelsG, PX1 - 4, (view.ymin <= 0 && view.ymax >= 0 ? sy(0) : PY1) - 8, 'x', '#334155', { anchor: 'end', size: 15, weight: 700 });
    halo(labelsG, (view.xmin <= 0 && view.xmax >= 0 ? sx(0) : PX0) + 8, PY0 + 16, 'y', '#334155', { size: 15, weight: 700 });
    el('rect', { x: PX0, y: PY0, width: PX1 - PX0, height: PY1 - PY0, fill: 'none', stroke: '#CFC8B8', 'stroke-width': 1 }, svg);
    if (!res) halo(svg, (PX0 + PX1) / 2, (PY0 + PY1) / 2, 'Ingrese un modelo para ver la gráfica', '#94A3B8', { anchor: 'middle', size: 16, weight: 500 });
}
// Flecha corta que apunta hacia el lado permitido de la restricción
function arrow(parent, c, mx, my, col, seg) {
    var nx = c.op === '<=' ? -c.a : c.a, ny = c.op === '<=' ? -c.b : c.b;
    var dx = nx * (PX1 - PX0) / (view.xmax - view.xmin), dy = -ny * (PY1 - PY0) / (view.ymax - view.ymin);
    var len = Math.hypot(dx, dy); if (len === 0) return;
    dx /= len; dy /= len;
    var x0 = sx(mx), y0 = sy(my), x1 = x0 + dx * 26, y1 = y0 + dy * 26;
    el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: col, 'stroke-width': 2, opacity: 0.9 }, parent);
    el('polygon', { points: [[x1 + dx * 7, y1 + dy * 7], [x1 - dy * 5, y1 + dx * 5], [x1 + dy * 5, y1 - dx * 5]].map(function (p) { return p.join(','); }).join(' '), fill: col, opacity: 0.9 }, parent);
}
function drawGradient(parent, res) {
    var d = res.improvingDir, c = { x: 0, y: 0 };
    if (res.vertices.length) { res.vertices.forEach(function (p) { c.x += p.x; c.y += p.y; }); c.x /= res.vertices.length; c.y /= res.vertices.length; }
    var dx = d.x * (PX1 - PX0) / (view.xmax - view.xmin), dy = -d.y * (PY1 - PY0) / (view.ymax - view.ymin), l = Math.hypot(dx, dy);
    dx /= l; dy /= l;
    var x0 = sx(c.x), y0 = sy(c.y), x1 = x0 + dx * 90, y1 = y0 + dy * 90;
    el('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: OPTC, 'stroke-width': 3.5, 'stroke-linecap': 'round' }, parent);
    el('polygon', { points: [[x1 + dx * 14, y1 + dy * 14], [x1 - dy * 8, y1 + dx * 8], [x1 + dy * 8, y1 - dx * 8]].map(function (p) { return p.join(','); }).join(' '), fill: OPTC }, parent);
    halo(parent, x1 + 10, y1 - 8, 'Z ' + (res.sense === 'max' ? 'aumenta' : 'disminuye') + ' sin límite', OPTC, { size: 12.5, weight: 700 });
}

/* ===================== 4) TABLAS Y RESULTADOS ===================== */
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function pt(x, y) { return '(' + fc(x) + ', ' + fc(y) + ')'; }

function renderResult(res) {
    var box = $('result');
    if (!res) { box.innerHTML = '<div class="hint-line">Ingrese la función objetivo y las restricciones.</div>'; return; }
    if (!res.ok) { box.innerHTML = '<div class="msg-err">' + res.errors.map(esc).join('<br>') + '</div>'; return; }
    var cls = { OPTIMA_UNICA: 'ok', OPTIMAS_MULTIPLES: 'info', NO_FACTIBLE: 'bad', NO_ACOTADO: 'bad' }[res.status];
    var h = '<span class="badge ' + cls + '">' + esc(res.statusText) + '</span><dl class="kv">';
    h += '<dt>Optimización</dt><dd>' + (res.sense === 'max' ? 'Máximo' : 'Mínimo') + ' de ' + esc(res.objectiveText) + '</dd>';
    var opt = res.optimalVertices || [];
    if (res.status === 'OPTIMA_UNICA') {
        h += '<dt>x*</dt><dd>' + esc(PL.fmtExact(opt[0].x)) + '</dd><dt>y*</dt><dd>' + esc(PL.fmtExact(opt[0].y)) + '</dd><dt>Z*</dt><dd>' + esc(PL.fmtExact(res.z)) + '</dd>';
    } else if (res.status === 'OPTIMAS_MULTIPLES') {
        h += '<dt>Z*</dt><dd>' + esc(PL.fmtExact(res.z)) + '</dd>';
        if (opt.length) h += '<dt>Óptimos</dt><dd>' + opt.map(function (p) { return esc(pt(p.x, p.y)); }).join('<br>') + (res.optimalRay ? '<br>y toda la semirrecta' : '<br>y todo el segmento que los une') + '</dd>';
    } else { h += '<dt>x*, y*, Z*</dt><dd>— (no existe óptimo finito)</dd>'; }
    if (res.active) {
        var act = res.active.common.length ? res.active.common.join(', ') : '(ninguna común)';
        h += '<dt>Restricciones activas</dt><dd>' + esc(act) + '</dd>';
        if (res.active.perVertex.length > 1 || (res.active.perVertex.length === 1 && false)) {
            h += '<dt>Por vértice</dt><dd>' + res.active.perVertex.map(function (pv) { return esc(pt(pv.x, pv.y) + ': ' + pv.labels.join(', ')); }).join('<br>') + '</dd>';
        }
    }
    h += '</dl><div class="explain">' + esc(res.explanation) + '</div>';
    if (res.warnings.length) h += '<div class="hint-line">' + res.warnings.map(esc).join('<br>') + '</div>';
    box.innerHTML = h;
}
function renderSpecial(res) {
    var ok = res && res.ok;
    var rows = [
        ['Solución óptima única', ok && res.status === 'OPTIMA_UNICA'],
        ['Soluciones óptimas múltiples', ok && res.status === 'OPTIMAS_MULTIPLES'],
        ['Problema no factible', ok && res.status === 'NO_FACTIBLE'],
        ['Problema no acotado', ok && res.status === 'NO_ACOTADO'],
        ['Región no acotada con óptimo finito', ok && !!res.regionUnboundedFiniteOpt],
        ['Restricciones redundantes' + (ok && res.redundant && res.redundant.length ? ': ' + res.redundant.join(', ') : ''), ok && res.redundant && res.redundant.length > 0]
    ];
    $('special').innerHTML = rows.map(function (r) { return '<div class="sp-row' + (r[1] ? ' on' : '') + '"><span class="mk">' + (r[1] ? '✓' : '–') + '</span><span>' + esc(r[0]) + '</span></div>'; }).join('');
}
function renderStats(res) {
    var ok = res && res.ok;
    $('st-cons').textContent = ok ? res.constraints.filter(function (c) { return c.kind === 'user'; }).length : 0;
    $('st-int').textContent = ok ? res.candidates.filter(function (p) { return p.vertexCandidate; }).length : 0;
    $('st-vert').textContent = ok ? res.vertices.length : 0;
    $('st-red').textContent = ok && res.redundant ? res.redundant.length : 0;
}
function renderBanner(res) {
    var b = $('banner');
    if (!res || !res.ok) { b.classList.add('hidden'); return; }
    var t, cls;
    if (res.status === 'OPTIMA_UNICA') { cls = 'ok'; t = 'Óptimo único: Z = ' + PL.fmtNum(res.z, 4) + ' en ' + pt(res.optimalVertices[0].x, res.optimalVertices[0].y); }
    else if (res.status === 'OPTIMAS_MULTIPLES') { cls = 'warn'; t = 'Soluciones óptimas múltiples: Z = ' + PL.fmtNum(res.z, 4); }
    else if (res.status === 'NO_FACTIBLE') { cls = 'bad'; t = 'Problema no factible: las restricciones no tienen región común'; }
    else { cls = 'bad'; t = 'Problema no acotado: Z ' + (res.sense === 'max' ? 'aumenta' : 'disminuye') + ' sin límite'; }
    if (res.regionUnboundedFiniteOpt) t += ' · región no acotada';
    b.className = 'canvas-banner ' + cls; b.textContent = t;
}

function table(head, rows, cls) {
    return '<table class="t"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
        rows.map(function (r) { return '<tr class="' + (r.cls || '') + '">' + r.cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
}
function renderTab() {
    var body = $('tab-body'), res = lastRes;
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-tab') === tab); });
    if (!res || !res.ok) { body.innerHTML = '<p class="note">Ingrese un modelo completo para ver el detalle del cálculo.</p>'; return; }
    var c1 = res.model.c1, c2 = res.model.c2, h = '';
    if (tab === 'vertices') {
        if (!res.regionNonEmpty) h = '<p class="note">No hay región factible, por lo tanto no existen vértices.</p>';
        else if (!res.vertices.length) h = '<p class="note">La región factible no tiene vértices (contiene una recta completa).</p>';
        else {
            h = '<p class="note">Z = ' + esc(PL.fmtLHS(c1, c2)) + '. Se evalúa en cada vértice de la región factible (puntos extremos) y se elige el ' + (res.sense === 'max' ? 'mayor' : 'menor') + ' valor.' +
                (res.regionBounded === false ? ' La región es no acotada: además hay que revisar hacia dónde mejora Z (ver Procedimiento).' : '') + '</p>';
            h += table(['#', 'Vértice (x, y)', 'Formado por', 'Evaluación de Z', 'Z', ''], res.vertices.map(function (p, i) {
                return { cls: p.optimal && res.z !== undefined ? 'opt' : '', cells: [i + 1, esc(pt(p.x, p.y)), esc(p.via.join(' · ')),
                    esc(PL.fmtNum(c1) + '·' + PL.fmtNum(p.x) + ' + ' + PL.fmtNum(c2) + '·' + PL.fmtNum(p.y)), esc(PL.fmtNum(p.z)), p.optimal && res.z !== undefined ? '★ óptimo' : ''] };
            }));
        }
    } else if (tab === 'inter') {
        h = '<p class="note">No todas las intersecciones pertenecen a la región factible: cada punto se verifica contra <b>todas</b> las restricciones (incluidas las de signo).</p>';
        var cs = res.candidates.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
        h += table(['Punto (x, y)', 'Formado por', '¿Cumple todas?', 'Restricciones que viola', 'Tipo'], cs.map(function (p) {
            return { cls: p.feasible ? '' : 'rej', cells: [esc(pt(p.x, p.y)), esc(p.via.join(' · ')),
                p.feasible ? '<span class="tag-ok">Sí</span>' : '<span class="tag-no">No</span>', esc(p.violated.join(', ') || '—'),
                p.vertexCandidate ? (p.feasible ? 'Vértice' : 'Descartado') : 'Solo referencia (eje sin condición de signo)'] };
        }));
    } else if (tab === 'rectas') {
        h = '<p class="note">Cada desigualdad se transforma en la ecuación de su recta límite; los cortes con los ejes salen de hacer y = 0 y x = 0.</p>';
        h += table(['Restricción', 'Recta límite', 'Corte con eje X (y=0)', 'Corte con eje Y (x=0)', 'Semiplano', 'Estado'], res.lines.map(function (L) {
            var red = res.redundant && res.redundant.indexOf(L.label) >= 0;
            var org = L.degenerate ? '—' : (L.op === '<=' ? 0 <= L.rhs : L.op === '>=' ? 0 >= L.rhs : L.rhs === 0) ? 'contiene el origen' : 'no contiene el origen';
            return { cls: red ? 'redu' : '', cells: [esc(L.label + ': ' + L.text), esc(L.degenerate ? '(no define recta)' : L.eq),
                L.xInt ? esc(pt(L.xInt.x, 0)) : 'no corta (paralela)', L.yInt ? esc(pt(0, L.yInt.y)) : 'no corta (paralela)', esc(org),
                red ? '<span class="tag-warn">redundante</span>' : 'activa en la región'.replace('activa en la región', 'aporta a la región')] };
        }));
    } else {
        h = procedure(res);
    }
    body.innerHTML = h;
}
function procedure(res) {
    var c1 = res.model.c1, c2 = res.model.c2, user = res.constraints.filter(function (c) { return c.kind === 'user'; });
    var nPairs = res.candidates.length, feas = res.candidates.filter(function (p) { return p.feasible && p.vertexCandidate; }).length;
    var rej = res.candidates.filter(function (p) { return !p.feasible && p.vertexCandidate; });
    var L = [];
    L.push('<b>Leer el modelo.</b> ' + (res.sense === 'max' ? 'Maximizar' : 'Minimizar') + ' <code>' + esc(res.objectiveText) + '</code>. Restricciones: ' +
        (user.length ? user.map(function (c) { return '<code>' + esc(c.label + ': ' + c.text) + '</code>'; }).join('; ') : 'ninguna') + '. Signo: ' +
        (res.model.xNonNeg ? 'x ≥ 0' : 'x libre') + ', ' + (res.model.yNonNeg ? 'y ≥ 0' : 'y libre') + '.');
    L.push('<b>Construir las rectas límite</b> (cambiar ≤, ≥ por =): ' + res.lines.filter(function (l) { return !l.degenerate; }).map(function (l) { return '<code>' + esc(l.label + ': ' + l.eq) + '</code>'; }).join('; ') + '.');
    L.push('<b>Cortes con los ejes:</b> ' + res.lines.filter(function (l) { return !l.degenerate && l.kind === 'user'; }).map(function (l) {
        return '<code>' + esc(l.label) + '</code> → ' + (l.xInt ? 'X ' + pt(l.xInt.x, 0) : 'no corta X') + ', ' + (l.yInt ? 'Y ' + pt(0, l.yInt.y) : 'no corta Y');
    }).join('; ') + '.');
    L.push('<b>Intersecciones entre pares de rectas</b> (regla de Cramer; las paralelas no se cortan). En total hay <b>' + nPairs + '</b> puntos distintos entre rectas y ejes (ver pestaña «Intersecciones»).');
    L.push('<b>Filtrar:</b> cada punto se prueba en todas las restricciones. Cumplen <b>' + feas + '</b> y se descartan <b>' + rej.length + '</b>' +
        (rej.length ? ': ' + rej.slice(0, 6).map(function (p) { return '<code>' + esc(pt(p.x, p.y)) + '</code> viola ' + esc(p.violated.join(', ')); }).join('; ') + (rej.length > 6 ? '…' : '') : '') + '.');
    L.push('<b>Región factible</b> = intersección de los semiplanos. ' + (!res.regionNonEmpty ? 'Es <b>vacía</b>.' : res.regionBounded ? 'Es <b>acotada</b>' + (res.vertices.length ? ' con ' + res.vertices.length + ' vértices, en este orden: ' + res.vertices.map(function (p) { return esc(pt(p.x, p.y)); }).join(' → ') + '.' : '.') :
        'Es <b>no acotada</b> (se extiende indefinidamente en ' + res.recDirs.map(function (d) { return esc(pt(d.x, d.y)); }).slice(0, 3).join(', ') + ').'));
    if (res.regionNonEmpty && res.vertices.length) L.push('<b>Evaluar Z en los vértices:</b> ' + res.vertices.map(function (p) { return '<code>' + esc(pt(p.x, p.y)) + '</code> → ' + esc(PL.fmtNum(p.z)); }).join('; ') + '.');
    if (res.regionBounded === false && res.regionNonEmpty) L.push('<b>Región no acotada:</b> se revisa cada dirección de recesión d. Si Z mejora a lo largo de alguna, el problema es no acotado; si no, el óptimo (finito) está en un vértice.');
    L.push('<b>Resultado:</b> ' + esc(res.statusText) + '. ' + esc(res.explanation));
    return '<ol class="steps"><li>' + L.join('</li><li>') + '</li></ol>';
}

/* ===================== 5) ACTUALIZACIÓN Y EVENTOS ===================== */
function refresh() {
    var r = readModel();
    if (r.incomplete) {
        var blank = !S.c1.trim() && !S.c2.trim() && S.cons.length === 0;
        $('result').innerHTML = blank ? '<div class="hint-line">Ingrese la función objetivo y las restricciones.</div>' : '<div class="msg-err">Complete todos los campos con números válidos (se acepta coma o punto decimal).</div>';
        if (blank) { lastRes = null; view = null; drawPlot(); renderBanner(null); renderTab(); renderSpecial(null); renderStats(null); }
        return;
    }
    lastRes = PL.solve(r.model);
    view = lastRes.ok ? autoView(lastRes) : null;
    Array.prototype.forEach.call($('cons-list').children, function (row, i) { row.classList.toggle('redundant', !!(lastRes.redundant && lastRes.redundant.indexOf('R' + (i + 1)) >= 0)); });
    drawPlot(); renderResult(lastRes); renderSpecial(lastRes); renderStats(lastRes); renderBanner(lastRes); renderTab();
}
function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.add('hidden'); }, 2400); }

$('sense').onchange = function () { S.sense = this.value; refresh(); };
$('c1').oninput = function () { S.c1 = this.value; refresh(); };
$('c2').oninput = function () { S.c2 = this.value; refresh(); };
$('sx').onchange = function () { S.sx = this.checked; refresh(); };
$('sy').onchange = function () { S.sy = this.checked; refresh(); };
$('btn-add').onclick = function () {
    S.cons.push({ a: '', b: '', op: '<=', rhs: '' }); renderRows(); refresh();
    var rows = $('cons-list').children; if (rows.length) rows[rows.length - 1].querySelector('input').focus();
};
$('btn-solve').onclick = function () {
    refresh();
    if (lastRes && lastRes.ok) toast(lastRes.statusText + (lastRes.z !== undefined ? ': Z = ' + PL.fmtNum(lastRes.z) : ''));
    else toast('Complete el modelo con números válidos.');
};
$('btn-clear').onclick = function () {
    S = { sense: 'max', c1: '', c2: '', sx: true, sy: true, cons: [] };
    $('sense').value = 'max'; $('c1').value = ''; $('c2').value = ''; $('sx').checked = true; $('sy').checked = true;
    $('c1').classList.remove('bad'); $('c2').classList.remove('bad');
    renderRows(); refresh(); toast('Modelo limpiado');
};
$('btn-load').onclick = function () {
    var c = PL_CASOS.filter(function (k) { return String(k.id) === $('example-select').value; })[0];
    if (c) { loadModelIntoState(c.model); toast('Cargado: caso ' + c.id); }
};
PL_CASOS.forEach(function (c) {
    var o = document.createElement('option'); o.value = c.id; o.textContent = c.id + '. ' + c.nombre; $('example-select').appendChild(o);
});
document.querySelectorAll('.tab').forEach(function (t) { t.onclick = function () { tab = t.getAttribute('data-tab'); renderTab(); }; });
$('opt-half').onchange = function () { showHalf = this.checked; drawPlot(); };
$('opt-reject').onchange = function () { showReject = this.checked; drawPlot(); };

// Zoom y desplazamiento
function svgPoint(e) { var r = svg.getBoundingClientRect(), s = Math.min(r.width / VW, r.height / VH), ox = (r.width - VW * s) / 2, oy = (r.height - VH * s) / 2; return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s }; }
function zoom(f, cx, cy) {
    if (!view) return;
    view = { xmin: cx + (view.xmin - cx) * f, xmax: cx + (view.xmax - cx) * f, ymin: cy + (view.ymin - cy) * f, ymax: cy + (view.ymax - cy) * f };
    drawPlot();
}
svg.addEventListener('wheel', function (e) { e.preventDefault(); var p = svgPoint(e); zoom(e.deltaY < 0 ? 0.85 : 1 / 0.85, ix(p.x), iy(p.y)); }, { passive: false });
$('btn-zoom-in').onclick = function () { if (view) zoom(0.8, (view.xmin + view.xmax) / 2, (view.ymin + view.ymax) / 2); };
$('btn-zoom-out').onclick = function () { if (view) zoom(1.25, (view.xmin + view.xmax) / 2, (view.ymin + view.ymax) / 2); };
$('btn-fit').onclick = function () { view = autoView(lastRes); drawPlot(); };
var drag = null;
svg.addEventListener('pointerdown', function (e) { var p = svgPoint(e); drag = { p: p, v: Object.assign({}, view) }; svg.setPointerCapture(e.pointerId); svg.classList.add('dragging'); });
svg.addEventListener('pointermove', function (e) {
    var p = svgPoint(e);
    if (view && p.x >= PX0 && p.x <= PX1 && p.y >= PY0 && p.y <= PY1 && !drag) $('cursor-readout').textContent = 'x = ' + PL.fmtNum(ix(p.x), 3) + ', y = ' + PL.fmtNum(iy(p.y), 3);
    if (!drag) return;
    var dx = (p.x - drag.p.x) / (PX1 - PX0) * (drag.v.xmax - drag.v.xmin), dy = (p.y - drag.p.y) / (PY1 - PY0) * (drag.v.ymax - drag.v.ymin);
    view = { xmin: drag.v.xmin - dx, xmax: drag.v.xmax - dx, ymin: drag.v.ymin + dy, ymax: drag.v.ymax + dy };
    drawPlot();
});
['pointerup', 'pointercancel'].forEach(function (n) { svg.addEventListener(n, function () { drag = null; svg.classList.remove('dragging'); }); });

// Archivos
function download(name, blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
$('btn-export').onclick = function () {
    var r = readModel();
    if (r.incomplete) { toast('Complete el modelo antes de descargarlo.'); return; }
    download('modelo-pl.json', new Blob([JSON.stringify({ tipo: 'modelo-programacion-lineal', version: 1, modelo: r.model }, null, 2)], { type: 'application/json' }));
};
$('btn-import').onclick = function () { $('file-import').click(); };
$('file-import').onchange = function () {
    var f = this.files[0]; this.value = ''; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
        try {
            var m = JSON.parse(rd.result).modelo;
            var v = PL.validateModel(m);
            if (v.errors.length || !Array.isArray(m.constraints)) throw new Error(v.errors[0] || 'Formato no válido');
            loadModelIntoState(m); toast('Modelo cargado');
        } catch (err) { toast('Archivo no válido: ' + err.message); }
    };
    rd.readAsText(f);
};
$('btn-png').onclick = function () {
    var clone = svg.cloneNode(true); var EH = Math.round(2000 * VH / VW); clone.setAttribute('width', 2000); clone.setAttribute('height', EH);
    var img = new Image(), data = new XMLSerializer().serializeToString(clone);
    img.onload = function () {
        var cv = document.createElement('canvas'); cv.width = 2000; cv.height = EH;
        var ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 2000, EH); ctx.drawImage(img, 0, 0, 2000, EH);
        cv.toBlob(function (b) { download('grafica-metodo-grafico.png', b); });
    };
    img.onerror = function () { toast('No se pudo exportar la imagen.'); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data);
};

window.addEventListener('resize', function () { if (fitPlot()) drawPlot(); });
if (window.ResizeObserver) new ResizeObserver(function () { if (fitPlot()) drawPlot(); }).observe(svg);
fitPlot();
$('cartouche-date').textContent = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
$('example-select').value = '1';
loadModelIntoState(PL_CASOS[0].model);
})();
