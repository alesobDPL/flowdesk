# FlowDesk

Flujo de solicitudes de acceso a software: el empleado solicita, el aprobador decide y TI registra la concesión manual. Demo pública de portafolio con datos ficticios: <https://flowdesk.alejandrosobarzo.cl/es>.

## Estado actual · actualizado 2026-12-27

- **Fase:** implementación. Entrega 1 (Cimientos) de la [hoja de ruta](hoja-de-ruta.md), en la rama `feat/cimientos`.
- **Aprobado el 2026-12-25:** [diseño](superpowers/specs/2026-12-25-flowdesk-cimientos-design.md) y [plan](superpowers/plans/2026-12-25-flowdesk-cimientos.md). Alertas de Dependabot activas; PR #4 y #5 fusionados.
- **Encargos:** lotes 1 a 3 (T1–T7 y el ajuste de tiempos de dos pruebas) aceptados e integrados el 2026-12-26. T8 (guía de despliegue) hecha el 2026-12-27.
- **Cierre (2026-12-27):** formato, lint, tipos y 376 pruebas sin Docker en verde; auditorías sin altas ni críticas; revisión final sin defectos bloqueantes (Propuesto, informe privado). Integración y e2e sin correr hoy.
- **Bloqueos:** ninguno.
- **Aprobado el 2026-12-27:** corregir R1 antes de abrir el PR; G3 (subir `feat/cimientos`, abrir su PR, un fallo deliberado y su reversión, y las correcciones de la CI, sin forzar), con la e2e en la CI. Fusionar en `main` no está autorizado.
- **Siguiente paso:** diseñar la corrección de R1 (diseño y plan piden aprobación), encargarla a Codex (falta `codex login` en este equipo) y, ya integrada, ejecutar G3.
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
