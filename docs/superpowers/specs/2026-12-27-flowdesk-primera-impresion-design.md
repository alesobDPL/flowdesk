# FlowDesk: primera impresión (entrega 2 de v1.1.0)

- **Fecha:** 2026-12-27
- **Estado:** **Aprobado el 2026-12-27 por delegación del propietario; ratificado por él el 2026-12-27**, tras revisión independiente. El alcance general lo aprobó él el 2026-12-25 en la [hoja de ruta](../../hoja-de-ruta.md).
- **Parte de:** [diseño del MVP](2026-11-22-flowdesk-mvp-design.md) y [rediseño visual](2026-11-23-flowdesk-visual-redesign-design.md), que siguen vigentes salvo lo indicado en la sección 10.
- **Base:** `feat/cimientos`.

## 1. Intención

FlowDesk es una pieza de portafolio. Quien la abre, a menudo desde un enlace en el móvil, decide en pocos segundos si es un producto cuidado. Hoy el enlace compartido no tiene imagen, la pestaña no tiene icono, los listados se cortan en el móvil y nada indica qué hacer después de entrar. Esta entrega debe conseguir que una persona sin contexto complete el recorrido en un móvil sin ayuda.

## 2. Objetivos y no objetivos

**Objetivos**

- Completar los 9 pasos del recorrido a 375 px sin scroll horizontal, ni de página ni dentro de los listados.
- Mostrar siempre el siguiente paso del recorrido, con un botón que lleve a él.
- Ver en qué etapa está una solicitud y de quién depende.
- Ver la fecha requerida donde se decide qué atender primero.
- Dar una imagen propia al enlace compartido, a la pestaña y a la página 404.

**No objetivos**

- Acciones, estados o eventos nuevos: son de F3.
- Migraciones, códigos de error nuevos o cambios de permisos.
- Ordenar o filtrar por fecha requerida.
- Modo oscuro, `robots.txt`, mapa del sitio y títulos de pestaña distintos por pantalla.

**Antiobjetivos.** La entrega fracasa si la guía tapa o estorba la aplicación, si se pierde semántica o foco para ganar aspecto, o si se debilita una prueba para que pase.

## 3. Restricciones

- **Sin dependencias nuevas** ni cambios en ningún `package.json`.
- Tokens de `globals.css` y componentes de `components/ui/*` existentes. Sin colores en bruto; los estados conservan sus tintes actuales.
- WCAG 2.2 AA y `prefers-reduced-motion`. Textos nuevos en `es.json` y `en.json`, con las mismas claves.
- La CSP no cambia: todo se sirve desde el propio origen.
- Los nombres accesibles que usan las pruebas e2e se conservan. En particular, dentro de `main` del detalle, el texto exacto de cada estado aparece **una sola vez**.

## 4. Evidencia de partida

La hoja de ruta nace de una auditoría del 2026-12-25 cuyo informe **no está en el repositorio ni en la documentación privada**; solo queda su resumen. Esta lista se rehízo con el código, las capturas de `docs/assets` y las páginas públicas de la demo. No se creó ningún espacio de demo: las pantallas internas a 375 px se dedujeron del código y no se vieron en un navegador.

