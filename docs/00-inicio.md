# FlowDesk

Flujo de solicitudes de acceso a software: el empleado solicita, el aprobador decide y TI registra la concesión manual. Demo pública de portafolio con datos ficticios: <https://flowdesk.alejandrosobarzo.cl/es>.

## Estado actual · actualizado 2026-12-27

- **Fase:** revisión. Las tres entregas de la [hoja de ruta](hoja-de-ruta.md) están implementadas y en PR apilados, **sin fusionar**: [F1](https://github.com/alesobDPL/flowdesk/pull/6) (`feat/cimientos`), [F2](https://github.com/alesobDPL/flowdesk/pull/7) (`feat/primera-impresion`) y F3 (`feat/ciclo-solicitud`).
- **F3 (2026-12-27):** [diseño](superpowers/specs/2026-12-27-flowdesk-ciclo-solicitud-design.md), [plan](superpowers/plans/2026-12-27-flowdesk-ciclo-solicitud.md) y [ADR-002](decisiones/ADR-002-ciclo-solicitud.md) aprobados por delegación; 844 pruebas y 51 e2e (4 omitidas) en verde; auditoría de producción limpia.
- **Delegación:** las decisiones tomadas sin el propietario están en `privado/bitacora/decisiones-autonomas.md`, **pendientes de su revisión**. Implementan agentes Sonnet hasta que vuelva Codex.
- **Sin verificar:** la vuelta atrás con imágenes Docker (obligatoria antes de desplegar; pide descargar `node:26-slim`) y la vista previa del enlace en redes.
- **Sin autorizar:** merge a `main`, protección de la rama (G5), tag, release y despliegue.
- **Siguiente paso:** el propietario revisa las decisiones y decide el merge de los tres PR.
- **Última bitácora:** `privado/bitacora/2026-12-27-1130-tres-entregas-en-pr.md` (privada).

<!-- Fases: descubrimiento | diseño | plan | implementación | revisión | despliegue | terminado.
     Mantener este bloque en unas 15 líneas. Repo público: sin datos sensibles aquí. -->

## Mapa de la documentación

| Documento | Contenido | ¿Va a GitHub? |
| --- | --- | --- |
| [README técnico](README.md) | Componentes, comandos, pruebas, capturas y vídeo | Sí |
| [hoja-de-ruta.md](hoja-de-ruta.md) | Las tres entregas, su orden y su estado | Sí |
| [arquitectura/](arquitectura/README.md) | Visión general y [criterios de desarrollo](arquitectura/criterios-desarrollo.md) | Sí |
| [decisiones/](decisiones/README.md) | ADR: [ADR-001 stack](decisiones/ADR-001-stack.md), [ADR-002 ciclo de la solicitud](decisiones/ADR-002-ciclo-solicitud.md) | Sí |
| [superpowers/specs/](superpowers/specs/README.md) | Diseños del MVP y del rediseño visual | Sí |
| [superpowers/plans/](superpowers/plans/README.md) | Planes del MVP (E1–E7) y del rediseño (E8–E12) | Sí |
| [despliegue/](despliegue/README.md) | Guía de despliegue | Sí |
| `privado/` | Bitácora, encargos E1–E12, producto, infraestructura del VPS e histórico | No: repo git propio y privado |

## Estado de las decisiones

- **Pendiente:** no hay decisión; no usarla como requisito.
- **Propuesto:** alternativa presentada, sin aprobación.
- **Aprobado:** acuerdo explícito del propietario, con fecha y contexto.
