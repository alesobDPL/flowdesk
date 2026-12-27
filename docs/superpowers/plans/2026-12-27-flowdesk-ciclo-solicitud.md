# Plan de implementación del ciclo de la solicitud (entrega 3 de v1.1.0)

[Planes](README.md) · [Diseño](../specs/2026-12-27-flowdesk-ciclo-solicitud-design.md) · [Hoja de ruta](../../hoja-de-ruta.md)

Fecha: 2026-12-27. Estado: **Aprobado el 2026-12-27 por delegación del propietario; ratificado por él el 2026-12-27**.

> Los pasos usan casillas (`- [ ]`). Cada tarea es un encargo a un agente Sonnet, que sustituye a Codex hasta nuevo aviso, en un worktree y una rama propios. Claude Code audita e integra, y hace T8. Quien ejecuta una tarea lee también las secciones del diseño que cita.

**Goal:** Que el empleado pueda cancelar y responder, y el aprobador pedir información, con permisos, historial y concurrencia correctos y sin cambiar el recorrido de 9 pasos.

**Architecture:** El contrato, los textos y las reglas puras van primero (T1), junto a la migración (T2), que no depende de ellos. Después, la API y las pantallas se construyen en paralelo sin compartir archivos. Cada mapa por estado o por acción es exhaustivo: si falta un caso, no compila.

**Tech Stack:** Next.js 16.5, React 19, next-intl 4, Tailwind 4, TanStack Query 5, Fastify 5, Drizzle 0.45 y drizzle-kit 0.31, PostgreSQL 18, Vitest 5, Playwright y axe.

**Spec:** [2026-12-27-flowdesk-ciclo-solicitud-design.md](../specs/2026-12-27-flowdesk-ciclo-solicitud-design.md), aprobado el 2026-12-27 por delegación del propietario.

## Global Constraints

- **Base:** `feat/ciclo-solicitud`, creada desde la punta final de `feat/primera-impresion`, con F2-T6 integrada. Cada lote parte de la punta con el lote anterior integrado.
- **Sin dependencias nuevas**, sin cambios en ningún `package.json` ni en `pnpm-lock.yaml`, sin códigos de error nuevos. Una sola migración, la de T2.
- **Solo tokens de `globals.css` y componentes de `components/ui/*`**, más las clases de paleta de los estados. WCAG 2.2 AA y sin scroll horizontal a 320 px.
- **Dentro de `main` del detalle, el texto exacto de cada estado aparece una sola vez.** Los nombres accesibles que usan los e2e se conservan.
- **`core` no conoce la demo** y todo filtra por `scopeId`. Los mensajes no se registran en los logs.
- **Textos:** T1 escribe todos. Ninguna otra tarea toca `messages/*.json`; si falta uno, detenerse y reportar.
- **Mapas exhaustivos:** `Record` completo o `switch` con tipo de retorno, sin `default`, en todo lo que dependa de estado o acción.
- **Pruebas existentes:** solo cambian las de la columna correspondiente de «Lotes», sin perder comprobaciones. Si falla otra, detenerse y reportar.
- **`docs/` y los README los edita Claude Code.** Código, comentarios y nombres de prueba, en inglés.
- **El agente no usa Docker, no descarga nada** (instala con `pnpm install --frozen-lockfile --offline`) y no ejecuta `next build`. Escribe las pruebas de integración y e2e, las comprueba con tipos, lint y `pnpm test:e2e -- --list`, y declara que no las ejecutó.
- **Verificación común de cada encargo.** Esperado: código 0.

  ```sh
  pnpm format:check && pnpm lint && pnpm typecheck
  pnpm exec vitest run --config vitest.workspace.ts --project shared --project api-unit --project web
  ```

## Verificación a cargo de Claude Code

- **Unitarias en rojo:** el agente copia en su entrega el fallo previo a implementar.
- **Integración y e2e en rojo:** en un worktree temporal sobre la punta entregada, Claude restaura `src/` (y `apps/api/drizzle/` en T2) desde el SHA base y ejecuta los archivos nuevos. Deben fallar por el motivo que indica la tarea; las marcadas *regresión* pueden pasar. Si una de reproducción no falla, no se acepta.
- **Al integrar cada lote:** `pnpm test` y la suite e2e completa. Esperado: todo pasa. En el lote 1 se integra T2 antes que T1.

  ```sh
  CI=1 E2E_WEB_PORT=3517 E2E_API_PORT=4517 COMPOSE_PROJECT_NAME=flowdesk-f3 pnpm test:e2e
  ```

  En adelante, **«entorno e2e»** son esas cuatro variables. Se añade un filtro tras `--`, por ejemplo `-- request-lifecycle`.
- **Entre los lotes 1 y 2 la rama está a medias:** `allowedActions` ya ofrece las acciones nuevas, pero faltan sus rutas y sus diálogos definitivos. No se publica ni se abre el PR en ese punto.
- Los contenedores de `flowdesk-f3` se eliminan al terminar la entrega.

## Review Focus

Casos que el diseño implica y no detalla, cada uno con su prueba en la tarea indicada:

1. **Segunda ronda de preguntas.** La tarjeta muestra la última pregunta sin la respuesta de la ronda anterior. (T4)
2. **La solicitud cambia con un diálogo abierto.** Al confirmar, `409`: el diálogo se cierra, sale el aviso, el detalle se recarga y el foco no se pierde. (T4)
3. **Mensaje con varias líneas o con `<b>`.** Se ve como texto, con sus saltos, en la tarjeta y en el diálogo. (T4)
4. **Cancelar teniendo otra solicitud más avanzada.** La guía sigue la otra y no propone crear una nueva. (T6)
5. **Cancelar después de que el técnico libere.** Se conserva la decisión y las etapas marcan «Ejecución» como detenida. (T1 y T3)

## Lotes

| Lote | Tareas | Archivos que tocan | Pruebas existentes que cambia | Depende de |
| --- | --- | --- | --- | --- |
| 1 | T1 · Contrato, textos y reglas | `packages/shared/src/{domain,schemas}.ts`, `apps/web/messages/{es,en}.json`, `apps/api/src/core/requests/{state-machine,policies,service,repository}.ts`, `apps/web/src/lib/stages.ts`, `apps/web/src/components/{status-badge,request-stages,reason-dialog}.tsx` | `packages/shared/test/{domain,schemas,null-character}.test.ts`, `apps/api/test/unit/{state-machine,policies}.test.ts`, `apps/api/test/integration/{request-service,routes-requests}.test.ts`, `apps/web/test/{messages,due-date}.test.ts`, `apps/web/test/{status-badge,request-stages}.test.tsx` | Plan aprobado |
| 1 | T2 · Migración | `apps/api/src/db/schema.ts`, `apps/api/drizzle/**`, pruebas nuevas | — | Plan aprobado |
| 2 | T3 · Transiciones en la API | `apps/api/src/core/requests/{service,repository}.ts`, `apps/api/src/http/routes/requests.ts`, pruebas nuevas | `apps/api/test/unit/http-routes.test.ts`, `apps/api/test/integration/{routes-isolation,null-character}.test.ts` | Lote 1 |
| 2 | T4 · Acciones, diálogos y detalle | `apps/web/src/components/{request-actions,reason-dialog,approver-question}.tsx`, `apps/web/src/lib/{action-forms,question}.ts`, `apps/web/src/app/[locale]/app/requests/[id]/page.tsx`, pruebas nuevas | `apps/web/test/{request-actions,request-detail}.test.tsx` | Lote 1 |
| 2 | T5 · Bandeja y guía | `apps/web/src/app/[locale]/app/approvals/page.tsx`, `apps/web/src/lib/guide.ts` | `apps/web/test/role-lists.test.tsx`, `apps/web/test/guide.test.ts` | Lote 1 |
| 3 | T6 · Datos de ejemplo y solicitud seguida | `apps/api/src/demo/{spaces/seed-data,spaces/space.service,tour/tour.service}.ts` | `apps/api/test/integration/{demo-session,cleanup,tour-request,tour}.test.ts` | Lote 2 |
| 3 | T7 · End-to-end y accesibilidad | `apps/web/e2e/request-lifecycle.spec.ts` | `apps/web/e2e/a11y.spec.ts` | Lote 2 |
| 4 | T8 · Vuelta atrás, imágenes, documentos y cierre (Claude Code, sin encargo) | `docs/**`, `README.md`, `README.es.md` | — | Lote 3 |

T1 es el lote 0 de contratos y textos. Va sola con T2 porque, al crecer los estados, dejan de compilar a la vez la API, la web y algunas pruebas; se comprobó el 2026-12-27 en una copia y los archivos de T1 son justo esos. T2 no depende de T1: sus restricciones son SQL literal.

---

### T1: Contrato, textos y reglas (diseño 5, 6, 9.1 y 9.4)

**Interfaces.** Produce:

```ts
// packages/shared/src/domain.ts, in this order
REQUEST_STATUSES = ['pending_approval', 'needs_info', 'rejected', 'approved', 'in_progress', 'completed', 'cancelled'];
REQUEST_ACTIONS = ['approve', 'request_info', 'reject', 'assign', 'release', 'complete', 'resubmit', 'cancel'];
EVENT_TYPES = ['created', 'info_requested', 'resubmitted', 'approved', 'rejected', 'assigned', 'released', 'completed', 'cancelled'];
LIST_VIEWS = ['mine', 'approvals_pending', 'approvals_waiting', 'approvals_decided', 'queue', 'assigned', 'completed'];
TERMINAL_STATUSES = ['rejected', 'completed', 'cancelled'];
// packages/shared/src/schemas.ts
export const requestInfoSchema: z.ZodType<{ message: string }>; // text(10, 500)
export const resubmitSchema: typeof requestInfoSchema; // the same schema
export const cancelSchema: z.ZodType<{ reason: string | null }>; // optionalText(500)
// apps/web/src/lib/stages.ts. stagesByStatus becomes Record<Exclude<RequestStatus, 'cancelled'>, …>
export function stagesOf(
  request: Pick<RequestDetail, 'status' | 'decidedAt'>,
): Record<Stage, StageState>;
```

**Textos.** Los estados, acciones y eventos usan las claves `statuses`, `actions` y `events` con la redacción de 9.1. El resto:

| Clave | es | en |
| --- | --- | --- |
| `inbox.waiting` | En espera de respuesta | Awaiting reply |
| `inbox.emptyWaiting` | No hay solicitudes esperando respuesta. | No requests are awaiting a reply. |
| `requestDetail.question` | Consulta del aprobador | Approver's question |
| `actionDialog.labels.request_info` | ¿Qué información necesitas? | What information do you need? |
| `actionDialog.labels.resubmit` | Tu respuesta | Your reply |
| `actionDialog.labels.cancel` | Motivo de la cancelación (opcional) | Cancellation reason (optional) |
| `actionDialog.descriptions.request_info` | La solicitud quedará en espera hasta que el empleado responda. La consulta quedará en su historial. | The request will wait until the employee replies. Your question will stay in its history. |
| `actionDialog.descriptions.resubmit` | La solicitud volverá al aprobador con tu respuesta. Los datos que enviaste no cambian. | The request will return to the approver with your reply. The details you submitted do not change. |
| `actionDialog.descriptions.cancel` | La solicitud se cerrará sin conceder el acceso. Esta acción no se puede deshacer. | The request will close without granting access. This action cannot be undone. |
| `actionDialog.keepRequest` | Conservar solicitud | Keep request |
| `stages.next.needs_info` | Siguiente: {requester} responde a la consulta de {approver}. | Next: {requester} answers the question from {approver}. |
| `stages.next.cancelled` | {requester} canceló la solicitud. No quedan pasos. | {requester} cancelled the request. No steps remain. |
| `guide.messages.toRequester` | {code} necesita una respuesta. Cambia al empleado. | {code} needs a reply. Switch to the employee. |
| `guide.messages.resubmit` | Abre {code} y pulsa Responder y reenviar. | Open {code} and select Reply and resubmit. |
| `guide.messages.cancelled` | {code} se canceló. Crea otra solicitud para continuar. | {code} was cancelled. Create another request to continue. |

- [ ] **Paso 1. Unitarias.**
  - `domain.test.ts`: las listas exactas de arriba, los siete estados y los tres finales.
  - `schemas.test.ts`: `request_info` y `resubmit` se suman a los casos de motivo obligatorio, con el campo `message` (10 y 500 emojis pasan; 9, 501, vacío y ausente fallan con su código); `cancel`, a los de texto opcional (`reason`); vistas y estados completos en `listQuerySchema`. `null-character.test.ts`: los tres esquemas nuevos.
  - `state-machine.test.ts`: las 56 combinaciones de estado y acción, escritas en la tabla. Una comprobación final exige que la tabla tenga `REQUEST_STATUSES.length * REQUEST_ACTIONS.length` filas distintas.
  - `policies.test.ts`:
    - TI no ve `needs_info` ni `cancelled`;
    - `request_info` se suma a los casos de «solicitud propia» y «aprobador no designado», ambos `FORBIDDEN`;
    - «el solicitante no puede» excluye `cancel` y `resubmit`; este último da `INVALID_TRANSITION` en `pending_approval`;
    - el aprobador que intenta `cancel` o `resubmit` recibe `FORBIDDEN`; aprobar o rechazar en `needs_info` y cancelar en `in_progress`, `INVALID_TRANSITION`;
    - quien es solicitante y aprobador de su propia solicitud solo puede cancelarla.

    `allowedActions`:

    | Actor | Estado | Acciones |
    | --- | --- | --- |
    | Aprobador | `pending_approval` · `needs_info` · `cancelled` | `approve`, `request_info`, `reject` · ninguna · ninguna |
    | Solicitante | `pending_approval` y `approved` · `needs_info` | `cancel` · `resubmit`, `cancel` |
    | Solicitante | `in_progress`, `completed`, `rejected` y `cancelled` | ninguna |

  - `messages.test.ts`: en cada idioma hay texto para cada estado, acción y evento, y etiqueta y descripción de diálogo para cada acción salvo `assign`.
  - `status-badge.test.tsx`: `needs_info` con `cyan` y `cancelled` con `slate`.
  - `request-stages.test.tsx`: las tres filas de 9.4 en los dos idiomas. `cancelled` se prueba con `decidedAt: null` y con fecha, y no tiene etapa actual.
  - `due-date.test.ts`: con fecha pasada, `needs_info` da `overdue` y `cancelled`, `null`.
- [ ] **Paso 2.** Ejecutar los proyectos `shared`, `api-unit` y `web`. Esperado: fallan las pruebas nuevas y modificadas.
- [ ] **Paso 3. Integración:** en `request-service.test.ts`, `allowedActions` es `['cancel']` al crear y `['approve', 'request_info', 'reject']` para el aprobador; en `routes-requests.test.ts`, `['cancel']` al crear. Nada más en esos dos archivos.
- [ ] **Paso 4. Implementar.**
  - `hasActionPermission`: `request_info` comparte el caso de `approve` y `reject`; `resubmit` y `cancel` exigen rol `requester` y `requesterId === actor.userId`.
  - En `service.ts`, solo `eventTypes` y `viewRoles`; en `repository.ts`, solo el caso `approvals_waiting` (aprobador asignado y `needs_info`). Las transiciones y `approvals_decided` son de T3.
  - `stagesOf` resuelve `cancelled` con `decidedAt` y usa `stagesByStatus` para lo demás. `RequestStages` pasa también `requester` a la frase.
  - En `reason-dialog.tsx`, solo el tipo: `Mode` pasa a `Exclude<RequestAction, 'assign'>`. El comportamiento es de T4.
- [ ] **Paso 5.** Repetir el paso 2 y la verificación común. Esperado: todo pasa.
- [ ] **Paso 6 (Claude).** Con T2 ya integrada, `pnpm test` y la suite e2e.

**Aceptación:** quitar un estado o una acción de cualquiera de los mapas impide compilar; `error-codes.ts` y `api-types.ts` intactos; ningún texto de estado coincide con uno de evento o acción.

