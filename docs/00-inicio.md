# FlowDesk

Flujo de solicitudes de acceso a software: el empleado solicita, el aprobador decide y TI registra la concesión manual. Demo pública de portafolio con datos ficticios: <https://flowdesk.alejandrosobarzo.cl/es>.

## Estado actual · actualizado 2026-12-27

- **Fase:** implementación. Entregas 1 (Cimientos) y 2 (Primera impresión) de la [hoja de ruta](hoja-de-ruta.md) implementadas en `feat/cimientos` y `feat/primera-impresion`, sin fusionar.
- **F1:** T1–T9 integradas; formato, lint, tipos, 517 pruebas y 17 e2e en verde. Falta abrir su PR y probar que la CI en rojo bloquea (G3).
- **F2 (2026-12-27):** [diseño](superpowers/specs/2026-12-27-flowdesk-primera-impresion-design.md) y [plan](superpowers/plans/2026-12-27-flowdesk-primera-impresion.md) aprobados por delegación; T1–T7 hechas; 610 pruebas y 41 e2e (4 omitidas) en verde; auditoría de producción limpia. La vista previa en LinkedIn se comprueba tras el despliegue.
- **F3:** diseño y plan aprobados por delegación; se implementa sobre F2 en `feat/ciclo-solicitud`.
- **Aprobado el 2026-12-27:** G3; descargas para pruebas y librerías de los planes; una rama y un PR por entrega, **sin fusionar**. Las decisiones se delegan (debate con un agente Opus) y se revisan al final. Implementan agentes Sonnet hasta que vuelva Codex.
- **Bloqueos:** abrir los PR necesita iniciar sesión en GitHub en el navegador de la app.
- **Siguiente paso:** F3 (lotes 1 a 3 y T8).
- **Última bitácora:** `privado/bitacora/2026-12-26-1543-integracion-lote-3.md` (privada).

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
