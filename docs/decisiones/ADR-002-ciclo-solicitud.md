# ADR-002 · Ciclo de la solicitud: cancelar, pedir información y reenviar

[Decisiones](README.md) · [Inicio](../00-inicio.md)

**Estado:** Aprobado (2026-12-27, por delegación del propietario; pendiente de su revisión)

## Contexto

El flujo solo permitía aprobar, rechazar, asignar, liberar y completar. El empleado no podía retirar una solicitud y el aprobador no podía preguntar sin rechazar. El [diseño del ciclo](../superpowers/specs/2026-12-27-flowdesk-ciclo-solicitud-design.md) define permisos, pantallas y migración.

## Decisión

Dos estados nuevos, `needs_info` y `cancelled`, y tres acciones:

| Acción | Quién | Desde | Hasta | Texto |
| --- | --- | --- | --- | --- |
| Pedir información | Aprobador asignado | `pending_approval` | `needs_info` | Obligatorio, 10 a 500 |
| Responder y reenviar | Solicitante | `needs_info` | `pending_approval` | Obligatorio, 10 a 500 |
| Cancelar | Solicitante | `pending_approval`, `needs_info`, `approved` | `cancelled` | Opcional, hasta 500 |

`cancelled` y `rejected` son finales. La pregunta y la respuesta se guardan en la nota de sus eventos; los datos enviados no cambian.

## Alternativas consideradas

- **Editar la solicitud al responder:** obligaría a guardar los valores anteriores y a versionar cada decisión para que nadie apruebe datos que cambiaron mientras los leía.
- **Columnas de pregunta y respuesta en `requests`:** duplicarían el historial y no admiten varias rondas.
- **Un indicador sobre `pending_approval` en vez de estados:** cada permiso, listado y pantalla tendría que recordarlo.
- **Reabrir una rechazada o cancelar en ejecución:** fuera de alcance. Quien necesita el acceso crea otra solicitud; en ejecución, el técnico libera primero.

## Consecuencias

- Una migración (`0001`) que solo amplía cuatro restricciones `CHECK`. La versión anterior funciona con el esquema nuevo, así que se migra antes de cambiar las imágenes.
- La versión anterior no entiende los estados nuevos: volver atrás exige terminar las demos activas ([guía de despliegue](../despliegue/README.md#actualización-y-vuelta-atrás-por-etiqueta-solo-con-autorización)).
- Los mapas por estado y por acción son exhaustivos: añadir uno obliga a decidir en todos los sitios o no compila.