| Id | Problema | Evidencia |
| --- | --- | --- |
| V1 | Los listados exigen scroll lateral en móvil y en tablet | `request-table.tsx`: `min-w-[54rem]` (864 px). A 375 px hay 327 px útiles; a 1024 px, unos 712 |
| V2 | El recorrido guiado es una lista pasiva y cerrada; en móvil está dentro del menú | `tour-panel.tsx`, `app-shell.tsx` |
| V3 | El detalle muestra el estado, pero no el camino ni quién sigue | `requests/[id]/page.tsx` |
| V4 | La fecha requerida se pide y solo aparece en el detalle; ningún ejemplo la tiene | `RequestSummary` no la incluye; `seed-data.ts` tampoco |
| V5 | La 404 es la de Next.js: en inglés, sin marca y sin salida | Vista en `/es/no-existe` a 375 px |
| V6 | No hay favicon ni Open Graph | `/favicon.ico` da 404; 0 etiquetas `og:` e iconos en `/en` |
| V7 | Una solicitud completada dice «Técnico asignado: Sin asignar» y su historial dice que se asignó | `request-detail-en.png`. La base solo admite técnico en `in_progress`, así que el dato es correcto y la presentación engaña |
| V8 | El detalle muestra «Fecha requerida (opcional)» y varios «No especificado» de pasos que aún no ocurren | `requests/[id]/page.tsx` reutiliza las etiquetas del formulario |
| V9 | El icono del campo de fecha queda en mitad del campo | `new-request-en.png` y `mobile-new-request-en.png`. Causa probable: `display: flex` en `ui/input.tsx` |
| V10 | Desde el detalle y el formulario no hay enlace de vuelta; en móvil hay que abrir el menú | Mismas pantallas |
| V11 | Con otro rol, el formulario muestra un texto suelto con un enlace llamado «Navegación» | `requests/new/page.tsx` |
| V12 | La cabecera móvil no cabe por debajo de unos 366 px | Suma de anchos en `app-shell.tsx`; por confirmar en navegador |
| V13 | «Empleada» en la portada y «Empleado» en la aplicación | `es.json` |

## 5. Enfoques considerados

**Listados.** (A) Una sola tabla que se presenta como tarjetas mediante CSS. (B) Dos componentes, tabla y tarjetas, y ocultar uno. (C) Reducir columnas en móvil. **Elegido A:** un solo contenido, sin nombres accesibles duplicados. B duplica cada enlace en el DOM y rompe las pruebas unitarias, que no aplican CSS. C sigue sin caber y esconde datos.

**Recorrido.** (A) Barra con el siguiente paso, calculado en el servidor a partir de la solicitud. (B) Superposición con globos que señalan cada control. (C) Abrir por defecto la lista actual. **Elegido A.** B exige una librería o mucho código de posicionamiento y foco, y se rompe en móvil. C ocupa la pantalla y sigue sin decir qué toca.

**Imagen para compartir.** (A) PNG generado una vez y versionado. (B) `ImageResponse` de Next.js. **Elegido A.** B añade una ruta que puede ejecutarse en el servidor, con memoria limitada a 384 MB, y necesita la fuente como archivo.

## 6. Decisiones

### D1. Listados: tarjetas cuando la tabla no cabe (V1)

- `RequestTable` conserva un solo `<table>`. Con una **consulta de contenedor** (incluida en Tailwind 4), por debajo de `58rem` de ancho útil cada fila se presenta como tarjeta; desde ahí, como tabla.
- Medir el contenedor y no la ventana evita la tabla cortada de 768 a 1279 px, donde la barra lateral quita 248 px. A 1280 px caben 968, o unos 953 con barra de scroll: la tabla no puede medir más de `58rem` (928 px).
- Los elementos llevan `role` explícito (`table`, `rowgroup`, `row`, `columnheader`, `rowheader`, `cell`), porque cambiar `display` puede borrar su semántica en algunos navegadores. En tarjetas, el encabezado se oculta visualmente, no con `display: none`.
- Condiciones de implementación:

- `table-fixed` se mantiene como clase base de la tabla: las pruebas unitarias la exigen.
- La región del listado pierde `overflow-x-auto` y `tabIndex={0}`: ya no hay scroll, y recortarían el foco de la tarjeta.
- Las etiquetas visibles de la tarjeta («Acceso», «Requerida») llevan `aria-hidden`, para no repetir el encabezado.
- La celda del software conserva `title`.

- Las tarjetas van en una columna; en dos desde `36rem` de contenedor.
- En la tarjeta, el nombre del software se muestra completo y parte línea. El enlace del código cubre toda la tarjeta y su foco se dibuja alrededor de ella. En la tabla no cambia: nombre truncado con `title`.

