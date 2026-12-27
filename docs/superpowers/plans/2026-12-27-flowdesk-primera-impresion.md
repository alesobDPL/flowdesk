# Plan de implementación de Primera impresión (entrega 2 de v1.1.0)

[Planes](README.md) · [Diseño](../specs/2026-12-27-flowdesk-primera-impresion-design.md) · [Hoja de ruta](../../hoja-de-ruta.md)

Fecha: 2026-12-27. Estado: **Aprobado el 2026-12-27 por delegación del propietario; ratificado por él el 2026-12-27**.

> Los pasos usan casillas (`- [ ]`). Cada tarea es un encargo a un agente Sonnet, que sustituye a Codex hasta nuevo aviso, en un worktree y una rama propios. T7 la hace Claude Code. Quien ejecuta una tarea lee también las secciones del diseño que cita.

**Goal:** Que una persona sin contexto complete los 9 pasos del recorrido en un móvil de 375 px, sin ayuda ni scroll horizontal, y que el enlace compartido, la pestaña y la 404 tengan imagen propia.

**Architecture:** El contrato y los textos de toda la entrega van primero (T1 y T2), así las pantallas se construyen en paralelo sin compartir archivos. Las reglas (aviso de fecha, etapas, paso de la guía) son funciones puras en `apps/web/src/lib`; los componentes solo las presentan. La API añade dos datos a respuestas existentes, sin migración.

**Tech Stack:** Next.js 16.5, React 19, next-intl 4, Tailwind 4 (consultas de contenedor incluidas), TanStack Query 5, Fastify 5, Drizzle, Vitest 5, Playwright y axe.

**Spec:** [2026-12-27-flowdesk-primera-impresion-design.md](../specs/2026-12-27-flowdesk-primera-impresion-design.md), aprobado el 2026-12-27 por delegación del propietario.

## Global Constraints

- **Base:** `feat/primera-impresion`, apilada sobre `feat/cimientos`. Cada lote parte de la punta con el lote anterior integrado.
- **Sin dependencias nuevas**, sin cambios en ningún `package.json` ni en `pnpm-lock.yaml`, sin migraciones ni códigos de error nuevos.
- **Solo tokens de `globals.css` y componentes de `components/ui/*`**, sin colores en bruto. Se aceptan las clases de paleta que ya usan los estados (`rose-800`, `amber-800`…).
- WCAG 2.2 AA y `prefers-reduced-motion`. La CSP no cambia.
- **Dentro de `main` del detalle, el texto exacto de cada estado aparece una sola vez.** Los nombres accesibles que usan los e2e se conservan.
- **Textos:** T2 escribe todos los de la entrega. Ninguna otra tarea toca `messages/*.json`, salvo T4 para borrar una clave.
- **Pruebas existentes:** solo cambian las de la columna correspondiente de «Lotes», sin perder comprobaciones. Si falla otra, detenerse y reportar.
- **`docs/` y los README los edita Claude Code.** Código, comentarios y nombres de prueba, en inglés.
- **Next.js 16 difiere de versiones anteriores:** leer la guía correspondiente en `apps/web/node_modules/next/dist/docs/` antes de usar una convención de archivos.
- **El agente no usa Docker, no descarga nada** (instala con `pnpm install --frozen-lockfile --offline`) y no ejecuta `next build`, que pide la fuente a Google. Escribe las pruebas de integración y e2e, las comprueba con tipos, lint y `pnpm test:e2e -- --list`, y declara que no las ejecutó.
- **Verificación común de cada encargo.** Esperado: código 0.

  ```sh
  pnpm format:check && pnpm lint && pnpm typecheck
  pnpm exec vitest run --config vitest.workspace.ts --project shared --project api-unit --project web
  ```

## Verificación a cargo de Claude Code

- **Unitarias en rojo:** el agente copia en su entrega el fallo previo a implementar.
- **Integración y e2e en rojo:** en un worktree temporal sobre la punta entregada, Claude restaura `src/` desde el SHA base y ejecuta los archivos nuevos. Deben fallar por el motivo que indica la tarea; las marcadas *regresión* pueden pasar. Si una de reproducción no falla, no se acepta.
- **Al integrar cada lote:** `pnpm test` y la suite e2e completa. Esperado: todo pasa.

  ```sh
  CI=1 E2E_WEB_PORT=3517 E2E_API_PORT=4517 COMPOSE_PROJECT_NAME=flowdesk-cierre pnpm test:e2e
  ```

  El puerto 3100 lo usa otro proyecto. En adelante, **«entorno e2e»** son esas cuatro variables. Se añade un filtro tras `--`, por ejemplo `-- guide`.
- Los contenedores de `flowdesk-cierre` se eliminan al terminar la entrega.

## Review Focus

Casos que el diseño implica y no detalla, cada uno con su prueba en la tarea indicada:

1. **Pulsar el botón de la guía mientras el selector «Viendo como» cambia de identidad**, o al revés. Los dos quedan bloqueados y solo sale una petición. (T5)
2. **Reiniciar la demo con el recorrido completado.** La guía vuelve al paso 2, sin restos de la solicitud anterior. (T5)
3. **Falla la consulta del recorrido.** La barra desaparece y el resto de la pantalla sigue funcionando. (T5)
4. **Recorrer el listado móvil con el teclado.** Una sola parada por tarjeta, con el foco visible alrededor de toda ella. (T3)
5. **Cambiar de idioma en la 404.** Lleva a la portada en ese idioma, no a otra 404. (T2)

