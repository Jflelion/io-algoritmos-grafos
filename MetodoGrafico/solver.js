/* =====================================================================
   solver.js · Núcleo matemático del método gráfico (Programación Lineal, 2 variables)
   Sin dependencias y sin DOM: se usa desde la interfaz (app.js), desde las
   pruebas del navegador (pruebas.html) y desde node (pruebas.js).

   Secuencia del algoritmo (coincide con el enunciado):
     1. Leer el modelo (función objetivo, restricciones, condiciones de signo)
     2. Construir las rectas límite (cada desigualdad se vuelve igualdad)
     3. Calcular intersecciones: con los ejes y entre pares de rectas
     4. Filtrar: un punto es factible solo si cumple TODAS las restricciones
     5. Los puntos factibles que son intersección de dos rectas son los vértices
     6. Ordenar los vértices alrededor de la región factible
     7. Evaluar Z en cada vértice
     8. Decidir: óptimo único / múltiples / no factible / no acotado
   ===================================================================== */
(function (root) {
'use strict';

/* ------------------------- Formato de números ------------------------- */
function fmtNum(n, d) {
    d = d === undefined ? 4 : d;
    if (!isFinite(n)) return String(n);
    var r = Number(n.toFixed(d));
    if (r === 0) r = 0;                       // evita "-0"
    var s = String(r);
    return s.indexOf('e') >= 0 ? r.toExponential(3) : s;
}
// Fracción aproximada (fracciones continuas) para mostrar 10/3 en vez de 3.3333
function toFraction(x, maxDen) {
    maxDen = maxDen || 1000;
    if (!isFinite(x)) return null;
    var sign = x < 0 ? -1 : 1, v = Math.abs(x);
    var h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = v;
    for (var i = 0; i < 40; i++) {
        var a = Math.floor(b);
        var h2 = a * h1 + h0, k2 = a * k1 + k0;
        if (k2 > maxDen) break;
        h0 = h1; h1 = h2; k0 = k1; k1 = k2;
        if (Math.abs(v - h1 / k1) < 1e-9 * Math.max(1, v)) return { n: sign * h1, d: k1 };
        var frac = b - a;
        if (frac < 1e-12) break;
        b = 1 / frac;
    }
    return null;
}
// "10/3" si es una fracción sencilla, decimal en caso contrario
function fmtFrac(x) {
    var f = toFraction(x);
    if (!f) return fmtNum(x);
    return f.d === 1 ? String(f.n) : f.n + '/' + f.d;
}
// Fracción y decimal juntos: "10/3 ≈ 3.3333"
function fmtExact(x) {
    var f = toFraction(x);
    if (!f || f.d === 1) return fmtNum(x);
    return f.n + '/' + f.d + ' ≈ ' + fmtNum(x);
}

function term(coef, v, first) {
    if (Math.abs(coef) < 1e-12) return '';
    var abs = Math.abs(coef);
    var num = Math.abs(abs - 1) < 1e-12 ? '' : fmtNum(abs);
    if (first) return (coef < 0 ? '−' : '') + num + v;
    return ' ' + (coef < 0 ? '−' : '+') + ' ' + num + v;
}
function fmtLHS(a, b) {
    var ta = term(a, 'x', true);
    var tb = term(b, 'y', !ta);
    return (ta + tb) || '0';
}
var OPS = { '<=': '≤', '>=': '≥', '=': '=' };
function fmtConstraint(a, b, op, rhs) { return fmtLHS(a, b) + ' ' + OPS[op] + ' ' + fmtNum(rhs); }
function fmtPoint(x, y) { return '(' + fmtNum(x) + ', ' + fmtNum(y) + ')'; }

/* ------------------------- Pruebas numéricas -------------------------- */
// Cuánto viola la restricción el punto (0 si la cumple, con tolerancia relativa)
function violation(c, x, y) {
    var v = c.a * x + c.b * y - c.rhs;
    var tol = 1e-9 * (1 + Math.abs(c.a * x) + Math.abs(c.b * y) + Math.abs(c.rhs));
    if (c.op === '<=') return v > tol ? v : 0;
    if (c.op === '>=') return -v > tol ? -v : 0;
    return Math.abs(v) > tol ? Math.abs(v) : 0;
}
function isActive(c, x, y) {
    var v = c.a * x + c.b * y - c.rhs;
    return Math.abs(v) <= 1e-9 * (1 + Math.abs(c.a * x) + Math.abs(c.b * y) + Math.abs(c.rhs));
}
// Intersección de dos rectas a1x+b1y=r1, a2x+b2y=r2 (regla de Cramer). null si son paralelas.
function intersectLines(c1, c2) {
    var det = c1.a * c2.b - c2.a * c1.b;
    var scale = Math.hypot(c1.a, c1.b) * Math.hypot(c2.a, c2.b);
    if (Math.abs(det) <= 1e-12 * scale) return null;
    return { x: (c1.rhs * c2.b - c2.rhs * c1.b) / det, y: (c1.a * c2.rhs - c2.a * c1.rhs) / det };
}

/* --------------------- Paso 1-2: modelo → restricciones --------------- */
function buildConstraints(model) {
    var cons = [];
    model.constraints.forEach(function (c, i) {
        var o = { id: 'R' + (i + 1), label: 'R' + (i + 1), kind: 'user', index: i,
                  a: +c.a, b: +c.b, op: c.op, rhs: +c.rhs };
        o.text = fmtConstraint(o.a, o.b, o.op, o.rhs);
        cons.push(o);
    });
    if (model.xNonNeg) cons.push({ id: 'sx', label: 'x ≥ 0', kind: 'sign', a: 1, b: 0, op: '>=', rhs: 0, text: 'x ≥ 0' });
    if (model.yNonNeg) cons.push({ id: 'sy', label: 'y ≥ 0', kind: 'sign', a: 0, b: 1, op: '>=', rhs: 0, text: 'y ≥ 0' });
    return cons;
}

function validateModel(m) {
    var errors = [], warnings = [];
    if (!m || typeof m !== 'object') return { errors: ['Modelo vacío.'], warnings: warnings };
    if (m.sense !== 'max' && m.sense !== 'min') errors.push('Seleccione maximizar o minimizar.');
    if (!isFinite(m.c1) || m.c1 === null || !isFinite(m.c2) || m.c2 === null) errors.push('Los coeficientes de la función objetivo deben ser números.');
    (m.constraints || []).forEach(function (c, i) {
        var ok = isFinite(c.a) && c.a !== null && isFinite(c.b) && c.b !== null && isFinite(c.rhs) && c.rhs !== null;
        if (!ok) errors.push('R' + (i + 1) + ': todos los coeficientes y el lado derecho deben ser números.');
        else if (c.a === 0 && c.b === 0) warnings.push('R' + (i + 1) + ' tiene coeficientes 0 en x e y: no define una recta.');
        if (['<=', '>=', '='].indexOf(c.op) < 0) errors.push('R' + (i + 1) + ': signo no válido.');
    });
    return { errors: errors, warnings: warnings };
}

/* ------------- Pasos 3-5: intersecciones, filtro de factibilidad ------- */
var AXIS_X = { a: 0, b: 1, rhs: 0, label: 'eje X', isConstraint: false };
var AXIS_Y = { a: 1, b: 0, rhs: 0, label: 'eje Y', isConstraint: false };

function computeCandidates(cons) {
    var lines = cons.filter(function (c) { return Math.hypot(c.a, c.b) > 0; })
                    .map(function (c) { return { a: c.a, b: c.b, rhs: c.rhs, label: c.label, isConstraint: true }; });
    var hasSX = cons.some(function (c) { return c.kind === 'sign' && c.a === 1 && c.b === 0; });
    var hasSY = cons.some(function (c) { return c.kind === 'sign' && c.a === 0 && c.b === 1; });
    if (!hasSY) lines.push(AXIS_X);   // y = 0 solo informativo
    if (!hasSX) lines.push(AXIS_Y);   // x = 0 solo informativo
    var cands = [];
    for (var i = 0; i < lines.length; i++) {
        for (var j = i + 1; j < lines.length; j++) {
            var p = intersectLines(lines[i], lines[j]);
            if (!p) continue;
            var both = lines[i].isConstraint && lines[j].isConstraint;
            var via = lines[i].label + ' ∩ ' + lines[j].label;
            var found = null;
            for (var k = 0; k < cands.length; k++) {
                if (Math.abs(cands[k].x - p.x) <= 1e-7 * (1 + Math.abs(p.x)) && Math.abs(cands[k].y - p.y) <= 1e-7 * (1 + Math.abs(p.y))) { found = cands[k]; break; }
            }
            if (found) { found.via.push(via); found.vertexCandidate = found.vertexCandidate || both; }
            else cands.push({ x: p.x + 0, y: p.y + 0, via: [via], vertexCandidate: both });
        }
    }
    cands.forEach(function (p) {
        if (Math.abs(p.x) < 1e-12) p.x = 0;
        if (Math.abs(p.y) < 1e-12) p.y = 0;
        p.violated = cons.filter(function (c) { return violation(c, p.x, p.y) > 0; }).map(function (c) { return c.label; });
        p.feasible = p.violated.length === 0;
    });
    return cands;
}

// Direcciones unitarias d en el cono de recesión {d : g·d ≤ 0 (≤), ≥ 0 (≥), = 0 (=)}.
// La región (no vacía) es no acotada si y solo si existe alguna d ≠ 0 en ese cono.
function recessionDirs(cons) {
    var cand = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    cons.forEach(function (c) {
        var n = Math.hypot(c.a, c.b);
        if (n > 0) { cand.push([-c.b / n, c.a / n]); cand.push([c.b / n, -c.a / n]); }
    });
    var out = [];
    cand.forEach(function (d) {
        var ok = cons.every(function (c) {
            var s = c.a * d[0] + c.b * d[1], tol = 1e-9 * (Math.abs(c.a) + Math.abs(c.b));
            if (c.op === '<=') return s <= tol;
            if (c.op === '>=') return s >= -tol;
            return Math.abs(s) <= tol;
        });
        if (ok && !out.some(function (o) { return Math.abs(o.x - d[0]) < 1e-9 && Math.abs(o.y - d[1]) < 1e-9; })) out.push({ x: d[0], y: d[1] });
    });
    return out;
}

// Región sin vértices (contiene una recta): se verifica factibilidad con una caja grande artificial
function boxPoints(cons, cands) {
    var m = 1;
    cands.forEach(function (p) { m = Math.max(m, Math.abs(p.x), Math.abs(p.y)); });
    cons.forEach(function (c) { m = Math.max(m, Math.abs(c.rhs)); });
    var M = 1e3 * m;
    var box = [
        { label: 'caja1', kind: 'box', a: 1, b: 0, op: '<=', rhs: M }, { label: 'caja2', kind: 'box', a: 1, b: 0, op: '>=', rhs: -M },
        { label: 'caja3', kind: 'box', a: 0, b: 1, op: '<=', rhs: M }, { label: 'caja4', kind: 'box', a: 0, b: 1, op: '>=', rhs: -M }
    ];
    var all = cons.concat(box);
    return computeCandidates(all).filter(function (p) { return p.feasible && p.vertexCandidate; });
}

function analyze(cons) {
    var cands = computeCandidates(cons);
    var vertices = cands.filter(function (p) { return p.feasible && p.vertexCandidate; });
    var dirs = recessionDirs(cons);
    var feasible = vertices.length > 0, refPoints = [];
    if (!feasible) { refPoints = boxPoints(cons, cands); feasible = refPoints.length > 0; }
    return { cands: cands, vertices: vertices, dirs: dirs, feasible: feasible, refPoints: refPoints };
}

// Optimiza c1·x + c2·y sobre las restricciones dadas (por vértices + direcciones de recesión)
function optimize(cons, c1, c2, sense) {
    var A = analyze(cons);
    if (!A.feasible) return { status: 'infeasible', A: A };
    var dir = sense === 'max' ? 1 : -1;
    var tolC = 1e-9 * (1 + Math.abs(c1) + Math.abs(c2));
    var improving = A.dirs.filter(function (d) { return dir * (c1 * d.x + c2 * d.y) > tolC; });
    if (improving.length) return { status: 'unbounded', A: A, improving: improving };
    var pts = A.vertices.length ? A.vertices : A.refPoints;
    var zs = pts.map(function (p) { return c1 * p.x + c2 * p.y; });
    var z = dir > 0 ? Math.max.apply(null, zs) : Math.min.apply(null, zs);
    var tolZ = 1e-8 * (1 + Math.abs(z));
    var optimal = pts.filter(function (p) { return Math.abs(c1 * p.x + c2 * p.y - z) <= tolZ; });
    var flat = A.dirs.filter(function (d) { return Math.abs(c1 * d.x + c2 * d.y) <= tolC; });
    return { status: 'optimal', A: A, z: z, optimal: optimal, flatDirs: flat, noVertices: A.vertices.length === 0 };
}

/* ------------------------- Restricciones redundantes ------------------- */
// c es redundante si el resto de restricciones ya la implican (quitarla no cambia la región)
function impliedBy(c, rest) {
    var tol = 1e-9 * (1 + Math.abs(c.rhs));
    var needMax = c.op === '<=' || c.op === '=', needMin = c.op === '>=' || c.op === '=';
    if (needMax) {
        var r = optimize(rest, c.a, c.b, 'max');
        if (r.status !== 'optimal' || r.z > c.rhs + tol) return false;
    }
    if (needMin) {
        var r2 = optimize(rest, c.a, c.b, 'min');
        if (r2.status !== 'optimal' || r2.z < c.rhs - tol) return false;
    }
    return true;
}
function findRedundant(cons) {
    var keep = cons.slice(), out = [];
    cons.forEach(function (c) {
        if (c.kind !== 'user') return;
        var rest = keep.filter(function (k) { return k !== c; });
        if (impliedBy(c, rest)) { out.push(c.label); keep = rest; }
    });
    return out;
}

// Subconjunto mínimo (1-3 restricciones) que ya es incompatible: ayuda a explicar "no factible"
function findConflict(cons) {
    var n = cons.length, i, j, k;
    var inf = function (sub) { return !analyze(sub).feasible; };
    for (i = 0; i < n; i++) if (inf([cons[i]])) return [cons[i].label];
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) if (inf([cons[i], cons[j]])) return [cons[i].label, cons[j].label];
    if (n <= 30) for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) for (k = j + 1; k < n; k++)
        if (inf([cons[i], cons[j], cons[k]])) return [cons[i].label, cons[j].label, cons[k].label];
    return null;
}

