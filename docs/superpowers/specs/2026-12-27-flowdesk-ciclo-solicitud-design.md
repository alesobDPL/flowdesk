# FlowDesk: ciclo de la solicitud (entrega 3 de v1.1.0)

- **Fecha:** 2026-12-27
- **Estado:** **Aprobado el 2026-12-27 por delegación del propietario; ratificado por él el 2026-12-27.** El propietario aprobó el alcance general el 2026-12-25 en la [hoja de ruta](../../hoja-de-ruta.md): cancelar, pedir información y reenviar. Las decisiones delegadas están en la sección 13; pasaron una revisión independiente.
- **Parte de:** [MVP](2026-11-22-flowdesk-mvp-design.md), [Cimientos](2026-12-25-flowdesk-cimientos-design.md) y [Primera impresión](2026-12-27-flowdesk-primera-impresion-design.md) (F2), vigentes salvo lo indicado en la sección 11.
- **Base:** `feat/primera-impresion` terminada. F3 modifica las etapas, la guía y los listados de F2, que hoy están en implementación.

## 1. Intención

Hoy una solicitud solo avanza o se rechaza. Si al aprobador le falta un dato, tiene que rechazar; si el empleado ya no necesita el acceso, no puede retirarla. F3 cubre esos dos casos reales sin convertir FlowDesk en un motor de flujos, y muestra que el modelo admite una vuelta atrás con permisos, historial y concurrencia correctos.

## 2. Objetivos y no objetivos

**Objetivos**

- El empleado cancela una solicitud suya mientras ningún técnico la tenga.
- El aprobador pide información sin rechazar; el empleado responde y la reenvía a la misma persona.
- Pregunta, respuesta y cancelación quedan en el historial.
- El recorrido de 9 pasos no cambia, y la guía sabe volver a él si el visitante se desvía.

**No objetivos**

- Editar una solicitud enviada o reabrir una rechazada, cancelada o completada.
- Que TI cancele o pida información: ya puede liberar con motivo.
- Notificaciones, plazos de respuesta, adjuntos, conversación libre o límite de rondas.
- Ordenar listados o añadir filtros nuevos.

**Antiobjetivos.** La entrega fracasa si se pierde o reescribe algo del historial, si una carrera deja dos transiciones aplicadas, o si el recorrido principal se complica.

## 3. Restricciones

- Sin dependencias nuevas ni cambios en `package.json` o `pnpm-lock.yaml`. Sin códigos de error nuevos.
- Se mantienen las reglas de F2: tokens y componentes existentes, WCAG 2.2 AA, las mismas claves en `es.json` y `en.json`, sin scroll horizontal, y el texto exacto de cada estado **una sola vez** dentro de `main` del detalle.
- `core` sigue sin conocer la demo. Todo filtra por `scopeId`.

## 4. Enfoques considerados

**Respuesta del empleado.** (A) Responder con un mensaje; los datos enviados no cambian. (B) Reabrir el formulario y editar los campos. **Elegido A.** Con B habría que guardar en el historial los valores anteriores y enviar la versión con cada decisión, para que nadie apruebe datos que cambiaron mientras los leía. Con A, lo que se aprueba es siempre lo que se envió, más una respuesta visible. Si un dato es incorrecto, se cancela y se crea otra.

**Dónde guardar pregunta y respuesta.** (A) En el `note` de sus eventos. (B) En columnas de `requests`. **Elegido A:** los eventos ya viajan en el detalle, admiten varias rondas y no obligan a mantener dos copias.

**Estados.** (A) Dos estados nuevos. (B) Un indicador sobre `pending_approval`. **Elegido A:** permisos, listados, etapas y guía ya dependen de `status`; con B, cada consulta tendría que recordar el indicador.

## 5. Máquina de estados y permisos

```
                    pedir información
               ┌──────────────────────────┐
               ▼                          │
          needs_info ── reenviar ──▶ pending_approval ── aprobar ──▶ approved ⇄ in_progress ──▶ completed
               │                       │        │                      │    (tomar / liberar)
               │ cancelar     cancelar │        └─ rechazar ─▶ rejected│ cancelar
               └───────────────────────┴──────────▶ cancelled ◀────────┘
```