## Lotes

| Lote | Tareas | Archivos que tocan | Pruebas existentes que cambia | Depende de |
| --- | --- | --- | --- | --- |
| 1 | T1 · Contrato y API | `packages/shared/src/{api-types,dates}.ts`, `apps/api/src/core/requests/mappers.ts`, `apps/api/src/demo/{spaces/seed-data,spaces/space.service,tour/tour.service}.ts`, `apps/api/src/http/routes/tour.ts`, `apps/web/src/lib/queries.ts`, pruebas nuevas | `apps/api/test/unit/http-routes.test.ts`, `apps/api/test/integration/routes-requests.test.ts`, `apps/api/test/integration/routes-isolation.test.ts`, `apps/web/test/request-list.test.tsx` | Plan aprobado |
| 1 | T2 · Textos, aviso de fecha y 404 | `apps/web/messages/{es,en}.json`, `apps/web/src/lib/due-date.ts`, `apps/web/src/components/needed-by.tsx`, `apps/web/src/app/[locale]/not-found.tsx`, `apps/web/src/app/[locale]/[...rest]/page.tsx`, pruebas nuevas | `apps/web/test/welcome.test.tsx` | Plan aprobado |
| 2 | T3 · Listados en tarjetas | `apps/web/src/components/request-table.tsx`, `apps/web/e2e/list-layout.spec.ts` | `apps/web/test/request-list.test.tsx` | Lote 1 |
| 2 | T4 · Detalle, etapas y formulario | `apps/web/src/app/[locale]/app/requests/[id]/page.tsx`, `apps/web/src/app/[locale]/app/requests/new/page.tsx`, `apps/web/src/components/{request-stages,back-link,ui/input}.tsx`, `apps/web/src/lib/stages.ts`, `apps/web/messages/{es,en}.json`, pruebas nuevas | `apps/web/test/request-detail.test.tsx` | Lote 1 |
| 2 | T5 · Guía activa y cabecera | `apps/web/src/components/{tour-guide,app-shell,identity-switcher}.tsx`, `apps/web/src/lib/{guide,use-identity-change}.ts`, `apps/web/e2e/guide.spec.ts`, pruebas nuevas | `apps/web/test/app-shell.test.tsx`, `apps/web/test/tour-panel.test.tsx` | Lote 1 |
| 3 | T6 · Marca, accesibilidad y grabaciones | `apps/web/src/app/icon.svg`, `apps/web/src/lib/site.ts`, `apps/web/src/app/[locale]/layout.tsx`, `apps/web/e2e/brand.spec.ts`, `apps/web/test/site.test.ts` | `apps/web/e2e/a11y.spec.ts`, `apps/web/e2e/screenshots.spec.ts`, `apps/web/e2e/demo-video.spec.ts` | Lote 2 |
| 4 | T7 · Imágenes, README y cierre (Claude Code, sin encargo) | `docs/**`, `README.md`, `README.es.md` | — | Lote 3 |

T1 es el lote 0 de contratos y T2 el de textos. Van juntos porque no comparten archivos.

---

### T1: Contrato y API (D2, D3 y D6)

**Interfaces.** Produce en `packages/shared/src`:

```ts
// api-types.ts. RequestSummary gains neededBy; RequestDetail inherits it.
export type RequestSummary = { /* existing fields */ neededBy: string | null };
export type TourRequest = { id: string; code: string; status: RequestStatus };
export type TourState = TourProgress & { request: TourRequest | null };
// dates.ts. date is 'YYYY-MM-DD'; pure calendar arithmetic.
export function addCalendarDays(date: string, days: number): string;
```

`TourProgress` **no cambia**: siguen siendo los cuatro booleanos. Así `tour-panel.tsx` limita sus casillas sin tocarse y `tour.test.ts` sigue valiendo. En `tour.service.ts`, junto a `getTourProgress`:

```ts
export async function getTourRequest(
  db: Db,
  scopeId: string,
): Promise<TourRequest | null>;
```

`GET /demo/tour` devuelve `TourState`. En la web, `useTour` pasa a `UseQueryResult<TourState, ApiClientError>`; nada más cambia en `queries.ts`.

- [ ] **Paso 1. Unitarias.**
  - `packages/shared/test/calendar-days.test.ts`: `('2026-11-22', -7)` → `2026-11-15`; `('2026-12-30', 5)` → `2027-01-04`; `('2028-02-28', 1)` → `2028-02-29`; `('2026-09-06', -1)` → `2026-09-05` (cambio de hora en Chile); `0` devuelve la misma fecha.
  - `http-routes.test.ts`, `tour reads only the resolved scope`: simula también `getTourRequest` con `{ id: 'request', code: 'FD-0006', status: 'approved' }`; la respuesta es `{ ...progress, request }` y ambas funciones reciben `(db, session.actor.scopeId)`.
