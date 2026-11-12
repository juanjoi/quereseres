# API

Borrador de la API REST. Todo bajo `/api`, en JSON. Las entidades están en el [modelo de datos](modelo-datos.md).

## Convenciones

- **Peticiones que cambian datos** (`POST`, `PATCH`, `PUT`, `DELETE`) exigen `Content-Type: application/json` y un `Origin` igual al de la aplicación (RNF-42).
- **Concurrencia:** al modificar un panel o una tarea, el cliente envía la `version` que conoce. Si ha cambiado, responde `409` con el estado actual.
- **Errores:** código HTTP adecuado y un cuerpo como `{ "error": "titulo_obligatorio", "mensaje": "El título es obligatorio" }`. El código es estable para el frontend; el mensaje, para mostrarlo.

| Código | Cuándo |
| --- | --- |
| `200` / `201` / `204` | Correcto, creado, correcto sin cuerpo |
| `400` | Datos no válidos |
| `403` | Origen no permitido |
| `404` | No existe |
| `409` | Versión desactualizada |
| `415` | Falta `Content-Type: application/json` |

## Paneles

| Método y ruta | Qué hace |
| --- | --- |
| `GET /api/paneles` | Lista los paneles. `?archivados=true` incluye los archivados |
| `POST /api/paneles` | Crea un panel: `{ "titulo" }` |
| `GET /api/paneles/{id}` | El panel con sus tareas no eliminadas, sus etiquetas y personas: lo que necesita el tablero en una sola llamada |
| `PATCH /api/paneles/{id}` | Cambia el título o lo archiva y desarchiva: `{ "titulo"?, "archivado"?, "version" }` |
| `DELETE /api/paneles/{id}` | Borra definitivamente un panel archivado y sus tareas |

`GET /api/paneles/{id}` admite `?hechasDesde=<fecha>` para limitar las tareas de *Hecho* (RF-18).

## Tareas

| Método y ruta | Qué hace |
| --- | --- |
| `POST /api/paneles/{id}/tareas` | Crea una tarea en *Por hacer*, al final: `{ "titulo", "etiquetas"?, "personas"? }`. Registra `creada` |
| `PATCH /api/tareas/{id}` | Edita título, etiquetas o personas: `{ ..., "version" }`. Registra `editada` |
| `POST /api/tareas/{id}/mover` | Cambia de columna o de posición: `{ "estado", "antesDe"?, "despuesDe"?, "version" }`. El servidor calcula `orden` a partir de las tarjetas vecinas. Registra `movida` si cambia la columna |
| `DELETE /api/tareas/{id}` | La lleva a la papelera. Registra `eliminada` |
| `GET /api/tareas/{id}/historial` | Los eventos de la tarea, del más antiguo al más reciente |

Mover es una acción aparte y no un `PATCH` del estado porque implica posición y evento, y así se valida en un solo sitio.

## Papelera

| Método y ruta | Qué hace |
| --- | --- |
| `GET /api/papelera` | Tareas eliminadas, con su panel, de la más reciente a la más antigua |
| `POST /api/papelera/{id}/restaurar` | Restaura una tarea: `{ "panelId"? }` si su panel ya no existe. Registra `restaurada` |
| `DELETE /api/papelera/{id}` | Borra definitivamente una tarea y su historial |
| `DELETE /api/papelera` | Vacía la papelera |

## Etiquetas y personas

| Método y ruta | Qué hace |
| --- | --- |
| `GET /api/etiquetas` | Lista las etiquetas |
| `POST /api/etiquetas` | Crea una: `{ "nombre", "color" }` |
| `PATCH /api/etiquetas/{id}` | Cambia nombre o color |
| `DELETE /api/etiquetas/{id}` | La elimina y la quita de las tareas |
| `GET`, `POST /api/personas` y `PATCH`, `DELETE /api/personas/{id}` | Igual que las etiquetas |

## Datos y salud

| Método y ruta | Qué hace |
| --- | --- |
| `GET /api/exportar` | Todos los datos en el formato del fichero JSON |
| `POST /api/importar` | Sustituye todos los datos por los enviados, tras guardar una copia. Pide confirmación en la interfaz |
| `GET /api/cambios?desde=<marca>` | **(propuesta)** Indica si hay cambios desde la marca dada, para refrescar barato (RF-60) |
| `GET /salud` | Responde `200` si el almacenamiento está disponible |

Fuera de `/api` y `/salud`, el servidor entrega el frontend y responde `index.html` a cualquier ruta desconocida, para que funcionen las rutas de la SPA al recargar.