```
375 px                                    Tabla (contenedor ≥ 58rem)
┌──────────────────────────────────┐      CÓDIGO  SOFTWARE  ACCESO  ESTADO  REQUERIDA  CREACIÓN
│ FD-0004     ● Aprobada · en cola │      FD-0004 Tableau   Lectura ● …     27 dic     23 dic
│ Tableau                          │                                       Vence hoy
│ Acceso      Lectura              │
│ Requerida   27 dic 2026 Vence hoy│
│ Creación    23 dic 2026          │
└──────────────────────────────────┘
```

Si código y estado no caben en una línea, el estado baja completo a la siguiente; su texto no se parte. Los estados de carga, error, vacío, vacío con filtros y «Cargar más» no cambian.

### D2. Fecha requerida visible (V4)

- `RequestSummary` incorpora `neededBy: string | null`. La columna ya existe: es un campo más en la respuesta, sin migración.
- Aparece en todos los listados. Sin fecha se muestra «—», con «No especificada» para lectores de pantalla.
- Un aviso acompaña a la fecha **solo si la solicitud sigue abierta**, es decir, si su estado no está en `TERMINAL_STATUSES`:
  - fecha anterior a hoy: «Fuera de plazo» / «Overdue», en `rose-800`;
  - fecha de hoy: «Vence hoy» / «Due today», en `amber-800`.
- «Hoy» es el de `APP_TIME_ZONE`, con `todayIn`. La regla vive en una función pura de `apps/web/src/lib`.
- El detalle muestra la misma fecha con el mismo aviso.
- El orden sigue siendo por creación: la paginación por cursor depende de él.

### D3. Ejemplos con fecha (V4)

Los ejemplos nuevos llevan fecha relativa al día de creación del espacio, en `America/Santiago` (se restan días de calendario a `todayIn`, no múltiplos de 24 h): FD-0001, 7 días antes; FD-0002, sin fecha; FD-0003, 1 día antes («Fuera de plazo»); FD-0004, ese mismo día («Vence hoy»); FD-0005, 5 días después. Los cinco casos se ven sin crear nada. Los espacios ya abiertos no cambian y caducan solos.

### D4. Etapas de la solicitud (V3)

Bajo la cabecera del detalle, una tarjeta con una lista ordenada, «Etapas de la solicitud», y una frase que dice qué sigue y de quién depende.

```
  ✓──────────●──────────○──────────○
Solicitud  Decisión  Ejecución   Acceso
Siguiente: Diego Rojas decide si aprueba la solicitud.
```

| Estado | Solicitud | Decisión | Ejecución | Acceso | Frase |
| --- | --- | --- | --- | --- | --- |
| `pending_approval` | hecha | **actual** | pendiente | pendiente | Siguiente: {aprobador} decide si aprueba la solicitud. |
| `approved` | hecha | hecha | **actual** | pendiente | Siguiente: un técnico de TI toma la solicitud de la cola. |
| `in_progress` | hecha | hecha | **actual** | pendiente | Siguiente: {técnico} registra que concedió el acceso. |
| `completed` | hecha | hecha | hecha | hecha | {técnico} registró el acceso. No quedan pasos. |
| `rejected` | hecha | **detenida** | no se realizará | no se realizará | {aprobador} rechazó la solicitud. El motivo está en el historial. |

- En inglés: Request, Decision, Fulfillment, Access.
- Si la solicitud no trae el técnico (`assignee` o `completedBy` nulos), la frase dice «un técnico de TI» / «an IT technician».
- La situación de cada etapa se distingue por icono (marca, punto, círculo vacío, aspa) y por texto para lectores de pantalla, no solo por color. La actual lleva `aria-current="step"`.
- Cuatro columnas iguales a cualquier ancho, con etiquetas de 12 px. Sin animación.
- La correspondencia es una función pura con un `Record` exhaustivo por `RequestStatus`.
- Los listados siguen mostrando solo la insignia: repetir las etapas en cada fila añade ruido.