**Commit:** `feat(shared): extend the request lifecycle contract and copy`

---

### T2: Migración (diseño 7)

**Interfaces.** Produce `apps/api/drizzle/0001_request_lifecycle.sql`, su snapshot y su entrada en `_journal.json`. `runMigrations(databaseUrl, migrationsFolder?)` no cambia.

- [ ] **Paso 1. Unitaria** en `apps/api/test/unit/migration-files.test.ts`, que lee el SQL de `0001`:
  - `only replaces the four checks`: 8 sentencias; cada una coincide con `ALTER TABLE "requests"` o `"request_events"`, seguido de `DROP CONSTRAINT` o `ADD CONSTRAINT … CHECK`, y solo nombra las cuatro restricciones de la sección 7;
  - `alters requests before request_events`: ninguna sentencia de `requests` va después de una de `request_events`;
  - `keeps every previous value`: cada lista nueva contiene la de `0000` más los valores añadidos, y nada más.
- [ ] **Paso 2.** Ejecutar `--project api-unit`. Esperado: falla porque el archivo no existe.
- [ ] **Paso 3. Integración** en `apps/api/test/integration/migration.test.ts`. Crea una base con nombre propio en el mismo contenedor y la borra al final. Aplica primero una carpeta temporal con el SQL de `0000` y un `_journal.json` con esa única entrada.

  | Prueba | Comprueba | Fallo esperado antes |
  | --- | --- | --- |
  | `keeps every existing row` | Una solicitud en cada uno de los 5 estados anteriores y un evento de cada uno de los 6 tipos, insertados con SQL. Tras `runMigrations` con la carpeta real, las filas de las dos tablas son idénticas y hay dos migraciones registradas | Solo hay una registrada |
  | `accepts the new values` | `needs_info` y `cancelled` en `requests.status`, `from_status` y `to_status`, y los tres tipos nuevos | `23514` |
  | `still rejects unknown values` | Un valor desconocido en cada una de las cuatro columnas da `23514`, igual que `needs_info` y `cancelled` con técnico | *Regresión* |

- [ ] **Paso 4. Implementar.** Ampliar las cuatro listas literales de `schema.ts` y generar, sin red ni base de datos:

  ```sh
  pnpm --filter @flowdesk/api exec drizzle-kit generate --name request_lifecycle
  ```

  drizzle-kit 0.31.11 genera primero `request_events` (comprobado el 2026-12-27). Reordenar a mano: las dos sentencias de `requests` primero, conservando `--> statement-breakpoint` entre sentencias. No tocar el snapshot ni el diario.
- [ ] **Paso 5.** Repetir la generación. Esperado: `No schema changes, nothing to migrate` y ningún archivo nuevo. Después, el paso 2 y la verificación común. Esperado: todo pasa.
- [ ] **Paso 6 (Claude).** Leer el SQL completo; `migration` y `db-schema` en rojo y en verde.

**Aceptación:** `0000` y su snapshot intactos; sin columnas, índices ni datos nuevos.

**Commit:** `feat(db): allow the new request statuses and events`

---

### T3: Transiciones en la API (diseño 5, 6 y 10)

**Interfaces.** Consume los esquemas y reglas de T1 y la migración de T2. Produce:

```ts
// RequestService
requestInfo(actor: Actor, id: string, input: { message: string }): Promise<RequestDetail>;
resubmit(actor: Actor, id: string, input: { message: string }): Promise<RequestDetail>;
cancel(actor: Actor, id: string, input: { reason: string | null }): Promise<RequestDetail>;
// repository.ts, used by updateRequest. Exhaustive: no default.
function actorCondition(actor: Actor, action: RequestAction): SQL;
```

Rutas `POST /requests/:id/request_info`, `/resubmit` y `/cancel`, con el patrón de las actuales: primero el UUID, después el cuerpo.

