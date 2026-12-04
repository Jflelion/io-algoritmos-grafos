# Investigación de Operaciones · Programas

Proyectos de la materia de Investigación de Operaciones, Ingeniería de Sistemas y Computación, Universidad Tecnológica de Pereira (UTP). Cada programa implementa un método clásico con una interfaz web hecha en HTML, CSS y JavaScript, sin librerías. Un **menú general** reúne todos los programas en una sola ventana.

## Programas

### Programación Lineal

| Programa | Método | Qué resuelve |
|----------|--------|--------------|
| [MetodoGrafico](./MetodoGrafico) | Método gráfico | Modelos de PL con dos variables: región factible, vértices, óptimo y casos especiales |
| [ModeloTransporte](./ModeloTransporte) | Esquina Noroeste, Costo Mínimo, Vogel (VAM) y MODI | Formula el PL de transporte, obtiene y compara soluciones iniciales, y calcula el óptimo |

### Redes y grafos

| Programa | Algoritmo | Qué resuelve |
|----------|-----------|--------------|
| [AEM](./AEM) | Árbol de Expansión Mínima | Conecta todos los nodos de una red con el menor costo total |
| [Dijkstra](./Dijkstra) | Dijkstra | Ruta más corta desde un nodo origen hacia los demás |
| [Floyd](./Floyd) | Floyd-Warshall | Rutas más cortas entre todos los pares de nodos |

## Cómo ejecutarlos

No necesitas instalar nada.

1. Descarga o clona el repositorio:

   ```bash
   git clone https://github.com/Jflelion/io-algoritmos-grafos.git
   ```

2. Abre el **menú general**: el archivo `index.html` de la carpeta principal. Puedes hacer doble clic sobre él, o usar la consola desde la carpeta principal:

   ```powershell
   start index.html
   ```

3. Elige un programa en las tarjetas (o con las teclas `1`–`5`). Las pestañas de arriba sirven para cambiar de programa sin perder lo que llevas escrito. Para volver a las tarjetas pulsa «Investigación de Operaciones», arriba a la izquierda.

Cada programa también funciona solo: entra a su carpeta y abre su `index.html`.

## Estructura

```
InvestigacionOperaciones/
├── index.html            Menú general
├── menu/
│   ├── modulos.js        Lista de programas que muestra el menú
│   ├── menu.js           Lógica del menú (tarjetas, pestañas, marcos)
│   └── menu.css          Estilos del menú
├── MetodoGrafico/        Método gráfico (con pruebas automáticas)
├── ModeloTransporte/     Modelo de transporte (con pruebas automáticas)
├── AEM/                  Árbol de Expansión Mínima
├── Dijkstra/             Algoritmo de Dijkstra
└── Floyd/                Algoritmo de Floyd-Warshall
```

Cada carpeta de programa tiene su propio `index.html`, `styles.css` y `app.js`. MetodoGrafico y ModeloTransporte separan además el núcleo matemático en `solver.js` y traen pruebas automáticas en `pruebas.html` (o `node pruebas.js`).

## Agregar un programa nuevo al menú

1. Crea su carpeta en la carpeta principal, con su propio `index.html`.
2. Agrega una entrada en [`menu/modulos.js`](./menu/modulos.js):

   ```js
   {
       id: 'simplex', nombre: 'Método Simplex', carpeta: 'Simplex', grupo: 'Programación Lineal', icono: '∑',
       descripcion: 'Resuelve modelos de PL con el método simplex.',
       pruebas: true   // opcional: muestra el botón «✓ Pruebas» si la carpeta tiene pruebas.html
   }
   ```

El menú crea la tarjeta y la pestaña automáticamente.