**Para F3:** al añadir un estado, TypeScript obliga a asignarle etapa. «Detenida» puede aplicarse a cualquiera, así que cancelar en ejecución cabe; pedir información cabe como «Decisión» actual con otra frase.

### D5. Recorrido guiado activo (V2)

Una barra bajo la cabecera, visible en todas las pantallas de `/app`, muestra **un solo paso**: número, instrucción y un botón que lleva a él.

```
┌──────────────────────────────────┐   ┌──────────────────────────────────┐
│ Recorrido · Paso 4 de 9        ⌃ │   │ Recorrido · Paso 4 de 9        ⌄ │
│ FD-0006 espera una decisión.     │   └──────────────────────────────────┘
│ Cambia al aprobador.             │                 plegada
│ [Cambiar a Diego Rojas]          │
└──────────────────────────────────┘
```

El paso se calcula con la solicitud seguida (D6), la identidad activa y la pantalla:

| Solicitud seguida | Identidad | Paso | Botón |
| --- | --- | --- | --- |
| Ninguna, o `rejected` | no empleado | 1 | Cambiar a {empleado} |
| Ninguna, o `rejected` | empleado | 2 | Ir al formulario |
| `pending_approval` | no aprobador | 4 | Cambiar a {aprobador} |
| `pending_approval` | aprobador | 5 | Ir a {código} |
| `approved` o `in_progress` | no técnico | 6 | Cambiar a {técnico} |
| `approved` | técnico | 7 | Ir a {código} |
| `in_progress` | técnico | 8 | Ir a {código} |
| `completed` | no empleado | 9 | Cambiar a {empleado} |
| `completed` | empleado | 9 | Ir a {código} |

- **En el destino no hay botón.** Cada paso usa una sola frase que sirve en los dos sitios («Abre FD-0006 y pulsa Aprobar»). La barra nunca ejecuta una acción de negocio.
- **Paso 3** (consultar el estado inicial): ocurre al llegar al detalle recién creado. La instrucción del paso 4 lo recoge y no se detiene en él.
- **Tras un rechazo:** «{código} se rechazó. Crea otra solicitud para continuar.»
- **Final:** el empleado abre el detalle completado y la barra dice «Recorrido completado». Se deduce de la pantalla; no se guarda.
- **Cambiar de identidad** reutiliza la lógica del selector «Viendo como», extraída a un hook común: mismo destino, mismo bloqueo mientras hay un cambio en curso y mismo error visible. Los dos controles leen el bloqueo con `useIsMutating({ mutationKey: ['switch-identity'] })`: dos usos del hook no comparten `isPending`.
- **Plegar:** botón con `aria-expanded`. La preferencia vive en el estado del layout: sobrevive a la navegación, no a una recarga.
- **Accesibilidad:** `section` con nombre propio, fuera de `main`, y un único `aria-live="polite"` en la instrucción. No mueve el foco ni queda fija al desplazarse.
- **Carga y error:** mientras carga reserva su altura con «Cargando…». Si falla, la barra no aparece; el panel actual ya ofrece reintentar.
- Los nombres de los botones no repiten los existentes («Nueva solicitud», «Abrir solicitud FD-0006», «Aprobar»), para no crear nombres ambiguos.

El panel «Recorrido guiado» se conserva sin cambios, cerrado, como índice de los 9 pasos con sus cuatro casillas. Su tipo de casillas se limita a los booleanos de la respuesta, que ahora trae además `request` (D6).

### D6. Dato que necesita la guía

Los cuatro booleanos de `GET /demo/tour` no bastan. Tras un rechazo, `decided` es verdadero y la guía mandaría a TI a buscar una solicitud que no está en la cola. Tampoco dicen qué solicitud abrir.

- La respuesta incorpora `request: { id, code, status } | null`: la solicitud creada por el visitante (`is_sample = false`) **más avanzada**, en el orden `completed`, `in_progress`, `approved`, `pending_approval`, `rejected`. A igualdad, la más reciente.
- La más avanzada, y no la última, evita que crear una segunda solicitud reinicie el recorrido.
- Se filtra por espacio, como hoy. El detalle sigue comprobando permisos; la guía solo enlaza cuando la identidad activa puede verlo.
- Vive en `demo/tour`, fuera de `core`, en una función aparte de `getTourProgress`.