- [ ] **Paso 1. Unitaria.** `http-routes.test.ts`: las tres rutas exigen sesión, y un UUID inválido da `404` sin llamar al servicio. Los nombres de acción salen de `REQUEST_ACTIONS`.
- [ ] **Paso 2.** Ejecutar `--project api-unit`. Esperado: fallan los casos nuevos con `404` de ruta o por falta del método.
- [ ] **Paso 3. Integración.** Fallo esperado antes: la ruta o el método no existen, salvo lo indicado.

  `apps/api/test/integration/request-lifecycle.test.ts`:

  | Prueba | Comprueba |
  | --- | --- |
  | `asks, answers and approves twice over` | Dos rondas y aprobación. Eventos con actor, estados y mensaje exactos; `version` 5; `decidedAt` y `decisionComment` siguen nulos hasta aprobar |
  | `cancels from $status` | Desde los tres estados, con motivo y sin él. Al cancelar una aprobada se conservan `decidedAt` y `decisionComment`; el evento lleva el motivo o `null` |
  | `cannot cancel in progress, and can after a release` | `409` en `in_progress`; tras liberar, `200`, con la decisión y sin técnico |
  | `rejects $action with $code` | HTTP, por acción: `400` con mensaje de 9 y 501 caracteres (`reason` de 501) y su campo en `details.fields`; `403` con la identidad que la ve y no le corresponde; `404` para TI en `needs_info` y `cancelled`; `409` en un estado que no lo permite. Ni la fila ni los eventos cambian |
  | `the UPDATE itself checks the actor` | `updateRequest` llamado directamente: `cancel` y `resubmit` con otro usuario, y `request_info` con otro aprobador o con el solicitante, no devuelven fila |
  | `approver views follow the decision` | Con una pendiente, una en espera, una aprobada, una rechazada, una cancelada sin decidir y una cancelada tras aprobar: `approvals_pending`, la primera; `approvals_waiting`, la segunda; `approvals_decided`, las dos decididas y la última. La cancelada sin decidir se abre por enlace. `approvals_waiting` da `FORBIDDEN` a los otros roles |
  | `cancelling does not give quota back` | Con `maxRequests: 1`: crear, cancelar y crear da `422` |

  `apps/api/test/integration/request-races.test.ts`, por HTTP, con una sesión simultánea por identidad (insertada como en `concurrent assign over HTTP`) y 10 repeticiones por carrera, cada una sobre una solicitud nueva y con los límites de peticiones ampliados en la configuración de prueba:

  | Prueba | Comprueba |
  | --- | --- |
  | `$a and $b keep the history consistent` | Las cuatro carreras con cancelar de la sección 10 (aprobar, pedir información, reenviar y tomar). Tantos eventos nuevos como `200`; `version` sube lo mismo; `from_status` y `to_status` encadenan; el estado final es el del último evento; las demás respuestas son `409`, o `404` solo al tomar |
  | `exactly one wins: $a and $b` | Aprobar y pedir información, doble reenvío y doble cancelación: un `200`, un `409` y un evento |
  | `in sequence: $first then $second` | Los dos órdenes de cada carrera con cancelar, con el código exacto de la sección 10. Tras cancelar, tomar da `404` |

  Además:
  - `routes-isolation.test.ts`: las tres acciones de B sobre una solicitud de A, con `resubmit` partiendo de `needs_info`, dan `404` sin cambios; con una solicitud de A en espera, `approvals_waiting` de B está vacía y la de A tiene una;
  - `null-character.test.ts`: las tres acciones.
- [ ] **Paso 4. Implementar.**
  - `actorCondition`: `cancel` y `resubmit`, `requester_id = actor`; `approve`, `reject` y `request_info`, `requester_id <> actor` y `approver_id = actor`; `assign`, `requester_id <> actor` y sin técnico; `release` y `complete`, `requester_id <> actor` y `assignee_id = actor`. Sustituye a los `if` actuales y al `ne` común.
  - Las acciones nuevas solo cambian `status`: la transición no escribe otras columnas de negocio.
  - `approvals_decided`: aprobador asignado y `decided_at` no nulo.
- [ ] **Paso 5.** Repetir el paso 2 y la verificación común. Esperado: todo pasa.
- [ ] **Paso 6 (Claude).** Evidencia en rojo y `--project api-integration`; `request-races`, tres veces seguidas. Esperado: todo pasa, sin ningún `500`. Buscar los mensajes de prueba en la salida de log a nivel `info`: no aparecen.

**Aceptación:** `request-service.test.ts` y `routes-requests.test.ts` pasan sin más cambios; quitar una acción de `actorCondition` impide compilar.

**Commit:** `feat(api): add cancel, request information and resubmit`

---

### T4: Acciones, diálogos y detalle (diseño 9.2 y 9.3)

**Interfaces.** Consume los textos y esquemas de T1. No depende de T3: las pruebas simulan la API. Produce:

```ts
// apps/web/src/lib/action-forms.ts
export type DialogAction = Exclude<RequestAction, 'assign'>;
export const actionForms: Record<DialogAction, {
  required: boolean;
  parse: (text: string) => { body: Record<string, string | null> } | { error: string };
}>;
// apps/web/src/lib/question.ts. Orders by createdAt, then id.
export function latestQuestion(events: RequestEventDto[]):
  { question: RequestEventDto; answer: RequestEventDto | null } | null;
// apps/web/src/components
export function ApproverQuestion(props: { request: RequestDetail }): ReactNode;
export function RequestActions(props: { request: RequestDetail; onTriggerGone?: () => void }): ReactNode;
export function CancelRequest(props: { request: RequestDetail; onTriggerGone?: () => void }): ReactNode; // in request-actions.tsx
```

`onTriggerGone` se llama cuando termina una acción y el botón que la abrió ya no está; la página lleva el foco al título.

