---

description: "Lista de tareas de implementación de la feature"

---

# Tasks: Tiempos y plazos (modernizado) — Fase 2 (S-08)

**Input**: Documentos de `/specs/013-tiempos-plazos/` (spec.md, plan.md,
research.md, data-model.md, quickstart.md)

**Prerequisites**: Fase 1 (012) cerrada e integrada en `main`. Contrato
portado 0.8, cliente nuevo y árbitro operativos.

**Tests**: el árbitro ES `node test/caracterizacion/run.js` (235 tests).
Los tests de frontera cambian lo hacen EN EL MISMO COMMIT citando P1/P1b o
P11 (constitución, Principio II). Tests nuevos solo en Vitest para
`client-v2/` (SC-004/SC-005).

**Organization**: US1 contrato con plazo de 5 días (P1/P1b), US2 frontera
inclusiva (P11), US3 cuenta atrás del cliente nuevo (A-16), US4 polish y
cierre. US1 y US2 van en secuencia estricta (mismo fichero on-chain); US3
es independiente en ficheros.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede ejecutarse en paralelo (ficheros distintos, sin dependencias)
- **[Story]**: historia de usuario a la que pertenece (US1-US3)
- Incluir rutas exactas de ficheros

## Phase 1: Setup (rama y verificación de partida)

- [X] T001 Rama `013-tiempos-plazos` creada desde `main`; spec, plan,
  research, data-model, quickstart y feature.json de la fase en su sitio
  (commits e5fcc530, 53b642c7)

---

## Phase 2: Foundational (prerrequisito bloqueante)

**Purpose**: confirmar la línea base del árbitro antes de tocar el contrato.

- [X] T002 Ejecutar `npm test` en la raíz y confirmar 235/235 en verde con
  el contrato actual (línea base de la fase)

**Checkpoint**: el árbitro está verde antes del primer cambio

---

## Phase 3: User Story 1 — El plazo de negocio de 5 días rige AMBOS relojes (Priority: P1) 🎯 MVP

**Goal**: `withdrawalWaitPeriod` pasa de 5 minutos a 5 días (432 000 s) en
los dos relojes, manteniendo de momento la frontera estricta para no
mezclar con P11.

**Independent Test**: `npm run compile` + `npx hardhat run
scripts/deploy.ts --network localhost` en `blockchain/`; `getWithdrawalPeriod`
devuelve 432 000; retirada/recuperación un segundo antes del plazo revierten
y un segundo después prosperan.

> **Ejecución real (2026-12-05)**: US1 y US2 se ejecutaron en un ÚNICO
> commit citando P1/P11 (comparten líneas del contrato y el master). Además
> se re-basó `c03-compra` (retiro del propietario real X4: 8001 → 432001) y
> `c07-emergencia` (`getWithdrawalPeriod` 300 → 432 000) como consecuencia
> mecánica del nuevo plazo.

### Implementation for User Story 1

- [X] T003 [US1] Cambiar `withdrawalWaitPeriod` a `5 days` en
  `blockchain/contracts/Marketplace.sol:71` (comentario del portado
  actualizado a 5 días; P1/P1b)
- [X] T004 [US1] Re-basar `getWithdrawalPeriod` de 300 a 432 000 en
  `test/caracterizacion/contrato/c01-roles.test.js:96-99` (texto y assert;
  prefijo «CONGELA comportamiento DESTINO (P1/P1b)»)
- [X] T005 [US1] Re-basar `test/caracterizacion/contrato/c05-retiro.test.js`
  al plazo de 432 000 manteniendo la frontera estricta: X (entrega 5800)
  a 437 799/437 800/437 801 (antes/igual revierten, después prospera);
  retiros de P/Q1/Q2/Q3/W a entrega + 432 000; comentarios de la puerta 1 y
  del rechazo actualizados a 5 días (P1/P1b)
- [X] T006 [US1] Re-basar `test/caracterizacion/contrato/c06-recuperacion.test.js`
  al plazo de 432 000 manteniendo la frontera estricta: R1 (compra 7000) a
  438 999/439 000; R3 (7200) a 439 200/439 201; R4 (7300) a 439 301; D
  (entrega 7410) a 441 411; re-ordenar `ownerWithdrawal` y recompra
  posteriores; comentarios a 5 días (P1/P1b)