| Acción | Desde → hasta | Quién | Dato | Evento |
| --- | --- | --- | --- | --- |
| `request_info` | `pending_approval` → `needs_info` | Aprobador asignado, distinto del solicitante | `message`, 10–500 | `info_requested` |
| `resubmit` | `needs_info` → `pending_approval` | Solicitante | `message`, 10–500 | `resubmitted` |
| `cancel` | `pending_approval`, `needs_info` o `approved` → `cancelled` | Solicitante | `reason` opcional, ≤ 500 | `cancelled` |

- **`cancelled` es final** y se añade a `TERMINAL_STATUSES`; así desaparece el aviso de plazo. `needs_info` sigue abierta y lo conserva.
- **No se cancela en `in_progress`:** el técnico puede haber concedido ya el acceso fuera de FlowDesk, y cancelar dejaría un acceso sin registrar. Si el técnico la libera, vuelve a poder cancelarse.
- **En `needs_info` el aprobador no decide.** Espera la respuesta. Se puede pedir información otra vez tras el reenvío.
- **Visibilidad:** `canView` no cambia. Solicitante y aprobador ven los dos estados nuevos; TI no ve ninguno, tampoco una cancelada que estuvo en su cola.
- **Datos conservados:** cancelar una aprobada mantiene `decidedAt` y `decisionComment`. Pedir información y reenviar no los tocan. No se vuelve a validar `neededBy` al reenviar: puede haber vencido y el aviso ya lo indica.
- La cancelación no devuelve cuota de creación; si lo hiciera, crear y cancelar en bucle la anularía.

`allowedActions` sigue el orden de `REQUEST_ACTIONS`, que pasa a ser: `approve`, `request_info`, `reject`, `assign`, `release`, `complete`, `resubmit`, `cancel`.

## 6. Contrato de API

| Método y ruta | Cuerpo | Respuesta |
| --- | --- | --- |
| `POST /requests/:id/request_info` | `{ "message": string }` | `200` con `RequestDetail` |
| `POST /requests/:id/resubmit` | `{ "message": string }` | igual |
| `POST /requests/:id/cancel` | `{ "reason"?: string \| null }` | igual |

- El segmento es el nombre de la acción, como en las rutas actuales, y el cliente web no necesita una tabla de equivalencias.
- Validación con esquemas de `packages/shared` y los helpers de texto existentes (recorte, longitud por carácter, carácter nulo). `requestInfoSchema` y `resubmitSchema` son el mismo esquema con dos nombres.
- Errores ya existentes: `400 VALIDATION_ERROR`; `404 NOT_FOUND` si no existe, es de otro espacio o el rol no puede verla; `403 FORBIDDEN` si la ve pero no le corresponde; `409 INVALID_TRANSITION` si el estado no lo permite o cambió.
- `RequestStatus`, `RequestAction` y `EventType` crecen. La forma de `RequestDetail` y `RequestSummary` no cambia.

**Listados.** Hoy `approvals_decided` es «todo lo que no está pendiente» e incluiría solicitudes sin decidir.

| Vista | Condición |
| --- | --- |
| `approvals_pending` | sin cambios: `pending_approval` |
| `approvals_waiting` (nueva, rol `approver`) | aprobador asignado y `needs_info` |
| `approvals_decided` | aprobador asignado y `decided_at` no nulo |
| `mine`, `queue`, `assigned`, `completed` | sin cambios |

Una solicitud cancelada antes de decidirse sale de las listas del aprobador, porque ya no le pide nada. Conserva el acceso por enlace. `approve` y `reject` siempre han guardado `decided_at`, así que la condición nueva sirve para las filas existentes.

## 7. Migración

Una migración versionada, `0001`, generada con drizzle-kit desde `schema.ts` y revisada a mano. Solo sustituye cuatro restricciones `CHECK` por otras más amplias:

- `requests_status_check`, `request_events_from_status_check` y `request_events_to_status_check`: añaden `needs_info` y `cancelled`;
- `request_events_type_check`: añade `info_requested`, `resubmitted` y `cancelled`.

**Orden:** `requests` se altera antes que `request_events`. Se reordena a mano si drizzle-kit genera lo contrario. La API bloquea primero `requests` en cada transición, y el orden inverso permitiría un interbloqueo con ella. La limpieza sí llega antes a `request_events`, por el orden de sus cascadas; si coincide y PostgreSQL cancela la migración, no queda nada a medias, porque Drizzle la aplica en una transacción: se repite el comando.