### D7. Página 404 (V5)

- `[locale]/not-found.tsx`, más una ruta comodín `[locale]/[...rest]` que llama a `notFound()`. Cubre `/es/no-existe` y `/es/app/no-existe` con el idioma de la URL y estado HTTP 404. Una ruta sin idioma, como `/foo`, ya redirige a `/en/foo`.
- La comodín es dinámica (`force-dynamic`): si no, cada URL inventada podría guardarse en la caché en disco.
- Usa la cabecera pública, la trama y la tarjeta de «Demo caducada»: «No encontramos esta página», una frase y el botón «Ir al inicio». La portada ya ofrece «Continuar demo» si hay sesión. Cambiar de idioma lleva a la portada en ese idioma.
- El título de la pestaña está traducido.
- Es un componente de servidor: Next.js lo envía con todas las rutas del segmento.
- Una solicitud inexistente o ajena mantiene su trato actual: aviso y vuelta al listado.

Se descarta `global-not-found` por ser experimental. Las rutas con punto y sin idioma, como `/x.png`, conservan la respuesta por defecto: son peticiones de archivos.

**Nota de implementación (2026-12-27):** Next.js ignora `generateMetadata` en `[locale]/not-found.tsx` (solo lo lee en el `not-found` raíz), así que el título de la 404 se declara en `[locale]/[...rest]/page.tsx`. Sin JavaScript, el HTML sin procesar conserva el título del layout.

### D8. Iconos y Open Graph (V6)

- **Iconos** en `src/app`: `icon.svg`, `favicon.ico` (32 px) y `apple-icon.png` (180 px), con el símbolo actual de `BrandMark`. No es un logotipo nuevo.
- **Imagen:** un PNG de 1200 × 630 por idioma en `public/`, con el símbolo, el titular de la portada, las cuatro etapas y el dominio. Menos de 300 KB cada uno.
- **Etiquetas:** `og:title`, `og:description`, `og:type`, `og:site_name`, `og:locale`, `og:url`, `og:image` con dimensiones y texto alternativo, y `twitter:card=summary_large_image`. Título y descripción son los de `metadata.*`.
- `og:url` es siempre la portada del idioma: las pantallas internas necesitan una sesión y no se pueden compartir.
- **Dominio:** constante `https://flowdesk.alejandrosobarzo.cl` en un único módulo, usada en `metadataBase`. Ya es pública en el README. No se usa una variable: hay un solo despliegue y añadiría una vía sin probar. Se reconsidera si aparece otro.
- **Cómo se generan:** un caso de Playwright marcado `@screenshots` y `@desktop`, excluido de la suite normal, dibuja las piezas con la fuente y los tokens de la web. El `.ico` es un contenedor con el PNG dentro y lo escribe el mismo caso, sin librerías. El resultado se versiona.

### D9. Detalle coherente (V7, V8, V10)

- **Técnico:** si la solicitud está completada, «Técnico asignado» muestra a quien la completó. Solo el técnico asignado puede completarla, así que el dato es cierto. En una rechazada se ocultan «Técnico asignado» y «Completada por».
- **Etiquetas propias** sin «(opcional)» para fecha requerida y comentarios.
- «No especificado» queda solo para lo que el solicitante pudo indicar. Los datos de decisión y de finalización aparecen cuando existen.
- **Enlace de vuelta** encima del título, en el detalle y en el formulario: «Volver a {listado del rol}».

### D10. Otros defectos (V9, V11, V12, V13)

- **Campo de fecha:** el icono queda junto al borde derecho. Se conserva el control nativo.
- **Formulario sin permiso:** tarjeta con el mensaje y un botón «Ir a {listado del rol}».
- **Cabecera:** por debajo de 375 px el nombre «FlowDesk» se oculta a la vista y sigue disponible para lectores de pantalla. Sin desbordamiento a 320 px.
- **Portada:** «Empleada» pasa a «Empleado», como en el selector.