- [ ] **Paso 1. Unitarias.**
  - `apps/web/test/action-forms.test.ts`: el cuerpo exacto de las siete acciones con diálogo según 9.2, con texto recortado; vacío da `null` en `approve`, `complete` y `cancel`, y error en las otras cuatro; 501 caracteres dan `too_long`.
  - `apps/web/test/question.test.ts`: sin preguntas, `null`; pregunta sin respuesta; con respuesta; dos rondas con la segunda sin responder devuelve la segunda pregunta y `answer: null`; eventos desordenados y con la misma fecha.
  - `request-actions.test.tsx`:
    - `sends the exact body of $action`: las ocho acciones, con la URL y el cuerpo; `cancel`, escrito y vacío;
    - `styles the approver actions`: orden «Aprobar», «Pedir información», «Rechazar», con variantes principal, `outline` y destructiva;
    - `never lists cancel among the actions`: con solo `cancel`, `RequestActions` no dibuja nada; `CancelRequest` dibuja su botón, y nada si la acción no está permitida;
    - `the cancel dialog keeps or cancels`: botones «Conservar solicitud» y «Cancelar solicitud» (destructivo), descripción con «no se puede deshacer»; conservar cierra sin petición y devuelve el foco;
    - `shows the question above the reply`: con saltos de línea y `<b>` como texto;
    - `warns about credentials`: pregunta y respuesta muestran también `requestForm.credentialsNotice`;
    - `shows a cancel error next to its button`: `500` con `role="alert"`, y no aparece la tarjeta «Acciones».
  - `request-detail.test.tsx`:
    - `needs_info` y `cancelled` se suman a la prueba del texto de estado único;
    - `places cancel at the end of the data card`: dentro de la región «Información de la solicitud», después de los datos; con solo `cancel` no hay región «Acciones»;
    - `shows the approver's question`: en `needs_info`, sin respuesta; en `pending_approval`, con ella; autor y fecha en ambas; está entre las etapas y las acciones; no aparece en `approved`, en `cancelled` ni sin preguntas;
    - `hides technician rows on a cancelled request`;
    - `moves focus to the heading when the trigger is gone`: tras `resubmit`, con `cancel` aún disponible, tras `request_info` y tras `assign`; si el botón sigue, el foco vuelve a él;
    - `recovers from a conflict with the dialog open`: `409` al cancelar y detalle recargado en `in_progress`: diálogo cerrado, aviso y foco en el título.
- [ ] **Paso 2.** Ejecutar los cuatro archivos. Esperado: fallan los casos nuevos.
- [ ] **Paso 3. Implementar.**
  - `reason-dialog.tsx` usa `actionForms` y entrega el cuerpo ya validado; desaparecen los condicionales por modo de los dos componentes. Recibe además la pregunta, que solo pasa `resubmit`.
  - `RequestActions` y `CancelRequest` comparten el diálogo y el control de envío en el mismo archivo; cada uno muestra solo su error.
  - El foco se decide cuando la mutación y su recarga han terminado. Sustituye al efecto `hadActions` de la página.
  - `ApproverQuestion` es una región con el patrón de tarjeta existente y `whitespace-pre-wrap`. El orden visual a 375 px es el del esquema de 9.3.
  - «Cancelar solicitud», variante `ghost`, alineado al inicio y con al menos 40 px de alto.
- [ ] **Paso 4.** Repetir el paso 2 y la verificación común. Esperado: todo pasa.
- [ ] **Paso 5 (Claude).** Con el lote integrado, suite e2e y capturas a 320, 375, 768 y 1280 px de los estados del detalle y los diálogos de 9.6, con un mensaje de 500 caracteres sin espacios: sin scroll horizontal y con los tres botones del aprobador completos.

**Aceptación:** sin `default` ni cuerpo por defecto; las pruebas actuales de foco, bloqueo y `409` pasan sin perder comprobaciones; ni `queries.ts` ni la línea de tiempo cambian.

**Commit:** `feat(web): cancel, ask and reply from the request detail`

---

### T5: Bandeja y guía (diseño 6, 9.1 y 9.5)

**Interfaces.** Consume `approvals_waiting` y los textos de T1. `guideStep` no cambia de firma; `GuideStep['message']` añade `'toRequester' | 'resubmit' | 'cancelled'`.

- [ ] **Paso 1. Unitarias.**
  - `role-lists.test.tsx`: pestañas «Pendientes», «En espera de respuesta» y «Decididas», en ese orden, con `approvals_pending`, `approvals_waiting` y `approvals_decided`; la segunda, vacía, muestra `inbox.emptyWaiting`.
  - `guide.test.ts`:
    - las filas de 9.5 con todas las identidades que abarcan: `needs_info` da el paso 5, `toRequester` con cambio al empleado o `resubmit` con el enlace; `cancelled` se comporta como `rejected`, con su mensaje;
    - sin acción en el destino: `needs_info` en el detalle seguido, y `cancelled` en el formulario;
    - `covers every status`: cada estado por cada identidad devuelve un mensaje que existe en `guide.messages`, y solo `approved` e `in_progress` mandan al técnico.
- [ ] **Paso 2.** Ejecutar los dos archivos. Esperado: fallan los casos nuevos.
- [ ] **Paso 3. Implementar.** `guideStep` pasa a un `switch` por `RequestStatus` con tipo de retorno y sin `default`. `tour-guide.tsx` y `tour-panel.tsx` no se tocan. En la bandeja, un `TabsTrigger` y un `TabsContent` como los actuales.
- [ ] **Paso 4.** Repetir el paso 2 y la verificación común. Esperado: todo pasa.
- [ ] **Paso 5 (Claude).** `guide` y `tour`. Captura de la bandeja a 320 y 375 px, en los dos idiomas: las pestañas pasan de línea sin desbordar ni partir su texto.

**Aceptación:** los 9 pasos, el panel y sus casillas no cambian; `guide.spec.ts` y `tour.spec.ts` pasan sin tocarse.

**Commit:** `feat(web): follow requests that wait for a reply or were cancelled`

---

### T6: Datos de ejemplo y solicitud seguida (diseño 8 y 9.5)

**Interfaces.** Consume `RequestService.requestInfo`, `resubmit` y `cancel` de T3. `SampleRequest` gana `infoRound: { question: string; answer: string } | null`, no nulo solo en FD-0003:

| | es | en |
| --- | --- | --- |
| Pregunta | ¿A qué proyecto de Jira necesitas acceso? | Which Jira project do you need access to? |
| Respuesta | Al proyecto Campañas, para seguir las tareas de mi equipo. | The Campaigns project, to track my team's tasks. |