No hay columnas, índices ni cambios de datos. `requests_status_assignee_check` ya exige que los estados nuevos no tengan técnico.

**Compatibilidad con la base existente**

- **Hacia delante:** toda fila válida hoy lo sigue siendo. La versión anterior funciona con el esquema nuevo, así que migrar antes de cambiar las imágenes, como indica la guía, es seguro. El bloqueo de tabla es breve: hay como mucho 500 espacios activos de 35 solicitudes, más los que esperan limpieza.
- **Espacios abiertos durante el despliegue:** conservan sus datos y pueden usar las acciones nuevas. No reciben el historial de ejemplo de la sección 8 ni las fechas requeridas de F2, y caducan en 2 horas como máximo.
- **Pestañas abiertas con la web anterior:** fallan de verdad con lo nuevo hasta recargar. Una solicitud en un estado nuevo rompe el render del listado y del detalle, porque la insignia no tiene estilo para él. «Pedir información» y «Responder» aparecen con la clave sin traducir y dan `400`, porque se envía `note` en vez de `message`. Cancelar funciona, pero **pierde el motivo en silencio**: llega como `note` y la API lo ignora. Se acepta: solo afecta a quien tenga la demo abierta al desplegar, se corrige al recargar y los datos caducan en 2 horas.
- **Vuelta atrás:** el esquema no se revierte. La versión anterior no entiende los estados nuevos: falla al calcular las acciones del aprobador y al pintar la insignia. Como los datos son efímeros, se terminan los espacios activos y cada visitante ve «Demo caducada»; la limpieza los borra después. El orden importa: con la API nueva en marcha se crearían más espacios, y con la anterior ya arrancada fallarían los existentes.

1. Restaurar juntos la etiqueta y el `compose.yaml` anteriores, y descargar las imágenes.
2. Parar `api` y `web`.
3. Terminar los espacios activos. `psql` responde `UPDATE <n>`; si falla, no seguir.
4. Arrancar la versión anterior.

```sh
sudo bash -c 'cd /opt/flowdesk && docker compose pull api web'
sudo bash -c 'cd /opt/flowdesk && docker compose stop api web'
echo "UPDATE demo_spaces SET status = 'ended', ended_at = now() WHERE status = 'active';" |
  sudo bash -c 'cd /opt/flowdesk && docker compose exec -T postgres sh -c "psql -v ON_ERROR_STOP=1 -U \$POSTGRES_USER -d \$POSTGRES_DB"'
sudo bash -c 'cd /opt/flowdesk && docker compose up -d --no-build --wait'
```

Estos pasos se añaden a la guía de despliegue y se prueban antes en local. Ejecutarlos en el servidor necesita la autorización específica de siempre.

## 8. Datos de ejemplo

- Siguen siendo cinco, con los mismos códigos y estados. La primera solicitud del visitante sigue siendo FD-0006.
- **FD-0003 (Jira, en ejecución)** gana una ronda en su historial, entre la creación y la aprobación: a los 20 minutos Diego pregunta qué proyecto necesita y a los 40 Laura responde, en el idioma de entrada. Pasa de 3 a 5 eventos y su `version` lo refleja.
- No hay un ejemplo en `needs_info` ni en `cancelled`. Se llega a ellos con FD-0005 en un par de clics. Añadir filas desplazaría FD-0006 en pruebas, capturas y GIF sin aportar otra regla.

## 9. Interfaz

### 9.1 Textos

| Elemento | Español | Inglés |
| --- | --- | --- |
| Estado `needs_info` | Esperando información | Waiting for information |
| Estado `cancelled` | Cancelada | Cancelled |
| Acción `request_info` | Pedir información | Request information |
| Acción `resubmit` | Responder y reenviar | Reply and resubmit |
| Acción `cancel` | Cancelar solicitud | Cancel request |
| Evento `info_requested` | Se pidió información | Information requested |
| Evento `resubmitted` | Solicitud reenviada | Request resubmitted |
| Evento `cancelled` | Solicitud cancelada | Request cancelled |
| Pestaña del aprobador | En espera de respuesta | Awaiting reply |
| Lista vacía de esa pestaña | No hay solicitudes esperando respuesta. | No requests are awaiting a reply. |
| Tarjeta del detalle | Consulta del aprobador | Approver's question |

