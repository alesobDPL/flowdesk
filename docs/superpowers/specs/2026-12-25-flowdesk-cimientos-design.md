# FlowDesk: cimientos (entrega 1 de v1.1.0)

- **Fecha:** 2026-12-25
- **Estado:** **Aprobado por el propietario el 2026-12-25**, con la cobertura fuera y una segunda revisión independiente favorable. Autoriza escribir el plan; la implementación espera la aprobación del plan.
- **Acciones de GitHub autorizadas ese día:** solo G1 y G2 (§7), ejecutadas el 2026-12-25. G3, G4 y G5 se piden aparte.
- **Parte de:** [diseño del MVP](2026-11-22-flowdesk-mvp-design.md), que sigue vigente salvo donde aquí se indique.

## 1. Intención

La demo está publicada y funciona, pero una auditoría del código encontró fallos que aparecen cuando algo va mal: se reinicia la base de datos, llega un texto con un carácter no admitido o falla un reinicio de la demo. Además, la CI no es obligatoria para fusionar y nadie recibe avisos de dependencias vulnerables. Esta entrega corrige ambas cosas antes de añadir pantallas y funciones nuevas.

## 2. Objetivos y no objetivos

**Objetivos**

- La API sobrevive a la pérdida de conexiones con PostgreSQL y no deja consultas esperando sin límite.
- Una entrada inválida devuelve un 4xx con el formato de error común, nunca un 500.
- Reiniciar la demo es atómico en la base de datos: si el cambio de espacio falla, se conserva el anterior (alcance exacto en D3).
- Ningún cambio llega a `main` sin CI en verde, y las dependencias vulnerables avisan solas.
- Los contenedores tienen logs acotados y menos privilegios.

**No objetivos**

- Cambios visuales, estados o acciones nuevas, y migraciones de esquema.
- Cobertura de pruebas (ver sección 8), releases, observabilidad, escaneo de imágenes y OpenAPI.
- Despliegue automático o cualquier actuación en el servidor.
- Reintentos automáticos de consultas o alta disponibilidad.
- Tratar dos reinicios simultáneos de la misma sesión: hoy pueden crear dos espacios, la interfaz ya bloquea el doble clic y el límite por IP lo acota.

## 3. Restricciones

- Sin dependencias directas nuevas ni códigos de error nuevos en el contrato público (`packages/shared/src/error-codes.ts`).
- Test primero. Las pruebas existentes no se debilitan.
- Node 26, pnpm mediante corepack y PostgreSQL 18, como hoy.
- Repo público: ningún dato del servidor en código ni documentación.

## 4. Evidencia de partida

«Comprobado» significa ejecutado o leído en el código. «Por reproducir» exige una prueba que falle antes de corregir.

| Id | Problema | Dónde | Evidencia |
| --- | --- | --- | --- |
| H1 | Perder una conexión con PostgreSQL puede tumbar el proceso | `apps/api/src/db/client.ts` | Comprobado: el pool no tiene listener `error`. `pg-pool` retira el suyo al prestar un cliente y las transacciones de Drizzle no añaden otro. Por reproducir: la caída |
| H2 | Conectar y consultar no tienen límite de tiempo | `apps/api/src/db/client.ts` | Comprobado: opciones sin definir. Por reproducir: la espera |
| H3 | Los textos aceptan el carácter nulo (`U+0000`), que PostgreSQL no admite | `packages/shared/src/schemas.ts` | Comprobado: el esquema lo acepta. Por reproducir: el 500 |
| H4 | El reinicio cierra el espacio y crea otro en transacciones distintas | `apps/api/src/demo/spaces/space.service.ts` | Comprobado en el código. Por reproducir: la sesión perdida |
| H10 | Dos errores del framework no usan el formato común | `apps/api/src/http/errors.ts`, `app.ts` | Comprobado con `inject`: `Content-Length` incorrecto da 500 y una URL mal codificada devuelve el JSON propio de Fastify |
| H12 | `APP_ORIGIN` con barra final se acepta y después bloquea todas las mutaciones | `apps/api/src/config.ts` | Comprobado: arranca. El 403 se deduce de la comparación exacta en `origin-guard.ts` |
| H14 | Los límites por IP usan la IPv6 completa, que un visitante puede rotar | `apps/api/src/http/app.ts`, `routes/demo.ts` | Comprobado en el código. Sin efecto hoy: el dominio no tiene registro AAAA |