### D11. Pruebas en los dos idiomas y a 375 px

La suite de accesibilidad solo cubre español en escritorio, y el proyecto móvil usa un Pixel 7, de 412 px. Se amplían según la sección 8.

### D12. Capturas y GIF

Se regeneran las siete capturas y el GIF, y se añade `mobile-requester-list-en.png` a los dos README. El GIF muestra la barra guiada y el uso de sus botones (`demo-video.spec.ts`). `docs/README.md` pasa a decir ocho PNG. `ffmpeg` se usa como herramienta local, igual que antes.

## 7. Pantallas y estados

Viewports: **375 × 812 (obligatorio)**, 320 × 700, 768 × 1024 y 1280 × 800.

| Pantalla | Estados | Orden a 375 px |
| --- | --- | --- |
| Portada | sin sesión, con sesión, error al crear | sin cambios |
| Listados (3 roles) | carga, error, vacío, vacío con filtros, con datos, más páginas; fecha vacía, normal, hoy y vencida | cabecera, identidad, guía, título, filtros o pestañas, tarjetas |
| Formulario | inicial, con errores, enviando, sin permiso | guía, volver, título, formulario |
| Detalle | los 5 estados, con y sin acciones | guía, volver, título e insignia, etapas, acciones, información, personas, historial |
| Barra guiada | carga, cada fila de D5, en destino, tras rechazo, completada, plegada, cambio en curso, error al cambiar | una columna; botón de 40 px de alto |
| 404 | con y sin sesión, en los dos idiomas | tarjeta centrada |

En escritorio, la barra guiada ocupa la columna de contenido, entre la cabecera y `main`, con la instrucción y el botón en la misma línea.

## 8. Verificación

Cada prueba nueva se escribe primero y se ve fallar.

| Punto | Nivel | Qué se comprueba |
| --- | --- | --- |
| D1 | e2e | A 320, 375, 768 y 1280 px, ni la página ni el contenedor del listado tienen scroll horizontal, con un nombre de 100 caracteres. A 375 el nombre se ve completo. La tabla conserva 6 filas y sus celdas por rol y nombre |
| D1 | e2e | A 375, pulsar el borde de la tarjeta abre el detalle. A 1280 se ve el encabezado de la tabla |
| D2 | Unidad | Ayer, hoy, mañana, sin fecha y estados finales; 23:30 en Santiago, cuando en UTC ya es otro día |
| D2, D3 | Integración | El listado devuelve `neededBy`; los ejemplos llevan las fechas de D3 |
| D4 | Unidad | Los 5 estados en los dos idiomas: etapa actual, frase y texto accesible. El texto del estado sigue apareciendo una vez en `main` |
| D5 | Unidad | Cada fila de la tabla, en destino, rechazo, final y plegado |
| D5 | e2e | **A 375 × 812, en español e inglés, el recorrido completo usando los botones de la guía**, sin scroll horizontal en ningún paso y con «Recorrido completado» al final |
| D5 | e2e | Tras rechazar, con el aprobador activo, la guía vuelve al paso 1; al cambiar al empleado, al paso 2 |
| D6 | Integración | Sin solicitudes, `null`; los ejemplos no cuentan; gana la más avanzada; a igualdad, la más reciente; aislamiento entre espacios |
| D7 | e2e | `/es/no-existe`, `/en/nope` y `/es/app/no-existe`: estado 404, idioma, título, y el botón lleva a la portada |
| D8 | e2e | Etiquetas en `/es` y `/en`, con `og:image` absoluta. La misma ruta en local da 200, `image/png` y 1200 × 630. Los tres iconos responden 200 y están enlazados |
| D9, D10 | Unidad | Técnico en completada y rechazada, etiquetas, enlace de vuelta por rol y formulario sin permiso |
| D9, D10 | Visual | Icono del campo de fecha y cabecera a 320 px, con capturas |
| Accesibilidad | e2e | axe sin infracciones graves ni críticas en **español e inglés, a 1280 y a 375 px**: portada, listado, formulario, detalle, bandeja, cola, 404 y demo caducada |
| Teclado | Manual | Foco visible y orden lógico en guía, tarjetas y 404 a 375 y 1280 px |

