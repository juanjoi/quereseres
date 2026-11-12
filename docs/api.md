# API

Borrador de la API REST. Todo bajo `/api`, en JSON. Rutas, campos, parámetros y códigos de error van en inglés; las entidades y su traducción están en el [modelo de datos](modelo-datos.md).

## Convenciones

- **Rutas:** recursos en plural y en minúsculas (`/api/boards`). Las acciones que no son un simple cambio de campos van como subrecurso con verbo y `POST` (`/api/tasks/{id}/move`).
- **Campos y parámetros** en *camelCase* (`boardId`, `includeArchived`). Fechas en UTC con ISO 8601.
- **Peticiones que cambian datos** (`POST`, `PATCH`, `PUT`, `DELETE`) exigen `Content-Type: application/json` y un `Origin` permitido (RNF-42).
- **Concurrencia optimista** con cabeceras HTTP estándar: las respuestas de un panel o una tarea llevan `ETag` con su `version`, y el cliente la devuelve en `If-Match` al modificarlo. Si no coincide, responde `412` con el estado actual. Es obligatoria en `PATCH` y al mover, donde falta responde `428`; en `DELETE` es opcional.
- **`Origin`:** si viene, debe estar entre los orígenes permitidos. Las peticiones sin `Origin` son de clientes que no son un navegador y se aceptan.
- **Errores** en el formato *Problem Details* (RFC 9457), con `Content-Type: application/problem+json` y un `code` estable que el frontend traduce a un texto en español:

  ```json
  { "type": "about:blank", "status": 400, "title": "Bad Request", "code": "title_required", "detail": "Title is required" }
  ```

  En un `412`, el cuerpo incluye además `current` con el estado actual del recurso.

| Código | Cuándo |
| --- | --- |
| `200` / `201` / `204` | Correcto, creado (con `Location`), correcto sin cuerpo |
| `400` | Datos no válidos |
| `403` | Origen no permitido |
| `404` | No existe |
| `405` | Método no admitido en esa ruta |
| `409` | Choca con el estado, como borrar un panel sin archivar, cambiar algo de un panel archivado o repetir el nombre de una etiqueta |
| `412` | `If-Match` desactualizado |
| `415` | Falta `Content-Type: application/json` |
| `428` | Falta `If-Match` |

## Paneles

| Método y ruta | Qué hace |
| --- | --- |
| `GET /api/boards` | Lista los paneles. `?includeArchived=true` incluye los archivados |
| `POST /api/boards` | Crea un panel: `{ "title" }` |
| `GET /api/boards/{id}` | El panel con sus tareas no eliminadas, las etiquetas y las personas: lo que necesita el tablero en una sola llamada |
| `PATCH /api/boards/{id}` | Cambia el título o lo archiva y desarchiva: `{ "title"?, "archived"? }` |
| `DELETE /api/boards/{id}` | Borra definitivamente un panel archivado y sus tareas |

`GET /api/boards/{id}` admite `?doneSince=<fecha>` para limitar las tareas de *Hecho* (RF-18).

## Tareas

| Método y ruta | Qué hace |
| --- | --- |
| `POST /api/boards/{id}/tasks` | Crea una tarea en *Por hacer*, al final: `{ "title", "labelIds"?, "labelNames"?, "personIds"? }`. Las etiquetas de `labelNames` que no existen se crean (RF-31). Registra `created` |
| `GET /api/tasks/{id}` | Una tarea, también si está en la papelera |
| `PATCH /api/tasks/{id}` | Edita título, etiquetas (también con `labelNames`) o personas. Registra `edited` |
| `POST /api/tasks/{id}/move` | Cambia de columna o de posición: `{ "status", "beforeId"?, "afterId"? }`. El servidor calcula `position` a partir de las tarjetas vecinas. Registra `moved` si cambia la columna. En *Hecho* se ignora la posición, porque se ordena por fecha. Responde `{ "task", "positions"? }`: `positions` trae la columna entera cuando el servidor ha tenido que renumerarla |
| `DELETE /api/tasks/{id}` | La lleva a la papelera. Registra `deleted` |
| `GET /api/tasks/{id}/events` | El historial de la tarea, del evento más antiguo al más reciente |

Mover es una acción aparte y no un `PATCH` de `status` porque implica posición y evento, y así se valida en un solo sitio.

## Papelera

| Método y ruta | Qué hace |
| --- | --- |
| `GET /api/trash` | Tareas eliminadas, con su panel, de la más reciente a la más antigua |
| `POST /api/trash/{id}/restore` | Restaura una tarea: `{ "boardId"? }`, obligatorio si su panel está archivado. Registra `restored` |
| `DELETE /api/trash/{id}` | Borra definitivamente una tarea y su historial |
| `DELETE /api/trash` | Vacía la papelera |

## Etiquetas y personas

| Método y ruta | Qué hace |
| --- | --- |
| `GET /api/labels` | Lista las etiquetas |
| `POST /api/labels` | Crea una: `{ "name", "color" }` |
| `PATCH /api/labels/{id}` | Cambia nombre o color |
| `DELETE /api/labels/{id}` | La elimina y la quita de las tareas |
| `GET`, `POST /api/people` y `PATCH`, `DELETE /api/people/{id}` | Igual que las etiquetas |

## Datos y salud

| Método y ruta | Qué hace |
| --- | --- |
| `GET /api/export` | Todos los datos en el formato del fichero JSON |
| `POST /api/import` | Sustituye todos los datos por los enviados, tras guardar una copia. Pide confirmación en la interfaz |
| `GET /api/changes?since=<marca>` | `{ "revision", "changed" }`: la marca actual y si es distinta de la dada, para refrescar barato (RF-60). La marca cambia con cada escritura y al reiniciar el servidor |
| `GET /health` | Responde `200` si el almacenamiento está disponible y `503` si no |

Fuera de `/api` y `/health`, el servidor entrega el frontend y responde `index.html` a cualquier ruta desconocida, para que funcionen las rutas de la SPA al recargar.
