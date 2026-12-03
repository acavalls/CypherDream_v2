# Acta de revisión de cumplimiento constitucional — 011 entorno-modernización

**Fecha**: 2026-12-03
**Alcance**: la feature `specs/011-entorno-modernizacion/` (Fase 0: entorno de
modernización), revisada contra la constitución v2.0.0
(`.specify/memory/constitution.md`).
**Obligatoriedad**: la revisión de cumplimiento es obligatoria antes de dar
por cerrado cada módulo (constitution.md:134-135).
**Árbitro**: batería de caracterización completa, ejecutada DURANTE esta
revisión (2026-12-03): **235/235 en verde, 0 fallos**
(`node test/caracterizacion/run.js`; salida: `Tests: 235 | OK: 235 |
FALLOS: 0`).

## Veredicto: CUMPLE — la feature queda cerrada

## Verificación por principio

### I. El comportamiento actual es sagrado por defecto — CUMPLE

- Ningún fichero del sistema heredado cambió: `git diff --stat
  main...HEAD -- client/ contracts/ migrations/ server.js secret.js
  truffle.js installed_contracts/` está **vacío** (verificado 2026-12-03;
  re-verifica T019, tasks.md:98 y SC-005).
- El único cambio de comportamiento autorizado (portado a Solidity 0.8,
  en directorio NUEVO `blockchain/`) está amparado por la decisión §3 de
  `specs/000-reconocimiento/decisiones-de-diseno-stack.md` (APROBADA por
  el negocio el 2026-12-02, decisiones-de-diseno-stack.md:53-81).
- El golden master on-chain se REGENERÓ en el commit 7199d70d, que cita
  expresamente la autorización: «Master on-chain REGENERADO con la
  autorización de la decisión §3» (constitución, Principio II: la
  regeneración exige citar la decisión en el propio commit). El diff del
  master muestra únicamente cambios de `gasUsed` (compilador nuevo:
  byzantium → constantinople/EIP-1283); las cadenas congeladas intactas.

### II. Los tests de caracterización son el árbitro — CUMPLE

- Batería completa 235/235 en verde contra el bytecode portado
  (ejecutada en esta revisión, ver cabecera).
- Ningún fichero `*.test.js` congelado fue modificado: el diff de
  `test/caracterizacion/` entre `main` y `HEAD` toca solo tres ficheros,
  todos ajenos a los tests congelados:
  - `contrato/LEEME.md` (documentación, +14 líneas),
  - `contrato/harness.js` (tooling, no test: selección de artefacto y
    hardfork; autorizado como tooling por T013, tasks.md:72),
  - `contrato/master-contrato/master-contrato.json` (regeneración
    autorizada, ver Principio I).
- T019 verificado: los cambios de la fase citan las decisiones que
  autorizan cada uno (commit 7199d70d cita §3 y §9; commits 5e8b6761 y
  10a87cbb citan §4 y §6).

### III. Estrangulamiento antes que reescritura — CUMPLE

- No se reescribió ningún módulo: la Fase 0 añade entorno nuevo
  (`docker-compose.yml`, `blockchain/`, `client-v2/`) sin tocar el
  monolito (evidencia: diff vacío del Principio I). Un solo módulo activo
  se mantiene por construcción.

### IV. Dependencias nuevas con justificación y aprobación — CUMPLE

- `blockchain/package.json`: hardhat 2.22.19, ethers ^6.13.0,
  @openzeppelin/contracts ^5.0.2, typescript, ts-node, @types/* —
  aprobadas en bloque (decisión §9, decisiones-de-diseno-stack.md:189-196
  y §2/§3; justificadas además en plan.md:30-33).
- `client-v2/package.json`: react 19, vite, vitest, tanstack-query,
  tailwind, react-router-dom — aprobadas en bloque (decisión §9;
  shell con las cuatro rutas exigido por plan.md:21-23 y tasks.md:87).
- Satélites estándar del stack aprobado (shadcn/ui: class-variance-
  authority, clsx, tailwind-merge, lucide-react, tailwindcss-animate;
  Tailwind 3: autoprefixer, postcss; Vitest DOM: @testing-library/*,
  jsdom) se consideran constituyentes del paquete aprobado «shadcn/ui» y
  «Vite+Vitest», no dependencias independientes. Queda registrado aquí
  para el negocio: si desea itemizarlos como aprobaciones separadas,
  que lo indique.

### V. Español — CUMPLE

- Toda la documentación nueva (spec, plan, quickstart, tasks, checklists,
  LEEME, CHECKLIST-PORTADO) y los mensajes de commit de la fase están en
  español de España.
- El shell `client-v2/` conserva los nombres de ruta congelados
  (Home/Tutorial/Marketplace/Profile, App.js:69-124) y comentarios en
  español (client-v2/src/pages/*.tsx:1).

### Restricciones adicionales — CUMPLE

- `secret.js`, `truffle.js`, `truffle-config.js`, `migrations/`, `build/`
  sin tocar (diff vacío, Principio I).
- Sin despliegues a redes nuevas: el despliegue verificado fue en
  Hardhat Network local (T012; decisión §2: Anvil/Hardhat → Sepolia en
  fases posteriores).

## Observaciones registradas (no bloqueantes)

1. **Destructible sigue vivo en el portado** (desviación del texto de
   T010, tasks.md:69, que decía «retirar herencia de Destructible»): el
   portado mantiene `destroyAndSend` porque c07 congela el freezer
   A-34/RN-51/A-47 (c07-emergencia.test.js:135-172); retirarlo rompería
   el árbitro sin decisión que lo ampare. El commit 7199d70d lo documenta
   y difiere: «El retiro queda pendiente de decisión posterior». La
   decisión §3 punto 4 (decisiones-de-diseno-stack.md:67-69) anticipaba
   retirarlo apoyándose en P12 (acta 2026-11-18): **pendiente de
   resolución del negocio** en el módulo que posea la emergencia
   (candidata: 010-emergencia-ciclo-vida).
2. **Tabla de dependencias satélite** del Principio IV: ver arriba; sin
   acción requerida salvo indicación del negocio.

## Cierre

- 19/19 tareas completadas (tasks.md:25-98).
- Quickstart validado de principio a fin (T018; commit bbd722d8: SC-001
  a SC-005).
- Checklist de calidad al 100 % (checklists/requirements.md:9-30).
- Árbol de trabajo limpio y sin cambios pendientes en el momento del
  cierre.

**La feature 011 queda formalmente CERRADA a fecha de esta acta.**
La siguiente revisión de cumplimiento corresponde al cierre del primer
módulo de modernización (specs 001-010), según constitution.md:27-28.
