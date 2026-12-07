# Plan de modernización de CypherDream_v2

> Fecha: 2026-12-02. Estado: APROBADO por el negocio (titular del
> repositorio) en la misma conversación que aprobó las decisiones de
> stack (`decisiones-de-diseno-stack.md`). Constitución vigente: v2.0.0.
> Precondición: la partición del sistema en dominios
> (`propuesta-particion-specs.md`, S-01..S-10) se aprueba como primer
> hito de este plan.

## 0. Principios rectores

1. **Un dominio a la vez** (Principio III de la constitución): cada fase
   tiene su spec de destino, su implementación y su verificación de
   equivalencia. Prohibido avanzar dos dominios en paralelo.
2. **Los tests de caracterización son el árbitro** (Principio II): los
   235 tests de `test/caracterizacion/` deben seguir en verde salvo los
   que una decisión registrada autorice cambiar (citada en el commit que
   lo ejecute). Un test «CONGELA» en rojo sin decisión que lo ampare =
   revertir, no «ajustar el test».
3. **El comportamiento cambia solo con decisión registrada**
   (Principio I): las decisiones ya cerradas (actas del 2026-11-18 y de
   cierre del 2026-12-01) más las de stack del 2026-12-02 son el
   inventario completo de cambios de comportamiento autorizados.
4. **Estrangulamiento**: el sistema nuevo se construye dominio a
   dominio; el sistema viejo queda levantable como referencia hasta el
   corte final (Fase 11).

## 1. Qué se moderniza (los cinco frentes)

| Frente | Estado actual | Destino (decisión) |
|---|---|---|
| Contrato | Solidity 0.4.24 + zeppelin 0.4 vendido | Solidity 0.8 + OpenZeppelin moderno, con todas las decisiones de negocio aterrizadas |
| Índice | Firebase extinto | PostgreSQL + estándares médicos |
| Almacenamiento | clúster IPFS extinto | Kubo + IPFS Cluster de test (Docker) |
| Cliente | React 16 / CRA / web3 beta / axios 0.18 | Vite + React moderno + TypeScript + Vitest + TanStack Query + Tailwind/shadcn |
| Credenciales | secret.js versionado, Infura publicado | rotación total en el corte (acta §2.7) |

## 2. Fases

### Fase 0 — Entorno y decisiones (puerta de entrada)

- Registro de decisiones: `decisiones-de-diseno-stack.md` (hecho,
  2026-12-02).
- Aprobación formal de la partición S-01..S-10 por el negocio.
- Entorno de demo en `docker-compose`: PostgreSQL + Kubo + IPFS Cluster.
- Proyecto Hardhat/Foundry nuevo (ficheros NUEVOS): compilación,
  despliegue y primer chequeo del portado 0.4→0.8 (checklist de
  `decisiones-de-diseno-stack.md` §3). Verificación de que el
  Marketplace portado pasa c01-c07 (con regeneración del golden master
  on-chain citando esta decisión).
- Esqueleto del cliente nuevo: Vite + React + TS + Vitest + TanStack
  Query + Tailwind/shadcn, con Layout y rutas equivalentes (Home,
  Tutorial, Marketplace, Profile).
- **Salida de la fase**: entorno de demo levantable con un comando;
  cliente nuevo mostrando el shell; contrato 0.8 desplegado y sus tests
  en verde.

### Fases 1-9 — Dominios de negocio (orden por dependencias)

| Fase | Dominio (spec inversa) | Decisiones que aterriza | Subtareas de los antiguos «Mx» |
|---|---|---|---|
| 1 | S-01 Acceso, roles y personal | A-11 (aprobación POR IDENTIDAD), prohibición admin-vendedor en la concesión (acta §2.9), A-18 (cartera con gestión de fallos), A-41 | mutación de lista Admin (07), roles cliente (08) |
| 2 | S-08 Tiempos y plazos | P1/P11: plazo 5 DÍAS en ambos relojes, frontera INCLUSIVA (hoy `>` estricta, Marketplace.sol:290, 311) | cuenta atrás (04) |
| 3 | S-02 Catálogo | A-03 (retirado no disponible), A-09 (unicidad GLOBAL), A-42 (validación precio vacío), A-06 (atomicidad contrato/índice) | — |
| 4 | S-03 Compra, custodia y pago | A-02 (DICOM registra clave pública — PRIORIDAD), A-04 (verificación de propiedad on-chain antes de pagar) | — |
| 5 | S-04 Cobro, comisiones y cierre | A-10 (reparto con un solo truncado), A-23 (conversión exacta por string), A-44 (getter de fees), A-45 (flag cruzado del retiro) | conversión ETH↔wei (01) |
| 6 | S-07 Dataset físico | A-15 (seed cumple su función), A-17 (timeouts de subida), A-25 (roundtrip en un punto) | roundtrip identificador (03), receta (05) |
| 7 | S-05 Entrega, rechazo y recuperación | A-14 (claves solo del vendedor), A-27 (modal único), A-19 (Download real); entrega ECIES y recuperación del comportamiento actual (c04/c06) | — |
| 8 | S-06 Búsqueda e índice | taxonomías → estándares (SNOMED/LOINC/DICOM, decisión 5 del stack), RN-39/40 preservadas | — |
| 9 | S-09 Emergencia | retiro de destroy/destroyAndSend (P12), aviso UI de contrato en pausa (A-47) | — |