Insignias: `needs_info` con tinte `cyan` y `cancelled` con `slate`, con el mismo patrón (punto 500, texto 800, fondo 50). El texto distingue siempre el estado.

### 9.2 Acciones y diálogos

- En la tarjeta «Acciones»: botón principal para `approve` y `resubmit`, secundario (`outline`) para `request_info` y destructivo para `reject`. El resto no cambia.
- **«Cancelar solicitud» va fuera de esa tarjeta**, siempre al pie de «Información de la solicitud», como botón discreto (`ghost`). «Acciones» está encima de los datos y es lo primero que vería el empleado al crear su solicitud, justo cuando el recorrido le pide otra cosa. Si cancelar es lo único disponible, la tarjeta «Acciones» no aparece. Un error al cancelar se muestra junto a su botón.
- Las tres acciones usan `ReasonDialog`. Etiquetas: «¿Qué información necesitas?», «Tu respuesta» y «Motivo de la cancelación (opcional)». Las descripciones explican la consecuencia; la de cancelar dice que no se puede deshacer.
- En el diálogo de cancelar, el botón que cierra dice **«Conservar solicitud»** / «Keep request». El habitual «Cancelar» sería ambiguo junto a «Cancelar solicitud». El de confirmar es destructivo.
- **Cuerpo por acción:** hoy lo que no es `reject`, `release` ni `approve` se envía como `{ note }`. Con ese caso por defecto, las acciones nuevas darían `400` o perderían el motivo. Se sustituye por un `Record` exhaustivo por `RequestAction`: `message` para `request_info` y `resubmit`; `reason` para `reject`, `release` y `cancel`; `comment` para `approve`; `note` para `complete`; `{}` para `assign`. El esquema y la obligatoriedad del diálogo se eligen igual, sin caso por defecto.
- El diálogo de respuesta muestra la pregunta encima del campo, para no escribir de memoria.
- **Foco:** al terminar una acción, vuelve al botón que la abrió si sigue en pantalla; si ya no está, va al título del detalle. Hoy solo va al título cuando no queda ninguna acción, y tras reenviar sigue disponible «Cancelar solicitud».
- **Conflicto:** `409` mantiene el aviso actual y recarga el detalle. `404`, por ejemplo cuando TI intenta tomar una solicitud recién cancelada, ya devuelve al listado con un aviso.

### 9.3 Detalle

Con estado `needs_info` o `pending_approval`, y si hubo alguna pregunta, aparece la tarjeta «Consulta del aprobador» entre las etapas y las acciones. Contiene la última pregunta y, si es posterior, su respuesta, con autor y fecha. Después solo quedan en el historial.

```
375 px, empleado
┌──────────────────────────────────┐
│ FD-0005 · Notion                 │
│ ● Esperando información          │
├──────────────────────────────────┤
│ ✓────────●────────○────────○     │
│ Siguiente: Laura Méndez responde │
│ a la consulta de Diego Rojas.    │
├──────────────────────────────────┤
│ Consulta del aprobador           │
│ Diego Rojas · 27 dic 2026, 10:42 │
│ ¿Para qué equipo es el acceso?   │
├──────────────────────────────────┤
│ Acciones                         │
│ [Responder y reenviar]           │
├──────────────────────────────────┤
│ Información de la solicitud      │
│ …                                │
│ Cancelar solicitud               │
└──────────────────────────────────┘
```

Preguntas y respuestas se muestran como texto, con saltos de línea y sin HTML. En una cancelada se ocultan «Técnico asignado» y «Completada por», como en una rechazada. El motivo está en el historial.

### 9.4 Etapas (D4 de F2)

| Estado | Solicitud | Decisión | Ejecución | Acceso | Frase |
| --- | --- | --- | --- | --- | --- |
| `needs_info` | hecha | **actual** | pendiente | pendiente | Siguiente: {solicitante} responde a la consulta de {aprobador}. |
| `cancelled` sin `decidedAt` | hecha | **detenida** | no se realizará | no se realizará | {solicitante} canceló la solicitud. No quedan pasos. |
| `cancelled` con `decidedAt` | hecha | hecha | **detenida** | no se realizará | igual |

