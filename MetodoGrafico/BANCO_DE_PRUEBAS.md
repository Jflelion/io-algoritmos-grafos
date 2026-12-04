# Banco de pruebas · Método gráfico

Resultados esperados (calculados a mano) vs. obtenidos por el programa. Se regenera con `node pruebas.js --md > BANCO_DE_PRUEBAS.md`; también se puede ver en `pruebas.html`.
Los casos 1–7 cubren los escenarios obligatorios del enunciado (óptimo único, minimización, óptimos múltiples, no factible, región no acotada, restricción redundante, óptimo en intersección fuera de los ejes).

| Caso | Modelo | Resultado esperado | Resultado obtenido | ✓ |
|---|---|---|---|---|
| 1 | Max Z = 40x + 30y; 2x + y ≤ 40; x + 2y ≤ 50; x ≤ 15; x ≥ 0; y ≥ 0 | Óptimo único, Z=1000 | Solución óptima única, Z=1000 en (10, 20) | ✓ |
| 2 | Min Z = 2x + 3y; x + y ≥ 4; x + 2y ≥ 6; x ≤ 6; y ≤ 5; x ≥ 0; y ≥ 0 | Óptimo único, Z=10 | Solución óptima única, Z=10 en (2, 2) | ✓ |
| 3 | Max Z = 4x + 2y; 2x + y ≤ 40; x + 2y ≤ 50; x ≤ 15; x ≥ 0; y ≥ 0 | Óptimos múltiples, Z=80 | Soluciones óptimas múltiples, Z=80 en (10, 20) – (15, 10) | ✓ |
| 4 | Max Z = 3x + 2y; x + y ≤ 4; x + y ≥ 8; x ≥ 0; y ≥ 0 | No factible | Problema no factible | ✓ |
| 5 | Max Z = 3x + 2y; x + y ≥ 2; x − y ≤ 3; x ≥ 0; y ≥ 0 | No acotado | Problema no acotado | ✓ |
| 6 | Min Z = 3x + 2y; x + y ≥ 2; x − y ≤ 3; x ≥ 0; y ≥ 0 | Óptimo único, Z=4 | Solución óptima única, Z=4 en (0, 2) | ✓ |
| 7 | Max Z = 3x + 5y; x ≤ 4; 2y ≤ 12; 3x + 2y ≤ 18; x + y ≤ 12; x ≥ 0; y ≥ 0 | Óptimo único, Z=36 | Solución óptima única, Z=36 en (2, 6) | ✓ |
| 8 | Max Z = x + 2y; x + y = 10; x ≤ 7; y ≤ 8; x ≥ 0; y ≥ 0 | Óptimo único, Z=18 | Solución óptima única, Z=18 en (2, 8) | ✓ |
| 9 | Min Z = x + y; x ≥ -3; x + y ≤ 10; y ≥ 0 | Óptimo único, Z=-3 | Solución óptima única, Z=-3 en (-3, 0) | ✓ |
| 10 | Max Z = y; y ≤ 4; x ≥ 0; y ≥ 0 | Óptimos múltiples, Z=4 | Soluciones óptimas múltiples, Z=4 en (0, 4) | ✓ |
| 11 | Max Z = x + y; x + y ≤ 4; x ≤ 2; y ≤ 2; x ≥ 0; y ≥ 0 | Óptimo único, Z=4 | Solución óptima única, Z=4 en (2, 2) | ✓ |
| 12 | Max Z = x + y; x + y ≤ 6; x + y ≤ 6; x ≤ 4; x ≥ 0; y ≥ 0 | Óptimos múltiples, Z=6 | Soluciones óptimas múltiples, Z=6 en (4, 2) – (0, 6) | ✓ |
| 13 | Max Z = 5x + 4y; 6x + 4y ≤ 24; x + 2y ≤ 6; x ≥ 0; y ≥ 0 | Óptimo único, Z=21 | Solución óptima única, Z=21 en (3, 1.5) | ✓ |
| 14 | Max Z = x + y; x ≥ 0; y ≥ 0 | No acotado | Problema no acotado | ✓ |

Además, `pruebas.js` / `pruebas.html` verifican 400 modelos aleatorios contra un muestreo en cuadrícula independiente del algoritmo. Resultado: sin fallos.