- [ ] **Paso 1. Integración.** El agente no la ejecuta.

  | Archivo | Prueba | Comprueba | Fallo esperado antes |
  | --- | --- | --- | --- |
  | `demo-session` | la de creación, en los dos idiomas | FD-0003: `created`, `info_requested`, `resubmitted`, `approved`, `assigned`; a los 0, 20, 40, 60 y 120 minutos; textos del idioma; `version` 4. El actor de cada evento sale de un `Record<EventType, …>` | 3 eventos |
  | `cleanup` | la de cascada | 14 eventos | 12 |
  | `cleanup` | `deletes spaces with the new statuses` | Un espacio con una solicitud en `needs_info` y otra `cancelled`, caducado: no queda ninguna fila | *Regresión* |
  | `tour-request` | `returns the most advanced request` | Los siete estados, creados en el orden de 9.5. El orden esperado se compara con `REQUEST_STATUSES` para que no falte ninguno | `needs_info` queda detrás de `rejected` |
  | `tour-request` | `ties rejected and cancelled` | Gana la más reciente, en los dos órdenes de creación | `cancelled` queda siempre última |
  | `tour-request` | `keeps following an active request after a cancellation` | Una `pending_approval` antigua y una `cancelled` nueva: sigue la primera | *Regresión* |
  | `tour` | `asking for information is not a decision` | Tras pedir información, y tras cancelar sin decisión, solo `created` | *Regresión* |

  Antes, `visitorRequest()` pasa a un `switch` exhaustivo por estado, sin caso por defecto, y comprueba que el estado devuelto por el servicio es el pedido.
- [ ] **Paso 2. Implementar.** Los dos eventos se insertan entre `created` y la decisión; `version` ya se calcula con el número de eventos. El `CASE` queda: `completed` 1, `in_progress` 2, `approved` 3, `pending_approval` 4, `needs_info` 5, `rejected` y `cancelled` 6.
- [ ] **Paso 3.** Verificación común. Esperado: todo pasa.
- [ ] **Paso 4 (Claude).** Evidencia en rojo y `--project api-integration`. Esperado: todo pasa; `needed-by` y `routes-requests`, sin cambios.

**Aceptación:** cinco ejemplos con los mismos códigos y estados; la primera solicitud del visitante es FD-0006; `core` no cambia.

**Commit:** `feat(demo): show an information round and rank the new statuses`

---

### T7: End-to-end y accesibilidad (diseño 12)

**Interfaces.** Consume los textos y rutas de `fixtures.ts`, que no cambia.

- [ ] **Paso 1.** `apps/web/e2e/request-lifecycle.spec.ts`, etiqueta `@desktop`. Las dos primeras, en `es` y `en` por 1280 × 800 y 375 × 812:

  | Prueba | Comprueba |
  | --- | --- |
  | `asks, replies and approves` | Se crea FD-0006; el aprobador pide información desde el detalle, la solicitud pasa a la pestaña de espera y la guía dice «Paso 5 de 9» con el cambio al empleado. Con los botones de la guía, el empleado llega al detalle, ve la pregunta, la ve también en el diálogo y responde; la guía vuelve al paso 4. El aprobador ve pregunta y respuesta y aprueba. El historial tiene cuatro eventos, con los dos mensajes. Sin scroll horizontal en cada pantalla |
  | `cancels a pending request` | El empleado abre el diálogo, conserva la solicitud, lo abre otra vez y cancela con motivo. Estado «Cancelada», motivo en el historial, sin botones de acción; la guía propone crear otra y lleva al formulario |
  | `cancelling an approved request empties the IT queue` | En español: FD-0004 cancelada por el empleado ya no está en la cola de TI, y en «Mis solicitudes» el filtro «Cancelada» deja solo esa fila |
  | `the inbox tabs fit at 320 px` | A 320 × 700, tres pestañas visibles y sin scroll horizontal |

  Fallo esperado antes, sobre la base de la entrega: no existen los botones. Sobre la base del lote 3 pasan: son la comprobación del conjunto.
- [ ] **Paso 2.** `a11y.spec.ts`: los cuatro casos por idioma y ancho añaden, sin perder pantallas, la pestaña de espera con una solicitud, el detalle en `needs_info` y el diálogo de respuesta abierto. El filtro de gravedad no cambia.
- [ ] **Paso 3.** Verificación común y `pnpm test:e2e -- --list request-lifecycle a11y`. Esperado: 10 y 4 casos.
- [ ] **Paso 4 (Claude).** `request-lifecycle` y `a11y`, con el entorno e2e, y la suite completa. Para la evidencia en rojo, ejecutar `request-lifecycle` con `src/` y `messages/` de `feat/primera-impresion`. Un fallo de producto se corrige en un encargo aparte, no relajando la prueba.

**Aceptación:** `tour.spec.ts`, `guide.spec.ts`, `list-layout.spec.ts` y `fixtures.ts` intactos; sin esperas por tiempo.

**Commit:** `test(web): cover the request lifecycle end to end`

---

### T8: Vuelta atrás, imágenes, documentos y cierre (Claude Code)