- [ ] **Paso 2.** Ejecutar los proyectos `shared` y `api-unit`. Esperado: fallan las nuevas y la modificada.
- [ ] **Paso 3. Integración**, con la preparación de `tour.test.ts` y `routes-requests.test.ts`:

  | Archivo | Prueba | Comprueba | Fallo esperado antes |
  | --- | --- | --- | --- |
  | `needed-by.test.ts` | `samples carry dates relative to the Santiago day` | Reloj en `2026-11-23T02:30:00Z` (23:30 del 22 en Santiago): FD-0001 `2026-11-15`, FD-0002 `null`, FD-0003 `2026-11-21`, FD-0004 `2026-11-22`, FD-0005 `2026-11-27` | Todas `null` |
  | `needed-by.test.ts` | `lists return neededBy` | `GET /requests?view=mine` trae la clave en todas las filas, con esos valores | La clave no existe |
  | `tour-request.test.ts` | `is null without visitor requests` | Espacio nuevo, y también tras aprobar el ejemplo FD-0005 | No existe la función |
  | `tour-request.test.ts` | `returns the most advanced request` | Se crean cinco, en este orden: una llega a `completed`, una a `in_progress`, una a `approved`, una sigue `pending_approval` y una acaba `rejected`. Gana `completed`; borrando cada vez la ganadora, salen las demás en ese orden | Ídem |
  | `tour-request.test.ts` | `prefers the newest request on a tie` | Dos `pending_approval` con `createdAt` distinto: la más reciente. Con el mismo `createdAt`, el código mayor | Ídem |
  | `tour-request.test.ts` | `is isolated by space` | Una solicitud en A; en B, `null` | Ídem |

  `routes-requests` y `routes-isolation` añaden `request` a la respuesta exacta: `null` en el espacio nuevo, y `{ id, code, status: 'completed' }` de la solicitud creada al final.
- [ ] **Paso 4. Implementar.**
  - `toRequestSummary` añade `neededBy`; `toRequestDetail` deja de repetirlo.
  - `SampleRequest` gana `neededInDays: number | null`: `-7`, `null`, `-1`, `0` y `5`. `createIn` calcula `todayIn(APP_TIME_ZONE, now)` una vez y usa `addCalendarDays`.
  - `getTourRequest`: una consulta por `demoSpaceId` e `isSample = false`, ordenada por un `CASE` de estado, `createdAt` y `code` descendentes, con límite 1.
  - `request-list.test.tsx`: el dato `first` añade `neededBy: null`. Nada más en este lote.
- [ ] **Paso 5.** Repetir el paso 2 y la verificación común. Esperado: todo pasa.
- [ ] **Paso 6 (Claude).** Evidencia en rojo y `pnpm exec vitest run --config vitest.workspace.ts --project api-integration`. Esperado: todo pasa; `tour.test.ts` y `demo-session.test.ts`, sin cambios.

**Aceptación:** `apps/api/drizzle/` y `error-codes.ts` intactos; `core` no conoce el recorrido; el orden de los listados no cambia.

**Commit:** `feat(api): expose needed-by dates and the toured request`

---

### T2: Textos, aviso de fecha y 404 (D2, D7 y D10-portada)

**Interfaces.** Produce:

```ts
// apps/web/src/lib/due-date.ts
export function dueNotice(
  request: { neededBy: string | null; status: RequestStatus }, now: Date,
): 'overdue' | 'today' | null;
// apps/web/src/components/needed-by.tsx: <time> plus the notice, if any.
export function NeededBy(props: { neededBy: string; status: RequestStatus }): ReactNode;
```

`dueNotice` no usa `RequestSummary` para no depender de T1, que va en paralelo.

**Textos.** Claves nuevas, con esta redacción en los dos idiomas:

