# Hoja de ruta · FlowDesk v1.1.0

[Volver al inicio](00-inicio.md)

- **Aprobado por el propietario el 2026-12-25:** las tres entregas, su orden y su alcance general, y publicarlas juntas como `v1.1.0` con un solo despliegue.
- **Propuesto:** todo lo demás de este documento, en particular los criterios de terminado y las dependencias. El diseño y el plan de Cimientos se aprobaron el 2026-12-25.

Cada entrega tiene su propio diseño y su propio plan, escritos justo antes de implementarla y aprobados por separado.

## Entregas

| # | Entrega | Alcance aprobado | Depende de | Terminada cuando (Propuesto) | Estado | Diseño · Plan · Rama |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | Cimientos | Arreglos de la API, CI más estricta, alertas y actualización de dependencias pendiente | — | Los fallos corregidos tienen una prueba que antes fallaba; un PR no se puede fusionar con la CI en rojo; el PR #4 está resuelto y las alertas de dependencias están activas | en main | [Diseño](superpowers/specs/2026-12-25-flowdesk-cimientos-design.md) · [Plan](superpowers/plans/2026-12-25-flowdesk-cimientos.md) · `feat/cimientos` |
| F2 | Primera impresión | Listados en tarjetas en móvil, recorrido guiado activo, etapas de la solicitud, fecha requerida, 404, favicon y Open Graph, y demás defectos visuales | F1 | El recorrido completo se hace en un móvil de 375 px sin scroll horizontal; las pruebas e2e y de accesibilidad pasan en español e inglés; las capturas de los README están actualizadas | en main | [Diseño](superpowers/specs/2026-12-27-flowdesk-primera-impresion-design.md) · [Plan](superpowers/plans/2026-12-27-flowdesk-primera-impresion.md) · `feat/primera-impresion` |
| F3 | Ciclo de la solicitud | Cancelar, pedir información y reenviar | F1 y F2 | Las tres acciones funcionan de extremo a extremo con sus permisos, quedan en el historial y tienen pruebas de concurrencia y de aislamiento entre espacios | en main | [Diseño](superpowers/specs/2026-12-27-flowdesk-ciclo-solicitud-design.md) · [Plan](superpowers/plans/2026-12-27-flowdesk-ciclo-solicitud.md) · `feat/ciclo-solicitud` |
| — | Release `v1.1.0` | Un solo despliegue al final | F1, F2 y F3 en `main` | Existe el tag y la release con sus notas, y el recorrido pasa en la demo pública | publicada (2026-12-27) | [Release](https://github.com/alesobDPL/flowdesk/releases/tag/v1.1.0) |

<!-- Estados: pendiente | diseño | plan | en curso | integrada | en main | descartada.
     "integrada": todos sus lotes están en la rama de la entrega; "en main": solo tras el merge autorizado.
     Una entrega activa a la vez, salvo que el propietario apruebe otra cosa. -->

## Por qué este orden

- **F1 primero.** Corrige fallos que afectan a la demo publicada y pone la red de seguridad (CI obligatoria, dependencias al día) para las otras dos.
- **F2 antes que F3.** F3 añade estados, acciones e historial. Se apoya en los listados y en la presentación de etapas que define F2, así no se diseñan dos veces.
- **F3 al final.** Es la única que cambia el flujo de negocio y, previsiblemente, el esquema de la base de datos. Necesitará una migración y revisar la vuelta atrás antes de desplegar.

## Autorizaciones que se piden aparte

La aprobación del 2026-12-25 no incluye estas acciones. Cada una necesita un sí explícito en su momento:

- aprobar el diseño y el plan de cada entrega;
- cambiar la configuración de GitHub y fusionar el PR #4 (detalle en el diseño de F1);
- fusionar cada entrega en `main` y hacer push. Un push a `main` publica imágenes, pero no despliega;
- crear el tag y la release, y actuar sobre el servidor.

## Ideas sin entrega asignada

Se registran, no se implementan ni se anticipan: medición de cobertura en CI, identificador de petición y versión visibles, comprobación externa de salud, escaneo y procedencia de imágenes, `SECURITY.md` y `CONTRIBUTING.md`, y OpenAPI generado desde los esquemas.