`cancelled` necesita `decidedAt` además del estado. Las etapas pasan a obtenerse de una función pura que recibe ambos datos y conserva un `Record` exhaustivo por estado para el resto.

### 9.5 Recorrido y guía (D5 y D6 de F2)

`guideStep` trata hoy cualquier estado que no conoce como trabajo de TI y mandaría al técnico, sin error de compilación. Pasa a ser exhaustiva por `RequestStatus`.

Los 9 pasos, el panel y sus casillas no cambian: pedir información es un desvío y no marca «decidir». La guía añade:

| Solicitud seguida | Identidad | Paso | Mensaje | Botón |
| --- | --- | --- | --- | --- |
| `needs_info` | no empleado | 5 | {código} necesita una respuesta. Cambia al empleado. | Cambiar a {empleado} |
| `needs_info` | empleado | 5 | Abre {código} y pulsa Responder y reenviar. | Ir a {código}; ninguno en el destino |
| `cancelled` | no empleado / empleado | 1 / 2 | {código} se canceló. Crea otra solicitud para continuar. | Como en `rejected` |

- Tras reenviar, la solicitud vuelve a `pending_approval` y la guía sigue en el paso 4.
- Orden de `request` en `/demo/tour`: `completed`, `in_progress`, `approved`, `pending_approval`, `needs_info` y, en el último puesto y empatadas, `rejected` y `cancelled`. A igualdad, la más reciente. El `CASE` es SQL y TypeScript no lo comprueba: lo cubre una prueba que recorre `REQUEST_STATUSES`. Antes hay que ampliar `visitorRequest()`, en `tour-request.test.ts`: hoy aprueba y asigna ante cualquier estado que no conoce, y devolvería una solicitud `in_progress` etiquetada como `needs_info` o `cancelled`.

### 9.6 Pantallas, estados y viewports

Viewports: **375 × 812 (obligatorio)**, 320 × 700, 768 × 1024 y 1280 × 800.

| Pantalla | Estados que hay que cubrir |
| --- | --- |
| Detalle, empleado | `pending_approval` y `approved` sin tarjeta «Acciones» y con cancelar al pie de los datos; `needs_info` con ambas; `in_progress` sin acciones; `cancelled` antes y después de aprobar |
| Detalle, aprobador | `pending_approval` con tres acciones; `needs_info` sin acciones; reenviada, con pregunta y respuesta |
| Diálogos | inicial, inválido, enviando, error, conflicto; mensaje de 500 caracteres sin espacios |
| Bandeja | tres pestañas, que a 320 px pasan a otra línea; carga, error, vacía y con datos |
| Mis solicitudes | insignias y filtro con los siete estados |
| Guía | las filas de 9.5, desplegada y plegada |

## 10. Seguridad y concurrencia

- **Permisos en el servidor.** `allowedActions` solo decide qué botones se ven. `authorize` comprueba visibilidad, permiso y transición, en ese orden.
- **Cambio necesario en `updateRequest`.** Hoy añade siempre `requester_id <> actor`. Para `cancel` y `resubmit` debe exigir lo contrario, `requester_id = actor`; para `request_info`, además del solicitante distinto, `approver_id = actor`. La condición debe ser exhaustiva por acción: una acción nueva sin condición de actor no debe compilar.
- **Una sola transición gana.** Se mantiene el `UPDATE` condicionado por espacio, estado y versión, con el evento en la misma transacción.

| Carrera | Resultado |
| --- | --- |
| Cancelar y aprobar, cancelar y pedir información, o cancelar y reenviar | Si cancelar va primero, la otra da `409`. Si va segunda, da `409` si leyó antes del cambio y `200` si leyó después, porque el estado nuevo también admite cancelar. **`200` y `200` es correcto** y deja dos eventos en orden |
| Cancelar y tomar | Si gana el técnico, cancelar da `409`. Si gana el empleado, tomar da `409`, o `404` si lee después, porque TI ya no la ve |
| Aprobar y pedir información | Una da `200` y la otra `409` |
| Doble reenvío o doble cancelación | `200` y `409`, con un solo evento |