| Clave | es | en |
| --- | --- | --- |
| `metadata.imageAlt` | FlowDesk: de la solicitud al acceso en cuatro etapas | FlowDesk: from request to access in four stages |
| `app.backTo.employee` · `approver` · `it_agent` | Volver a Mis solicitudes · Volver a la Bandeja de aprobación · Volver a la Cola de TI | Back to My requests · Back to the Approvals inbox · Back to the IT queue |
| `app.goTo.employee` · `approver` · `it_agent` | Ir a Mis solicitudes · Ir a la Bandeja de aprobación · Ir a la Cola de TI | Go to My requests · Go to the Approvals inbox · Go to the IT queue |
| `requests.columns.neededBy` | Requerida | Needed by |
| `requests.cardLabels.access` · `neededBy` · `date` | Acceso · Requerida · Creación | Access · Needed by · Created |
| `requests.noNeededBy` | No especificada | Not specified |
| `dueDate.overdue` · `today` | Fuera de plazo · Vence hoy | Overdue · Due today |
| `requestDetail.neededBy` · `comments` | Fecha requerida · Comentarios | Needed by · Comments |
| `stages.title` | Etapas de la solicitud | Request stages |
| `stages.names.request` · `decision` · `fulfillment` · `access` | Solicitud · Decisión · Ejecución · Acceso | Request · Decision · Fulfillment · Access |
| `stages.states.done` · `current` · `pending` · `stopped` · `skipped` | Hecha · Etapa actual · Por hacer · Detenida · No se realizará | Done · Current stage · To do · Stopped · Will not happen |
| `stages.someTechnician` | un técnico de TI | an IT technician |
| `stages.next.pending_approval` | Siguiente: {approver} decide si aprueba la solicitud. | Next: {approver} decides whether to approve the request. |
| `stages.next.approved` | Siguiente: un técnico de TI toma la solicitud de la cola. | Next: an IT technician takes the request from the queue. |
| `stages.next.in_progress` | Siguiente: {technician} registra que concedió el acceso. | Next: {technician} records that access was granted. |
| `stages.next.completed` | {technician} registró el acceso. No quedan pasos. | {technician} recorded the access. No steps remain. |
| `stages.next.completedUnknown` | Un técnico de TI registró el acceso. No quedan pasos. | An IT technician recorded the access. No steps remain. |
| `stages.next.rejected` | {approver} rechazó la solicitud. El motivo está en el historial. | {approver} rejected the request. The reason is in the history. |
| `guide.label` | Siguiente paso del recorrido | Next tour step |
| `guide.progress` | Recorrido · Paso {step} de 9 | Tour · Step {step} of 9 |
| `guide.toggle` | Instrucciones del recorrido | Tour instructions |
| `guide.switchTo` | Cambiar a {name} | Switch to {name} |
| `guide.goToForm` · `goToRequest` | Ir al formulario · Ir a {code} | Go to the form · Go to {code} |
| `guide.messages.start` | Cambia al empleado para pedir un acceso. | Switch to the employee to request access. |
| `guide.messages.create` | Crea una solicitud de acceso a software. | Create a software access request. |
| `guide.messages.rejected` | {code} se rechazó. Crea otra solicitud para continuar. | {code} was rejected. Create another request to continue. |
| `guide.messages.toApprover` | {code} espera una decisión. Cambia al aprobador. | {code} is waiting for a decision. Switch to the approver. |
| `guide.messages.approve` | Abre {code} y pulsa Aprobar. | Open {code} and select Approve. |
| `guide.messages.toTechnician` | {code} está en manos de TI. Cambia al técnico. | {code} is with IT. Switch to the technician. |
| `guide.messages.assign` | Abre {code} y pulsa Asignarme. | Open {code} and select Assign to me. |
| `guide.messages.complete` | Abre {code} y pulsa Completar para registrar el acceso. | Open {code} and select Complete to record the access. |
| `guide.messages.toEmployee` | {code} está lista. Vuelve al empleado para ver el resultado. | {code} is ready. Return to the employee to see the result. |
| `guide.messages.review` | Abre {code} para ver su estado final y su historial. | Open {code} to see its final status and history. |
| `guide.messages.finished` | Recorrido completado. El historial de {code} muestra cada paso. | Tour completed. The history of {code} shows every step. |
| `notFound.metaTitle` | Página no encontrada · FlowDesk | Page not found · FlowDesk |
| `notFound.title` | No encontramos esta página | We could not find this page |
| `notFound.description` | Puede que el enlace esté incompleto o que la página ya no exista. | The link may be incomplete, or the page may no longer exist. |
| `notFound.home` | Ir al inicio | Go to the home page |

Cambia un valor existente: `welcome.perspectives.employee.eyebrow` en español, de «Empleada» a «Empleado».

- [ ] **Paso 1. Unitarias.**
  - `apps/web/test/due-date.test.ts`, con `now = 2026-11-23T02:30:00Z` (23:30 del 22 en Santiago) y estado `approved`: `2026-11-21` → `overdue`; `2026-11-22` → `today`; `2026-11-23` → `null`; `null` → `null`. Con `2026-11-21`, los tres estados abiertos dan `overdue`, y `completed` y `rejected`, `null`.
  - `apps/web/test/needed-by.test.tsx`: en `es` y `en`, con hoy simulado, el `<time>` lleva `dateTime` igual a la fecha y el aviso traducido aparece con `text-rose-800` o `text-amber-800`; en una completada no hay aviso.
  - `welcome.test.tsx`: «Empleado».
- [ ] **Paso 2.** Ejecutar esos tres archivos con `--project web`. Esperado: fallan.
- [ ] **Paso 3. Implementar** textos, `dueNotice` (con `todayIn`, `APP_TIME_ZONE` y `TERMINAL_STATUSES`) y `NeededBy` (con `formatDate`).
- [ ] **Paso 4. e2e** en `apps/web/e2e/not-found.spec.ts`, etiqueta `@desktop`:
  - `/es/no-existe`, `/en/nope`, `/es/app/no-existe` y `/es/app/solicitudes/x/y`: `page.goto` responde 404; `html[lang]`, título de la pestaña y `h1` en el idioma de la URL; «Ir al inicio» lleva a `/es` o `/en`. Fallo esperado antes: título y `h1` de Next.js.
  - `language selector leaves the 404 for the home page`: en `/es/no-existe`, elegir «English» lleva a `/en`.
- [ ] **Paso 5. Implementar la 404.** `[...rest]/page.tsx` exporta `dynamic = 'force-dynamic'` y llama a `notFound()`. `not-found.tsx` es un componente de servidor; el título se declara con `generateMetadata` en `[...rest]/page.tsx` (corregido el 2026-12-27: Next.js ignora el del `not-found` anidado), `<PublicHeader href="/" />` y la misma trama y tarjeta que `demo-expired/page.tsx`. El botón es `Button asChild` con el `Link` de `i18n/navigation`.
- [ ] **Paso 6.** Repetir el paso 2, la verificación común y `pnpm test:e2e -- --list not-found`. Esperado: todo pasa y se listan 5 casos.
- [ ] **Paso 7 (Claude).** Ejecutar `not-found` en rojo y en verde. En la salida del build, `/[locale]` y `/[locale]/demo-expired` siguen prerenderizadas y solo `[...rest]` es dinámica. Si dejan de serlo, `not-found.tsx` está leyendo el idioma de la petición y la tarea se devuelve.

**Aceptación:** `messages.test.ts` pasa sin cambios; la 404 no usa `global-not-found`; ninguna ruta existente cambia de estado.

**Commit:** `feat(web): add shared copy, due notices and a localized 404`

---

### T3: Listados en tarjetas (D1 y D2)

