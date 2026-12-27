# Plan de implementación de Cimientos (entrega 1 de v1.1.0)

[Planes](README.md) · [Diseño aprobado](../specs/2026-12-25-flowdesk-cimientos-design.md) · [Hoja de ruta](../../hoja-de-ruta.md)

Fecha: 2026-12-25. Estado: **Aprobado por el propietario el 2026-12-25**, incluida la fusión del PR #5 antes de crear la rama. G3, G4 y G5 se piden aparte.

> Los pasos usan casillas (`- [ ]`). La ejecución son encargos a Codex, uno por tarea, salvo T0 y T8, que hace Claude Code. Quien ejecuta una tarea lee también las secciones del diseño que cita.

**Goal:** Corregir los fallos H1-H4, H10, H12 y H14 de la API con pruebas que los demuestren, y hacer obligatoria y completa la CI, sin cambiar pantallas, esquema de datos ni contrato público.

**Architecture:** Cada corrección queda en el módulo que ya tiene la responsabilidad: el pool en `db/client.ts`, los textos en el paquete compartido, el reinicio en el servicio de espacios y los errores en la capa HTTP. Las pruebas nuevas van en archivos nuevos, así las existentes actúan como regresión sin tocarse.

**Tech Stack:** Node 26, Fastify 5.12, Drizzle 0.45, `pg` 8.23, Zod 4, Vitest 5, Testcontainers, GitHub Actions, Docker Compose.

**Spec:** [2026-12-25-flowdesk-cimientos-design.md](../specs/2026-12-25-flowdesk-cimientos-design.md), aprobado el 2026-12-25.

## Global Constraints

- **Base:** `main` en `e271e65` o posterior. Rama de la entrega: `feat/cimientos`.
- **Sin dependencias directas nuevas** y sin cambios en ningún `package.json`. Solo T0 puede cambiar `pnpm-lock.yaml`.
- **Sin códigos nuevos** en `packages/shared/src/error-codes.ts` ni migraciones en `apps/api/drizzle/`.
- **Ninguna prueba existente se modifica.** Si una falla, el cambio es incorrecto o el plan tiene un error: detenerse y reportar.
- **`docs/` lo edita Claude Code.** Está prohibido en todos los encargos.
- **Mensajes y comentarios del código en inglés**, como el resto del repositorio.
- **Codex no tiene Docker.** Escribe las pruebas de integración, las comprueba con `pnpm typecheck` y `pnpm lint`, y declara que no las ejecutó. Las ejecuta Claude Code (ver «Evidencia en rojo»).
- **Verificación común de cada encargo:**

  ```sh
  pnpm format:check && pnpm lint && pnpm typecheck
  pnpm exec vitest run --config vitest.workspace.ts --project shared --project api-unit --project web
  ```

  Esperado: código 0. En una máquina muy cargada, alguna prueba de `web` puede superar su límite de 5 s; se repite sola con su ruta y se anota.

## Evidencia en rojo

El diseño (§9) exige ver fallar las pruebas de reproducción sobre el código anterior.

- **Unitarias:** Codex las ejecuta antes de implementar y copia el fallo en la entrega.
- **De integración (T1, T2 y T3):** Claude Code, antes de recomendar aceptar:
  1. crea un worktree temporal en la punta entregada (`git worktree add --detach`) e instala con `pnpm install --frozen-lockfile`;
  2. restaura ahí los archivos de `src/` de la tarea desde el SHA base (`git checkout <base> -- <rutas>`);
  3. ejecuta el archivo de prueba: las de reproducción fallan por el motivo indicado y las de regresión pasan;
  4. elimina el worktree temporal y repite en el del encargo: todo pasa.
- Si una prueba de reproducción **no** falla en el paso 3, la tarea no se acepta: se detiene y se informa al propietario.

## Review Focus

Casos que el diseño implica y no detalla, cada uno con su prueba en la tarea indicada:

1. **Reiniciar mientras otro visitante ocupa la última plaza.** Quien reinicia conserva siempre su plaza y el otro recibe «demo llena». (T3)
2. **El aviso de conexión perdida no filtra datos.** `pg-pool` adjunta el cliente al error; el log solo lleva código y mensaje. (T1)
3. **IPv4 escrita como IPv6** (`::ffff:192.0.2.1`). Comparte límite con `192.0.2.1`. (T4)
4. **Error de configuración comprensible.** Con `APP_ORIGIN` mal escrito, el mensaje nombra la variable y el formato esperado. (T5)
5. **Un job cancelado u omitido no cuenta como aprobado** en `ci-ok`. (T6)

## Lotes

