# Decisiones

## Decidido

| Decisión | Porqué |
| --- | --- |
| Nombre: **Quereseres** | Los quehaceres de casa, dicho como se dice en casa. Se descartaron `kanban`, que describe la forma y no el propósito, y los nombres con el prefijo `domo-`, que atan una aplicación familiar al servidor domótico |
| Tres columnas fijas: *Por hacer*, *En curso* y *Hecho* | Cubren las tareas de casa y simplifican el modelo y la interfaz |
| Frontend SPA instalable como PWA y backend con API REST | Uso principal desde el móvil, como una aplicación más |
| Un solo contenedor que sirve API y frontend | Un despliegue, sin CORS y con poco consumo |
| Primero un fichero JSON en un volumen, detrás de una interfaz de almacenamiento | Arrancar sin depender de una base de datos; cambiarla después sin tocar la API |
| Historial de eventos por tarea, solo de añadir | Saber cuándo se creó y cuándo cambió de estado; da pie a estadísticas |
| Sin papelera ni archivo: borrar un panel o una tarea los elimina del todo (RF-04, RF-50) | Al usarla, la papelera y los paneles archivados no hacían falta y cargaban el menú. Para el borrado por error, frecuente en un móvil, basta el *Deshacer* de unos segundos al eliminar una tarea; borrar un panel pide confirmación |
| El borrado de una tarea se envía al irse el aviso de *Deshacer*, o al cerrar la aplicación (RF-51) | Deshacer no necesita nada en el servidor: la tarea nunca llegó a borrarse y conserva su historial. Al cerrar, el borrado pendiente se envía con `keepalive` para que no se pierda |
| Al pasar a la versión 2 de los datos, los paneles archivados vuelven a la barra y las tareas de la papelera se borran | Nada de lo que estaba a la vista se pierde, y lo archivado queda para borrarlo a mano si sobra. La migración guarda antes una copia del fichero |
| Las tareas se pueden mover a cualquier columna, también hacia atrás (RF-14) | Reabrir una tarea hecha o devolverla a *Por hacer* es habitual en casa; el historial deja constancia de cada movimiento |
| Etiquetas comunes a todos los paneles (RF-31) | Las mismas etiquetas, como *compra* o *urgente*, sirven en cualquier panel, se gestionan en un solo sitio y permiten filtrar igual en todos |
| La `version` del panel solo sube con sus propios cambios (el título); `updatedAt` sí cambia con sus tareas | Si subiera con cada tarea, renombrar o borrar un panel chocaría con cualquier movimiento de otra persona |
| *Hecho* se ordena por la fecha de llegada, la más reciente arriba, y no se reordena a mano (RF-15, RF-18) | Lo hecho no necesita prioridad, y ver arriba lo último terminado es lo útil. En las otras columnas, una tarea que llega sin arrastrarla, con el teclado, se pone al final, igual que al crearla |
| Una etiqueta creada al escribirla en una tarea recibe el color menos usado de la paleta (RF-31) | Crearla no interrumpe a quien escribe, y el color se cambia después si se quiere |
| Etiquetas y personas se crean, editan y eliminan desde el desplegable de la tarjeta, sin pantallas aparte (RF-32, RF-41) | Son pocas y se tocan poco: no merecen una pantalla ni un menú. Se crean con nombre y color en el mismo sitio donde se asignan, con el color menos usado ya elegido; escribir el nombre de una que existe la marca en lugar de duplicarla |
| Mover tareas entre paneles queda fuera de la primera versión | No sale de la idea inicial; está en las [ampliaciones posibles](requisitos.md#ampliaciones-posibles) |
| Orígenes permitidos (RNF-42) en una variable de entorno con una lista; si no se configura, el `Origin` debe coincidir con el host de la petición, tal como lo pasa el proxy | Funciona sin configurar con un solo nombre, y admite varios, como uno para la red de casa y otro para la VPN |
| El repositorio incluye un despliegue de ejemplo con Traefik: uno que lo levanta con Let's Encrypt y otro para un Traefik que ya existe | La PWA solo funciona sobre HTTPS, y Traefik es el proxy del servidor de casa. Los ejemplos van con valores de ejemplo y variables de entorno, sin datos de ninguna casa |
| La PWA entra en la primera versión aunque el servidor vaya por HTTP | El *service worker* se activa solo en HTTPS o en `localhost`: se prueba en desarrollo y funcionará en cuanto haya HTTPS, sin tocar el código |
| El mismo diseño que la lista de la compra de casa: celdas rectas de borde a borde separadas por una línea, con el morado propio de Quereseres | Coherencia entre las aplicaciones de casa: quien usa una sabe usar la otra, y el color dice en cuál está. Aprovecha todo el ancho del móvil. Las columnas y las tarjetas se mantienen: cada columna empieza con una fila de su color, con el nombre en versalitas y el contador, y las tarjetas son filas una tras otra |
| Los paneles, en pestañas en la barra de arriba, a la derecha del título (RF-01) | Como las listas de la compra: se ven todos y se cambia con un toque. Solo el abierto muestra el lápiz para renombrarlo y la papelera para borrarlo, que pide confirmación; el + para crear uno queda fijo a la derecha. Sustituye al dock flotante, que tapaba tarjetas. No hay menú: no queda nada fuera del tablero |
| Los filtros, bajo un botón con un embudo junto a las cabeceras de las columnas (RF-33, RF-42) | La franja con todas las etiquetas y personas ocupaba una fila entera para algo que se usa poco. El botón está junto a las tareas que filtra y abre una lista de filas con un círculo para marcar, como en la lista de la compra. Para que no parezca que faltan tareas, con algún filtro puesto el botón se pone morado con el número de filtros, y bajo la barra aparece una fila que dice qué se filtra, con *Quitar* |
| En el móvil se cambia de columna deslizando, con una sola fila arriba: nombre, contador, un punto por columna y el embudo (RNF-01) | Las tres pestañas con el embudo al lado quedaban apretadas en un móvil. Deslizar es el gesto natural para pasar de una columna a otra, y la fila dice en cuál estás. Para mover una tarjeta a otra columna, al arrastrarla esa fila se convierte en tres celdas donde soltarla |
| CSS propio con variables, sin librería de componentes ni de utilidades | La interfaz es pequeña, y así la carga inicial sigue siendo ligera (RNF-05) y el modo oscuro sale de cambiar las variables |
| Identificadores ULID generados con una función propia | Se ordenan por fecha, se leen bien en las URL y caben en pocas líneas sin dependencia |
| Pruebas con Vitest | Integrado con Vite, que ya usa Nuxt; prueba el almacenamiento y la API sin herramientas aparte |
| Código y API en inglés; documentación, interfaz y commits en español | Es la práctica habitual: el código y la API siguen las convenciones del ecosistema y se leen sin traducir mezclas de idiomas. La interfaz es para la familia y la documentación, para quien la mantiene. El [glosario](modelo-datos.md#glosario) fija la traducción de cada concepto |
| API REST con convenciones estándar de HTTP: concurrencia con `ETag` e `If-Match`, y errores con *Problem Details* (RFC 9457) | Lo que esperan clientes y herramientas sin documentación propia; el frontend traduce a español el `code` de cada error |
| Personas sin cuenta de usuario | El servidor no tiene inicio de sesión; asignar no necesita contraseñas |
| Nuxt con TypeScript para frontend y backend | Ver [Tecnología](#tecnología) |

## Tecnología

**Nuxt** (Vue) con TypeScript para todo: el frontend son sus páginas y componentes, y el backend, sus rutas de servidor (Nitro). Un solo proyecto, un solo lenguaje y un solo contenedor.

- **Por qué:** es el framework más cómodo para quien lo desarrolla. Frontend y backend comparten los tipos y las validaciones del [modelo de datos](modelo-datos.md), y la API vive en el mismo proyecto.
- **SPA, sin renderizado en el servidor** (`ssr: false`). Es una aplicación privada que no necesita SEO, y así el servidor solo atiende la API y entrega ficheros estáticos. Nuxt responde con la aplicación a cualquier ruta que no sea de la API.
- **Rutas de la API** en `server/api/`, una por fichero y método (`boards/index.get.ts`, `tasks/[id]/move.post.ts`). La comprobación de `Content-Type` y `Origin` (RNF-42) va en un *middleware* de servidor.
- **Validación con Zod.** Los mismos esquemas validan los formularios y las peticiones a la API, y de ellos salen los tipos.
- **PWA con `@vite-pwa/nuxt`**, que genera el manifiesto y el *service worker*.
- **Arrastre con `vue-draggable-plus`**, componente de Vue sobre SortableJS. Maneja ratón, dedo y lápiz, la pulsación larga en táctil, el desplazamiento automático y mover entre listas. Escribirlo a mano tiene muchos casos raros en táctil.
- **Almacenamiento propio en `server/`**, detrás de una interfaz: primero el fichero JSON con escritura atómica y un solo escritor (RNF-22). No se usa `useStorage` de Nitro, porque guarda cada clave por separado y no garantiza esas escrituras. Para la base de datos, **Drizzle ORM**, que admite SQLite y PostgreSQL con el mismo código.
- **Node 24 LTS y npm**, que viene con Node y no necesita nada más. La versión está en `.nvmrc`.
- **El almacenamiento trabaja con todos los datos en memoria** (RNF-24): lee de ella y cada escritura se aplica sobre una copia, se guarda y solo entonces sustituye a la anterior, así que un error no deja nada a medias. Una base de datos mantendría ese mismo contrato.
- **Arrastre con eventos de puntero** (`forceFallback` de SortableJS) también con ratón: se comporta igual con ratón, dedo y lápiz, y se puede probar de forma automática.
- **La página base de la SPA se prerenderiza** al compilar para que el *service worker* la tenga y la aplicación abra sin conexión. El *service worker* guarda las respuestas de lectura de la API para el modo de solo lectura, salvo `/api/changes`, que es como la aplicación detecta que no hay conexión.
- **Las peticiones sin `Origin` se aceptan** (RNF-42): las mandan clientes que no son un navegador, como Home Assistant, y desde otra web no se puede enviar JSON sin que el navegador añada `Origin`.
- **Imagen Docker** sobre Node en Alpine, con la salida compilada de Nuxt (`.output/`), que no necesita `node_modules` en ejecución.

A cambio, ocupa más memoria que un binario de Go (del orden de 50–90 MB frente a 10–20 MB). Es asumible en el servidor.

| Alternativa | Por qué no |
| --- | --- |
| Backend en Go y frontend aparte | Más ligero y como `domo-board`, pero dos lenguajes y dos proyectos |
| Svelte con Vite | Algo más ligero, pero obliga a aprenderlo y deja el backend aparte |
| Nuxt con renderizado en el servidor | Más complejo y sin ventaja para una aplicación privada |

## Pendiente

### Base de datos

Para el almacenamiento definitivo hay dos caminos:

- **PostgreSQL compartido** del servidor, cuando esté en marcha. Se reutiliza lo que ya hay y entra en sus copias.
- **SQLite** en el mismo volumen. Sin servidor aparte ni red, y con transacciones. Encaja con el criterio del servidor de que lo embebido se queda embebido, y con el volumen de datos de esta aplicación sobra.

**Recomendación:** empezar con el fichero JSON y decidir al cambiar. Si la aplicación no se va a relacionar con datos de otras, SQLite es lo más simple; PostgreSQL tiene sentido si se quiere consultar desde otros servicios.

### HTTPS

La PWA instalable de verdad (RNF-11) y las notificaciones push necesitan HTTPS. Hoy el servidor va por HTTP, así que esta aplicación depende de esa decisión del sistema. Mientras tanto, la aplicación funciona en el navegador y se puede añadir a la pantalla de inicio como acceso directo, pero sin *service worker* ni modo sin conexión.

### Requisitos marcados como propuesta

Todos los requisitos de la primera versión están fijados. Solo queda como **(propuesta)** RF-24, que depende de que el servidor tenga inicio de sesión.
