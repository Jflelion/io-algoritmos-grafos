/* =====================================================================
   casos.js · Banco de pruebas: problemas de transporte con resultado esperado.
   Se usa como lista de «Ejemplos» en la interfaz y como base de pruebas.html / pruebas.js.
   esperado: Z de cada método (nw, lc, vam), Z óptimo (MODI) y si cada solución es degenerada.
   ===================================================================== */
(function (root) {
'use strict';
var CASOS = [
    { id: 1, nombre: 'Balanceado 3×4 (Taha): Vogel = Costo Mínimo, óptimo 435',
      unidad: '$', costs: [[10, 2, 20, 11], [12, 7, 9, 20], [4, 14, 16, 18]], supply: [15, 25, 10], demand: [5, 15, 15, 15],
      esperado: { nw: 520, lc: 475, vam: 475, opt: 435, deg: { nw: false, lc: true, vam: true } } },
    { id: 2, nombre: 'Balanceado 3×4: Vogel da el menor costo inicial',
      unidad: '$', costs: [[19, 30, 50, 10], [70, 30, 40, 60], [40, 8, 70, 20]], supply: [7, 9, 18], demand: [5, 8, 7, 14],
      esperado: { nw: 1015, lc: 814, vam: 779, opt: 743, deg: { nw: false, lc: false, vam: false } } },
    { id: 3, nombre: 'Oferta > demanda: requiere destino ficticio',
      unidad: '$', costs: [[4, 6, 9], [5, 8, 3]], supply: [30, 20], demand: [10, 20, 10],
      esperado: { dummy: 'col', nw: 190, lc: 210, vam: 190, opt: 190 } },
    { id: 4, nombre: 'Demanda > oferta: requiere origen ficticio',
      unidad: '$', costs: [[3, 1, 7], [2, 6, 5]], supply: [20, 25], demand: [15, 20, 20],
      esperado: { dummy: 'row', nw: 190, lc: 130, vam: 100, opt: 100 } },
    { id: 5, nombre: 'Degeneración en Esquina Noroeste (oferta y demanda se agotan a la vez)',
      unidad: '$', costs: [[4, 6], [5, 8]], supply: [10, 20], demand: [10, 20],
      esperado: { nw: 200, lc: 200, vam: 190, opt: 190, deg: { nw: true, lc: true, vam: false } } },
    { id: 6, nombre: 'Empates de costos (todos los costos iguales)',
      unidad: '$', costs: [[5, 5, 5], [5, 5, 5], [5, 5, 5]], supply: [10, 20, 30], demand: [30, 20, 10],
      esperado: { nw: 300, lc: 300, vam: 300, opt: 300 } },
    { id: 7, nombre: 'Balanceado 4×5 con costos decimales',
      unidad: 'miles $', costs: [[2.5, 3, 5.5, 1, 4], [6, 2, 3.5, 4.5, 2], [3, 4.5, 2, 6, 5], [5, 1.5, 4, 3, 2.5]],
      supply: [40, 35, 50, 25], demand: [30, 30, 30, 30, 30],
      esperado: {} }
];
if (typeof module !== 'undefined' && module.exports) module.exports = CASOS;
else root.TP_CASOS = CASOS;
})(this);
