/* =====================================================================
   modulos.js · Registro de programas del menú.
   Para agregar un programa nuevo:
     1. Cree su carpeta en la carpeta principal con su propio index.html.
     2. Agregue aquí un objeto con su id, nombre, carpeta, grupo y descripción.
   El menú se construye solo a partir de esta lista; no hay que tocar nada más.
   ===================================================================== */
window.IO_MODULOS = [
    {
        id: 'grafico', nombre: 'Método Gráfico', carpeta: 'MetodoGrafico', grupo: 'Programación Lineal', icono: '◩',
        descripcion: 'Resuelve modelos de PL con dos variables: región factible, vértices, óptimo y casos especiales.',
        pruebas: true
    },
    {
        id: 'transporte', nombre: 'Modelo de Transporte', carpeta: 'ModeloTransporte', grupo: 'Programación Lineal', icono: '▦',
        descripcion: 'Formula el PL de transporte y compara Esquina Noroeste, Costo Mínimo y Vogel (VAM); óptimo con MODI.',
        pruebas: true
    },
    {
        id: 'aem', nombre: 'Árbol de Expansión Mínima', carpeta: 'AEM', grupo: 'Redes y grafos', icono: '⌥',
        descripcion: 'Conecta todos los nodos de una red con el menor costo total.'
    },
    {
        id: 'dijkstra', nombre: 'Dijkstra', carpeta: 'Dijkstra', grupo: 'Redes y grafos', icono: '➝',
        descripcion: 'Ruta más corta desde un nodo origen hacia los demás nodos de la red.'
    },
    {
        id: 'floyd', nombre: 'Floyd-Warshall', carpeta: 'Floyd', grupo: 'Redes y grafos', icono: '⇄',
        descripcion: 'Caminos mínimos entre todos los pares de nodos de una red dirigida.'
    }
];