**Interfaces.** `RequestTable` no cambia de firma. Consume `NeededBy` y los textos de T2, y `RequestSummary.neededBy` de T1.

- [ ] **Paso 1. Unitarias** en `apps/web/test/request-list.test.tsx`:
  - la prueba de `table-fixed` espera 6 columnas, y conserva el resto;
  - `shows the needed-by date, its notice or a spoken placeholder`: tres filas `approved`, con ayer, hoy y sin fecha; se ven «Fuera de plazo» y «Vence hoy», y la tercera tiene «—» con `aria-hidden` y «No especificada» en `sr-only`;
  - `keeps explicit table semantics`: un `table`, dos `rowgroup`, seis `columnheader`, y por fila un `rowheader` y cinco `cell`, todos con atributo `role`; las etiquetas de tarjeta llevan `aria-hidden="true"`;
  - `the list region is not a scroll container`: sin `tabindex` ni `overflow-x-auto`.
- [ ] **Paso 2.** Ejecutar ese archivo. Esperado: fallan esas cuatro.
- [ ] **Paso 3. e2e** en `apps/web/e2e/list-layout.spec.ts`, etiqueta `@desktop`, en español y con un nombre de 100 letras `S`:

  | Prueba | Comprueba | Fallo esperado antes |
  | --- | --- | --- |
  | `lists never scroll sideways` | A 320, 375, 768 y 1280 px, con los tres roles: `scrollWidth <= clientWidth` en el documento, en la región del listado y en la tabla | La región se desplaza |
  | `cards show the whole software name` | A 375: la celda mide `scrollWidth <= clientWidth`, conserva `title`, su altura supera una línea y la tabla tiene 7 filas | El nombre está truncado |
  | `the card edge opens the request` | A 375: pulsar a 4 px del borde inferior izquierdo de la tarjeta abre su detalle | No navega |
  | `each card is one visible tab stop` | A 375: con el foco en FD-0005, `Tab` pasa a FD-0004. La fila enfocada tiene `outline` o `box-shadow` distinto del de otra fila | El foco solo rodea el código |
  | `the table header is visible when it fits` | A 1280: los seis `columnheader` son visibles, y la fila mide menos de 90 px de alto | Faltan columnas |

- [ ] **Paso 4. Implementar** según D1.
  - `@container` va en el contenedor exterior; las variantes son `@min-[36rem]` (dos columnas) y `@min-[58rem]` (tabla). Las anchuras de `<col>` suman como máximo `58rem`.
  - Orden de columnas: código, software, acceso, estado, requerida, creación.
  - El borde de tarjeta está en cada fila por debajo de `58rem` y en el contenedor desde ahí.
  - En tarjetas, la fila es `relative` y el enlace la cubre con `after:absolute after:inset-0`. El foco se dibuja en la fila con `has-[a:focus-visible]`. En tabla, ambos se anulan.
  - El nombre queda como texto directo de su celda: las pruebas leen ahí `title`.
- [ ] **Paso 5.** Repetir el paso 2 y la verificación común; listar el e2e. Esperado: todo pasa.
- [ ] **Paso 6 (Claude).** `list-layout`, `tour`, `demo-lifecycle` e `isolation`, y una mirada a 375, 768 y 1280 px.

**Aceptación:** un solo `<table>` en el DOM; carga, error, vacíos y «Cargar más» no cambian; `role-lists.test.tsx` y `tour.spec.ts` pasan sin tocarse.

**Commit:** `feat(web): show request lists as cards when the table does not fit`

---

### T4: Detalle, etapas y formulario (D4, D9 y D10)

**Interfaces.** Consume los textos y `NeededBy` de T2. Produce:

```ts
// apps/web/src/lib/stages.ts
export const STAGES = ['request', 'decision', 'fulfillment', 'access'] as const;
export type Stage = (typeof STAGES)[number];
export type StageState = 'done' | 'current' | 'pending' | 'stopped' | 'skipped';
export const stagesByStatus: Record<RequestStatus, Record<Stage, StageState>>;
// apps/web/src/components
export function RequestStages(props: { request: RequestDetail }): ReactNode;
export function BackLink(): ReactNode; // reads useSession; nothing until it resolves
```

- [ ] **Paso 1. Unitarias.**
  - `apps/web/test/request-stages.test.tsx`, los 5 estados por 2 idiomas: los cuatro textos accesibles de situación y la frase coinciden con la tabla de D4; `aria-current="step"` está en una sola etapa en los tres estados abiertos y en ninguna en `completed` y `rejected`. Sin técnico: «un técnico de TI» en `in_progress` y `completedUnknown` en `completed`.
  - `apps/web/test/request-detail.test.tsx`: el mock de navegación añade `Link`, `/api/v1/session` devuelve una sesión válida (una `Response` nueva por llamada) y los datos `in_progress` y `completed` llevan técnico. Casos nuevos:
    - `shows who completed the request as its technician`: «Técnico asignado» muestra a Ana Torres con `assignee: null`, y no aparece «Sin asignar»;
    - `hides technician rows on a rejected request`: ni «Técnico asignado» ni «Completada por»;
    - `omits decision and completion data that does not exist yet`: en `pending_approval` no hay fecha ni comentario de decisión, ni datos de finalización; «No especificado» sale solo en fecha requerida y comentarios, y ninguna etiqueta contiene «(opcional)»;
    - `shows the due notice`: `approved` con fecha de ayer muestra «Fuera de plazo»;
    - `keeps each status text once in main`: los 5 estados;
    - `links back to the list of the active role`: los 3 roles, con su texto y destino.
  - `apps/web/test/new-request-page.test.tsx`: como empleado, enlace «Volver a Mis solicitudes» y formulario; como aprobador, `role="alert"` con `errors.FORBIDDEN`, enlace «Ir a la Bandeja de aprobación» a `/app/approvals`, sin formulario ni enlace «Navegación».
