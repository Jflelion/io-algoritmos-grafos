# Método Gráfico · Programación Lineal con dos variables

Proyecto de software — Investigación de Operaciones
Ingeniería de Sistemas y Computación · Universidad Tecnológica de Pereira
Docente: Bibiana Patricia Arias Villada

Software para **ingresar, representar y resolver** problemas de Programación Lineal con dos variables de decisión (x, y) usando el **método gráfico**: calcula la región factible, sus vértices, evalúa la función objetivo, determina el óptimo y dibuja el resultado. Identifica óptimo único, óptimos múltiples, problema no factible, problema no acotado, región no acotada con óptimo finito y restricciones redundantes.

## Instalación y ejecución

No requiere instalación, compilación ni conexión a internet (sin internet solo cambian las fuentes tipográficas).

1. Abra la carpeta `MetodoGrafico`.
2. Haga doble clic en **`index.html`** (Chrome, Edge o Firefox actualizados).
3. Para ver las pruebas automáticas abra **`pruebas.html`** (o use el botón «✓ Pruebas del algoritmo»).

Opcional, pruebas por consola (requiere Node.js): `node pruebas.js`

| Archivo | Contenido |
| --- | --- |
| `index.html` / `styles.css` | Estructura y estilos de la interfaz |
| `app.js` | Interfaz: lectura del modelo, gráfica SVG, tablas y resultados |
| `solver.js` | **Núcleo matemático** (sin DOM): rectas, intersecciones, factibilidad, vértices, óptimo, casos especiales |
| `casos.js` | Banco de pruebas: 14 modelos con resultado esperado (también son los «Ejemplos» del programa) |
| `pruebas.html` / `pruebas.js` | Pruebas automáticas en navegador / en consola |
| `DOCUMENTO_TECNICO.md` | Algoritmos, estructura del programa, validaciones y guía de sustentación |
| `BANCO_DE_PRUEBAS.md` | Resultados esperados vs. obtenidos |

El algoritmo está implementado a mano, sin librerías.

## Manual de usuario

### 1. Ingresar el modelo (panel izquierdo)

- **Función objetivo:** elija *Maximizar* o *Minimizar* y escriba los coeficientes de **Z = c₁x + c₂y**.
- **Restricciones:** pulse *Agregar restricción*; cada fila es `a x + b y  (≤ | ≥ | =)  d`. Use ✕ para eliminar una. Puede agregar tantas como necesite.
- **Condiciones de signo:** `x ≥ 0` y `y ≥ 0` vienen marcadas. Si desmarca una, esa variable queda **sin restricción de signo**.
- Se acepta coma o punto decimal. Los campos mal escritos se marcan en rojo.

Ejemplo del enunciado: Max Z = 40x + 30y; 2x + y ≤ 40; x + 2y ≤ 50; x ≤ 15; x, y ≥ 0 → óptimo (10, 20), Z = 1000.

### 2. Resolver, limpiar, cargar

- La **gráfica y los resultados se actualizan automáticamente** al modificar cualquier dato. *Resolver modelo* fuerza el cálculo y muestra un aviso con el resultado.
- *Limpiar modelo* deja todo en blanco. *Ejemplos y casos de prueba* carga cualquiera de los 14 modelos.
- *Descargar / Cargar modelo (.json)* guarda y recupera un modelo. *Exportar gráfica (.png)* guarda la imagen.

### 3. Leer la gráfica (centro)

| Elemento | Significado |
| --- | --- |
| Ejes X e Y con escala | Se ajusta sola al modelo; rueda del mouse = zoom, arrastrar = mover, «Ajustar» = vista automática |
| Recta de color con su ecuación | Recta límite de cada restricción (ej. `R1: 2x + y ≤ 40`) |
| Sombreado tenue + flecha | Semiplano que cumple esa restricción (la flecha apunta al lado permitido) |
| Región azul | **Región factible** (intersección de todos los semiplanos) |
| Puntos negros con coordenadas | Vértices factibles |
| Círculos huecos grises | Intersecciones **descartadas** (no cumplen alguna restricción; pase el mouse para ver cuál) |
| Punto rojo con aro | **Óptimo**. Si hay óptimos múltiples se resalta el segmento / semirrecta |
| Recta roja punteada | Recta de Z en el óptimo |
| Flecha roja grande | En un problema no acotado, dirección en la que Z mejora sin límite |

Un aviso en la parte superior resume el estado del problema.

### 4. Leer los resultados

- **Panel derecho · Resultado:** tipo de optimización, valores x*, y*, Z* (en fracción cuando aplica, ej. `10/3 ≈ 3.3333`), **restricciones activas** en la solución y una explicación escrita del resultado.
- **Situaciones especiales:** marca con ✓ las que se cumplen (óptimo único, múltiples, no factible, no acotado, región no acotada con óptimo finito, redundantes).
- **Pestañas inferiores:**
  - *Vértices y Z:* tabla de vértices ordenados, de qué rectas provienen, evaluación de Z y marca ★ en el óptimo.
  - *Intersecciones:* **todas** las intersecciones calculadas, si cumplen todas las restricciones y cuáles violan.
  - *Rectas límite:* ecuación de cada recta, cortes con los ejes, semiplano y si la restricción es redundante.
  - *Procedimiento:* los pasos del algoritmo con los datos del modelo actual.

### 5. Casos especiales

| Situación | Cómo se muestra |
| --- | --- |
| Óptimo único | Un punto rojo; Z* y (x*, y*) |
| Óptimos múltiples | Segmento (o semirrecta) rojo grueso; se listan los vértices óptimos |
| No factible | No hay región azul; el texto indica qué restricciones ya son incompatibles |
| No acotado | Región abierta + flecha de mejora; no hay x*, y*, Z* |
| Región no acotada con óptimo finito | Óptimo marcado y la insignia «región no acotada» |
| Redundante | Punto ámbar junto al nombre de la restricción y fila resaltada en *Rectas límite* |

## Casos de prueba

Los cinco escenarios obligatorios, el modelo con restricción redundante y el de óptimo en una intersección fuera de los ejes están en el menú *Ejemplos* (casos 1–7), más siete casos adicionales (igualdad, variable libre, semirrecta óptima, degeneración, duplicadas, decimales y modelo sin restricciones). Ver `BANCO_DE_PRUEBAS.md`.