| Lote | Tareas | Archivos que tocan | Pruebas existentes que cambia | Depende de |
| --- | --- | --- | --- | --- |
| 0 | T0 · Preparación (Claude Code, sin encargo) | `docs/**` ya escritos; `pnpm-lock.yaml` por el PR #5 | — | Plan aprobado |
| 1 | T1 · Conexiones a PostgreSQL | `apps/api/src/db/client.ts`, `apps/api/src/server.ts`, `apps/api/test/unit/db-client.test.ts`, `apps/api/test/integration/db-client.test.ts` | — | Lote 0 |
| 1 | T2 · Carácter nulo | `packages/shared/src/schemas.ts`, `packages/shared/test/null-character.test.ts`, `apps/api/test/integration/null-character.test.ts` | — | Lote 0 |
| 1 | T3 · Reinicio atómico | `apps/api/src/demo/spaces/space.service.ts`, `apps/api/test/integration/demo-reset.test.ts` | — | Lote 0 |
| 2 | T4 · Errores del framework y límites IPv6 | `apps/api/src/http/errors.ts`, `apps/api/src/http/app.ts`, `apps/api/src/http/routes/demo.ts`, `apps/api/test/unit/http-framework-errors.test.ts`, `apps/api/test/unit/http-ipv6-limits.test.ts` | — | Lote 1 |
| 2 | T5 · `APP_ORIGIN` estricto | `apps/api/src/config.ts`, `apps/api/test/unit/config-origin.test.ts` | — | Lote 1 |
| 2 | T6 · CI, CodeQL y Dependabot | `.github/workflows/ci.yml`, `.github/workflows/codeql.yml`, `.github/dependabot.yml` | — | Lote 1 |
| 3 | T7 · Contenedores | `compose.yaml` | — | Lote 2 |
| 3 | T8 · Guía de despliegue (Claude Code, sin encargo) | `docs/despliegue/README.md`, `docs/README.md` | — | Lote 2 |
| 4 | T9 · Errores de enrutado con límite e IP real (2026-12-27) | `apps/api/src/http/app.ts`, `apps/api/src/http/errors.ts`, `apps/api/src/http/logging.ts`, `apps/api/test/unit/http-routing-errors.test.ts` | — | Lote 3 |

No hay contratos ni archivos de código compartidos entre tareas, así que el lote 0 es solo la preparación. H10 y H14 van juntos porque ambos cambian `app.ts`.

---

### T0: Preparación (Claude Code)

- [ ] **Paso 1.** Comprobar que la CI de `main` en `e271e65` terminó en verde. Al escribir este plan seguía en curso.
- [ ] **Paso 2.** Resolver `cross-spawn`. Sigue en 7.0.6 en `main`, y Dependabot abrió el **PR #5** (7.0.6 → 7.1.2, solo `pnpm-lock.yaml`), que cumple la tarea prevista en D9.
  - **Recomendado:** el propietario autoriza fusionarlo con su CI en verde, antes de crear la rama. No estaba incluido en G2.
  - Si no lo autoriza: el PR #5 queda abierto y el criterio 8 del diseño no se cumple hasta fusionarlo. No se duplica el cambio en la rama.
- [ ] **Paso 3.** `git pull --ff-only` en `main`, crear `feat/cimientos` y hacer el primer commit con la hoja de ruta, el diseño, este plan, `docs/00-inicio.md` y los índices.
- [ ] **Paso 4.** `pnpm install --frozen-lockfile`: los `node_modules` locales son anteriores al PR #4.
- [ ] **Paso 5.** `pnpm test` y `pnpm test:e2e` sobre la rama, como línea base. Esperado: todo pasa. Si falla, no se lanza ningún encargo.

**Aceptación:** la rama existe, contiene los documentos y su línea base está en verde. `pnpm audit` no informa de altas ni críticas si se fusionó el PR #5.

---

### T1: Conexiones a PostgreSQL (D1; H1 y H2)

**Interfaces.** Produce, en `apps/api/src/db/client.ts`:

```ts
export type DbOptions = {
  connectionTimeoutMs?: number;
  statementTimeoutMs?: number;
  max?: number;
  onError?: (error: Error) => void;
};
export const API_DB_TIMEOUTS = {
  connectionTimeoutMs: 5_000,
  statementTimeoutMs: 10_000,
} as const;
export function createDb(
  databaseUrl: string,
  options?: DbOptions,
): { db: Db; pool: Pool };
```

`runMigrations` no cambia: sigue llamando a `createDb(databaseUrl)` con un solo argumento, y `migrate.test.ts` ya lo exige.