- [ ] **Paso 2.** Ejecutar los tres archivos. Esperado: fallan los casos nuevos.
- [ ] **Paso 3. Implementar.**
  - Etapas: tarjeta entre la cabecera y las dos columnas, con `ol` nombrada por su título, cuatro columnas iguales, etiquetas `text-xs`, sin animación. Marca, punto, círculo vacío o aspa, de lucide, con `aria-hidden`.
  - `RequestStages` toma el técnico de `assignee ?? completedBy`.
  - «Completada por» aparece solo si existe. «Sin asignar» se conserva en los tres estados abiertos.
  - Borrar `requestDetail.notCompleted` de los dos archivos de textos: queda sin uso. Es el único cambio permitido ahí.
  - `ui/input.tsx`: `flex` pasa a `block`. Comprobado en Chromium el 2026-12-27: con `flex` el icono queda en mitad del campo y con `block`, en el borde derecho.
- [ ] **Paso 4.** Repetir el paso 2 y la verificación común. Esperado: todo pasa.
- [ ] **Paso 5 (Claude).** Suite e2e. Capturas del formulario y del detalle a 320, 375 y 1280 px, con los 5 estados: el icono está a la derecha y las cuatro etiquetas de etapa caben sin partirse a mitad de palabra.

**Aceptación:** `stagesByStatus` no compila si falta un estado; el foco vuelve al título tras la última acción, como antes; el aviso y la vuelta al listado ante un 403 o 404 no cambian.

**Commit:** `feat(web): show request stages and a coherent detail`

---

### T5: Guía activa y cabecera (D5, D6 y V12)

**Interfaces.** Consume `TourState` y `TourRequest` de T1 y `guide.*` de T2. Produce:

```ts
// apps/web/src/lib/guide.ts
export type GuideAction =
  | { kind: 'switch'; identity: DemoIdentity }
  | { kind: 'form' }
  | { kind: 'request'; id: string };
export type GuideStep = {
  step: 1 | 2 | 4 | 5 | 6 | 7 | 8 | 9;
  message: 'start' | 'create' | 'rejected' | 'toApprover' | 'approve' | 'toTechnician'
    | 'assign' | 'complete' | 'toEmployee' | 'review' | 'finished';
  action: GuideAction | null; // null at the destination
};
export function guideStep(
  request: TourRequest | null, identity: DemoIdentity,
  screen: { pathname: string; requestId?: string },
): GuideStep;
// apps/web/src/lib/use-identity-change.ts
export function useIdentityChange(): {
  change: (identity: DemoIdentity) => void; // no-op while any change is pending
  switching: boolean; // useIsMutating({ mutationKey: ['switch-identity'] }) > 0
  error: ApiClientError | null;
};
// apps/web/src/components/tour-guide.tsx
export function TourGuide(props: { session: SessionInfo }): ReactNode;
```

`pathname` es el patrón de `usePathname` (`/app/requests/[id]`), y `requestId`, el `id` de `useParams`.

- [ ] **Paso 1. Unitarias.**
  - `apps/web/test/guide.test.ts`: cada fila de la tabla de D5 con todas las identidades que abarca; `rejected` da el mensaje `rejected` en los pasos 1 y 2; en `/app/requests/new` el paso 2 no tiene acción; en el detalle de la solicitud seguida, los pasos 5, 7 y 8 no tienen acción, y en el de **otra** solicitud sí; `completed`, empleado y su detalle dan `finished` sin acción.
  - `apps/web/test/tour-guide.test.tsx`:
    - región con nombre `guide.label`, fuera de `main`, y un solo `aria-live="polite"`, en la instrucción;
    - plegar oculta instrucción y botón, cambia `aria-expanded` y se mantiene al cambiar de `pathname`;
    - mientras carga muestra «Cargando…»; con la consulta en error 500 no hay región y el contenido de `main` sigue visible;
    - un cambio que falla muestra su error con `role="alert"` y rehabilita el botón;
    - `both identity controls lock together`: con la petición retenida, iniciada desde la guía, el selector queda deshabilitado; iniciada desde el selector, el botón queda deshabilitado; en ambos casos hay una sola petición `PUT`;
    - al terminar el cambio, `replace` recibe el listado del rol.
  - `app-shell.test.tsx` y `tour-panel.test.tsx`: las respuestas simuladas de `/demo/tour` añaden `request: null`. Nada más.
- [ ] **Paso 2.** Ejecutar los cuatro archivos. Esperado: fallan los dos nuevos.
- [ ] **Paso 3. e2e** en `apps/web/e2e/guide.spec.ts`. Fallo esperado antes en todas: la región no existe, salvo la de cabecera, que falla por desbordamiento o pasa como regresión.
  - `completes the tour with the guide buttons in {es|en}`: solo en el proyecto `mobile`, con viewport de 375 × 812. Crea la solicitud y usa los botones de la guía para cada cambio de identidad y de pantalla; las acciones de negocio, en el detalle. En cada paso comprueba el número («Paso 4 de 9»), que en el destino no hay botón ni enlace de avance y que la página no tiene scroll horizontal. Termina con «Recorrido completado».
  - `returns to the start after a rejection`: con el aprobador activo, paso 1 con «Cambiar a Laura Méndez»; tras pulsarlo, paso 2.
  - `starts over after a reset`: recorrido completado, «Reiniciar demo» y confirmar: paso 2 con «Ir al formulario».
  - `the header fits at 320 px`: `@desktop`, 320 × 700, sin scroll horizontal en listado, formulario y detalle; el enlace de marca conserva su nombre «FlowDesk».