## 5. Decisiones: API

### D1. Conexiones a PostgreSQL (H1, H2)

- `createDb` acepta un segundo parámetro opcional con los límites de tiempo y una función `onError`. Sin él conserva el comportamiento actual, salvo que un error de conexión nunca queda sin listener.
- Se cubren **los dos casos**: el listener del pool (cliente ocioso) y uno permanente por cliente, añadido en el evento `connect` (cliente prestado dentro de una transacción). Cubrir solo el pool dejaría viva la mitad del fallo.
- **Un aviso por conexión perdida.** Un mismo corte puede emitir `error` varias veces, en el cliente y en el pool. Solo avisa el listener del cliente y solo la primera vez; el del pool existe para que el evento no quede sin capturar y no registra nada.
- `server.ts` registra el error con el logger de la aplicación, sin la URL de conexión. El pool descarta el cliente roto y abre otro cuando hace falta.
- Valores para la API: 5 s para conectar y 10 s por consulta (`statement_timeout`). Son constantes, no variables de entorno.
- **Las migraciones no llevan `statement_timeout`:** una migración legítima puede tardar más.
- Al agotarse un tiempo, la petición devuelve el 500 actual con `requestId`. `/health` ya devuelve 503.

Límite conocido: `statement_timeout` lo aplica el servidor. No cubre una red que deja de responder sin cerrar la conexión.

Alternativas descartadas:

- *Dejar que el proceso caiga y Docker lo reinicie:* corta las peticiones en curso y oculta la causa.
- *Capturar `uncaughtException`:* taparía errores no relacionados.
- *`query_timeout` del cliente:* abandona la consulta, pero puede devolver al pool una conexión todavía ocupada.

### D2. Carácter nulo (H3)

`text` y `optionalText`, por donde pasan todos los textos libres y la búsqueda, rechazan `U+0000`. La API responde 400 `VALIDATION_ERROR` con el campo afectado. La web no añade un código ni una traducción: ante un código de campo desconocido muestra el texto de `validation.required` («Completa este campo con un valor válido»). No explica la causa exacta, y se acepta porque ese carácter no se escribe con un teclado.

Alternativas descartadas: *eliminar el carácter en silencio*, porque guardaría algo distinto de lo enviado; y *traducir el error de PostgreSQL a 400*, porque llega tarde y depende del controlador.

### D3. Reinicio atómico (H4)

`reset` ejecuta en **una sola transacción** el bloqueo de capacidad, el cierre del espacio anterior y la creación del nuevo. El bloqueo se toma primero, igual que en `create`, para mantener un único orden. `create` y `reset` comparten la misma función interna, que recibe la transacción. Si algo falla antes de confirmar la transacción, el espacio y la cookie anteriores siguen siendo válidos.

**Límite de la garantía:** después de confirmar, la ruta lee la sesión nueva para componer la respuesta (`created()` en `routes/demo.ts`). Si esa lectura o el envío fallan, el espacio anterior ya está cerrado y el visitante debe empezar otra demo, como hoy. Mover las lecturas dentro de la transacción no lo elimina, porque la respuesta aún puede perderse, y obligaría a que el servicio de sesiones aceptara transacciones.

Alternativa descartada: *crear primero y cerrar después*. Con la demo llena, impediría reiniciar a quien ya ocupa una plaza.

### D4. Errores del framework (H10)

