# LEEME — Red de caracterización ON-CHAIN del contrato Marketplace.sol

## Qué es esta red

Congelación del comportamiento ACTUAL del contrato inteligente
`contracts/Marketplace.sol` mediante **ejecución real de su bytecode**
(no de mocks, no de transcripciones). Constituye la cobertura del hueco
declarado en el reconocimiento: «la ley del mercado» era la única parte
del sistema sin red de caracterización.

- Método: ejecutar-transcribir-congelar, igual que la red del cliente
  (`test/caracterizacion/LEEME` raíz), pero con la EVM real.
- Fecha de congelación: **2026-12-01**.
- Regla de oro vigente: si un test falla, se corrigue el TEST o se
  registra una anomalía; el código de producción NO se toca (fase de
  protección, constitución v1.0.0).

## Cómo se ejecuta

```bash
npm test        # corre la red completa: cliente (01-09) + contrato (c01-c07) + masters
```

El corredor (`test/caracterizacion/run.js`) descubre recursivamente los
`*.test.js`, los ejecuta en orden secuencial y soporta tests asíncronos.
La API es describe/it/assert nativos, compatible con mocha (y con
`truffle test` si algún día se dispone de él; hoy truffle NO está
instalado — ver nota de corredor abajo).

## Evidencia previa: el artefacto es el código actual

`verificar-artefacto.js` compila `Marketplace.sol` con el **solc 0.4.25
ya instalado** (el mismo compilador que produjo el artefacto, según el
metadato de `build/contracts/Marketplace.json`) y compara:

- Código ejecutable: **IDÉNTICO** al del artefacto (23848 hex).
- Difiere solo el hash swarm final de los metadatos (no es código
  ejecutable; truffle lo regenera con sus propios nombres de fichero).

Por eso el harness despliega el bytecode del ARTEFACTO de producción.

## El harness (`harness.js`)

- **Cero dependencias nuevas** (constitución, Principio IV): usa lo que
  ya está en `node_modules` como transitivas: `ethereumjs-vm 2.4.0` (la
  EVM real; ganache de la época está construido sobre ella), 
  `ethereumjs-tx 1.3.7`, `ethereumjs-abi 0.6.7`, `ethereumjs-util 6.0.0`,
  `solc 0.4.25`.
- Cuentas deterministas: claves privadas fijas → direcciones fijas
  congelables (`owner`, `admin`, `vendedorA`, `vendedorB`, `comprador`,
  `tercero`). Fondos iniciales: owner 1000 ETH (paga el despliegue),
  resto 100 ETH.
- **Control del tiempo**: cada transacción corre en un bloque con
  timestamp explícito, que es lo que el contrato lee como `now`
  (Marketplace.sol:267, 290, 311). Así se congelan las fronteras reales
  de los 5 minutos al segundo.
- Los saldos se leen directamente del trie del estado (fuente de verdad;
  `getAccountBalance` del StateManager 2.4.0 devuelve el buffer crudo).
- **Parches de infraestructura del harness** (no tocan código de
  producción): levelup 1.x enruta `batch()` y el vaciado de checkpoints
  por `createWriteStream()` (level-ws), que se cuelga en Node 20
  («Callback was already called»); se sustituye por un Writable
  secuencial equivalente. Registrado aquí como desviación documentada,
  igual que el corredor propio del cliente.

## Nota de corredor (desviación documentada)

La constitución (Principio IV) asigna los tests al runner nativo
`truffle test` «ya presente en el proyecto». Hecho verificado: **truffle
no está instalado** ni en `package.json` ni globalmente (AGENTS.md lo
marcaba como SUPOSICIÓN pendiente). La red usa el corredor nativo sin
dependencias `run.js`, con API mocha-compatible; migrar a `truffle test`
cuando se apruebe su instalación es directo (los ficheros no cambian).

## Fronteras y hallazgos clave congelados

- Puerta 2 del retiro (Marketplace.sol:290): comparación **ESTRICTA**
  (`now > t + 300`): en el segundo exacto t+300 AÚN revierte; abre en
  t+301. Igual en la recuperación (Marketplace.sol:310).
- La recuperación devuelve el **100 %** de la custodia; el retiro del
  vendedor, el 95 % con división entera (wei huérfanos: A-10).
