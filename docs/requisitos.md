# Requisitos

Los marcados como **(propuesta)** no salen de la idea inicial: se añaden porque este tipo de aplicación suele necesitarlos. Se toman como punto de partida y se pueden ajustar al programar (ver [decisiones](decisiones.md#requisitos-marcados-como-propuesta)).

## Alcance

Gestionar las tareas pendientes de casa en tableros kanban. La usa la familia desde la red de casa o, de forma privada, desde fuera. Pocos usuarios a la vez y, como mucho, unos miles de tareas.

## Conceptos

En el código y la API se usan sus nombres en inglés, recogidos en el [glosario](modelo-datos.md#glosario).

| Concepto | Qué es |
| --- | --- |
| Panel | Un tablero con título y fecha de creación. Hay varios, por ejemplo *Casa*, *Jardín* o *Mudanza* |
| Columna | Cada uno de los tres estados de una tarea: *Por hacer* (`TODO`), *En curso* (`IN_PROGRESS`) y *Hecho* (`DONE`). Son fijas |
| Tarea | Una tarjeta del panel: título, etiquetas y personas asignadas |
| Etiqueta | Texto corto con color para clasificar tareas, como *compra* o *urgente* |
| Persona | Alguien de casa a quien se le puede asignar una tarea. No es un usuario con contraseña |
| Historial | Registro de lo que le pasa a cada tarea: creación y cambios de estado |
| Papelera | Tareas eliminadas que aún se pueden restaurar |

## Requisitos funcionales

### Paneles

- **RF-01** En la parte superior se ve la lista de paneles y la opción de añadir uno nuevo. Al elegir uno se abre su tablero.
- **RF-02** Crear un panel pide solo el título. Se guarda su fecha de creación y la de su última modificación.
- **RF-03** Se puede cambiar el título de un panel.
- **RF-04** Se puede archivar un panel: desaparece de la lista sin perder sus tareas y se puede recuperar. Los archivados se consultan en solo lectura desde el menú. El borrado definitivo solo se permite sobre un panel archivado, pide confirmación y borra también sus tareas de la papelera.
- **RF-05** **(propuesta)** La aplicación recuerda en cada dispositivo el último panel abierto y lo abre al entrar.

### Tareas

- **RF-10** Las tareas se crean siempre en *Por hacer*. Solo el título es obligatorio; etiquetas y personas son opcionales.
- **RF-11** **(propuesta)** Creación rápida: un campo al pie de *Por hacer* donde se escribe el título y, al pulsar Intro, se crea la tarea y el campo queda listo para la siguiente.
- **RF-12** Se puede editar el título, las etiquetas y las personas de una tarea.
- **RF-13** Una tarea cambia de estado arrastrando su tarjeta a otra columna. El flujo normal es *Por hacer* → *En curso* → *Hecho*.
- **RF-14** También se puede mover hacia atrás, por ejemplo para reabrir una tarea hecha, y saltar columnas. Cada movimiento queda en el historial.
- **RF-15** En *Por hacer* y *En curso*, las tarjetas se pueden reordenar arrastrando para marcar prioridad. El orden se guarda. Una tarea que llega a estas columnas sin arrastrarla se pone al final.
- **RF-16** Alternativa al arrastre: desde la tarjeta se puede mover a otra columna con un menú o un botón. Necesario para usarla con teclado o lector de pantalla, y cómodo en un móvil pequeño.
- **RF-17** La tarjeta muestra el título, las etiquetas con su color y las personas asignadas (iniciales o avatar con color).
- **RF-18** La columna *Hecho* se ordena por fecha de llegada, la más reciente arriba. Como crece sin parar, por defecto muestra las tareas terminadas en los últimos 14 días y un enlace para ver el resto.

### Historial

- **RF-20** Cada tarea guarda un registro con fecha y hora de su creación y de cada cambio de estado, con el estado de origen y el de destino.
- **RF-21** **(propuesta)** También se registran la edición, la eliminación y la restauración. Reordenar dentro de la misma columna no se registra, porque solo sería ruido.
- **RF-22** El historial solo crece: no se edita ni se borra mientras exista la tarea.
- **RF-23** El historial de una tarea se ve en su detalle.
- **RF-24** **(propuesta)** Cuando haya inicio de sesión en el servidor, cada entrada guarda también quién hizo el cambio.

### Etiquetas

- **RF-30** Una tarea puede tener varias etiquetas.
- **RF-31** Las etiquetas son comunes a todos los paneles, con nombre y color. Se crean al escribirlas en una tarea si no existen, con el color menos usado de la paleta.
- **RF-32** **(propuesta)** Se pueden renombrar, cambiar de color y eliminar. Eliminar una etiqueta la quita de todas las tareas.
- **RF-33** **(propuesta)** El tablero se puede filtrar por etiqueta.

### Personas

- **RF-40** Una tarea puede tener varias personas asignadas, o ninguna.
- **RF-41** Hay una lista de personas de casa, con nombre y color, que se gestiona desde su pantalla de la aplicación. No son cuentas de usuario y no se crean al escribirlas en una tarea.
- **RF-42** **(propuesta)** El tablero se puede filtrar por persona, por ejemplo para ver solo las tareas propias.

### Papelera

- **RF-50** Eliminar una tarea la lleva a la papelera; no se borra todavía.
- **RF-51** **(propuesta)** Tras eliminar aparece un aviso con *Deshacer* durante unos segundos.
- **RF-52** La papelera lista las tareas eliminadas con su panel de origen y la fecha de eliminación.
- **RF-53** Una tarea de la papelera se puede restaurar: vuelve a su panel y a la columna en la que estaba, con su historial. Si su panel está archivado, se pide a cuál llevarla.
- **RF-54** **(propuesta)** Desde la papelera se puede borrar definitivamente una tarea o vaciarla entera, con confirmación. El borrado definitivo elimina también su historial.
- **RF-55** Las tareas que llevan más de 30 días en la papelera se borran solas. El plazo se configura.

### Varios dispositivos

- **RF-60** **(propuesta)** Los cambios hechos en otro dispositivo se ven sin recargar a mano: la aplicación pide el estado al volver a primer plano y cada poco tiempo mientras está abierta. Tiempo real, más adelante (ver [ampliaciones](#ampliaciones-posibles)).
- **RF-61** **(propuesta)** Si dos personas cambian la misma tarea a la vez, gana la primera: la segunda recibe un aviso, se recarga la tarea y puede repetir el cambio.

## Requisitos no funcionales

### Interfaz

- **RNF-01** Se adapta a móvil, tablet y ordenador:
  - **Móvil en vertical:** una columna a la vez, con pestañas o deslizando de lado para cambiar. Arrastrar una tarjeta al borde o sobre la pestaña de otra columna la cambia.
  - **Tablet y ordenador:** las tres columnas a la vez.
  - La lista de paneles se desplaza en horizontal o se pliega en un selector cuando no cabe.
- **RNF-02** El arrastre funciona con dedo, ratón y lápiz. En pantallas táctiles se coge la tarjeta con una pulsación larga, para no confundir el arrastre con desplazar la página. Desplaza la columna sola al acercar la tarjeta a un borde.
- **RNF-03** Zonas táctiles de al menos 44 px, modo oscuro según el sistema, textos en español.
- **RNF-04** Accesible: se puede usar con teclado y tiene contraste suficiente.
- **RNF-05** Rápida: la interfaz cambia en el momento y confirma con el servidor después; si el servidor rechaza el cambio, lo deshace y avisa. Carga inicial pequeña, sin dependencias pesadas.

### PWA

- **RNF-10** Instalable en el móvil: manifiesto con nombre, iconos (incluido uno *maskable*), modo `standalone` y color del tema; *service worker* que guarda la aplicación para abrirla al instante.
- **RNF-11** **Necesita HTTPS.** Los navegadores solo registran un *service worker* en páginas seguras. Sobre HTTP, como mucho se añade un acceso directo a la pantalla de inicio, sin modo sin conexión. Hoy el servidor va por HTTP, así que es una dependencia (ver [decisiones](decisiones.md#https)).
- **RNF-12** **(propuesta)** Sin conexión, la aplicación abre y muestra el último estado conocido en solo lectura. Hacer cambios sin conexión y enviarlos después queda para más adelante.

### Backend y datos

- **RNF-20** API REST en JSON, descrita en [API](api.md).
- **RNF-21** El almacenamiento va detrás de una interfaz. Primera implementación: un fichero JSON en un volumen. Después, una base de datos (ver [decisiones](decisiones.md#base-de-datos)).
- **RNF-22** Con el fichero JSON:
  - Escritura atómica: se escribe un fichero temporal y se renombra, para no dejar nunca un fichero a medias.
  - Un solo escritor, con los cambios en serie.
  - Se guarda la versión anterior como copia.
  - El fichero lleva la versión de su esquema para poder migrarlo.
- **RNF-23** Exportar e importar todos los datos en JSON, que sirve de copia y para pasar de un almacenamiento a otro.
- **RNF-24** Los datos caben en memoria: se cargan al arrancar y se responden desde ahí.
- **RNF-25** Configuración por variables de entorno, registro por la salida estándar y una ruta de salud para el *healthcheck* del contenedor.

### Despliegue

- **RNF-30** Una sola imagen Docker que sirve la API y el frontend desde el mismo origen, así que no hace falta CORS.
- **RNF-31** Ligera en memoria y CPU: el servidor es un mini PC compartido con el resto de servicios.
- **RNF-32** Se despliega como un stack más del hub y se publica a través del proxy inverso. La imagen se publica en un registro de contenedores al etiquetar una versión.
- **RNF-33** El volumen de datos entra en las copias de seguridad del servidor.

### Seguridad

- **RNF-40** Sin inicio de sesión propio, como el resto del servidor: solo se llega desde la red de casa o por la VPN. Cuando el servidor tenga inicio de sesión centralizado, se leerá de la cabecera que añade el proxy quién es el usuario.
- **RNF-41** Valida toda entrada: longitudes máximas (por ejemplo, 200 caracteres en títulos), referencias que existan y estados válidos.
- **RNF-42** Rechaza peticiones que cambian datos desde otras webs: exige `Content-Type: application/json` y comprueba que la cabecera `Origin` esté entre los orígenes permitidos.
- **RNF-43** El repositorio es público: ni datos ni nombres de casa en el código ni en los ejemplos.

## Ampliaciones posibles

Fuera de la primera versión, por orden aproximado de utilidad en casa:

| Ampliación | Para qué |
| --- | --- |
| Tareas recurrentes | Sacar la basura, cambiar sábanas: al terminarla, vuelve a *Por hacer* pasado un plazo |
| Fecha límite | Ordenar y destacar lo que vence |
| Descripción y lista de comprobación | Detalles y pasos de una tarea |
| Integración con Home Assistant | Un sensor con las tareas pendientes, o crear tareas desde el asistente de voz con una llamada a la API |
| Notificaciones push | Avisar al asignar una tarea; necesita HTTPS |
| Tiempo real | Ver los cambios de los demás al momento, con *Server-Sent Events* |
| Cambios sin conexión | Guardarlos en el móvil y enviarlos al recuperar la red |
| Estadísticas | Tareas hechas por semana o tiempo medio hasta *Hecho*, sacado del historial |
| Comentarios y adjuntos | Fotos de una avería o de un ticket |
| Mover tareas entre paneles | Reorganizar paneles o pasar una tarea al que le corresponde |

## Criterios de aceptación de la primera versión

- Desde un móvil se crea un panel, se añaden tareas con etiquetas y personas y se llevan de *Por hacer* a *Hecho* arrastrándolas.
- La misma operación funciona en tablet y ordenador, con ratón y con teclado.
- El detalle de una tarea muestra cuándo se creó y cada cambio de estado.
- Una tarea eliminada aparece en la papelera y, al restaurarla, vuelve a su sitio con su historial.
- Al reiniciar el contenedor no se pierde nada; al cortar la corriente a mitad de escritura, el fichero sigue siendo válido.
- Un cambio hecho en un móvil se ve en otro al volver a abrir la aplicación.
