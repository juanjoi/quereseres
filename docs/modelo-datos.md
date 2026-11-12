# Modelo de datos

Borrador. Los nombres de campo son los de la API y del fichero JSON.

## Reglas comunes

- **Identificadores:** ULID o UUID v7, generados por el servidor. Se ordenan por fecha de creación y no revelan cuántos registros hay.
- **Fechas:** UTC en ISO 8601 (`2026-11-12T21:30:00Z`).
- **Versión:** cada panel y tarea lleva un número `version` que sube con cada cambio. El cliente lo envía al modificar; si no coincide, el servidor responde `409 Conflict` (RF-61).
- **Borrado lógico:** las tareas eliminadas tienen `eliminadaEn`; los paneles archivados, `archivadoEn`.

## Entidades

```mermaid
erDiagram
    PANEL ||--o{ TAREA : contiene
    TAREA }o--o{ ETIQUETA : tiene
    TAREA }o--o{ PERSONA : "asignada a"
    TAREA ||--o{ EVENTO : historial
```

### Panel

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | texto | |
| `titulo` | texto | Obligatorio, hasta 100 caracteres |
| `creadoEn` | fecha | |
| `actualizadoEn` | fecha | Cambia con el título o con cualquier tarea del panel |
| `archivadoEn` | fecha o nulo | RF-04 |
| `version` | entero | |

### Tarea

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | texto | |
| `panelId` | texto | |
| `titulo` | texto | Obligatorio, hasta 200 caracteres |
| `estado` | `TODO`, `IN_PROGRESS` o `DONE` | Columna en la que está |
| `orden` | número | Posición dentro de la columna, de menor a mayor (ver abajo) |
| `etiquetas` | lista de `id` | |
| `personas` | lista de `id` | |
| `creadaEn` | fecha | |
| `actualizadaEn` | fecha | |
| `estadoCambiadoEn` | fecha | Para el filtro de *Hecho* (RF-18) y para mostrar cuánto lleva en la columna |
| `eliminadaEn` | fecha o nulo | En la papelera si tiene valor |
| `version` | entero | |

**El orden** es un número decimal. Al soltar una tarjeta entre otras dos, toma el punto medio de sus valores, así que mover una tarjeta solo cambia esa tarjeta. Si dos valores quedan demasiado juntos, el servidor renumera la columna.

### Etiqueta

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | texto | |
| `nombre` | texto | Único sin distinguir mayúsculas, hasta 30 caracteres |
| `color` | texto | De una paleta fija, para que se lea bien en modo claro y oscuro |

### Persona

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | texto | |
| `nombre` | texto | Hasta 40 caracteres |
| `color` | texto | De la misma paleta |

Eliminar una persona la quita de las tareas asignadas. Su nombre sigue en el historial, que guarda el texto y no solo la referencia.

### Evento del historial

| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | texto | |
| `tareaId` | texto | |
| `tipo` | texto | Ver la tabla siguiente |
| `fecha` | fecha | |
| `desde`, `hasta` | estado o nulo | Solo en `movida` |
| `cambios` | objeto o nulo | Solo en `editada`: campo, valor anterior y nuevo |
| `autor` | texto o nulo | Quién lo hizo, cuando haya inicio de sesión (RF-24) |

| Tipo | Cuándo |
| --- | --- |
| `creada` | Al crear la tarea |
| `movida` | Al cambiar de columna. Reordenar en la misma columna no genera evento |
| `editada` | Al cambiar título, etiquetas o personas |
| `eliminada` | Al llevarla a la papelera |
| `restaurada` | Al sacarla de la papelera |

Los eventos son la fuente de verdad del historial: el estado actual de la tarea se guarda aparte para no recalcularlo, pero siempre debe coincidir con el último evento `movida`.

## Fichero JSON

Un único fichero en el volumen de datos, por ejemplo `datos/kanban.json`, con la copia anterior al lado (`kanban.json.bak`).

```json
{
  "esquema": 1,
  "paneles": [
    { "id": "01J...", "titulo": "Casa", "creadoEn": "2026-11-12T21:30:00Z", "actualizadoEn": "2026-11-12T21:35:00Z", "archivadoEn": null, "version": 3 }
  ],
  "tareas": [
    {
      "id": "01J...", "panelId": "01J...", "titulo": "Cambiar la bombilla del pasillo",
      "estado": "IN_PROGRESS", "orden": 1024,
      "etiquetas": ["01J..."], "personas": ["01J..."],
      "creadaEn": "2026-11-12T21:31:00Z", "actualizadaEn": "2026-11-12T21:35:00Z",
      "estadoCambiadoEn": "2026-11-12T21:35:00Z", "eliminadaEn": null, "version": 2
    }
  ],
  "etiquetas": [{ "id": "01J...", "nombre": "bricolaje", "color": "ambar" }],
  "personas": [{ "id": "01J...", "nombre": "Persona 1", "color": "azul" }],
  "eventos": [
    { "id": "01J...", "tareaId": "01J...", "tipo": "creada", "fecha": "2026-11-12T21:31:00Z" },
    { "id": "01J...", "tareaId": "01J...", "tipo": "movida", "fecha": "2026-11-12T21:35:00Z", "desde": "TODO", "hasta": "IN_PROGRESS" }
  ]
}
```

- **`esquema`** sube con cada cambio incompatible. Al arrancar, el servidor migra el fichero si es de una versión anterior, tras guardar una copia.
- **Tamaño:** con unos miles de tareas y sus eventos, el fichero se queda en unos pocos megas, y reescribirlo entero en cada cambio es asumible.

## Paso a una base de datos

Las mismas entidades se convierten en tablas: `paneles`, `tareas`, `etiquetas`, `personas`, `eventos` y dos tablas de unión, `tarea_etiquetas` y `tarea_personas`. La migración se hace con la exportación e importación en JSON (RNF-23).