- [ ] **Paso 1. Pruebas unitarias** en `apps/api/test/unit/db-client.test.ts`, sin base de datos. El cliente falso es un `EventEmitter`:
  - `applies the timeouts to the pool`: con `API_DB_TIMEOUTS`, `pool.options` contiene `connectionTimeoutMillis: 5000` y `statement_timeout: 10000`.
  - `sets no timeouts by default`: sin opciones, ambos quedan `undefined`. *(Regresión.)*
  - `reports a lost client once`: tras `pool.emit('connect', client)`, dos `client.emit('error', error)` llaman a `onError` una sola vez, con ese error.
  - `an idle pool error is handled without a second report`: `pool.emit('error', error, client)` no lanza y no llama a `onError`.
  - `errors never go unhandled without onError`: lo mismo sin opciones; no lanza.
- [ ] **Paso 2.** Ejecutar `pnpm exec vitest run --config vitest.workspace.ts --project api-unit apps/api/test/unit/db-client.test.ts`. Esperado: fallan todas menos la de regresión.
- [ ] **Paso 3. Implementar** `createDb`. El listener permanente se añade en el evento `connect` del pool. El listener `error` del pool está vacío a propósito y lleva un comentario que lo explica.
- [ ] **Paso 4. `server.ts`:** `createDb(config.databaseUrl, { ...API_DB_TIMEOUTS, onError })`. `onError` registra con `app.log.error` solo `{ code, reason: error.message }` y el texto `Database connection lost.`; **nunca el objeto de error**, porque `pg-pool` le adjunta el cliente.
- [ ] **Paso 5.** Repetir el paso 2. Esperado: todas pasan.
- [ ] **Paso 6. Pruebas de integración** en `apps/api/test/integration/db-client.test.ts`, con pools propios creados con `createDb(inject('databaseUrl'), …)` y cerrados al terminar. Nunca se termina una conexión de `getTestDb()`.

  | Prueba | Clase | Comprueba | Fallo esperado antes |
  | --- | --- | --- | --- |
  | `survives losing an idle connection` | Reproducción | Obtener `pg_backend_pid()`, terminarlo con `pg_terminate_backend` desde otro pool; `onError` se llama una vez y la siguiente consulta responde | Error sin capturar |
  | `survives losing a connection inside a transaction` | Reproducción | Igual, terminando el backend entre dos consultas de `db.transaction`: la transacción se rechaza, un solo aviso, y la siguiente consulta responde | Error sin capturar |
  | `cancels statements over the limit` | Reproducción | `statementTimeoutMs: 100` y `pool.query('SELECT pg_sleep(2)')` se rechaza con `code: '57014'` | La consulta termina bien |
  | `fails fast when the pool is exhausted` | Reproducción | `max: 1`, `connectionTimeoutMs: 2_000` y un cliente retenido: otra consulta se rechaza por tiempo antes de 2,5 s (tiempos ampliados en E19, 2026-12-26) | La consulta no termina |
  | `migrations run without a statement timeout` | Regresión | En una base temporal, `runMigrations(url, carpeta)` aplica una migración que lanza un error si `current_setting('statement_timeout') <> '0'`. Límite de la prueba: 30 s (E19) | Pasa |

  La base temporal evita escribir en la tabla de migraciones de la base compartida. Se borra al terminar, igual que la carpeta temporal.
- [ ] **Paso 7.** Verificación común. Claude Code ejecuta además la evidencia en rojo y `pnpm exec vitest run --config vitest.workspace.ts --project api-integration`. Esperado: todo pasa y Vitest no informa de errores sin capturar.

**Aceptación:** las pruebas anteriores pasan; `migrate.ts` y `migrate.test.ts` no cambian; ninguna variable de entorno nueva. El criterio 3 del diseño (reiniciar PostgreSQL) se comprueba en T7.

**Commit:** `fix(api): survive lost database connections and bound waits`

---

### T2: Carácter nulo (D2; H3)

**Interfaces.** Sin firmas nuevas. En `packages/shared/src/schemas.ts`, las funciones internas `text` y `optionalText` añaden una comprobación con el mensaje `invalid_characters`. La API lo devuelve como código de campo `custom`, porque `errors.ts` no lo conoce; no se modifica `errors.ts`.

- [ ] **Paso 1. Pruebas unitarias** en `packages/shared/test/null-character.test.ts`. Con `\u0000` en medio de un texto por lo demás válido, `safeParse(...).success` es `false`:
  - `softwareName`, `justification`, `comments` y `accessDetail` (con `accessLevel: 'other'`) de `buildCreateRequestSchema`;
  - `comment` de `approveSchema`, `reason` de `rejectSchema` y `releaseSchema`, `note` de `completeSchema`;
  - `q` de `listQuerySchema`.
  - *Regresión:* los mismos valores con salto de línea, tabulador y emoji se aceptan.