- [X] T007 [US1] Re-basar la rama de recuperación de
  `test/caracterizacion/contrato/master-contrato/escenario.js` (hoy
  `9110 + 301`) a `9110 + 432 000 + 1` y regenerar
  `master-contrato/master-contrato.json` con `generar.js`, citando P1/P1b
  en el commit
- [X] T008 [US1] Verificar: `npm run compile` sin errores, despliegue local
  con `getWithdrawalPeriod = 432000`, y `npm test` 235/235; commit citando
  P1/P1b

**Checkpoint**: contrato con plazo de 5 días y árbitro verde (estricto aún)

---

## Phase 4: User Story 2 — La frontera de ambos relojes es INCLUSIVA (Priority: P1)

**Goal**: `now >= checkpoint + plazo` en retirada y recuperación; en el
segundo exacto ya se permite.

**Independent Test**: retirar/recuperar en `t + 432 000` PROSPERA; en
`t + 431 999` REVIERTE.

### Implementation for User Story 2

- [X] T009 [US2] Cambiar `>` por `>=` en `withdrawTransactionBalance`
  (`blockchain/contracts/Marketplace.sol:352`) y en
  `recoverTransactionBalance` (`:373`) (P11)
- [X] T010 [US2] Actualizar `test/caracterizacion/contrato/c05-retiro.test.js`:
  el instante exacto 437 800 ahora PROSPERA y 437 799 revierte; re-titular
  los tests de frontera «CONGELA comportamiento DESTINO (P11)»
- [X] T011 [US2] Actualizar `test/caracterizacion/contrato/c06-recuperacion.test.js`:
  los instantes exactos (439 000 y 439 200) ahora PROSPERAN; 438 999/439 199
  revierten; re-titular «CONGELA comportamiento DESTINO (P11)»
- [X] T012 [US2] Ajustar `master-contrato/escenario.js` para cruzar el
  límite inclusivo y regenerar `master-contrato/master-contrato.json` con
  P11 citada (el gas puede cambiar por el operador)
- [X] T013 [US2] Verificar `npm run compile` + despliegue local (frontera
  inclusiva) y `npm test` 235/235; commit citando P11

**Checkpoint**: contrato con 5 días inclusivos y árbitro verde

---

## Phase 5: User Story 3 — Cuenta atrás correcta en el cliente nuevo (Priority: P2)

**Goal**: `client-v2/` muestra una cuenta atrás viva con el periodo de 5
días leído del contrato y un estado vacío ante custodia inexistente.

**Independent Test**: `npm test` en `client-v2/` (Vitest): frontera
inclusiva, tick vivo, estado vacío (`checkpoint = 0`) y formato; `npm run
dev` con cartera muestra la tarjeta de 5 días en `Profile`.

### Implementation for User Story 3

- [X] T014 [P] [US3] Crear `client-v2/src/lib/time.ts`:
  `remainingSeconds(checkpoint, now, period)`, `formatRemaining(seconds)`
  (días/horas/minutos) y `isEmptyCheckpoint(checkpoint)` (`0` → vacío)
- [X] T015 [P] [US3] Crear `client-v2/src/lib/time.test.ts` (Vitest):
  frontera inclusiva (`now = checkpoint + period` → expirado), un segundo
  antes, formato y `checkpoint = 0` (A-16)
- [X] T016 [US3] Crear `client-v2/src/hooks/useWithdrawalCountdown.ts`:
  lectura única de `getWithdrawalPeriod` y `getTime` (TanStack Query),
  anclaje a la hora de cadena y tick local de 1 s; estados
  `loading/empty/remaining/expired/error`
- [X] T017 [US3] Crear `client-v2/src/hooks/useWithdrawalCountdown.test.tsx`
  con temporizadores falsos: el número decrece, cruza a `expired` en la
  frontera inclusiva y `checkpoint = 0` da `empty` (sin negativo)
