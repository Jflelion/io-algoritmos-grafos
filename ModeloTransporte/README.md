# Modelo de Transporte · Programación Lineal

Proyecto de software — Investigación de Operaciones
Ingeniería de Sistemas y Computación · Universidad Tecnológica de Pereira
Docente: Bibiana Patricia Arias Villada

A partir de una matriz de costos origen–destino, la oferta y la demanda, el programa **formula automáticamente el modelo de Programación Lineal** del problema de transporte y obtiene **soluciones básicas factibles iniciales** con **Esquina Noroeste**, **Costo Mínimo** y **Aproximación de Vogel (VAM)**. Después compara las tres soluciones y sus costos. También trae una fase opcional de optimización con **MODI (u–v)** como referencia del óptimo.

## Instalación y ejecución

No requiere instalación ni compilación.

1. Abra la carpeta `ModeloTransporte`.
2. Haga doble clic en **`index.html`** (Chrome, Edge o Firefox actualizados).
3. Para las pruebas automáticas abra **`pruebas.html`** (o el botón «✓ Pruebas del algoritmo»).

También se puede abrir desde el **menú general** (`index.html` en la carpeta principal).

Pruebas por consola (opcional, requiere Node.js): `node pruebas.js`

| Archivo | Contenido |
| --- | --- |
| `index.html` / `styles.css` | Estructura y estilos de la interfaz |
| `app.js` | Interfaz: editor de datos, tablas, pasos, comparación |
| `solver.js` | **Núcleo matemático** (sin DOM): validación, balance, formulación PL, NO, CM, VAM, MODI |
| `casos.js` | 7 problemas con resultado esperado (también son los «Ejemplos» del programa) |
| `pruebas.html` / `pruebas.js` | Pruebas automáticas en navegador / en consola |

Los algoritmos están implementados a mano, sin librerías.

## Manual de usuario

1. **Dimensiones:** escriba el número de orígenes *m* y destinos *n* y pulse *Aplicar dimensiones*. Se conservan los valores ya escritos.
2. **Datos:** en la matriz central escriba los costos cᵢⱼ, la oferta aᵢ (columna azul) y la demanda bⱼ (fila azul). Se acepta coma o punto decimal; los valores vacíos, no numéricos o negativos se marcan en rojo y se listan en el panel derecho. *Enter* pasa a la siguiente celda.
3. **Balance:** el panel derecho compara Σaᵢ con Σbⱼ. Si no coinciden, el programa lo informa y ofrece el botón **Agregar destino ficticio** (sobra oferta) o **Agregar origen ficticio** (falta oferta), con costos 0. La cantidad del ficticio se recalcula sola si cambian los datos.
4. Los resultados se recalculan al escribir. *Resolver los tres métodos* abre la comparación.

### Pestañas

- **Modelo PL:** variables, función objetivo `Min Z = Σ cᵢⱼ xᵢⱼ`, restricciones de oferta y de demanda, y no negatividad, todo construido con los datos ingresados.
- **Esquina Noroeste / Costo Mínimo / Vogel (VAM):**
  - matriz final completa **X = [xᵢⱼ]**, con el costo en la esquina de cada celda y la verificación ✓ de cada oferta y demanda;
  - tabla de variables con cᵢⱼ, xᵢⱼ y cᵢⱼ·xᵢⱼ, y la lista de variables no básicas (= 0);
  - cálculo explícito de **Z = Σ cᵢⱼ·xᵢⱼ**;
  - **procedimiento paso a paso** (botones ◀ ▶ o clic en la tabla de pasos): celda elegida, motivo, líneas tachadas, oferta/demanda «antes → después» y, en Vogel, las penalizaciones de filas y columnas;
  - verificaciones: ofertas, demandas, no negatividad, número de básicas = m + n − 1 y degeneración.
- **Comparación:** la tabla pedida (Algoritmo | Valores de Xᵢⱼ | Cálculo de Z | Z total), el método con menor costo inicial resaltado, la justificación y la distancia de cada método al óptimo.
- **Optimización (MODI):** iteraciones con uᵢ, vⱼ, costos reducidos dᵢⱼ, ciclo (+/−), θ, variable que entra y que sale, hasta el óptimo.

Los datos se pueden **descargar y cargar en .json**.

## Reglas de los algoritmos y casos especiales

- **Esquina Noroeste:** asigna en la celda superior izquierda disponible `min(oferta, demanda)` sin mirar costos.
- **Costo Mínimo:** asigna en la celda disponible de menor costo. *Empates:* se elige la celda que permite la mayor asignación; si persiste, la de menor fila y luego menor columna.
- **Vogel:** penalización = diferencia entre los dos menores costos disponibles de cada fila y columna. Se elige la mayor y se asigna en la celda de menor costo de esa línea. *Empates de penalización:* la línea con el menor costo mínimo; luego la que permite mayor asignación; luego filas antes que columnas y menor índice. Cuando queda una sola fila o columna, se completa por costo mínimo.
- **Agotamiento simultáneo** (oferta y demanda llegan a 0 en la misma asignación): se tacha **solo la fila** (o la columna, si es la última fila). La línea que queda recibe después una asignación básica de **0**. Así toda solución tiene exactamente **m + n − 1** variables básicas, y el programa la señala como **degenerada** cuando hay menos de m + n − 1 asignaciones positivas.
- **Ficticios:** costo 0. Se tratan como cualquier otra celda en los tres métodos.

> Nota matemática: Esquina Noroeste, Costo Mínimo y Vogel generan soluciones básicas factibles **iniciales**; no garantizan el óptimo global. Por eso se incluye MODI.

## Pruebas

`pruebas.js` (o `pruebas.html`) verifica:

- los 7 casos de `casos.js`: Z de cada método, Z óptimo, tipo de ficticio y degeneración. Los casos 1 y 2 son ejemplos clásicos de texto: NO = 520, CM = 475, VAM = 475, óptimo = 435; NO = 1015, CM = 814, VAM = 779, óptimo = 743;
- validaciones de entrada (costos u ofertas negativos o vacíos, dimensiones, desbalance);
- 300 problemas aleatorios, balanceados y desequilibrados: factibilidad, m + n − 1 básicas, Z = Σ cᵢⱼxᵢⱼ, y que ningún método quede por debajo del óptimo. En los de 2 orígenes, el óptimo de MODI se contrasta con una **enumeración exhaustiva** independiente.