- [ ] **Paso 2.** Ejecutar `pnpm exec vitest run --config vitest.workspace.ts --project shared`. Esperado: fallan las nueve primeras y pasa la regresión.
- [ ] **Paso 3. Implementar** con `includes('\u0000')`; una expresión regular choca con `no-control-regex` de ESLint. En `optionalText`, `null` sigue siendo válido.
- [ ] **Paso 4.** Repetir el paso 2. Esperado: todo pasa.
- [ ] **Paso 5. Pruebas de integración** en `apps/api/test/integration/null-character.test.ts`, con `newVisitor` y la preparación de `routes-requests.test.ts`:
  - `POST /requests` con el carácter en `softwareName`: 400, `VALIDATION_ERROR` y `details.fields.softwareName` igual a `['custom']`;
  - aprobar, rechazar, devolver y completar con el carácter en su texto: 400, y la solicitud conserva su estado y su `version`;
  - `GET /requests?view=mine&q=a%00b`: 400.

  Fallo esperado antes: 500 en todas.
- [ ] **Paso 6.** Verificación común, y evidencia en rojo a cargo de Claude Code.

**Aceptación:** ninguna petición con `U+0000` llega a PostgreSQL; `error-codes.ts`, `errors.ts` y los mensajes de la web no cambian.

**Commit:** `fix(shared): reject null characters in free text`

---

### T3: Reinicio atómico (D3; H4)

**Interfaces.** `DemoSpaceService.create(locale)` y `reset(session, locale)` conservan su firma. Internamente comparten un método privado que recibe la transacción:

```ts
private async createIn(
  tx: Tx,
  locale: Locale,
  now: Date,
): Promise<{ token: string; hardExpiresAt: Date }>
```

Orden dentro de la transacción: bloqueo de capacidad (clave `1178882896`, sin cambios) → en `reset`, cierre del espacio anterior → `createIn` (recuento de capacidad e inserciones). `now` se lee **después** de obtener el bloqueo y es el mismo para el cierre y la creación.

- [ ] **Paso 1. Pruebas de integración** en `apps/api/test/integration/demo-reset.test.ts`, con la preparación de `demo-session.test.ts`:

  | Prueba | Clase | Comprueba | Fallo esperado antes |
  | --- | --- | --- | --- |
  | `a rejected reset keeps the previous space` | Reproducción | Dos espacios activos y un servicio con `maxActiveSpaces: 1`: `reset` del primero se rechaza con `DemoCapacityError`; `resolve(token)` sigue en `ok` y hay 2 espacios, ambos `active` | La sesión queda `expired` |
  | `a reset keeps its slot against a concurrent create` | Regresión | `maxActiveSpaces: 1` y un espacio: `Promise.allSettled([reset, create])` da `reset` cumplido y `create` rechazado por capacidad; queda 1 espacio activo | Puede pasar o fallar según el orden: no es prueba de reproducción |

- [ ] **Paso 2. Implementar.**
- [ ] **Paso 3.** Verificación común. Claude Code ejecuta la evidencia en rojo y las pruebas `demo-session`, `demo-limits`, `routes-demo-session` y `cleanup`, sin cambios. Esperado: todo pasa.

**Aceptación:** `reset` abre una sola transacción y el bloqueo es su primera sentencia. `routes/demo.ts` no cambia, conforme al límite de la garantía descrito en D3.

**Commit:** `fix(api): reset the demo space atomically`

---

### T4: Errores del framework y límites IPv6 (D4 y D6; H10 y H14)

**Interfaces.** Produce, en `apps/api/src/http/errors.ts`:

```ts
export function sendFrameworkError(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply,
): void;
```

| Código de Fastify | Estado | Código público | Mensaje |
| --- | --- | --- | --- |
| `FST_ERR_BAD_URL` | 400 | `VALIDATION_ERROR` | `Invalid URL.` |
| `FST_ERR_MAX_PARAM_LENGTH` | 414 | `VALIDATION_ERROR` | `URL parameter is too long.` |
| Cualquier otro | 500 | `INTERNAL_ERROR` | El actual, con `requestId` |

`app.ts` la pasa como `frameworkErrors`. En el manejador existente, `FST_ERR_CTP_INVALID_CONTENT_LENGTH` se añade al grupo de 400 con el mensaje `Invalid request body.`; los demás no cambian.