**Enmienda 2026-12-06 — P2/P2b y A-01 salen de la modernización hacia la evolución.**
Decisión del negocio (titular del repositorio, confirmada en conversación del
2026-12-06). La Fase 7 (S-05) se limita al comportamiento ACTUAL del dominio
(c04/c06): entrega ECIES de IV+clave a la clave pública del comprador,
`allowWithdrawal`, recuperación, descarga real y las anomalías A-14/A-27/A-19.
El sistema de validación de disputas (P2), el dinero congelado hasta el veredicto
(P2b) y la apelación humana —junto con A-01, el rechazo inalcanzable, que RN-20
absorbía en P2— pasan al backlog de EVOLUCIÓN del proyecto, no se implementan en
la fase de modernización. Respaldo documental: `entrevista-negocio.md:98`
(«diseño futuro») y `acta-cierre-pendientes.md:87-91` («no bloquea specs… el
comportamiento actual (sin disputas) es lo que se documenta»). Esta enmienda no
altera el comportamiento congelado ni los 235 tests del árbitro. El detalle de
estos puntos vive en `backlog-evolucion.md` §3.

### Fase 10 — UI retro-futurista del cliente nuevo

- Enmienda 2026-12-07 (negocio: titular del repositorio): se inserta esta
  fase ANTES de la gobernanza y el corte. Reutiliza los assets y textos
  originales con un look retro-futurista NUEVO (rosa neón, morado
  profundo, azul eléctrico), conforme a la decisión de stack §8
  («look NUEVO, no réplica de Bootstrap»). Spec:
  `specs/021-interfaz-retro-futurista/`.
- Stack ya aprobado (decisión §7/§9): Vite + React 19 + TypeScript +
  Tailwind v3 + shadcn/ui. Sin dependencias nuevas: la fuente de display
  se sirve como recurso web y el acordeón usa `<details>` nativo.
- Se preservan rutas, textos y `aria` que asertan los tests de cliente;
  el estilo visual no está congelado por ningún test de caracterización
  (decisión §8, punto de Impacto).
- Pantallas: Home (hero, «What is CypherDream?», «Buy biological data»,
  «Join the revolution»), Tutorial (reescrito al comportamiento ACTUAL:
  plazo de 5 días, sin disputas, claves solo del vendedor), Marketplace,
  DatasetDetail, Profile, MyDatasets, PublishDataset y paneles de
  emergencia/catálogo.
- **Salida de la fase**: shell con Layout/Navbar/Footer, tokens y assets
  aplicados; `npm test` (raíz) 235/235 y `npm run build` del cliente en
  verde.

### Fase 11 — S-10 Gobernanza, corte y cierre

- Rotación TOTAL de credenciales en el corte (acta §2.7): secret.js
  fuera del repositorio, Infura nuevo, material antiguo no reutilizado.
- Limpieza de trabajos abandonados (A-29), `npm audit` (A-13),
  retirada del cliente viejo y de server.js (cutover final).
- Revisión constitucional final y cierre de la fase de modernización.
- **Nota de lectura**: las referencias a «Fase 10» que aluden al corte en
  documentos cerrados (specs 011-020) se interpretan como esta Fase 11
  tras la enmienda del 2026-12-07. No se reescribe el histórico.
- **Estado (2026-12-07)**: EJECUTADA por `specs/022-gobernanza-corte-cierre/`.
  Además del corte, la decisión del negocio (titular, 2026-12-07) retiró todo
  el árbol legado que la app nueva no usa (`contracts/`, `installed_contracts/`,
  `migrations/`, `build/`, `test/TestMarketplace.*`, `client/`, `server.js`,
  `truffle*.js`, `secret.js`), versionó el artefacto del contrato nuevo como
  única referencia del árbitro, podó las dependencias de la raíz y dejó de
  rastrear `node_modules` (reproducible con `npm ci`). El cierre de las
  anomalías del cliente nuevo (A-50..A-54) queda en la Fase 12
  (`specs/023-deuda-cliente-nuevo/`).

### Fase 12 — Deuda del cliente nuevo (A-50..A-54)

- Decisión del negocio (titular, 2026-12-07): saldar los bugs del cliente
  nuevo detectados en fases anteriores y que no tenían fase asignada.
