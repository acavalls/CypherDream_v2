# Acta de revisión de cumplimiento constitucional — 012 acceso-roles-personal

**Fecha**: 2026-12-03
**Alcance**: la feature `specs/012-acceso-roles-personal/` (Fase 1 del plan
de modernización: S-01 acceso, roles y personal), revisada contra la
constitución v2.0.0 (`.specify/memory/constitution.md`).
**Obligatoriedad**: la revisión de cumplimiento es obligatoria antes de dar
por cerrado cada módulo (constitution.md:134-135).
**Árbitro**: batería completa ejecutada DURANTE esta revisión (2026-12-03):
**235/235 en verde, 0 fallos** (`node test/caracterizacion/run.js`).
**Tests del cliente nuevo**: Vitest 14/14 en verde y `tsc -b` limpio
(client-v2).

## Veredicto: CUMPLE — la fase queda cerrada

## Verificación por principio

### I. El comportamiento actual es sagrado POR DEFECTO — CUMPLE

- Ningún fichero del legado cambió: `git diff --stat main...HEAD --
  client/ contracts/ migrations/ server.js secret.js truffle.js
  installed_contracts/ build/` está **vacío** (verificado 2026-12-03;
  SC-002 de la spec).
- Los cambios de comportamiento del dominio están autorizados por las
  decisiones ratificadas y citadas en el commit que los ejecutó
  (commit e1a6eb00):
  - **P13** (acta 2026-11-18, RG; A-11): aprobación y rechazo de vendedor
    POR IDENTIDAD; fin del apilado de solicitudes y de las zombis.
  - **P24/P24a** (acta 2026-11-18, RG; A-41): un admin nunca puede ser
    vendedor ni ser nombrado vendedor; un vendedor no puede ser nombrado
    admin.
  - **A-18** (tratamiento registrado «corregir» en el registro de
    anomalías): cartera con mensajes claros y validación de red.

### II. Los tests de caracterización son el árbitro — CUMPLE

- Batería completa 235/235 en verde contra el contrato destino.
- Tests congelados modificados SOLO donde el comportamiento cambió, EN EL
  MISMO COMMIT citando P13/P24 (commit e1a6eb00, conforme a
  constitution.md:44-52):
  - `c02-catalogo.test.js`: los tests de solicitudes ahora congelan el
    comportamiento DESTINO (solicitud duplicada revierte; aprobación y
    rechazo por identidad; sin zombis; admins fuera de la lista).
  - `c03-c07`: una línea de setup con la firma nueva (mecánico).
  - `master-contrato/`: escenario y master REGENERADOS (fecha 2026-12-03)
    con la misma autorización; las solicitudes duplicadas del tercero
    constan ahora como reverts.
- Intactos y en verde: **c01 (12), 07 (7), 08 (8)** y el resto de c02
  (áreas ajenas a solicitudes).

### III. Estrangulamiento antes que reescritura — CUMPLE

- Una sola fase activa (Fase 1, S-01). El monolito no se toca; el
  contrato portado y el cliente nuevo evolucionan en sus directorios
  propios. El cliente legado queda congelado contra su artefacto
  histórico (ARTEFACTO_011).

### IV. Dependencias nuevas con justificación y aprobación — CUMPLE

- Única dependencia añadida: `ethers ^6.13.0` en
  `client-v2/package.json`. Justificación en el plan de la fase
  (plan.md, «Technical Context»): sustituye a `truffle-contract` + web3
  beta conforme a la decisión §7 (que remite la elección a este plan,
  decisiones-de-diseno-stack.md:164-165); el bloque «ethers o viem» está
  aprobado en §9 (decisiones-de-diseno-stack.md:196); ya estaba en uso
  en `blockchain/package.json:15`. Citada en el commit f7a877aa.
- Sin dependencias nuevas en el contrato ni en el árbitro.

### V. Español — CUMPLE

- Spec, plan, tasks, commits y documentación en español de España.
- Bajo v2.1.0 el código eran solo identificadores (en inglés) y la UI
  quedó en español; la v2.2.0 (2026-12-03) amplió el concepto de código a
  los textos de interfaz y la UI del panel (AdminPanel, Profile, banner,
  páginas) quedó traducida al inglés (decisión del negocio de 2026-12-03,
  dos iteraciones: solo identificadores → también UI). Comentarios y
  títulos de tests del código nuevo van también en inglés (bajo
  «código»); el legado y la batería congelada se conservan en español.
  Los nombres de ruta congelados se conservan (Home, Tutorial,
  Marketplace, Profile).

### Restricciones adicionales — CUMPLE

- `secret.js`, `truffle.js`, `truffle-config.js`, `migrations/`, `build/`
  sin tocar (diff vacío, Principio I).
- Sin despliegues a redes nuevas: despliegue verificado en Hardhat
  Network local (T003; decisión §2: Sepolia llega en su momento).

## Observaciones registradas (no bloqueantes)

1. **Caso borde descubierto y congelado**: una solicitud pendiente de una
   cuenta que DESPUÉS se hace admin (posible: `addAdmin` solo bloquea
   vendedores) no puede aprobarse (P24) pero sí rechazarse por identidad
   — el sistema se autolimpia sin zombis permanentes. Congelado en
   c02-catalogo «CONGELA comportamiento DESTINO (P13/P24): aprobar a un
   admin pendiente REVIERTE...».
2. **ABI nueva en el dominio de permisos** (firmas `addDataOwnerStatus(
   address)` y `removeDataOwnerStatusRequest(address)`): el cliente
   legado queda incompatible con el despliegue nuevo, conforme a las
   suposiciones de la spec (dos mundos hasta el corte de la Fase 10).
3. **Aviso de la fase**: la red del cliente se configura por entorno
   (`VITE_CHAIN_ID`, 31337 por defecto); al pasar a Sepolia (decisión §2)
   se ajustará el entorno, sin cambio de código.

## Cierre

- 16/16 tareas completadas (tasks.md).
- SC-001..SC-006 verificadas: árbitro 235/235 (SC-001), legado intocado
  (SC-002), despliegue con RN-01 (SC-003), lista sin duplicados on-chain
  (SC-004, congelada en c02), cartera con los tres fallos gestionados
  (SC-005) y Vitest del cliente nuevo en verde (SC-006).

**La Fase 1 (S-01) queda formalmente CERRADA a fecha de esta acta.**
La siguiente fase del plan es la **Fase 2: S-08 Tiempos y plazos**
(plan-de-modernizacion.md:63: P1/P11, plazo 5 DÍAS y frontera INCLUSIVA).