- [ ] **Paso 1. Pruebas** en `apps/api/test/unit/http-framework-errors.test.ts`, con la preparación de `http-foundation.test.ts`. Todas comprueban estado, `error.code` y que el cuerpo solo tiene `error` con `code`, `message` y `details`:
  - `GET /api/v1/requests/%ZZ`: 400, y el cuerpo no contiene `%ZZ`;
  - `GET /api/v1/requests/` seguido de 101 letras `a`: 414;
  - `POST /api/v1/demo/spaces` con origen y JSON válidos y `content-length: 99`: 400.
- [ ] **Paso 2. Pruebas** en `apps/api/test/unit/http-ipv6-limits.test.ts`, con `remoteAddress` de `inject` y las sesiones y espacios simulados como en `http-routes.test.ts`:

  | Límite | Preparación | A y B del mismo `/64` | A y C de otro `/64` |
  | --- | --- | --- | --- |
  | General | `rateLimitPerMin: 1`, sin cookie | La segunda da 429 | 200 |
  | Global por IP | `ipRateLimitPerMin: 1`, una cookie distinta en cada petición | La segunda da 429 | 200 |
  | Creación de espacios | `spacesPerIpHour: 1`, sin cookie | La segunda da 429 | 201 |

  A = `2001:db8:1:1::1`, B = `2001:db8:1:1:ffff::2`, C = `2001:db8:1:2::1`. La columna C es regresión. Además, `::ffff:192.0.2.1` y `192.0.2.1` comparten el límite global (reproducción).
- [ ] **Paso 3.** Ejecutar `pnpm exec vitest run --config vitest.workspace.ts --project api-unit`. Esperado: fallan las de reproducción; pasan las de C y todas las anteriores.
- [ ] **Paso 4. Implementar.** Las tres claves por IP (`ip:` dos veces en `app.ts`, `demo-spaces:` en `routes/demo.ts`) usan `normalizeIP(request.ip)`, exportada por `@fastify/rate-limit`, sin segundo argumento. Los prefijos no cambian.
- [ ] **Paso 5.** Repetir el paso 3 y la verificación común. Esperado: todo pasa.

**Aceptación:** los tres casos H10 usan el formato común; las pruebas de `trustProxy` e IPv4 existentes pasan sin cambios. `logging.ts` no se toca.

**Commit:** `fix(api): use one error format and limit IPv6 by subnet`

---

### T5: `APP_ORIGIN` estricto (D5; H12)

**Interfaces.** `loadConfig` no cambia de firma. `APP_ORIGIN` exige protocolo `http:` o `https:` y que el valor sea idéntico a `new URL(valor).origin`. Mensaje: `APP_ORIGIN must be an exact http(s) origin, for example https://flowdesk.example.com`. Conserva su valor por defecto.

- [ ] **Paso 1. Pruebas** en `apps/api/test/unit/config-origin.test.ts`:
  - *Reproducción*, se rechazan y el error contiene `APP_ORIGIN must be an exact`: `https://flowdesk.example.com/`, `https://flowdesk.example.com/es`, `https://flowdesk.example.com:443`, `http://localhost:80`, `https://Flowdesk.example.com`, `ftp://flowdesk.example.com`.
  - *Regresión*, se aceptan sin cambios: `http://localhost:3000`, `http://localhost:3100`, `http://127.0.0.1:8080`, `https://flowdesk.example.com`.
- [ ] **Paso 2.** Ejecutar `pnpm exec vitest run --config vitest.workspace.ts --project api-unit apps/api/test/unit/config-origin.test.ts`. Esperado: fallan las seis primeras.
- [ ] **Paso 3. Implementar** la comprobación sin que un valor que no sea URL provoque una excepción distinta de `ZodError`.
- [ ] **Paso 4.** Repetir el paso 2, `config.test.ts` y la verificación común. Esperado: todo pasa.

**Aceptación:** la API no arranca con un origen inexacto y el mensaje dice qué corregir. No se normaliza el valor.

**Commit:** `fix(api): require an exact APP_ORIGIN`

---

### T6: CI, CodeQL y Dependabot (D7, D8 y D9)

**`.github/workflows/ci.yml`**

- Disparadores: `push` con `branches: [main]`, y `pull_request` sin filtros. Sin `paths-ignore`.
- Concurrencia, a nivel de workflow:

  ```yaml
  concurrency:
    group: ci-${{ github.event_name == 'pull_request' && github.ref || github.run_id }}
    cancel-in-progress: ${{ github.event_name == 'pull_request' }}
  ```