/* ------------------------- Orden de los vértices ----------------------- */
function orderVertices(vs, bounded) {
    if (vs.length < 3) return vs.slice();
    var cx = 0, cy = 0;
    vs.forEach(function (p) { cx += p.x; cy += p.y; });
    cx /= vs.length; cy /= vs.length;
    var s = vs.slice().sort(function (p, q) { return Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx); });
    var start = 0, n = s.length;
    if (bounded) {                       // empieza en el vértice más bajo y a la izquierda
        for (var i = 1; i < n; i++) {
            if (s[i].y < s[start].y - 1e-9 || (Math.abs(s[i].y - s[start].y) <= 1e-9 && s[i].x < s[start].x)) start = i;
        }
    } else {                             // región abierta: empieza tras el mayor salto angular
        var best = -1;
        for (var j = 0; j < n; j++) {
            var a1 = Math.atan2(s[j].y - cy, s[j].x - cx), a2 = Math.atan2(s[(j + 1) % n].y - cy, s[(j + 1) % n].x - cx);
            var gap = a2 - a1; if (gap <= 0) gap += 2 * Math.PI;
            if (gap > best) { best = gap; start = (j + 1) % n; }
        }
    }
    return s.slice(start).concat(s.slice(0, start));
}

/* ------------------------------ Resolver -------------------------------- */
function niceDir(d) {            // dirección con coordenadas "bonitas" (máx |coord| = 1)
    var m = Math.max(Math.abs(d.x), Math.abs(d.y));
    return { x: d.x / m, y: d.y / m };
}