- **Pantalla antigua tras una ronda completa.** Si el aprobador tiene otra pestaña abierta desde antes de la pregunta, puede aprobar sin ver la respuesta. Los datos de la solicitud no han cambiado, así que no aprueba algo distinto de lo que lee. Se acepta y no se envía la versión desde el cliente.
- **Abuso.** Las rondas no tienen tope propio, igual que tomar y liberar. Las limitan las 120 peticiones por minuto, los 500 caracteres por mensaje y la caducidad del espacio.
- Los mensajes no se registran en los logs. Los diálogos de pregunta y respuesta añaden el aviso de no incluir contraseñas ni credenciales, que hoy solo muestran los de texto opcional.

## 11. Qué cambia de diseños anteriores

- **MVP, sección 2:** cancelar y pedir información dejan de estar aplazados. «No ejecutable» sigue aplazado.
- **MVP, 3.2, 4.1 y 4.2:** se amplían con la sección 5. `rejected` y `completed` siguen siendo finales.
- **MVP, sección 8:** `approvals_decided` se define por `decided_at` y se añade `approvals_waiting`.
- **F2, D4 a D6 y D9:** se amplían con 9.3 a 9.5.

## 12. Verificación y aceptación

Cada prueba nueva se escribe primero y se ve fallar.

| Nivel | Qué se comprueba |
| --- | --- |
| Unidad, dominio | Las 7 × 8 combinaciones de estado y acción; permisos de las tres acciones, también con varios roles; TI no ve los estados nuevos; límites de los esquemas y carácter nulo |
| Integración, migración | Sobre una base con solo `0000` y datos en todos los estados anteriores, aplicar `0001` conserva las filas, admite los valores nuevos y rechaza uno desconocido |
| Integración, API | Cada acción con `200`, `400`, `403`, `404` y `409`; evento con actor, estados y mensaje; dos rondas seguidas; cancelar desde los tres estados y conservar la decisión; `409` en `in_progress` y `200` tras liberar |
| Integración, concurrencia | Cada fila de la sección 10 con peticiones simultáneas, comprobando invariantes y no un reparto fijo de respuestas: cada `200` corresponde a un evento, `version` sube lo mismo, los eventos encadenan `from_status` y `to_status`, el estado final es el del último y no hay ningún `500`. Solo se exige un `200` y un `409` en aprobar y pedir información, y en las acciones dobles. Los dos órdenes de cada carrera con cancelar se prueban además en secuencia, con resultado exacto |
| Integración, aislamiento | Las tres rutas sobre una solicitud de otro espacio dan `404` y no cambian ni la fila ni sus eventos; `approvals_waiting` no muestra datos ajenos |
| Integración, demo | Historial de FD-0003 en los dos idiomas; orden de la solicitud seguida en los siete estados; las casillas no cambian al pedir información; la limpieza borra espacios con estados nuevos |
| Unidad, web | Etapas, guía, insignias, diálogos, cuerpo exacto enviado por cada una de las ocho acciones (con el motivo de cancelar, escrito y vacío), posición de cancelar, tarjeta de consulta con y sin respuesta, foco y aviso de plazo |
| End-to-end | **En español e inglés, a 1280 y a 375 px:** pedir información, responder, aprobar y ver la pregunta y la respuesta en el historial; cancelar una pendiente y comprobar que la guía propone crear otra |
| End-to-end | Cancelar una aprobada la quita de la cola de TI. El recorrido de F2 pasa sin cambios |
| Accesibilidad | axe sin infracciones graves ni críticas, en los dos idiomas y anchos, en el detalle `needs_info`, el diálogo de respuesta y la pestaña nueva |

**Pruebas existentes que cambian**, sin perder comprobaciones:

| Prueba | Cambio |
| --- | --- |
| `packages/shared/test/domain.test.ts` | Estados y estados finales |
| `apps/api/test/unit/policies.test.ts` | `allowedActions` de solicitante y aprobador; «el solicitante no puede hacer nada» excluye `cancel` (permitida) y `resubmit` (`409` en `pending_approval`) |
| `apps/api/test/integration/request-service.test.ts` | Al crear, `allowedActions` es `['cancel']` en vez de `[]`; el aprobador recibe `approve`, `request_info` y `reject` |
| `apps/api/test/integration/routes-requests.test.ts` | Al crear, `allowedActions` es `['cancel']` |
| `apps/api/test/integration/demo-session.test.ts` | Eventos de FD-0003 y su actor: hoy todo evento que no es crear, aprobar o rechazar se atribuye al técnico |
| `apps/api/test/integration/cleanup.test.ts` | 14 eventos en vez de 12 |
| `apps/web/test/role-lists.test.tsx` | Tres pestañas y sus vistas |