- `FST_ERR_CTP_INVALID_CONTENT_LENGTH` pasa a 400 `VALIDATION_ERROR`.
- La opción `frameworkErrors` de Fastify devuelve el formato común para la URL mal codificada (400) y el parámetro demasiado largo (414), sin repetir la URL recibida.
- Se mantiene la lista explícita de códigos. *Aceptar cualquier error `FST_ERR_*` con estado 4xx* se descarta: algunos son errores de programación y deben seguir siendo 500.

### D5. `APP_ORIGIN` estricto (H12)

La configuración solo acepta un origen `http` o `https` exacto, es decir, igual a su propio `URL.origin`: sin barra final, ruta ni puerto por defecto. Si no lo es, la API no arranca y el mensaje nombra la variable. *Normalizarlo en silencio* se descarta: la guía ya exige el valor exacto y conviene un fallo visible al desplegar.

### D6. Límites por subred IPv6 (H14)

Los tres generadores de clave por IP usan `normalizeIP`, que ya exporta `@fastify/rate-limit`, con su prefijo por defecto `/64`. IPv4 no cambia.

## 6. Decisiones: cadena de entrega

### D7. CI

- **Disparadores:** `push` solo en `main`, y `pull_request`. Hoy cada PR ejecuta checks y e2e dos veces.
- **Concurrencia:** en los PR, un grupo por referencia y con cancelación: un commit nuevo sustituye a la ejecución anterior. En `main`, un grupo único por ejecución (`github.run_id`), de modo que ninguna se cancela y cada SHA conserva su imagen, que es lo que se despliega. Un grupo compartido en `main` no sirve ni sin cancelación: GitHub descarta la ejecución *pendiente* cuando llega otra. `queue: max` lo evitaría, pero no se puede combinar con la cancelación que se quiere en los PR. Consecuencia aceptada: con dos ejecuciones simultáneas, `latest` puede quedar en la que termine última; no se usa para desplegar.
- **Tiempo máximo:** 15 minutos en `checks`, 10 en `audit`, 5 en `ci-ok` y 20 en `e2e`, `images` y `publish`. La CI completa tarda hoy menos de 5.
- **Caché:** almacén de pnpm con `actions/cache`, con clave según `pnpm-lock.yaml`. Se conserva corepack y se evita sumar otra acción de terceros.
- **Imágenes:** `images` se ejecuta también en los PR, sin publicar. Hoy solo lo hace en `push`, y al limitar ese disparador dejaría de proteger los PR.
- **Auditoría:** un job propio, `audit`, ejecuta `pnpm audit --prod --audit-level high` y bloquea. Va separado para distinguir un aviso nuevo de un fallo del código. Los avisos en herramientas de desarrollo llegan por Dependabot y no bloquean.
- **Resultado único:** un job final `ci-ok`, con `if: always()`, exige que `needs.<job>.result` sea `success` en `checks`, `audit`, `e2e` e `images`. Sin `always()` se omitiría al fallar otro job, y GitHub da por bueno un job omitido. Es el único check que exigirá GitHub, así renombrar jobs no rompe la regla. `publish` depende de él.
- **Acciones fijadas por SHA**, con la versión en un comentario que Dependabot actualiza.

No se excluyen los cambios de solo documentación: con un check obligatorio, un PR cuya CI no se ejecuta queda bloqueado. El coste son unos minutos de CI y una imagen idéntica adicional.

### D8. Análisis de código

`.github/workflows/codeql.yml` analiza JavaScript/TypeScript y los propios workflows en PR, en `main` y cada semana. Al principio informa y no bloquea. Es el único workflow con `security-events: write`, necesario para publicar los resultados; el resto de sus permisos son de lectura. Se prefiere al modo automático de GitHub porque queda versionado y se revisa como código.

### D9. Dependencias

- Dependabot vigila también las imágenes de Compose. Se ignoran las versiones mayores de `postgres`: exigen migrar el volumen de datos y la imagen de las pruebas de integración.
- El PR #4 elimina los avisos de `glob` y de la versión antigua de `minimatch`, pero **conserva `cross-spawn` 7.0.6**, con 1 aviso crítico y 2 altos en herramientas de desarrollo sobre Windows. Tras fusionarlo, una tarea actualiza solo esa dependencia transitiva en el lockfile.
- Quedan aceptados y registrados los avisos que dependan de terceros, como el `esbuild` antiguo que arrastra `drizzle-kit`. No afectan a producción.