- [ ] **Paso 4. Implementar.**
  - Extraer la lógica de `identity-switcher.tsx` al hook y usarlo en los dos controles. Cada control muestra solo su propio error.
  - En `app-shell.tsx`, fila `guide` de la rejilla entre `context` y `main` en móvil, y entre `header` y `main` en escritorio, con fila `auto`: sin guía no deja hueco. `TourGuide` se monta una vez, así el plegado sobrevive a la navegación.
  - El nombre del botón de cambio sale de `session.identities`. Botones de 40 px de alto. En móvil, una columna; en escritorio, instrucción y botón en la misma línea.
  - El nombre de la marca lleva `max-[374px]:sr-only`.
  - `tour-panel.tsx` no se toca.
- [ ] **Paso 5.** Repetir el paso 2 y la verificación común; listar el e2e. Esperado: todo pasa.
- [ ] **Paso 6 (Claude).** `guide` y la suite completa. Capturas a 375 × 812 de la guía abierta y plegada: con ella abierta, el título de la página se ve sin desplazarse.

**Aceptación:** la guía no ejecuta acciones de negocio, no mueve el foco y no queda fija; ningún nombre accesible coincide con «Nueva solicitud», «Abrir solicitud …» o «Aprobar»; `tour.spec.ts` pasa sin cambios.

**Commit:** `feat(web): guide visitors to the next tour step`

---

### T6: Marca, accesibilidad y grabaciones (D8, D11 y D12)

**Interfaces.** Consume los textos de T2 y los nombres de botón de la guía (`guide.*`). Produce:

```ts
// apps/web/src/lib/site.ts
export const SITE_ORIGIN = 'https://flowdesk.alejandrosobarzo.cl';
export function siteMetadata(
  locale: Locale,
  text: { title: string; description: string; imageAlt: string },
): Metadata;
```

- [ ] **Paso 1. Unitaria** en `apps/web/test/site.test.ts`, por idioma: conserva `title` y `description`; `metadataBase` es `SITE_ORIGIN`; `openGraph` lleva título, descripción, `type: 'website'`, `siteName: 'FlowDesk'`, `url` igual a `SITE_ORIGIN/es` o `/en`, `locale` `es_CL` o `en_US`, e imagen `/og-es.png` o `/og-en.png` de 1200 × 630 con texto alternativo; `twitter.card` es `summary_large_image`.
- [ ] **Paso 2.** Ejecutarla. Esperado: falla. Implementar `site.ts`, usarlo en `generateMetadata` de `[locale]/layout.tsx` y repetir. Esperado: pasa.
- [ ] **Paso 3. `src/app/icon.svg`:** el símbolo de `BrandMark` en 32 × 32: cuadrado de radio 7, degradado de `#29b5e8` a `#1d6fd8` hacia abajo a la derecha, y los tres trazos de `LayersIcon` en blanco, de 20 px y centrados.
- [ ] **Paso 4. Generador** en `screenshots.spec.ts`: caso `draws the brand pieces`, etiquetas `@screenshots` y `@desktop`. Ese modo solo carga este archivo, así que `playwright.config.ts` no cambia.

  | Pieza | Cómo |
  | --- | --- |
  | `src/app/apple-icon.png`, 180 × 180 | `icon.svg` a sangre y sin transparencia: iOS recorta las esquinas |
  | `src/app/favicon.ico` | PNG de 32 × 32 con transparencia dentro de un contenedor ICO: `ICONDIR` de 6 bytes (0, 1, 1) y una entrada de 16 (32, 32, 0, 0, 1 plano, 32 bits, tamaño, desplazamiento 22) |
  | `public/og-es.png` y `og-en.png`, 1200 × 630 | Sobre `/es` o `/en` ya cargada, esperar a `document.fonts.ready` y sustituir el cuerpo por la pieza: símbolo, `welcome.title`, los cuatro `stages.names` y el dominio, con las variables CSS de la web |

  El caso comprueba las dimensiones leyendo la cabecera de cada PNG y que cada imagen Open Graph pesa menos de 300 KB.