- [X] T018 [P] [US3] Crear `client-v2/src/components/timing/WithdrawalCountdown.tsx`
  (textos de UI en inglés) que renderice la cuenta atrás o el aviso «No
  custody»
- [X] T019 [US3] Crear `client-v2/src/components/timing/WithdrawalCountdown.test.tsx`
  (Testing Library): render de `remaining`, `expired` y `empty`
- [X] T020 [US3] Añadir la tarjeta de demostración de la cuenta atrás en
  `client-v2/src/pages/Profile.tsx` (modo lectura; el cableado a deals
  reales llega en S-03/S-05)
- [X] T021 [US3] Verificar `npm test` (Vitest) y `npx tsc -b` en
  `client-v2/` en verde; commit citando A-16 + P1/P1b

**Checkpoint**: cuenta atrás viva y estado vacío en el cliente nuevo

---

## Phase 6: Polish & Cross-Cutting (verificación y cierre)

- [ ] T022 Ejecutar la verificación completa: `npm test` 235/235 (SC-001),
  `git diff --stat main...HEAD -- client/ contracts/ migrations/ server.js
  secret.js truffle.js installed_contracts/ build/` vacío (SC-002), Vitest
  y `tsc -b` del cliente en verde (SC-005)
- [ ] T023 Actualizar la demo de la fase en
  `specs/013-tiempos-plazos/quickstart.md` si la ejecución real descubre
  ajustes (fronteras, comandos) y registrar la validación
- [ ] T024 Revisión de cumplimiento constitucional de la fase documentada en
  `specs/013-tiempos-plazos/revision-cumplimiento-constitucional.md`
  (cinco principios con evidencia y acta de cierre)

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup (1): sin dependencias (hecho al abrir la fase)
- Foundational (2): depende de Setup; verifica la línea base
- US1 (3): depende de Foundational
- US2 (4): depende de US1 (mismo contrato; el plazo debe existir antes de
  hacerlo inclusivo)
- US3 (5): independiente de US1/US2 en ficheros; puede ejecutarse en
  paralelo (el periodo se lee del contrato, no se codifica)
- Polish (6): depende de todas

### User Story Dependencies

- US1 → US2 (secuencial estricto: mismo fichero `Marketplace.sol` y mismos
  tests de frontera)
- US3 puede ir en paralelo con US1/US2; solo comparte `Profile.tsx` consigo
  misma

### Within Each User Story

- El árbitro SIEMPRE al cierre de US1 y US2; ningún test congelado se toca
  sin citar P1/P1b o P11 en el commit
- Cada checkpoint se valida de forma independiente

### Parallel Opportunities

- T014, T015 y T018 en paralelo (ficheros distintos)
- US3 completo en paralelo con US1/US2 (salvo la verificación final)

---

## Parallel Example: User Story 3

```bash
# Primitivas en paralelo (ficheros distintos):
Task: "Crear client-v2/src/lib/time.ts"
Task: "Crear client-v2/src/lib/time.test.ts"
Task: "Crear client-v2/src/components/timing/WithdrawalCountdown.tsx"
```

---

## Implementation Strategy

### MVP First (US1 + US2)

1. Completar Setup + Foundational.
2. Completar US1 (plazo de 5 días) y US2 (frontera inclusiva): ambas son P1
   y, juntas, cumplen P1/P1b y P11.
3. **PARAR y VALIDAR**: `npm test` 235/235 y despliegue local con la
   frontera inclusiva.
4. Después, US3 (cuenta atrás) y Polish.

### Incremental Delivery

1. US1 → plazo de 5 días con frontera aún estricta → árbitro verde.
2. US2 → frontera inclusiva → árbitro verde.
3. US3 → cuenta atrás viva y estado vacío → Vitest verde.
4. Polish → verificación completa y acta de cumplimiento.

---

## Notas

- `04-cuenta-atras.test.js` NO se toca: congela el cliente LEGADO.
- A-50 (cambio de cuenta de la cartera) queda fuera de alcance de S-08.
- Los cambios de comportamiento se citan en el commit que los ejecuta:
  P1/P1b en US1, P11 en US2, A-16 en US3.
- Commit tras cada tarea o grupo lógico.