function solve(model) {
    var res = { ok: false, errors: [], warnings: [], model: model };
    var v = validateModel(model);
    res.errors = v.errors; res.warnings = v.warnings;
    if (v.errors.length) return res;

    var cons = buildConstraints(model);
    var c1 = +model.c1, c2 = +model.c2, sense = model.sense;
    var A = analyze(cons);
    res.ok = true;
    res.constraints = cons;
    res.candidates = A.cands;
    res.regionNonEmpty = A.feasible;
    res.regionBounded = A.feasible ? A.dirs.length === 0 : null;
    res.recDirs = A.feasible ? A.dirs : [];

    // Rectas límite con sus cortes con los ejes (paso 2-3)
    res.lines = cons.map(function (c) {
        var L = { label: c.label, kind: c.kind, text: c.text, eq: fmtLHS(c.a, c.b) + ' = ' + fmtNum(c.rhs), a: c.a, b: c.b, op: c.op, rhs: c.rhs, degenerate: Math.hypot(c.a, c.b) === 0 };
        L.xInt = c.a !== 0 ? { x: c.rhs / c.a + 0, y: 0 } : null;
        L.yInt = c.b !== 0 ? { x: 0, y: c.rhs / c.b + 0 } : null;
        return L;
    });

    var O = optimize(cons, c1, c2, sense);
    var vs = A.vertices.map(function (p) { return { x: p.x, y: p.y, z: c1 * p.x + c2 * p.y, via: p.via }; });
    vs = orderVertices(vs, res.regionBounded === true);
    res.vertices = vs;
    res.sense = sense;
    res.objectiveText = 'Z = ' + (fmtLHS(c1, c2));

    var label = sense === 'max' ? 'máximo' : 'mínimo';
    if (O.status === 'infeasible') {
        res.status = 'NO_FACTIBLE';
        res.statusText = 'Problema no factible';
        var conf = findConflict(cons);
        res.conflict = conf;
        var nInt = A.cands.filter(function (p) { return p.vertexCandidate; }).length;
        res.explanation = 'Las restricciones no tienen ningún punto en común: la intersección de los semiplanos es vacía. ' +
            'Se calcularon ' + nInt + ' intersección(es) entre rectas y ninguna cumple todas las restricciones.' +
            (conf ? ' Ya son incompatibles entre sí: ' + conf.join(', ') + '.' : '');
        res.redundant = [];
        res.active = null;
        return res;
    }

    res.redundant = findRedundant(cons);

    if (O.status === 'unbounded') {
        res.status = 'NO_ACOTADO';
        res.statusText = 'Problema no acotado';
        var d = niceDir(O.improving[0]);
        res.improvingDir = d;
        res.explanation = 'La región factible es no acotada y existe una dirección de recesión d = ' + fmtPoint(d.x, d.y) +
            ' (la región se extiende indefinidamente en ese sentido) en la que Z ' + (sense === 'max' ? 'aumenta' : 'disminuye') +
            ' sin límite (c·d = ' + fmtNum(c1 * d.x + c2 * d.y) + ', es decir, Z cambia ' + fmtNum(Math.abs(c1 * d.x + c2 * d.y)) +
            ' por cada unidad que se avanza en d). Por eso no existe un ' + label + ' finito.';
        res.active = null;
        return res;
    }

    // Hay óptimo finito
    res.z = O.z;
    res.optimalVertices = O.optimal.map(function (p) { return { x: p.x, y: p.y }; });
    res.noVertices = O.noVertices;
    var zero = Math.abs(c1) + Math.abs(c2) === 0;
    var ray = !O.noVertices && O.flatDirs.length > 0 && res.regionBounded === false;
    var multiple = O.optimal.length >= 2 || ray || O.noVertices || zero;
    res.optimalRay = ray ? niceDir(O.flatDirs[0]) : null;
    res.status = multiple ? 'OPTIMAS_MULTIPLES' : 'OPTIMA_UNICA';
    res.statusText = multiple ? 'Soluciones óptimas múltiples' : 'Solución óptima única';
    res.regionUnboundedFiniteOpt = res.regionBounded === false;

    // marcar el óptimo en la tabla de vértices
    res.vertices.forEach(function (p) { p.optimal = O.optimal.some(function (q) { return Math.abs(q.x - p.x) < 1e-7 * (1 + Math.abs(p.x)) && Math.abs(q.y - p.y) < 1e-7 * (1 + Math.abs(p.y)); }); });

    // restricciones activas (en el conjunto óptimo)
    var optPts = O.noVertices ? [] : O.optimal;
    var perVertex = optPts.map(function (p) {
        return { x: p.x, y: p.y, labels: cons.filter(function (c) { return isActive(c, p.x, p.y); }).map(function (c) { return c.label; }) };
    });
    var common = null;
    perVertex.forEach(function (pv) { common = common === null ? pv.labels.slice() : common.filter(function (l) { return pv.labels.indexOf(l) >= 0; }); });
    if (ray && common) {     // a lo largo del rayo solo siguen activas las paralelas a él
        var rd = res.optimalRay;
        common = common.filter(function (l) { var c = cons.filter(function (k) { return k.label === l; })[0]; return Math.abs(c.a * rd.x + c.b * rd.y) < 1e-9; });
    }
    res.active = { common: common || [], perVertex: perVertex };

    // explicación
    var ex = [];
    if (res.status === 'OPTIMA_UNICA') {
        var p0 = O.optimal[0];
        ex.push('El ' + label + ' de Z se alcanza en un único vértice, ' + fmtPoint(p0.x, p0.y) + ', con Z = ' + fmtExact(O.z) + '. Ningún otro vértice da un valor igual o mejor.');
    } else if (zero) {
        ex.push('La función objetivo es Z = 0: todos los puntos factibles dan el mismo valor, por lo que todos son óptimos.');
    } else if (O.noVertices) {
        ex.push('La región factible no tiene vértices (contiene una recta completa) y Z es constante sobre el conjunto óptimo, con valor ' + fmtExact(O.z) + ': hay infinitas soluciones óptimas.');
    } else if (O.optimal.length >= 2) {
        ex.push('Los vértices ' + O.optimal.map(function (p) { return fmtPoint(p.x, p.y); }).join(' y ') + ' dan el mismo valor óptimo Z = ' + fmtExact(O.z) +
            '. Todos los puntos del segmento que los une son óptimos' + (ray ? ' (y además la semirrecta indicada)' : '') +
            (res.active.common.length ? ': la recta de Z es paralela a la arista sobre ' + res.active.common.join(', ') + '.' : '.'));
    } else {
        var q = O.optimal[0], rr = res.optimalRay;
        ex.push('El vértice ' + fmtPoint(q.x, q.y) + ' es óptimo (Z = ' + fmtExact(O.z) + ') y la región se extiende desde él en la dirección ' + fmtPoint(rr.x, rr.y) + ' sin cambiar Z: la semirrecta completa es óptima (infinitas soluciones).');
    }
    if (res.regionBounded === false) {
        ex.push('La región factible es no acotada, pero el óptimo es finito porque Z no mejora en ninguna dirección en la que la región se extiende. No es un problema no acotado.');
    }
    if (res.redundant.length) ex.push('Restricciones redundantes (no modifican la región): ' + res.redundant.join(', ') + '.');
    res.explanation = ex.join(' ');
    return res;
}

var api = {
    solve: solve, validateModel: validateModel, buildConstraints: buildConstraints, analyze: analyze, optimize: optimize,
    intersectLines: intersectLines, violation: violation, isActive: isActive,
    fmtNum: fmtNum, fmtFrac: fmtFrac, fmtExact: fmtExact, fmtLHS: fmtLHS, fmtConstraint: fmtConstraint, fmtPoint: fmtPoint, OPS: OPS
};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.PL = api;
})(typeof window !== 'undefined' ? window : this);
