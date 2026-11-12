# Quereseres

Aplicación sencilla y rápida para llevar las tareas pendientes de casa en tableros tipo kanban. Pensada para usarla en familia desde el móvil, la tablet o el ordenador, e instalarla en el móvil como una aplicación más.

## Funciones

| Función | Estado |
| --- | --- |
| Varios paneles, cada uno con tres columnas: *Por hacer*, *En curso* y *Hecho* | Por hacer |
| Tareas con título, etiquetas y personas asignadas | Por hacer |
| Mover tareas arrastrando la tarjeta entre columnas | Por hacer |
| Historial de cada tarea: cuándo se crea y cada cambio de estado | Por hacer |
| Papelera de tareas eliminadas, con restauración | Por hacer |
| Instalable en el móvil (PWA) | Por hacer; necesita HTTPS |
| Datos en un fichero JSON y, más adelante, en una base de datos | Por hacer |

## Documentación

| Documento | Contenido |
| --- | --- |
| [Requisitos](docs/requisitos.md) | Qué debe hacer la aplicación y con qué calidad |
| [Modelo de datos](docs/modelo-datos.md) | Paneles, tareas, etiquetas, personas, historial y el fichero JSON |
| [API](docs/api.md) | Borrador de la API REST |
| [Decisiones](docs/decisiones.md) | Lo decidido, lo pendiente y la tecnología propuesta |

## Arquitectura

Un único proyecto **Nuxt** con TypeScript, en una sola imagen Docker, con dos partes:

- **Frontend:** aplicación de una sola página (SPA) con Vue, adaptable a móvil y tablet e instalable como PWA.
- **Backend:** API REST en JSON con las rutas de servidor de Nuxt, que también sirve el frontend, así que todo va por el mismo origen.

Los datos se guardan primero en un fichero JSON en un volumen. El almacenamiento va detrás de una interfaz para poder pasar después a una base de datos sin tocar la API.