Otras no fallarían, pero llevan listas escritas a mano y quedarían incompletas. Se amplían: `state-machine.test.ts`, `schemas.test.ts` (vistas y estados), `http-routes.test.ts` y `routes-isolation.test.ts` (acciones y vistas), `tour-request.test.ts`, `guide.test.ts`, `request-stages.test.tsx` y `request-actions.test.tsx`. Cualquier otra que falle es un defecto o un error de este diseño que hay que consultar.

**Criterios de aceptación**

1. Todas las comprobaciones anteriores pasan, junto con `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e`.
2. Las tres acciones funcionan de extremo a extremo con sus permisos y quedan en el historial.
3. El diff contiene una sola migración, que solo amplía restricciones, y ningún cambio de dependencias ni de códigos de error.
4. La guía de despliegue recoge la vuelta atrás de la sección 7, probada en local. Se regeneran la captura de la bandeja y el GIF, que muestran la pestaña y los botones nuevos.
5. Los README describen las tres acciones en los dos idiomas.
6. Existe `docs/decisiones/ADR-002-ciclo-solicitud.md`, con la máquina de estados ampliada, las alternativas de la sección 4 y sus consecuencias. Lo escribe Claude Code cuando se apruebe el diseño; no forma parte de los encargos de implementación.

## 13. Decisiones para revisar

| # | Decisión propuesta | Alternativa | Riesgo | Cómo se deshace |
| --- | --- | --- | --- | --- |
| 1 | Reenviar es responder con un mensaje; los datos no se editan | Reabrir el formulario, con historial de cambios y versión en cada decisión | Un dato incorrecto obliga a cancelar y crear otra | Ampliar el cuerpo de `resubmit`; los mensajes guardados siguen valiendo |
| 2 | Solo se reenvía tras una petición de información; `rejected` es final | Permitir reenviar una rechazada | Alguien puede esperar «reenviar» también ahí | Añadir una transición y su permiso, sin migración |
| 3 | Se cancela hasta que un técnico la toma | Permitirlo también en `in_progress`, avisando al técnico | El empleado depende de que el técnico libere | Añadir la transición y vaciar `assignee_id` |
| 4 | Solo el aprobador pide información | También TI, desde `in_progress` | TI solo puede liberar con motivo | Requiere recordar a quién vuelve; sería otro diseño |
| 5 | Motivo de cancelación opcional | Obligatorio, como al rechazar | Historial con menos contexto | Cambiar el esquema y el texto del diálogo |
| 6 | Pestaña «En espera de respuesta», y «Decididas» solo con decisión | Dos pestañas, con todo lo no pendiente en «Decididas» | Una cancelada sin decidir no aparece en las listas del aprobador | Cambiar la condición de la vista |
| 7 | Sin ejemplos nuevos; la ronda está en el historial de FD-0003 | Un sexto ejemplo en `needs_info` | Quien no lo provoque no ve el estado en vivo | Añadirlo a `seed-data.ts` y desplazar los códigos en las pruebas |
| 8 | Al volver atrás se terminan los espacios activos | Migración inversa, o esperar a que caduquen | Los visitantes de ese momento pierden su demo | No se deshace, pero los datos son efímeros |

## 14. Riesgos

| Riesgo | Mitigación |
| --- | --- |
| F2 aún puede cambiar | El plan de F3 se escribe con F2 integrada y contrasta 9.3 a 9.5 con el código real |
| La consulta aparece en la tarjeta y en el historial, y una búsqueda por texto encuentra dos | Las pruebas acotan por región; los textos de estado, evento y acción de 9.1 son distintos entre sí |
| Tres botones en «Acciones» alargan el detalle del aprobador a 375 px | Pasan a otra línea; se revisa a 320 y 375 px |
| La web y la API se despliegan en versiones distintas | Misma etiqueta para ambas, también en la vuelta atrás |

## 15. A criterio de quien implementa

Nombres internos, clases, iconos, redacción final de descripciones y mensajes de ejemplo en el tono actual. Se consulta antes cualquier cambio de estados, permisos, contrato, migración o alcance.