### D10. Contenedores

- Logs `json-file` con rotación (10 MB, 3 archivos) en todos los servicios.
- API, migración y web: `no-new-privileges` y sin capacidades de Linux (`cap_drop: ALL`).
- API y migración: sistema de archivos de solo lectura, con `/tmp` en memoria. **La web no**, porque Next.js escribe su caché en disco.
- PostgreSQL solo recibe la rotación: su arranque necesita ajustar permisos del volumen.
- La [guía de despliegue](../../despliegue/README.md) se actualiza en cuatro puntos. La edita **Claude Code**, no Codex, como el resto de `docs/`:
  - esta versión cambia también `compose.yaml`, no solo la etiqueta de imagen;
  - la vuelta atrás restaura juntos la etiqueta y el `compose.yaml` anteriores, así que hay que guardar ambos antes de actualizar;
  - la CI ya no construye las imágenes en cada push, sino en cada PR y en `main`, y `publish` depende de `ci-ok`;
  - se cierra la comprobación pendiente de cabeceras duplicadas, verificada en producción el 2026-12-25.

## 7. Acciones en GitHub: requieren un sí aparte

Aprobar este diseño **no** las autoriza. Las ejecuta el propietario, o Claude Code con autorización expresa para cada una.

| Orden | Acción | Cuándo | Motivo |
| --- | --- | --- | --- |
| G1 | Activar las alertas y las actualizaciones de seguridad de Dependabot | Ya; no depende de ninguna rama | Da visibilidad. Puede abrir PR nuevos, que no se fusionan durante la entrega sin acordarlo |
| G2 | Fusionar el PR #4 en `main`, tras confirmar que su CI sigue en verde | **Antes** de crear `feat/cimientos` | Cambia el lockfile y los `package.json`; hacerlo después obligaría a rehacer ramas. Publica imágenes, no despliega |
| — | Actualizar `main` local solo con avance rápido, crear `feat/cimientos` y hacer ahí el commit de la documentación; después, implementar | Después de G2, con diseño y plan aprobados | Ver «Cómo llegan los documentos a Codex» |
| G3 | Subir la rama, abrir su PR y hacer **dos push adicionales**: un commit con un fallo deliberado y el que lo revierte | Con la entrega revisada | La CI nueva se prueba a sí misma, también en rojo (criterio 6). La autorización cubre los tres push y las correcciones que pida la CI, sin forzar |
| G4 | Fusionar `feat/cimientos` en `main` | CI en verde y aceptación del propietario | — |
| G5 | Ampliar la regla de `main`: exigir PR y el check `ci-ok`, sin aprobaciones obligatorias | **Justo después** de G4, con `ci-ok` en verde en `main` | Antes, `ci-ok` no existe y bloquearía todos los PR. GitHub pide que el check haya terminado bien en ese repositorio en los últimos 7 días. Con un solo mantenedor, exigir aprobación impediría fusionar |

**Cómo llegan los documentos a Codex.** La hoja de ruta, este diseño, el plan y los índices que los enlazan quedan sin commit hasta que exista la rama. Son el **primer commit de `feat/cimientos`**, antes de lanzar ningún encargo. Codex trabaja en worktrees locales creados desde esa rama, así que los ve sin push. No se hace commit en `main` local: divergiría de `origin/main` al fusionar el PR #4. Llegan a `main` con G4.

**La regla no exige la rama al día con `main`.** Con un solo mantenedor obligaría a actualizar y repetir la CI de cada PR de Dependabot. Dos PR verdes por separado pueden romper `main` al juntarse, pero `main` ejecuta la CI completa y `publish` depende de ella: no saldría una imagen defectuosa.

**PR abiertos antes de G4.** No tienen `ci-ok` y quedarán bloqueados hasta actualizar su rama con el `main` nuevo, lo que lanza otra ejecución.