- **Estado (2026-12-07)**: EJECUTADA por `specs/023-deuda-cliente-nuevo/`.
  Corregidas A-50 (sesión reactiva a la cartera), A-51 (draft del outbox no
  enviado), A-52 («Not indexed» vs. «Pending index») y A-53 (limpieza del MFS
  al cancelar), con tests. A-54 se documenta (artefacto del proxy de
  desarrollo). Sin cambios en el contrato ni en el árbitro (235/235).

## 3. Ciclo de trabajo por fase (framework Spec Kit)

Cada fase de dominio ejecuta el ciclo completo con los comandos ya
instalados en `.opencode/commands/`:

```
/speckit.git.feature      → rama de la fase
/speckit.specify          → specs/01x-<dominio>/spec.md (comportamiento
                            DESTINO; cita la inversa S-0x, los tests
                            CONGELA afectados y las decisiones que
                            autorizan cada cambio)
/speckit.clarify          → cuestiones abiertas de la spec
/speckit.plan             → plan técnico (consume decisiones-de-diseno-stack.md)
/speckit.tasks            → descomposición en tareas
/speckit.implement        → implementación (un módulo a la vez)
/speckit.checklist|analyze→ verificación constitucional
/speckit.git.commit       → commit citando las decisiones que autorizan
                            los cambios de comportamiento y la
                            regeneración de golden masters si aplica
```

**Papeles de los dos niveles de specs:**

- `specs/000-reconocimiento` (S-01..S-10) = specs INVERSAS: el
  comportamiento actual documentado. Son el contrato de origen.
- `specs/01x-<dominio>` (nuevas) = specs de DESTINO: el comportamiento
  modernizado. Referencian la inversa, los tests congelados y las
  decisiones.

**Árbitro por fase** (cobertura actual de tests de caracterización):

| Fase | Tests que deben quedar verdes (o cambiados con decisión citada) |
|---|---|
| 1 | c01 (12), 07 (7), 08 (8), c02-solicitudes (3) |
| 2 | 04 (14), c05/c06-fronteras (cambian con P1/P11), c01-getTime |
| 3 | c02 (20), 01-precio, master onchain-publicación/baja |
| 4 | c03 (16), master onchain-compras |
| 5 | c05 (14), 01 (30), 06 (10), c04-idempotencia |
| 6 | 03 (7), 05 (21), master cliente-receta |
| 7 | c04 (10), c06 (11) |
| 8 | 02 (17), 09-taxonomías (cambian con decisión 5 del stack) |
| 9 | c07 (8, destroy cambia con P12) |

## 4. Reubicación de los antiguos «Mx»

Los micro-módulos propuestos antes del plan quedan ABSORBIDOS por sus
dominios y se modernizan dentro de ellos, en el stack nuevo — no como
proyectos autónomos en el cliente viejo:

| Antiguo Mx | Dominio que lo absorbe | Fase |
|---|---|---|
| M2 roundtrip bytes32↔base58 | S-07 (A-25, deseo de unificar: P11) | 6 |
| M1 conversión ETH↔wei | S-04 (A-23) | 5 |
| M6 mutación lista Admin | S-01 (A-11, A-43) | 1 |
| M3 cuenta atrás | S-08 (A-16) | 2 |
| M7 roles cliente | S-01 (A-41, refresco de roles) | 1 |
| M4 búsqueda parcial/total | S-06 (RN-39/40, A-20) | 8 |
| M5 receta física | S-07 (A-15, A-17) | 6 |
| M8 descifrado/entrega | S-05/S-07 (A-01, A-14) | 6-7 |

## 5. Demo en cada fase

Tras cada extracción/implementación: `node test/caracterizacion/run.js`
en verde + levantar el entorno de demo (docker-compose + contrato
desplegado + cliente nuevo `npm run dev`) y verificar la pantalla del
dominio. El cliente viejo queda disponible como referencia de
comparación hasta el cutover de la Fase 11.

## 6. Estado de aprobaciones

- Decisiones de stack: APROBADAS (2026-12-02,
  decisiones-de-diseno-stack.md).
- Este plan: APROBADO (2026-12-02).
- Partición S-01..S-10: APROBADA por el negocio (2026-12-02), primer
  hito de la Fase 0 (aprobación registrada en
  propuesta-particion-specs.md).
- Enmienda de fases: APROBADA por el negocio (2026-12-07). La UI
  retro-futurista pasa a ser Fase 10 y la gobernanza/corte pasa a ser
  Fase 11. No altera el comportamiento congelado ni los 235 tests.

## 7. Backlog de evolución del producto

Los puntos diferidos de la modernización a la fase de **evolución del producto**
—incluida la adopción de esquemas o modelos estándar ricos (Phenopackets, MIxS,
LOINC y FHIR ImagingStudy/Device completo)— se mantienen en el documento
canónico `backlog-evolucion.md`. Cada inclusión exige decisión de negocio y spec
propia, y no altera el comportamiento actual ni los 235 tests del árbitro.
Registro del hueco de metadatos: **A-59** en `registro-de-anomalias.md`.