**Pruebas existentes que cambian**, sin perder comprobaciones:

| Prueba | Cambio |
| --- | --- |
| `apps/web/test/request-list.test.tsx` | 6 columnas en vez de 5; el dato de prueba añade `neededBy` |
| `apps/api/test/integration/routes-requests.test.ts` y `routes-isolation.test.ts` | La respuesta exacta de `/demo/tour` incluye `request` |
| `apps/api/test/unit/http-routes.test.ts` | Igual, con la función nueva simulada |
| `apps/web/test/request-detail.test.tsx` | El enlace de vuelta (D9) exige `Link` en el mock de navegación y una sesión válida en `/session`; los datos `in_progress` y `completed` llevan técnico, porque la frase de D4 lo nombra |
| `apps/web/test/app-shell.test.tsx` | La respuesta simulada de `/demo/tour` incluye `request` |
| `apps/web/test/tour-panel.test.tsx` | La respuesta simulada incluye `request`. Si el panel lee la sesión o la ruta para marcar el paso actual, también hay que simularlas |
| `apps/web/test/welcome.test.tsx` | «Empleado» en lugar de «Empleada» |
| `apps/web/e2e/a11y.spec.ts` | Recorre idiomas y anchos |
| `apps/web/e2e/screenshots.spec.ts` | Una captura más |

Cualquier otra prueba existente que falle es un defecto del cambio, o un error de este diseño que hay que consultar.

## 9. Criterios de aceptación

1. Todas las comprobaciones de la sección 8 pasan.
2. `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e` pasan.
3. `git diff` no muestra migraciones, códigos de error nuevos ni cambios en `package.json` o `pnpm-lock.yaml`.
4. Las capturas y el GIF están actualizados en los dos README.
5. Tras el despliegue de `v1.1.0`, la vista previa del enlace se comprueba en LinkedIn. Antes no es posible: necesita la URL pública.

## 10. Qué cambia de diseños anteriores

- **MVP, 5.1:** la guía sigue sin imponer un orden ni guardar progreso, pero ya sugiere el siguiente paso.
- **Rediseño, 6.2:** la tabla con scroll interno en pantallas estrechas pasa a tarjetas.
- **Rediseño, 6.8:** el panel del recorrido sigue cerrado por defecto; la guía activa es la barra.

## 11. Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La barra resta altura en móvil, donde cabecera e identidad ya ocupan unos 135 px | Una instrucción corta, plegable y no fija. Se revisa en las capturas a 375 px |
| Presentar la tabla como tarjetas pierde semántica en algún navegador | Roles explícitos y pruebas por rol en Chromium. Safari y VoiceOver no se prueban aquí y se declara |
| El enlace que cubre la tarjeta impide seleccionar su texto | Se acepta: el detalle permite copiarlo |
| Next.js no enlaza los iconos de `src/app`, porque el diseño raíz está en `[locale]` | La prueba de D8 lo detecta; la alternativa es declararlos en `metadata.icons` |
| La comodín captura una ruta válida | Next.js da prioridad a las rutas concretas; la suite e2e las recorre |
| Un espacio abierto pasa de medianoche y «Vence hoy» cambia a «Fuera de plazo» | Es el comportamiento correcto |
| La web y la API se despliegan en versiones distintas | Se despliegan juntas con la misma etiqueta, también en la vuelta atrás |

## 12. A criterio de quien implementa

Nombres internos, clases, anchos exactos de columna dentro de `58rem`, iconos de lucide para las etapas y redacción final de los textos en el tono actual. Se consulta antes cualquier cambio de contrato, de alcance o de D1 a D12.