Tras G5, nadie sube commits directos a `main`, tampoco de documentación. Si la regla estorba en una emergencia, el propietario puede desactivarla.

## 8. Cobertura: fuera de esta entrega

Medir cobertura exige una dependencia nueva, decidir umbrales y unir los resultados de las pruebas unitarias y de integración. No corrige ningún fallo conocido y agrandaría la entrega. Queda en las ideas sin asignar de la hoja de ruta.

## 9. Pruebas

Hay dos clases de prueba:

- **Reproducción:** se escribe primero y debe **fallar** sobre el código anterior por el motivo esperado. Si no falla, se detiene esa tarea y se informa: no se corrige un problema no demostrado.
- **Regresión:** protege lo que no debe cambiar. Pasa antes y después; que pase antes es lo correcto y no detiene nada.

**Reproducción**

| Caso | Nivel | Prueba |
| --- | --- | --- |
| H1 ocioso | Integración | Con un pool propio, terminar desde otra conexión el backend de un cliente ocioso: hay un solo aviso, ninguna excepción sin capturar y la siguiente consulta funciona |
| H1 en transacción | Integración | Igual, con el cliente prestado dentro de una transacción: la transacción se rechaza, hay un solo aviso y el pool sigue útil |
| H2 | Integración | Con límites cortos, `pg_sleep` se cancela y pedir conexión con el pool agotado falla dentro del plazo |
| H3 | Unidad e integración | El esquema rechaza `U+0000` en cada texto. Crear, aprobar, rechazar, devolver, completar y buscar con ese carácter dan 400 |
| H4 | Integración | Dos espacios activos y un servicio con capacidad 1: `reset` falla por capacidad y la sesión anterior sigue siendo válida |
| H10 | Unidad | `Content-Length` incorrecto y URL mal codificada dan 400, y un parámetro demasiado largo da 414, todos con el formato común |
| H12 | Unidad | Se rechazan barra final, ruta, puerto por defecto y otros protocolos |
| H14 | Unidad | Dos IPv6 del mismo `/64` comparten límite, en el general, en el global por IP y en el de creación de espacios |

**Regresión**

| Caso | Nivel | Prueba |
| --- | --- | --- |
| H2 | Integración | `runMigrations` se conecta sin límite por consulta: una migración de prueba comprueba que `statement_timeout` vale 0 |
| H4 | Integración | Las pruebas actuales de `reset` y de capacidad siguen pasando sin cambios |
| H12 | Unidad | Se aceptan los orígenes de `.env.example` y de la guía de despliegue |
| H14 | Unidad | Dos IPv6 de `/64` distintos no comparten límite; las pruebas actuales con IPv4 no cambian |

Las pruebas que terminan conexiones usan un pool propio para no afectar al compartido. Las de integración usan Testcontainers y necesitan Docker; si Codex no puede ejecutarlas en su entorno, lo declara y Claude Code las ejecuta en el worktree, también las de reproducción antes de la corrección.

## 10. Criterios de aceptación

1. Todas las pruebas de la sección 9 pasan. De las de **reproducción** consta, además, que fallaban sobre el código anterior y por qué motivo.
2. `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e` pasan.
3. Con el Compose local en marcha, reiniciar `postgres` no reinicia el contenedor `api` (`RestartCount` no cambia) y `/health` vuelve a responder 200 sin intervención.
4. Con el perfil `local-proxy`, la migración termina con código 0, todos los servicios quedan saludables y el recorrido `tour` pasa con la configuración endurecida.
5. En el PR de la entrega, cada job se ejecuta una sola vez y `ci-ok` termina en verde. `images` se ejecuta y `publish` no.
6. Un commit con un fallo deliberado, subido al PR y revertido antes de fusionar (previsto en G3), deja `ci-ok` en rojo, no omitido.
7. Todas las acciones están fijadas por SHA completo y CodeQL termina sin alertas altas o críticas sin tratar.
8. `pnpm audit --prod` no informa de vulnerabilidades y `pnpm audit` no informa de altas ni críticas.
9. Después de G5, GitHub no permite fusionar un PR con `ci-ok` en rojo ni subir commits directos a `main`.
10. `git diff` no muestra migraciones, códigos de error públicos ni dependencias directas nuevas.

