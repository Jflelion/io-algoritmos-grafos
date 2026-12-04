/* Ejecutor de pruebas en consola:  node pruebas.js   (opcional: node pruebas.js --md  imprime la tabla del banco de pruebas) */
'use strict';
const esNode = typeof module !== 'undefined' && module.exports;
const PL = esNode ? require('./solver.js') : window.PL;
const CASOS = esNode ? require('./casos.js') : window.PL_CASOS;
const md = esNode && process.argv.includes('--md');
const salida = [];
const log = (t) => { if (esNode && !md) console.log(t); else if (!esNode) salida.push(t); };
let fallos = 0, total = 0;
const filas = [];

function chk(nombre, cond, detalle) { total++; if (!cond) { fallos++; log('  ✗ ' + nombre + (detalle ? ' → ' + detalle : '')); } return cond; }
const cerca = (a, b) => Math.abs(a - b) <= 1e-6 * (1 + Math.abs(b));

CASOS.forEach(c => {
    const r = PL.solve(c.model), e = c.esperado;
    const antes = fallos;
    chk('estado', r.status === e.status, r.status + ' ≠ ' + e.status);
    if (e.z !== undefined) chk('Z*', r.z !== undefined && cerca(r.z, e.z), r.z + ' ≠ ' + e.z);
    if (e.acotada !== undefined && r.status !== 'NO_FACTIBLE') chk('región acotada', r.regionBounded === e.acotada);
    if (e.puntos) e.puntos.forEach(p => chk('punto óptimo ' + p, (r.optimalVertices || []).some(q => cerca(q.x, p[0]) && cerca(q.y, p[1]))));
    if (e.redundantes) chk('redundantes', JSON.stringify(r.redundant) === JSON.stringify(e.redundantes), JSON.stringify(r.redundant));
    if (e.activas) chk('activas', JSON.stringify((r.active.common || []).filter(l => /^R/.test(l))) === JSON.stringify(e.activas), JSON.stringify(r.active.common));
    const ok = fallos === antes;
    log((ok ? '✓' : '✗') + ' Caso ' + c.id + ' · ' + c.nombre + ' → ' + r.statusText + (r.z !== undefined ? ' (Z=' + PL.fmtNum(r.z) + ')' : ''));
    filas.push({ c, r, ok });
});

/* ---- Pruebas de consistencia con modelos aleatorios (muestreo independiente) ---- */
let seed = 12345;
const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
let nAleat = 0, nFact = 0, nInfact = 0;
for (let t = 0; t < 400; t++) {
    const B = 20, cons = [];
    cons.push({ a: 1, b: 0, op: '<=', rhs: B }, { a: 0, b: 1, op: '<=', rhs: B });
    const k = ri(1, 5);
    for (let i = 0; i < k; i++) cons.push({ a: ri(-5, 5), b: ri(-5, 5), op: ['<=', '>=', '='][rnd() < 0.1 ? 2 : ri(0, 1)], rhs: ri(-10, 60) });
    const model = { sense: rnd() < 0.5 ? 'max' : 'min', c1: ri(-6, 6), c2: ri(-6, 6), xNonNeg: true, yNonNeg: true, constraints: cons };
    const r = PL.solve(model);
    nAleat++;
    const sat = (x, y) => model.constraints.every(c => PL.violation(c, x, y) === 0) && x >= -1e-9 && y >= -1e-9;
    // 1) cualquier punto reportado como óptimo debe ser factible
    if (r.status === 'OPTIMA_UNICA' || r.status === 'OPTIMAS_MULTIPLES') {
        nFact++;
        (r.optimalVertices || []).forEach(p => chk('aleatorio #' + t + ' óptimo factible', sat(p.x, p.y)));
        // 2) ningún punto muestreado debe superar a Z*
        const sg = model.sense === 'max' ? 1 : -1; let mejor = -Infinity;
        for (let x = 0; x <= B; x += 0.25) for (let y = 0; y <= B; y += 0.25) {
            if (model.constraints.some(c => c.op === '=')) continue;   // el muestreo no ve igualdades
            if (sat(x, y)) mejor = Math.max(mejor, sg * (model.c1 * x + model.c2 * y));
        }
        if (mejor > -Infinity) chk('aleatorio #' + t + ' Z* ≥ muestreo', sg * r.z >= mejor - 1e-7, r.z + ' vs ' + mejor * sg);
    } else if (r.status === 'NO_FACTIBLE') {
        nInfact++;
        if (!model.constraints.some(c => c.op === '='))
            for (let x = 0; x <= B; x += 0.5) for (let y = 0; y <= B; y += 0.5) if (sat(x, y)) { chk('aleatorio #' + t + ' infactible pero (' + x + ',' + y + ') es factible', false); x = y = B + 1; }
    } else chk('aleatorio #' + t + ' no acotado en región acotada', false, r.status);
}
log('\nAleatorios: ' + nAleat + ' modelos (' + nFact + ' con óptimo, ' + nInfact + ' no factibles).');
log(fallos === 0 ? '\nTODO CORRECTO: ' + total + ' verificaciones.' : '\nFALLOS: ' + fallos + ' de ' + total);

if (md) {
    const out = ['# Banco de pruebas · Método gráfico', '',
        'Resultados esperados (calculados a mano) vs. obtenidos por el programa. Se regenera con `node pruebas.js --md > BANCO_DE_PRUEBAS.md`; también se puede ver en `pruebas.html`.',
        'Los casos 1–7 cubren los escenarios obligatorios del enunciado (óptimo único, minimización, óptimos múltiples, no factible, región no acotada, restricción redundante, óptimo en intersección fuera de los ejes).', '',
        '| Caso | Modelo | Resultado esperado | Resultado obtenido | ✓ |', '|---|---|---|---|---|'];
    filas.forEach(({ c, r, ok }) => {
        const m = c.model, obj = (m.sense === 'max' ? 'Max ' : 'Min ') + r.objectiveText;
        const exp = { OPTIMA_UNICA: 'Óptimo único', OPTIMAS_MULTIPLES: 'Óptimos múltiples', NO_FACTIBLE: 'No factible', NO_ACOTADO: 'No acotado' }[c.esperado.status] + (c.esperado.z !== undefined ? ', Z=' + c.esperado.z : '');
        const pts = (r.optimalVertices || []).map(p => PL.fmtPoint(p.x, p.y)).join(' – ');
        out.push('| ' + c.id + ' | ' + obj + '; ' + r.constraints.map(k => k.text).join('; ') + ' | ' + exp + ' | ' + r.statusText + (r.z !== undefined ? ', Z=' + PL.fmtNum(r.z) : '') + (pts ? ' en ' + pts : '') + ' | ' + (ok ? '✓' : '✗') + ' |');
    });
    out.push('', 'Además, `pruebas.js` / `pruebas.html` verifican ' + nAleat + ' modelos aleatorios contra un muestreo en cuadrícula independiente del algoritmo. Resultado: ' + (fallos === 0 ? 'sin fallos.' : fallos + ' fallos.'));
    console.log(out.join('\n'));
}
if (esNode) process.exit(fallos ? 1 : 0);
else document.getElementById('salida').textContent = salida.join('\n');