- Jobs:

  | Job | Depende de | `timeout-minutes` | Cambio |
  | --- | --- | --- | --- |
  | `checks` | — | 15 | Caché de pnpm |
  | `audit` | — | 10 | Nuevo: `pnpm audit --prod --audit-level high`, sin instalar dependencias |
  | `e2e` | `checks` | 20 | Caché de pnpm |
  | `images` | — | 20 | Se quita su `if`; sigue con `push: false` |
  | `ci-ok` | `checks`, `audit`, `e2e`, `images` | 5 | Nuevo |
  | `publish` | `ci-ok` | 20 | Conserva su `if`, permisos y etiquetas |

- `ci-ok` usa `if: always()`, no descarga el código y falla si algún resultado no es exactamente `success`:

  ```yaml
  env:
    RESULTS: ${{ join(needs.*.result, ' ') }}
  run: |
    echo "$RESULTS"
    for result in $RESULTS; do
      [ "$result" = success ] || exit 1
    done
  ```

- Caché: después de `corepack enable`, un paso obtiene `pnpm store path --silent` y `actions/cache` guarda esa ruta con clave `pnpm-${{ runner.os }}-${{ hashFiles('pnpm-lock.yaml') }}` y prefijo de restauración `pnpm-${{ runner.os }}-`.
- Permisos globales: siguen en `contents: read`. Solo `publish` tiene `packages: write`.

**`.github/workflows/codeql.yml`**: `pull_request`, `push` en `main` y una ejecución semanal. Matriz `javascript-typescript` y `actions`, con `build-mode: none`. `timeout-minutes: 15`. Permisos: `contents: read`, `actions: read` y `security-events: write`.

**Acciones fijadas**, con el formato `uses: <acción>@<SHA> # <versión>`. SHA consultados en GitHub el 2026-12-25:

| Acción | Versión | SHA |
| --- | --- | --- |
| `actions/checkout` | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-node` | v7.2.0 | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| `actions/cache` | v6.1.0 | `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` |
| `actions/upload-artifact` | v7.0.2 | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| `docker/setup-buildx-action` | v4.4.1 | `f87e5991a6d7451dcb8d9637bfbc97413f497069` |
| `docker/build-push-action` | v7.4.0 | `c3c9e263c25d99ce0380d002d59b67737d91b0dc` |
| `docker/login-action` | v4.8.0 | `8aa5831fb8d48d8f76594c7ddde61ae58019f550` |
| `github/codeql-action/init` y `/analyze` | v4.39.7 | `536ab0cf61cdc964bbc218ac93b5274e7c297b2c` |

**`.github/dependabot.yml`**: entrada nueva `docker-compose` en `/`, con la misma programación, límite, prefijo y grupo que las demás, y `ignore` de `postgres` para `version-update:semver-major`.

- [ ] **Paso 1.** Aplicar los tres archivos.
- [ ] **Paso 2.** Comprobar que no quedan acciones sin fijar. Esperado: sin salida.

  ```sh
  grep -rnE 'uses: ' .github/workflows | grep -vE '@[0-9a-f]{40} # v[0-9]'
  ```

- [ ] **Paso 3.** `pnpm format:check` (valida también la sintaxis YAML) y `pnpm audit --prod --audit-level high`. Esperado: código 0 en ambos.
- [ ] **Paso 4.** Claude Code comprueba los SHA contra las etiquetas con `gh api repos/<acción>/commits/<versión> --jq .sha`. Esperado: coinciden.

**Aceptación en el encargo:** los pasos 2 a 4. **Aceptación real, en G3**, porque un workflow solo se demuestra en GitHub:

1. En el PR, cada job se ejecuta una vez, `ci-ok` queda en verde, `images` se ejecuta y `publish` se omite.
2. Un commit con un fallo deliberado (una aserción falsa en una prueba de `shared`) deja `ci-ok` en **failure**, no en *skipped*. Con él, `e2e` se omite: eso prueba el punto 5 del Review Focus.
3. El commit que lo revierte lo devuelve a verde.
4. CodeQL termina en ambos lenguajes, sin alertas altas o críticas sin tratar.

**Commit:** `ci: require one complete result and pin actions`

---

### T7: Contenedores (D10)

Cambios en `compose.yaml`:

| Servicio | Logs `json-file`, `max-size: 10m`, `max-file: '3'` | `no-new-privileges:true` y `cap_drop: [ALL]` | `read_only: true` y `tmpfs: [/tmp]` |
| --- | --- | --- | --- |
| `api` y `migrate` | Sí | Sí | Sí |
| `web` | Sí | Sí | No: Next.js escribe su caché |
| `postgres` | Sí | No | No |
| `caddy` (perfil local) | Sí | No | No |

Los logs se definen una vez en un ancla `x-logging`. Lo común de `api` y `migrate` va en el ancla `x-api-image` que ya comparten. `compose.dev.yaml` no cambia.

- [ ] **Paso 1. Implementar.** Verificación de Codex: `pnpm format:check`, y declarar que no ejecutó Compose.
- [ ] **Paso 2.** Claude Code valida con `docker compose --profile migrate --profile local-proxy config --quiet`. Esperado: código 0.
- [ ] **Paso 3.** Claude Code sigue la «Prueba local desde cero» de la [guía](../../despliegue/README.md), con un nombre de proyecto propio (`-p flowdesk-cimientos`) y un `.env` exclusivo. Esperado: la migración termina con código 0, todos los servicios quedan saludables y `tour` pasa entero.
- [ ] **Paso 4.** Con ese entorno en marcha, reiniciar PostgreSQL:

  ```sh
  docker compose -p flowdesk-cimientos restart postgres
  docker inspect -f '{{.RestartCount}} {{.State.StartedAt}}' "$(docker compose -p flowdesk-cimientos ps -q api)"
  ```

  Esperado: ambos valores son iguales antes y después, `/api/v1/health` vuelve a 200 sin intervención, y el log de la API contiene `Database connection lost.` sin contraseña ni URL de conexión.
- [ ] **Paso 5.** `docker inspect` confirma en `api` la raíz de solo lectura y las capacidades retiradas, y en los servicios la rotación de logs. Al terminar, detener solo ese proyecto.

**Aceptación:** criterios 3 y 4 del diseño. Si un servicio no arranca con el endurecimiento, no se retira en silencio: se informa qué permiso necesita.

**Commit:** `build: rotate logs and harden containers`

---

### T8: Guía de despliegue (Claude Code)

- [ ] **Paso 1. `docs/despliegue/README.md`:**
  - «Imágenes y CI»: las imágenes se construyen en cada PR y en `main`, no en cada push; `publish` depende de `ci-ok`; `latest` puede no ser la última versión y no se usa para desplegar.
  - «Actualización y vuelta atrás»: antes de actualizar, guardar la etiqueta **y** el `compose.yaml` anteriores; actualizar a esta versión exige copiar el `compose.yaml` nuevo; volver atrás restaura ambos juntos.
  - «Variables»: un `APP_ORIGIN` inexacto impide arrancar la API; comprobarlo antes de actualizar.
  - «Consumo medido»: cerrar el pendiente de cabeceras duplicadas, verificado en producción el 2026-12-25.
- [ ] **Paso 2. `docs/README.md`:** la frase de CI menciona la auditoría de dependencias, las imágenes y `ci-ok`.
- [ ] **Paso 3.** Contrastar cada afirmación con `ci.yml` y `compose.yaml` integrados. Esperado: ninguna contradicción, y ningún dato del servidor.

**Aceptación:** los cuatro puntos de D10 están en la guía.

---

### T9: Errores de enrutado con límite e IP real (D11; R1)

Enmienda del 2026-12-27. **Aprobado el 2026-12-27 por delegación del propietario; ratificado por él el 2026-12-27**. Lee [§13 del diseño](../specs/2026-12-25-flowdesk-cimientos-design.md#13-enmienda-del-2026-12-27-d11). Las Global Constraints se mantienen.

**Archivos permitidos:** `apps/api/src/http/app.ts`, `apps/api/src/http/errors.ts`, `apps/api/src/http/logging.ts` y el nuevo `apps/api/test/unit/http-routing-errors.test.ts`. Ningún otro.

**Interfaces.** `buildApp` no cambia de firma. `sendFrameworkError` (T4) desaparece y sus dos respuestas pasan a ser `HttpError` con el mismo estado, código y mensaje. `serializeRequest` acepta un `originalUrl?: string` opcional y lo prefiere a `url`.

- [ ] **Paso 1. Pruebas** en `apps/api/test/unit/http-routing-errors.test.ts`, con `inject` y `remoteAddress: '127.0.0.1'`. Todas, salvo la última, se repiten con `/api/v1/requests/%ZZ` (400) y con `/api/v1/requests/` seguido de 101 letras `a` (414):

  | Prueba | Clase | Comprueba | Fallo esperado antes |
  | --- | --- | --- | --- |
  | `consumes the client IP budget` | Reproducción | `trustProxyCidr: '127.0.0.1/32'`, `ipRateLimitPerMin: 1`. Con `x-forwarded-for: 198.51.100.1`, la primera da su error y la segunda 429 `RATE_LIMITED`; una ruta desconocida desde esa IP también da 429; desde `198.51.100.2` vuelve a dar su error | La segunda da 400 o 414 |
  | `ignores forwarded IPs from an untrusted peer` | Reproducción | `trustProxyCidr: null`, `ipRateLimitPerMin: 1`: dos peticiones con `x-forwarded-for` distinto; la segunda da 429 | La segunda da 400 o 414 |
  | `logs the client IP once behind a trusted proxy` | Reproducción | Una sola línea `incoming request`; `serializeRequest` de su petición da método, la URL recibida e IP `198.51.100.0/24` | La IP es `127.0.0.0/24` |
  | `logs the peer IP without a trusted proxy` | Regresión | Igual, con `trustProxyCidr: null`: IP `127.0.0.0/24` | Pasa |
  | `keeps the error for a POST without Origin` | Regresión | 400 o 414, no 403 | Pasa |
  | `handles a method without routes` | Regresión | `PATCH /%ZZ` da 400 | Pasa |

  Para ver el log sin escribir en la salida, espiar `app.log.child` y devolver un logger falso que recoja las llamadas a `info`.
- [ ] **Paso 2.** Ejecutar `pnpm exec vitest run --config vitest.workspace.ts --project api-unit apps/api/test/unit/http-routing-errors.test.ts`. Esperado: 6 fallan (las tres de reproducción, con cada URL) y 5 pasan. Copiar el fallo en la entrega. Si una de reproducción no falla, detenerse y reportar.
- [ ] **Paso 3. Implementar** en `app.ts`:
  - un `WeakMap` de `IncomingMessage` a `HttpError`, propio de cada `buildApp`;
  - `routerOptions.onBadUrl` y `routerOptions.onMaxParamLength` en lugar de `frameworkErrors`: guardan un `HttpError` nuevo, copian `req.url` en `req.originalUrl`, ponen `req.url = '/'` y llaman a `app.routing(req, res)`, con un comentario que explique por qué;
  - en el hook `onRequest` que ya aplica `limitIp`, después del límite, lanzar el error guardado si existe. Sin hook nuevo.
- [ ] **Paso 4.** En `errors.ts`, retirar `sendFrameworkError` y los tipos que queden sin uso. En `logging.ts`, usar `originalUrl ?? url`.
- [ ] **Paso 5.** Repetir el paso 2 y la verificación común. Esperado: 11 de 11 y código 0. `http-framework-errors`, `http-ipv6-limits`, `http-foundation` y `http-logging` pasan sin cambios.
- [ ] **Paso 6.** Claude Code ejecuta `--project api-integration` si hay Docker con la imagen de PostgreSQL. Si no, lo cubre el job `checks` del PR (G3).

**Aceptación:**

1. La URL mal codificada y el parámetro demasiado largo consumen el mismo límite por IP que las rutas desconocidas.
2. El límite y el log usan la IP del cliente solo si el proxy es de confianza, y la IP se registra truncada.
3. El 400 y el 414 conservan cuerpo y mensaje; ninguna prueba existente se modifica.
4. `git diff --name-only` solo muestra los cuatro archivos permitidos.

**Commit:** `fix(api): apply the IP limit and client IP to routing errors`

---

## Cierre de la entrega

1. Con los tres lotes integrados, Claude Code ejecuta en `feat/cimientos` la verificación común, `pnpm test`, `pnpm test:e2e` y `pnpm audit`.
2. Revisión final de toda la rama contra el diseño.
3. Comprobación del criterio 10. Esperado: sin salida.

   ```sh
   git diff --name-only main...feat/cimientos -- apps/api/drizzle packages/shared/src/error-codes.ts '*package.json'
   ```

4. **G3, G4 y G5** se piden al propietario por separado, en ese orden y con el alcance que fija la sección 7 del diseño. Aprobar este plan no las autoriza.

## Cobertura del diseño

| Diseño | Tarea |
| --- | --- |
| D1 (H1, H2) · D2 (H3) · D3 (H4) | T1 · T2 · T3 |
| D4 (H10) y D6 (H14) · D5 (H12) | T4 · T5 |
| D7, D8 y Dependabot de D9 · `cross-spawn` de D9 | T6 · T0 |
| D10 | T7 y T8 |
| D11 (R1) | T9 |
| Criterios 1 y 2 · 3 y 4 · 5, 6 y 7 · 8 · 9 · 10 | Todas y cierre · T7 · T6 en G3 · T0 y cierre · G5 · cierre |

## Dependencias nuevas

—
