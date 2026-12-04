/* =====================================================================
   casos.js · Banco de pruebas: modelos con resultado esperado.
   Se usa como lista de «ejemplos» en la interfaz y como base de pruebas.html / pruebas.js.
   ===================================================================== */
(function (root) {
'use strict';
function M(sense, c1, c2, cons, xNonNeg, yNonNeg) {
    return { sense: sense, c1: c1, c2: c2, xNonNeg: xNonNeg !== false, yNonNeg: yNonNeg !== false,
             constraints: cons.map(function (c) { return { a: c[0], b: c[1], op: c[2], rhs: c[3] }; }) };
}
var CASOS = [
    { id: 1, grupo: 'Obligatorio', nombre: 'Maximización, región acotada, óptimo único (ejemplo del enunciado)',
      model: M('max', 40, 30, [[2, 1, '<=', 40], [1, 2, '<=', 50], [1, 0, '<=', 15]]),
      esperado: { status: 'OPTIMA_UNICA', z: 1000, puntos: [[10, 20]], acotada: true, redundantes: [], activas: ['R1', 'R2'] } },
    { id: 2, grupo: 'Obligatorio', nombre: 'Minimización, región acotada (óptimo en intersección fuera de los ejes)',
      model: M('min', 2, 3, [[1, 1, '>=', 4], [1, 2, '>=', 6], [1, 0, '<=', 6], [0, 1, '<=', 5]]),
      esperado: { status: 'OPTIMA_UNICA', z: 10, puntos: [[2, 2]], acotada: true, redundantes: [], activas: ['R1', 'R2'] } },
    { id: 3, grupo: 'Obligatorio', nombre: 'Soluciones óptimas múltiples (Z paralela a R1)',
      model: M('max', 4, 2, [[2, 1, '<=', 40], [1, 2, '<=', 50], [1, 0, '<=', 15]]),
      esperado: { status: 'OPTIMAS_MULTIPLES', z: 80, puntos: [[15, 10], [10, 20]], acotada: true, redundantes: [], activas: ['R1'] } },
    { id: 4, grupo: 'Obligatorio', nombre: 'Restricciones incompatibles: sin región factible',
      model: M('max', 3, 2, [[1, 1, '<=', 4], [1, 1, '>=', 8]]),
      esperado: { status: 'NO_FACTIBLE' } },
    { id: 5, grupo: 'Obligatorio', nombre: 'Región no acotada y problema no acotado (Z crece sin límite)',
      model: M('max', 3, 2, [[1, 1, '>=', 2], [1, -1, '<=', 3]]),
      esperado: { status: 'NO_ACOTADO', acotada: false } },
    { id: 6, grupo: 'Obligatorio', nombre: 'Región no acotada con óptimo finito (minimización)',
      model: M('min', 3, 2, [[1, 1, '>=', 2], [1, -1, '<=', 3]]),
      esperado: { status: 'OPTIMA_UNICA', z: 4, puntos: [[0, 2]], acotada: false } },
    { id: 7, grupo: 'Obligatorio', nombre: 'Restricción redundante + óptimo en intersección fuera de los ejes',
      model: M('max', 3, 5, [[1, 0, '<=', 4], [0, 2, '<=', 12], [3, 2, '<=', 18], [1, 1, '<=', 12]]),
      esperado: { status: 'OPTIMA_UNICA', z: 36, puntos: [[2, 6]], acotada: true, redundantes: ['R4'], activas: ['R2', 'R3'] } },
    { id: 8, grupo: 'Adicional', nombre: 'Restricción de igualdad (la región es un segmento)',
      model: M('max', 1, 2, [[1, 1, '=', 10], [1, 0, '<=', 7], [0, 1, '<=', 8]]),
      esperado: { status: 'OPTIMA_UNICA', z: 18, puntos: [[2, 8]], acotada: true } },
    { id: 9, grupo: 'Adicional', nombre: 'Variable x sin restricción de signo (región triangular con vértice en x < 0)',
      model: M('min', 1, 1, [[1, 0, '>=', -3], [1, 1, '<=', 10]], false, true),
      esperado: { status: 'OPTIMA_UNICA', z: -3, puntos: [[-3, 0]], acotada: true } },
    { id: 10, grupo: 'Adicional', nombre: 'Óptimo múltiple en semirrecta (región no acotada)',
      model: M('max', 0, 1, [[0, 1, '<=', 4]]),
      esperado: { status: 'OPTIMAS_MULTIPLES', z: 4, acotada: false } },
    { id: 11, grupo: 'Adicional', nombre: 'Vértice degenerado: tres rectas se cortan en (2, 2) y R1 resulta redundante',
      model: M('max', 1, 1, [[1, 1, '<=', 4], [1, 0, '<=', 2], [0, 1, '<=', 2]]),
      esperado: { status: 'OPTIMA_UNICA', z: 4, puntos: [[2, 2]], acotada: true, redundantes: ['R1'] } },
    { id: 12, grupo: 'Adicional', nombre: 'Restricción duplicada (una de las dos es redundante)',
      model: M('max', 1, 1, [[1, 1, '<=', 6], [1, 1, '<=', 6], [1, 0, '<=', 4]]),
      esperado: { status: 'OPTIMAS_MULTIPLES', z: 6, acotada: true, redundantes: ['R1'] } },
    { id: 13, grupo: 'Adicional', nombre: 'Coeficientes decimales y óptimo fraccionario',
      model: M('max', 5, 4, [[6, 4, '<=', 24], [1, 2, '<=', 6]]),
      esperado: { status: 'OPTIMA_UNICA', z: 21, puntos: [[3, 1.5]], acotada: true } },
    { id: 14, grupo: 'Adicional', nombre: 'Sin restricciones propias, solo x, y ≥ 0 (maximizar no acotado)',
      model: M('max', 1, 1, []),
      esperado: { status: 'NO_ACOTADO', acotada: false } }
];
if (typeof module !== 'undefined' && module.exports) module.exports = CASOS;
else root.PL_CASOS = CASOS;
})(typeof window !== 'undefined' ? window : this);
