# FlowDesk

Flujo de solicitudes de acceso a software: el empleado solicita, el aprobador decide y TI registra la concesión manual. Demo pública de portafolio con datos ficticios: <https://flowdesk.alejandrosobarzo.cl/es>.

## Estado actual · actualizado 2026-12-27

- **Fase:** terminado. [`v1.1.0`](https://github.com/alesobDPL/flowdesk/releases/tag/v1.1.0) publicada. Las tres entregas de la [hoja de ruta](hoja-de-ruta.md) ([F1](https://github.com/alesobDPL/flowdesk/pull/6), [F2](https://github.com/alesobDPL/flowdesk/pull/7), [F3](https://github.com/alesobDPL/flowdesk/pull/8)) están en `main` y en la demo pública desde el 2026-12-27.
- **Aprobado el 2026-12-27:** el propietario ratificó las decisiones tomadas en su ausencia, autorizó el merge de los tres PR y activar G5.
- **`main` exige PR y `ci-ok` (G5):** no se suben commits directos, tampoco de documentación.
- **Implementan** agentes Sonnet hasta que vuelva Codex.
- **Verificado en producción:** salud, cabeceras, imagen de vista previa y recorrido `tour` (8 pasan, 2 omitidas), sin errores en los logs. La [vuelta atrás](despliegue/README.md#vuelta-atrás-desde-el-ciclo-de-la-solicitud) está ensayada en local. **Sin verificar:** cómo muestran las redes la vista previa del enlace.
- **`main` va por delante de producción:** las actualizaciones menores de dependencias del [PR 9](https://github.com/alesobDPL/flowdesk/pull/9) están fusionadas y no desplegadas.
- **Siguiente paso:** ninguno obligatorio; la hoja de ruta está completa.
- **Última bitácora:** `privado/bitacora/2026-12-27-1947-cierre-v1.1.0.md` (privada).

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
