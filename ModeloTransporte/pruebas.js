/* Ejecutor de pruebas:  node pruebas.js   (en navegador: pruebas.html) */
'use strict';
const esNode = typeof module !== 'undefined' && module.exports;
const TP = esNode ? require('./solver.js') : window.TP;
const CASOS = esNode ? require('./casos.js') : window.TP_CASOS;
const salida = [];
const log = (t) => { if (esNode) console.log(t); else salida.push(t); };
let fallos = 0, total = 0;
function chk(nombre, cond, detalle) { total++; if (!cond) { fallos++; log('  ✗ ' + nombre + (detalle !== undefined ? ' → ' + detalle : '')); } return cond; }
const cerca = (a, b) => Math.abs(a - b) <= 1e-6 * (1 + Math.abs(b));

/** Verificaciones estructurales que toda solución básica factible debe cumplir. */
function estructura(p, r, etiqueta) {
    chk(etiqueta + ' factible (ofertas y demandas)', r.feasible);
    chk(etiqueta + ' m+n−1 básicas', r.nBasics === p.m + p.n - 1, r.nBasics);
    let z = 0; r.terms.forEach(t => z += t.c * t.x);
    chk(etiqueta + ' Z = Σ cᵢⱼxᵢⱼ', cerca(z, r.z), z + ' vs ' + r.z);
    chk(etiqueta + ' sin valores negativos', r.terms.every(t => t.x >= -1e-9));
}

/* ---- 1) Banco de casos con resultado esperado ---- */
CASOS.forEach(c => {
    const antes = fallos;
    const p = TP.prepare(c, true), s = TP.solveAll(p), e = c.esperado;
    if (e.dummy) chk('ficticio', p.dummy && p.dummy.type === e.dummy, JSON.stringify(p.dummy));
    ['nw', 'lc', 'vam'].forEach(k => {
        estructura(p, s[k], k);
        if (e[k] !== undefined) chk('Z ' + k, cerca(s[k].z, e[k]), s[k].z + ' ≠ ' + e[k]);
        if (e.deg) chk('degeneración ' + k, s[k].degenerate === e.deg[k], s[k].degenerate);
        chk('Z ' + k + ' ≥ óptimo', s[k].z >= s.modi.z - 1e-7);
    });
    chk('MODI óptimo', s.modi.optimal && !s.modi.error, s.modi.error);
    estructura(p, s.modi, 'modi');
    if (e.opt !== undefined) chk('Z óptimo', cerca(s.modi.z, e.opt), s.modi.z + ' ≠ ' + e.opt);
    log((fallos === antes ? '✓' : '✗') + ' Caso ' + c.id + ' · ' + c.nombre + ' → NO=' + TP.fmtNum(s.nw.z) + ', CM=' + TP.fmtNum(s.lc.z) + ', VAM=' + TP.fmtNum(s.vam.z) + ', óptimo=' + TP.fmtNum(s.modi.z));
});

/* ---- 2) Validaciones de entrada ---- */
chk('rechaza costo negativo', !TP.validate({ costs: [[1, -2]], supply: [5], demand: [2, 3] }).ok);
chk('rechaza costo vacío', !TP.validate({ costs: [[1, NaN]], supply: [5], demand: [2, 3] }).ok);
chk('rechaza oferta negativa', !TP.validate({ costs: [[1, 2]], supply: [-5], demand: [2, 3] }).ok);
chk('rechaza dimensiones', !TP.validate({ costs: [[1, 2, 3]], supply: [5], demand: [2, 3] }).ok);
chk('acepta datos válidos', TP.validate({ costs: [[1, 2]], supply: [5], demand: [2, 3] }).ok);
chk('detecta desbalance', !TP.totals({ supply: [5], demand: [2, 2] }).balanced);
log('✓ Validaciones de entrada');

/* ---- 3) Problemas aleatorios: el óptimo de MODI se compara con una enumeración exhaustiva ---- */
let seed = 20261203;
const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
/** Óptimo por fuerza bruta para m = 2: se recorren todas las filas 1 enteras posibles. */
function bruto(p) {
    const n = p.n; let mejor = Infinity;
    (function rec(j, resto, fila) {
        if (j === n - 1) {
            const f = fila.concat([resto]);
            if (resto > p.demand[j]) return;
            let z = 0;
            for (let k = 0; k < n; k++) z += p.costs[0][k] * f[k] + p.costs[1][k] * (p.demand[k] - f[k]);
            mejor = Math.min(mejor, z); return;
        }
        for (let x = 0; x <= Math.min(resto, p.demand[j]); x++) rec(j + 1, resto - x, fila.concat([x]));
    })(0, p.supply[0], []);
    return mejor;
}
let nAleat = 0;
for (let t = 0; t < 300; t++) {
    const m = t < 150 ? 2 : ri(2, 6), n = ri(2, 6);
    const costs = []; for (let i = 0; i < m; i++) { costs.push([]); for (let j = 0; j < n; j++) costs[i].push(ri(0, 9) === 0 ? ri(1, 3) : ri(1, 30)); }
    const supply = []; for (let i = 0; i < m; i++) supply.push(ri(0, 4) === 0 ? 0 : ri(1, 15));
    if (supply.every(x => x === 0)) supply[0] = 5;
    const demand = []; for (let j = 0; j < n; j++) demand.push(ri(1, 15));
    if (ri(0, 2) === 0) {        // forzar balance para el caso con fuerza bruta y probar también degeneración
        const S = supply.reduce((a, b) => a + b, 0), D = demand.reduce((a, b) => a + b, 0);
        if (S > D) demand[n - 1] += S - D; else supply[m - 1] += D - S;
    }
    const p = TP.prepare({ costs, supply, demand }, true), s = TP.solveAll(p);
    nAleat++;
    ['nw', 'lc', 'vam', 'modi'].forEach(k => estructura(p, s[k], 'aleatorio #' + t + ' ' + k));
    chk('aleatorio #' + t + ' MODI terminó', s.modi.optimal && !s.modi.error, s.modi.error);
    s.list.forEach(r => chk('aleatorio #' + t + ' ' + r.key + ' ≥ óptimo', r.z >= s.modi.z - 1e-7));
    if (p.m === 2) { const b = bruto(p); chk('aleatorio #' + t + ' MODI = fuerza bruta', cerca(s.modi.z, b), s.modi.z + ' vs ' + b); }
}
log('✓ ' + nAleat + ' problemas aleatorios (los de 2 orígenes, contrastados con enumeración exhaustiva)');
log(fallos === 0 ? '\nTODO CORRECTO: ' + total + ' verificaciones.' : '\nFALLOS: ' + fallos + ' de ' + total);
if (esNode) process.exit(fallos ? 1 : 0);
else document.getElementById('salida').textContent = salida.join('\n');