- `rejectPassword` es `onlyBuyer` (lo rechaza el comprador,
  Marketplace.sol:196) y borra IV/clave (RN-37).
- El contrato permite `passwordUpload` sin clave pública del comprador:
  el guard de RN-22 vive en la UI, no on-chain.
- Anomalías nuevas de la ejecución: A-44 (getBalance no son las fees),
  A-45 (el retiro escribe la autorización del comprador), A-46
  (idempotencia de allowWithdrawal), A-47 (no-ops silenciosos tras
  destroy), A-48 (no hay lógica de calendario). Registro:
  `specs/000-reconocimiento/registro-de-anomalias.md`.

## Golden master on-chain

`master-contrato/master-contrato.json` congela el flujo completo
(18 pasos, gas incluido, saldos wei a wei): flujo feliz → recuperación →
deal fantasma.

**Regla del master (igual que el master del cliente): solo se regenera
con una decisión de negocio documentada.**

```bash
node test/caracterizacion/contrato/master-contrato/generar.js   # SOLO con decisión de negocio
```

El test `master-contrato.test.js` re-ejecuta el escenario y compara byte
a byte; si falla, el contrato cambió de comportamiento: registrar la
divergencia, no regenerar.

## Fase 0 de la modernización (2026-12-02)

Con la decisión §3 de `specs/000-reconocimiento/decisiones-de-diseno-stack.md`
(portado a Solidity 0.8), el contrato de referencia pasa a ser el
portado (`blockchain/contracts/Marketplace.sol`, compilado en
`blockchain/artifacts/`) y el master on-chain se REGENERÓ con esa
autorización: desde entonces el árbitro custodia el comportamiento del
contrato portado (235/235 en verde por defecto). El master histórico de
2026-12-01 y el artefacto congelado (`build/contracts/Marketplace.json`)
quedan en el historial git; el modo histórico se ejecuta con
`ARTEFACTO_011=<raíz>/build/contracts/Marketplace.json node test/caracterizacion/run.js`
(su comparación contra el master actual dará 1 divergencia esperada: el
gas). Detalle completo: `blockchain/test/portado/CHECKLIST-PORTADO.md`.

## Regeneración del 2026-12-03 (refresco de bytecode, sin cambio de conducta)

La conversión a inglés del código nuevo (decisión del negocio del
2026-12-03, constitución v2.2.0) tocó literales y comentarios de
`blockchain/contracts/Marketplace.sol` y el `compile` de ese mismo día
regeneró el bytecode portado (fuente 17:47, artefacto 17:48). El master
congelado a las 13:50 quedó obsoleto: al re-ejecutar el escenario solo
divergen el gas del despliegue (3513736 → 3513672, −64) y el saldo
final del owner (+64 wei, que paga ese gas); ningún paso, estado ni
saldo del resto cambia (2 divergencias mecánicas sobre 18 pasos). Con
autorización del titular (2026-12-03) el master se REGENERÓ con el
guion de siempre para alinearlo con el bytecode resultante de la
decisión; fecha de congelación sin cambio (2026-12-03).

## Regeneración del 2026-12-07 (S-09, decisión P12: sin destrucción)

La Fase 9 (S-09) aplica la decisión de negocio **P12** (acta 2026-11-18,
A-34 CERRADA): se retira `Destructible` y, con él, `destroy`/`destroyAndSend`.
El contrato deja de ser destructible y su balance no puede drenarse (A-47
eliminada). El cambio de bytecode altera el **gas de despliegue** que congela el
master (`pasos[0].gasUsed`); el escenario no invoca ninguna función de
destrucción, por lo que el flujo, los estados y los saldos no cambian, solo el
gas. Con P12 como decisión documentada que lo autoriza, el master se REGENERÓ
con `node test/caracterizacion/contrato/master-contrato/generar.js`; la fecha de
congelación pasa a **2026-12-07** (`escenario.js` y la aserción de
`master-contrato.test.js`). Los 3 antiguos casos de destrucción de
`c07-emergencia.test.js` se sustituyen por pruebas de retirada (c07 sigue con
8 casos: 5 de pausa + 3 de retirada).