- [ ] **Paso 1. Vuelta atrás en local,** con proyecto Compose `flowdesk-rollback`, `.env` exclusivo y puertos libres. La subred `172.30.0.0/24` debe estar libre.
  1. Construir las imágenes de `main` (la versión anterior) y de la rama, con las etiquetas `anterior` y `nueva`.
  2. Levantar `anterior`, migrar y crear un espacio. Migrar con `nueva` **antes** de cambiar los contenedores: la versión anterior sigue creando y aprobando solicitudes.
  3. Levantar `nueva` y dejar en ese espacio una solicitud en `needs_info` y otra `cancelled`.
  4. Seguir los pasos de la sección 7 del diseño, sin `pull`, que en local no aplica. Esperado: `UPDATE <n>`, con un espacio por cada demo activa.
  5. Con `anterior` en marcha, la cookie antigua lleva a «Demo caducada», un espacio nuevo completa el recorrido y, con `CLEANUP_GRACE_MIN=1` y `CLEANUP_INTERVAL_MIN=1`, el espacio terminado se borra. Ningún `500` en los logs.
  6. `down -v --rmi local` de ese proyecto y borrado del `.env`.
- [ ] **Paso 2. Guía de despliegue:** añadir los cuatro pasos y sus comandos, con el motivo del orden, la advertencia de que terminan todas las demos activas y que, si PostgreSQL cancela la migración por interbloqueo, se repite el comando. Ajustar el párrafo actual de vuelta atrás.
- [ ] **Paso 3. ADR:** `docs/decisiones/ADR-002-ciclo-solicitud.md`, desde la plantilla, con la máquina de estados, las alternativas de la sección 4 y sus consecuencias.
- [ ] **Paso 4. Imágenes.** Con el entorno e2e, `pnpm screenshots` y `pnpm demo:video`, y el GIF con el mismo comando `ffmpeg` del plan de F2. Mirar los ocho PNG. Esperado: la bandeja muestra tres pestañas; el GIF muestra los botones nuevos y pesa menos de 5 MB. Las piezas de marca que cambien solo en bytes se descartan.
- [ ] **Paso 5. README en los dos idiomas:** las tres acciones, quién puede usarlas y desde qué estado, y la pestaña nueva. Revisar en `docs/` toda mención a cinco estados o a «cancelar» como aplazado.
- [ ] **Paso 6. Teclado,** a 375 y 1280 px: orden y foco visible en las tres acciones, los diálogos y las pestañas.
- [ ] **Paso 7. Verificación completa:** `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` con el entorno e2e y `pnpm audit --prod --audit-level high`. Esperado: código 0.
- [ ] **Paso 8. Criterio 3 del diseño.** Esperado: solo `0001_request_lifecycle.sql`, `meta/0001_snapshot.json` y `meta/_journal.json`.

  ```sh
  git diff --name-only feat/primera-impresion...feat/ciclo-solicitud -- apps/api/drizzle packages/shared/src/error-codes.ts '*package.json' pnpm-lock.yaml
  ```

- [ ] **Paso 9.** Revisión final de la rama contra el diseño, estado e índices de `docs/`, y limpieza: contenedores, volúmenes e imágenes de `flowdesk-f3` y `flowdesk-rollback`, worktrees de la entrega y `apps/web/demo-video`.
- [ ] **Paso 10.** Push de la rama y PR apilado sobre F2, sin fusionar, según la autorización del propietario del 2026-12-27 («PR por entrega, sin fusionar»). El despliegue y la vuelta atrás en el servidor se autorizan aparte.

**Aceptación:** criterios 1 a 6 del diseño.

**Commits:** `docs: record the request lifecycle decision and rollback` y `docs: refresh screenshots and the demo GIF for the request lifecycle`

---

## Encargos

La numeración supone que F2 no necesita más encargos; si los necesita, se desplaza.

| Encargo | Lote | Tareas | Criterios de aceptación | Verificaciones |
| --- | --- | --- | --- | --- |
| E28 | 1 | T1 | `Aceptación de T1` | `Verificación común`; Claude: `pnpm test`, `pnpm test:e2e` |
| E29 | 1 | T2 | `Aceptación de T2` | `Verificación común`; Claude: `--project api-integration` |
| E30 | 2 | T3 | `Aceptación de T3` | `Verificación común`; Claude: `--project api-integration`, `request-races` tres veces |
| E31 | 2 | T4 | `Aceptación de T4` | `Verificación común`; Claude: `pnpm test:e2e` y capturas |
| E32 | 2 | T5 | `Aceptación de T5` | `Verificación común`; Claude: `pnpm test:e2e -- guide tour` y capturas |
| E33 | 3 | T6 | `Aceptación de T6` | `Verificación común`; Claude: `--project api-integration` |
| E34 | 3 | T7 | `Aceptación de T7` | `Verificación común`; Claude: `pnpm test:e2e -- request-lifecycle a11y` |

## Cobertura del diseño

| Diseño | Tarea |
| --- | --- |
| 5 Estados y permisos | T1 (reglas) · T3 (transiciones) |
| 6 Contrato · listados | T1 y T3 · T1, T3 y T5 |
| 7 Migración · vuelta atrás | T2 · T8 |
| 8 Datos de ejemplo | T6 |
| 9.1 · 9.2 · 9.3 · 9.4 | T1 · T4 · T4 · T1 |
| 9.5 Guía · orden de la solicitud seguida | T5 · T6 |
| 9.6 Pantallas y viewports | T4, T5 y T7 |
| 10 Seguridad y concurrencia | T3 (avisos de credenciales, T4) |
| 12 Criterios 1 y 2 · 3 · 4, 5 y 6 | Todas y T8 · T2 y T8 · T8 |

## Dependencias nuevas

—
