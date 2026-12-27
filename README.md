# Quereseres

Aplicación sencilla y rápida para llevar las tareas pendientes de casa en tableros tipo kanban. Pensada para usarla en familia desde el móvil, la tablet o el ordenador, e instalarla en el móvil como una aplicación más.

## Funciones

| Función | Estado |
| --- | --- |
| Varios paneles en pestañas, cada uno con tres columnas: *Por hacer*, *En curso* y *Hecho* | Hecho |
| Tareas con título, etiquetas y personas asignadas; creación rápida al pie de *Por hacer* | Hecho |
| Etiquetas y personas con nombre y color, que se crean, editan y eliminan desde la propia tarjeta | Hecho |
| Mover tareas arrastrando la tarjeta, con ratón, dedo o lápiz, o con el teclado | Hecho |
| En el móvil, una columna a la vez, deslizando de lado; al arrastrar, se suelta la tarjeta en otra columna | Hecho |
| Filtrar el tablero por etiqueta y por persona, desde un botón | Hecho |
| Historial de cada tarea: creación, cambios de estado y ediciones | Hecho |
| Eliminar una tarea con *Deshacer* durante unos segundos | Hecho |
| Los cambios hechos en otro dispositivo aparecen sin recargar | Hecho |
| Exportar e importar todos los datos en JSON desde la API | Hecho |
| Instalable en el móvil (PWA), con solo lectura sin conexión | Hecho; necesita HTTPS en el servidor |
| Datos en un fichero JSON | Hecho |
| Datos en una base de datos | Pendiente ([decisiones](docs/decisiones.md#base-de-datos)) |

## Documentación

| Documento | Contenido |
| --- | --- |
| [Requisitos](docs/requisitos.md) | Qué debe hacer la aplicación y con qué calidad |
| [Modelo de datos](docs/modelo-datos.md) | Paneles, tareas, etiquetas, personas, historial y el fichero JSON |
| [API](docs/api.md) | La API REST |
| [Decisiones](docs/decisiones.md) | Lo decidido, lo pendiente y la tecnología elegida |

## Arquitectura

Un único proyecto **Nuxt** con TypeScript, en una sola imagen Docker, con dos partes:

- **Frontend** (`app/`): aplicación de una sola página (SPA) con Vue, adaptable a móvil y tablet e instalable como PWA.
- **Backend** (`server/`): API REST en JSON con las rutas de servidor de Nuxt, que también sirve el frontend, así que todo va por el mismo origen. Las reglas de negocio están en `server/domain/`, sin depender de HTTP, y el almacenamiento en `server/storage/`, detrás de una interfaz.

Los esquemas de Zod de `shared/schemas/` definen las entidades para el cliente y el servidor. Los datos se guardan en un fichero JSON en un volumen.

## Desarrollo

Necesita Node 24 (la versión está en `.nvmrc`).

```sh
npm install
npm run dev        # servidor de desarrollo con recarga
npm test           # pruebas
npm run lint       # estilo del código
npm run typecheck  # tipos
npm run build      # compila en .output/
npm run preview    # arranca lo compilado
```

Los iconos de `public/` se generan con `node scripts/generate-icons.mjs`.

## Configuración

Por variables de entorno:

| Variable | Por defecto | Para qué |
| --- | --- | --- |
| `PORT` | `3000` | Puerto en el que escucha |
| `NUXT_DATA_DIR` | `./data` (`/data` en la imagen) | Carpeta del fichero de datos |
| `NUXT_ALLOWED_ORIGINS` | vacío | Orígenes desde los que se aceptan cambios, separados por comas. Vacío: el del nombre por el que llega la petición |

## Despliegue

Al etiquetar una versión `vX.Y.Z`, GitHub Actions publica la imagen `ghcr.io/juanjoi/quereseres` en GitHub Container Registry. La imagen escucha en el puerto 3000, guarda los datos en el volumen `/data`, corre con el usuario `node` y tiene *healthcheck* sobre `/health`.

En [`deploy/`](deploy/) hay dos configuraciones de Docker Compose detrás de Traefik, con HTTPS para que la PWA se pueda instalar:

| Fichero | Para qué |
| --- | --- |
| `compose.yaml` | Servidor sin proxy: levanta Traefik, que pide el certificado a Let's Encrypt y redirige HTTP a HTTPS. Necesita un nombre DNS público que apunte al servidor y los puertos 80 y 443 abiertos |
| `compose.existing-traefik.yaml` | Servidor que ya tiene Traefik: solo la aplicación, con sus etiquetas, en la red de Traefik |

Pasos:

1. Copiar `deploy/.env.example` a `deploy/.env` y rellenarlo: el nombre de la aplicación y, según el caso, el email para Let's Encrypt o la red, el *entrypoint* y el *certresolver* del Traefik que ya existe.
2. Desde `deploy/`, `docker compose up -d`, o `docker compose -f compose.existing-traefik.yaml up -d`.

Los datos quedan en el volumen `quereseres_data`, que conviene incluir en las copias de seguridad. Los cambios solo se aceptan desde `https://` más el nombre configurado (`NUXT_ALLOWED_ORIGINS`).

Sin inicio de sesión, cualquiera que llegue a la aplicación puede usarla: publicarla en Internet sin protegerla delante, por ejemplo con un *middleware* de autenticación de Traefik o una VPN, la deja abierta a todos.