- [ ] **Paso 5. e2e** en `apps/web/e2e/brand.spec.ts`, etiqueta `@desktop`, para `/es` y `/en`: las etiquetas de D8 con sus valores, `og:image` absoluta en `SITE_ORIGIN`; su ruta en el servidor local da 200, `image/png` y 1200 × 630. En `/es` y en `/es/demo-caducada` están enlazados `favicon.ico`, `icon.svg` y `apple-icon.png`, y los tres responden 200. Fallo esperado antes: no hay etiquetas `og:`.
- [ ] **Paso 6. `a11y.spec.ts`:** cuatro casos, `es` y `en` por 1280 × 800 y 375 × 812, todos en el proyecto de escritorio. Cada uno recorre portada, listado, formulario, detalle, bandeja, cola, 404 y demo caducada, con textos y rutas de `messages` y `paths`. El filtro de gravedad no cambia.
- [ ] **Paso 7. Grabaciones.** `screenshots.spec.ts`: en móvil, `mobile-requester-list-en.png` tras `startDemo`, antes del formulario. `demo-video.spec.ts`: los cambios de identidad y la apertura del detalle se hacen con los botones de la guía, conservando las comprobaciones, las pausas y el límite de 45 s.
- [ ] **Paso 8.** Verificación común, y `--list` de `pnpm test:e2e`, `pnpm screenshots` y `pnpm demo:video`. Esperado: 4 casos de `a11y`; el generador solo aparece en `screenshots`, y solo en escritorio.
- [ ] **Paso 9 (Claude).** En el worktree del encargo, con el entorno e2e, `pnpm screenshots -- --grep "brand pieces"`. Mirar las cuatro piezas, confirmarlas en la rama con el commit `feat(web): add generated brand images` y ejecutar `brand` y `a11y` en verde.
  - Si Next.js no enlaza los iconos, porque el diseño raíz está en `[locale]`, se devuelve la tarea para declararlos en `metadata.icons` dentro de `siteMetadata`.
  - Una infracción de axe en una pantalla de T2 a T5 se corrige en un encargo aparte, no relajando la prueba.

**Aceptación:** sin librerías nuevas; el dominio aparece en un solo módulo de `src/`; la CSP no cambia. El agente declara que no generó los binarios.

**Commit:** `feat(web): add icons, link previews and bilingual accessibility checks`

---

### T7: Imágenes, README y cierre (Claude Code)

- [ ] **Paso 1.** Con el entorno e2e, `pnpm screenshots`. Esperado: ocho PNG en `docs/assets`. Mirarlos uno a uno. Si las piezas de marca cambian solo en bytes, se descarta ese cambio.
- [ ] **Paso 2.** Con el entorno e2e, `pnpm demo:video`, y convertir a GIF con el `ffmpeg` local, a 840 px de ancho y 8 fps, como el actual:

  ```sh
  ffmpeg -y -i apps/web/demo-video/flowdesk-tour.webm -vf "fps=8,scale=840:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=5" -loop 0 docs/assets/flowdesk-tour.gif
  ```

  Esperado: menos de 5 MB y la guía legible. Si pesa más, bajar `max_colors` antes que el ancho.
- [ ] **Paso 3. README en los dos idiomas:** fila para `mobile-requester-list-en.png`, «ocho» PNG y la cobertura de axe en español e inglés a dos anchos. `docs/README.md`: ocho PNG y las piezas de marca que genera el mismo comando.
- [ ] **Paso 4. Teclado,** a 375 y 1280 px: foco visible y orden lógico en guía, tarjetas y 404. Anotar qué ocurre con el foco cuando el botón de la guía desaparece al llegar al destino.
- [ ] **Paso 5. Verificación completa:** `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` con el entorno e2e y `pnpm audit --prod --audit-level high`. Esperado: código 0.
- [ ] **Paso 6. Criterio 3 del diseño.** Esperado: sin salida.

  ```sh
  git diff --name-only feat/cimientos...feat/primera-impresion -- apps/api/drizzle packages/shared/src/error-codes.ts '*package.json' pnpm-lock.yaml
  ```

- [ ] **Paso 7.** Revisión final de la rama contra el diseño, estado e índices de `docs/`, y limpieza: contenedores, volúmenes e imágenes de `flowdesk-cierre`, worktrees y `apps/web/demo-video`.
- [ ] **Paso 8.** Push de la rama y PR, sin fusionar, según la autorización del 2026-12-27.

**Aceptación:** criterios 1 a 4 del diseño. El 5 (vista previa en LinkedIn) espera al despliegue de `v1.1.0` y se anota como pendiente.

**Commit:** `docs: refresh screenshots and the demo GIF for the first impression`

---

## Encargos

| Encargo | Lote | Tareas | Criterios de aceptación | Verificaciones |
| --- | --- | --- | --- | --- |
| E22 | 1 | T1 | `Aceptación de T1` | `Verificación común`; Claude: `--project api-integration` |
| E23 | 1 | T2 | `Aceptación de T2` | `Verificación común`; Claude: `pnpm test:e2e -- not-found` |
| E24 | 2 | T3 | `Aceptación de T3` | `Verificación común`; Claude: `pnpm test:e2e -- list-layout` |
| E25 | 2 | T4 | `Aceptación de T4` | `Verificación común`; Claude: `pnpm test:e2e` y capturas |
| E26 | 2 | T5 | `Aceptación de T5` | `Verificación común`; Claude: `pnpm test:e2e -- guide` |
| E27 | 3 | T6 | `Aceptación de T6` | `Verificación común`; Claude: `pnpm screenshots -- --grep "brand pieces"`, `pnpm test:e2e -- brand a11y` |

## Cobertura del diseño

| Diseño | Tarea |
| --- | --- |
| D1 · D2 · D3 | T3 · T1, T2, T3 y T4 · T1 |
| D4 · D5 · D6 | T4 · T5 · T1 |
| D7 · D8 · D9 | T2 · T6 · T4 |
| D10: fecha y formulario · cabecera · portada | T4 · T5 · T2 |
| D11 · D12 | T6 (y T3 y T5 a 375 px) · T6 y T7 |
| Criterios 1 y 2 · 3 · 4 · 5 | Todas y T7 · T7 · T7 · tras el despliegue |

## Dependencias nuevas

—
