# Modelo de datos

Borrador. Los nombres de entidades y campos son los del código, la API y el fichero JSON, en inglés.

## Glosario

| Concepto | En el código |
| --- | --- |
| Panel | `Board` |
| Columna, estado | `status`: `TODO`, `IN_PROGRESS`, `DONE` |
| Tarea | `Task` |
| Etiqueta | `Label` |
| Persona | `Person` (en plural, `people`) |
| Evento del historial | `TaskEvent` |
| Papelera | `trash` |

## Reglas comunes

- **Identificadores:** ULID, generados por el servidor. Se ordenan por fecha de creación y no revelan cuántos registros hay.
- **Fechas:** UTC en ISO 8601 (`2026-11-12T21:30:00Z`), en campos terminados en `At`.
- **Versión:** cada panel y tarea lleva un número `version` que sube con cada cambio. La API lo expone como `ETag` y lo exige en `If-Match` al modificar; si no coincide, responde `412` (RF-61).
- **Borrado lógico:** las tareas eliminadas tienen `deletedAt`; los paneles archivados, `archivedAt`.

## Entidades

```mermaid
erDiagram
    BOARD ||--o{ TASK : contains
    TASK }o--o{ LABEL : has
    TASK }o--o{ PERSON : "assigned to"
    TASK ||--o{ TASK_EVENT : history
```

### Board (panel)

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | texto | |
| `title` | texto | Obligatorio, hasta 100 caracteres |
| `createdAt` | fecha | |
| `updatedAt` | fecha | Cambia con el título o con cualquier tarea del panel |
| `archivedAt` | fecha o nulo | RF-04 |
| `version` | entero | |

### Task (tarea)

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | texto | |
| `boardId` | texto | |
| `title` | texto | Obligatorio, hasta 200 caracteres |
| `status` | `TODO`, `IN_PROGRESS` o `DONE` | Columna en la que está |
| `position` | número | Posición dentro de la columna, de menor a mayor (ver abajo) |
| `labelIds` | lista de `id` | |
| `personIds` | lista de `id` | |
| `createdAt` | fecha | |
| `updatedAt` | fecha | |
| `statusChangedAt` | fecha | Para el filtro de *Hecho* (RF-18) y para mostrar cuánto lleva en la columna |
| `deletedAt` | fecha o nulo | En la papelera si tiene valor |
| `version` | entero | |

**La posición** es un número decimal. Al soltar una tarjeta entre otras dos, toma el punto medio de sus valores, así que mover una tarjeta solo cambia esa tarjeta. Si dos valores quedan demasiado juntos, el servidor renumera la columna.

### Label (etiqueta)

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | texto | |
| `name` | texto | Único sin distinguir mayúsculas, hasta 30 caracteres |
| `color` | texto | De una paleta fija, para que se lea bien en modo claro y oscuro |

### Person (persona)

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | texto | |
| `name` | texto | Hasta 40 caracteres |
| `color` | texto | De la misma paleta |

Eliminar una etiqueta o una persona la quita de sus tareas, sube su `version` y registra un evento `edited` en cada una. El historial guarda el nombre y no solo la referencia, así que sigue leyéndose después. Renombrar o cambiar el color no genera eventos.

### TaskEvent (evento del historial)

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | texto | |
| `taskId` | texto | |
| `type` | texto | Ver la tabla siguiente |
| `occurredAt` | fecha | |
| `from`, `to` | estado o nulo | Solo en `moved` |
| `changes` | objeto o nulo | Solo en `edited`: campo, valor anterior y nuevo |
| `actor` | texto o nulo | Quién lo hizo, cuando haya inicio de sesión (RF-24) |

| Tipo | Cuándo |
| --- | --- |
| `created` | Al crear la tarea |
| `moved` | Al cambiar de columna. Reordenar en la misma columna no genera evento |
| `edited` | Al cambiar título, etiquetas o personas |
| `deleted` | Al llevarla a la papelera |
| `restored` | Al sacarla de la papelera |

Los eventos son la fuente de verdad del historial: el estado actual de la tarea se guarda aparte para no recalcularlo, pero siempre debe coincidir con el último evento `moved`.

## Fichero JSON

Un único fichero en el volumen de datos, `data/quereseres.json`, con la copia anterior al lado (`quereseres.json.bak`). Al importar datos (RNF-23) se guarda además una copia con la fecha en el nombre, que la siguiente escritura no sobrescribe.

```json
{
  "schemaVersion": 1,
  "boards": [
    { "id": "01J...", "title": "Casa", "createdAt": "2026-11-12T21:30:00Z", "updatedAt": "2026-11-12T21:35:00Z", "archivedAt": null, "version": 3 }
  ],
  "tasks": [
    {
      "id": "01J...", "boardId": "01J...", "title": "Cambiar la bombilla del pasillo",
      "status": "IN_PROGRESS", "position": 1024,
      "labelIds": ["01J..."], "personIds": ["01J..."],
      "createdAt": "2026-11-12T21:31:00Z", "updatedAt": "2026-11-12T21:35:00Z",
      "statusChangedAt": "2026-11-12T21:35:00Z", "deletedAt": null, "version": 2
    }
  ],
  "labels": [{ "id": "01J...", "name": "bricolaje", "color": "amber" }],
  "people": [{ "id": "01J...", "name": "Persona 1", "color": "blue" }],
  "events": [
    { "id": "01J...", "taskId": "01J...", "type": "created", "occurredAt": "2026-11-12T21:31:00Z" },
    { "id": "01J...", "taskId": "01J...", "type": "moved", "occurredAt": "2026-11-12T21:35:00Z", "from": "TODO", "to": "IN_PROGRESS" }
  ]
}
```

Los valores que escribe el usuario, como títulos y nombres, van en el idioma en que se escriban; solo los nombres de campo y los valores fijos van en inglés.

- **`schemaVersion`** sube con cada cambio incompatible. Al arrancar, el servidor migra el fichero si es de una versión anterior, tras guardar una copia.
- **Tamaño:** con unos miles de tareas y sus eventos, el fichero se queda en unos pocos megas, y reescribirlo entero en cada cambio es asumible.

## Paso a una base de datos

Las mismas entidades se convierten en tablas, en plural y *snake_case*: `boards`, `tasks`, `labels`, `people`, `task_events` y dos tablas de unión, `task_labels` y `task_people`. La migración se hace con la exportación e importación en JSON (RNF-23).
