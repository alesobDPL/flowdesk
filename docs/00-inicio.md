# FlowDesk

Flujo de solicitudes de acceso a software: el empleado solicita, el aprobador decide y TI registra la concesión manual. Demo pública de portafolio con datos ficticios: <https://flowdesk.alejandrosobarzo.cl/es>.

## Estado actual · actualizado 2026-12-27

- **Fase:** implementación. Entrega 1 (Cimientos) de la [hoja de ruta](hoja-de-ruta.md), en la rama `feat/cimientos`.
- **Aprobado el 2026-12-25:** [diseño](superpowers/specs/2026-12-25-flowdesk-cimientos-design.md) y [plan](superpowers/plans/2026-12-25-flowdesk-cimientos.md). Alertas de Dependabot activas; PR #4 y #5 fusionados.
- **Encargos:** lotes 1 a 3 (T1–T7 y el ajuste de tiempos de dos pruebas) aceptados e integrados el 2026-12-26. T8 (guía de despliegue) hecha el 2026-12-27.
- **Cierre (2026-12-27):** E21 (corrección de R1, T9) integrado. Formato, lint, tipos, 517 pruebas y 17 e2e (2 omitidas) en verde; auditorías sin altas ni críticas.
- **Bloqueos:** ninguno.
- **Aprobado el 2026-12-27:** G3; descargas para pruebas y librerías de los planes; una rama y un PR por entrega, **sin fusionar**. Las decisiones se delegan (debate con un agente Opus) y se revisan al final. Implementan agentes Sonnet hasta que vuelva Codex.
- **Siguiente paso:** terminar G3 (PR de Cimientos, fallo deliberado y su reversión) y seguir con F2.
- **Última bitácora:** `privado/bitacora/2026-12-26-1543-integracion-lote-3.md` (privada).

<!-- Fases: descubrimiento | diseño | plan | implementación | revisión | despliegue | terminado.
     Mantener este bloque en unas 15 líneas. Repo público: sin datos sensibles aquí. -->

## Mapa de la documentación

| Documento | Contenido | ¿Va a GitHub? |
| --- | --- | --- |
| [README técnico](README.md) | Componentes, comandos, pruebas, capturas y vídeo | Sí |
| [hoja-de-ruta.md](hoja-de-ruta.md) | Las tres entregas, su orden y su estado | Sí |
| [arquitectura/](arquitectura/README.md) | Visión general y [criterios de desarrollo](arquitectura/criterios-desarrollo.md) | Sí |
| [decisiones/](decisiones/README.md) | ADR: [ADR-001 stack](decisiones/ADR-001-stack.md) | Sí |
| [superpowers/specs/](superpowers/specs/README.md) | Diseños del MVP y del rediseño visual | Sí |
| [superpowers/plans/](superpowers/plans/README.md) | Planes del MVP (E1–E7) y del rediseño (E8–E12) | Sí |
| [despliegue/](despliegue/README.md) | Guía de despliegue | Sí |
| `privado/` | Bitácora, encargos E1–E12, producto, infraestructura del VPS e histórico | No: repo git propio y privado |

## Estado de las decisiones

- **Pendiente:** no hay decisión; no usarla como requisito.
- **Propuesto:** alternativa presentada, sin aprobación.
- **Aprobado:** acuerdo explícito del propietario, con fecha y contexto.