## 11. Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Las versiones menores del PR #4 (Next.js 16.4 → 16.5, entre otras) cambian algo no cubierto | Su CI ya pasa; se repite el recorrido local antes de seguir. Se puede revertir como un solo commit |
| Un aviso nuevo en una dependencia de producción bloquea PR ajenos | Es intencionado para altas y críticas. La salida es actualizar primero |
| El límite de 10 s corta una consulta legítima | Las consultas trabajan sobre un espacio pequeño y la limpieza va por lotes de 50; el error quedaría registrado |
| `APP_ORIGIN` estricto impide arrancar en el servidor | Un valor no exacto ya bloquearía todas las mutaciones. Se comprueba antes de desplegar |
| Dependabot interpreta mal las variables de imagen de `compose.yaml` | Revisar su primera ejecución; si falla, retirar esa entrada sin afectar al resto |

## 12. A criterio de quien implementa

Los nombres internos, la forma exacta de las opciones de `createDb`, la organización de las pruebas y la redacción de los mensajes de error en inglés. Cualquier cambio de contrato, de alcance o de las decisiones D1 a D10 se consulta antes.

## 13. Enmienda del 2026-12-27: D11

El propietario decidió el 2026-12-27 corregir R1 antes de abrir el PR. Esta sección concreta cómo. **Aprobado el 2026-12-27 por delegación del propietario; ratificado por él el 2026-12-27**. No cambia nada de lo aprobado arriba, salvo el mecanismo de D4 que se indica.

**Problema (R1).** Fastify responde a la URL mal codificada y al parámetro demasiado largo antes de ejecutar ningún hook, y crea esa petición sin aplicar `trustProxy`. Por eso no consumen el límite por IP y el log anota la IP del proxy. Comprobado con `fastify` 5.12.10.

### D11. Los errores de enrutado pasan por el ciclo normal

- Las opciones `routerOptions.onBadUrl` y `routerOptions.onMaxParamLength` sustituyen a `frameworkErrors`. Cada una anota el error de esa petición y la vuelve a enrutar con `app.routing` hacia una ruta interna válida.
- El hook que ya aplica el límite por IP cuenta la petición y después lanza el error anotado: 429 si se superó el límite; si no, el 400 o 414 de D4. Va antes de la comprobación de origen, así que un `POST` con la URL mal codificada sigue dando 400.
- Fastify crea la petición con `trustProxy`, de modo que el límite y el log usan la misma IP que el resto de rutas. El log conserva la URL recibida, la IP sigue truncada y hay una sola línea de entrada por petición.
- Se aplica el límite por IP, no el de sesión: es el trato que ya reciben las rutas desconocidas.

**Lo que no cambia:** estados, códigos, mensajes y formato de D4. El 429 ya existe en el contrato. No hay dependencias ni variables nuevas.

**Consecuencia aceptada:** al quitar `frameworkErrors`, `FST_ERR_ASYNC_CONSTRAINT` tendría la respuesta propia de Fastify. No puede ocurrir: la API no define restricciones asíncronas.

Alternativas descartadas:

- *Aplicar el límite dentro de `frameworkErrors`:* esa petición no conoce la IP real, y Fastify ya ha escrito la línea de log con la del proxy.
- *Calcular la IP real en la aplicación:* exige `@fastify/proxy-addr` como dependencia directa o repetir a mano la lógica de confianza en el proxy.
- *Detectar las URL inválidas en `rewriteUrl`:* duplica las reglas del enrutador y puede desviarse de ellas.

**Pruebas y aceptación.** Las de reproducción deben fallar sobre el código actual: el límite por IP y la IP del log, en los dos errores. Las de D4 y D6 pasan sin cambios. El detalle está en T9 del plan.
