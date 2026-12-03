# Checklist de portado — Marketplace.sol de Solidity 0.4 a 0.8 (Fase 0)

Resolución punto a punto del checklist de
`specs/000-reconocimiento/decisiones-de-diseno-stack.md` §3. Cada punto
cita el antes (contrato legacy) y el después (portado). El árbitro
(`node test/caracterizacion/run.js`) queda 235/235 en verde contra el
bytecode portado.

| # | Punto del checklist §3 | Antes (evidencia) | Después (evidencia) | Resolución |
|---|---|---|---|---|
| 1 | `now` → `block.timestamp` | Marketplace.sol:198 (`passwordUpload`), :267 (`purchaseDataset`), :290 (`withdrawTransactionBalance`, puerta 2 estricta), :311 (`recoverTransactionBalance`), :545 (`getTime`) | blockchain/contracts/Marketplace.sol, mismas cinco posiciones: `withdrawalCustodyOwner…time = block.timestamp`, `withdrawalCustodyBuyer…time = block.timestamp`, `block.timestamp > … + withdrawalWaitPeriod` (dos), `getTime` devuelve `block.timestamp` | Resuelto |
| 2 | `msg.sender.transfer(x)` → `payable(msg.sender).transfer(x)` | Marketplace.sol:227 (`ownerWithdrawal`), :242 (refund de `purchaseDataset`), :301 (`withdrawTransactionBalance`), :316 (`recoverTransactionBalance`) | `payable(msg.sender).transfer(...)` en las cuatro posiciones. Se conserva `.transfer` (no `call{value}`) para mantener la semántica del estipendo de 2300 gas congelada | Resuelto |
| 3 | `constructor() public` | Marketplace.sol:39-42; zeppelin Ownable.sol:20-22 (constructor como función) | `constructor() Destructible(msg.sender) Pausable()`: propietario explícito para OpenZeppelin 5; cuerpo idéntico (admin+propietario = RN-01) | Resuelto |
| 4 | Herencia zeppelin 0.4 | Marketplace.sol:3-7 importa zeppelin local (`Ownable`, `Destructible`, `Pausable`) | `@openzeppelin/contracts` 5.x para `Ownable` y `Pausable`; `Destructible` portado a `blockchain/contracts/Destructible.sol` (no existe en OZ 5). Ver puntos 8 y 9 | Resuelto |
| 5 | Aritmética con chequeo de overflow | 0.4 sin chequeos (wrapping silencioso) | 0.8.24 con chequeo nativo. Los flujos congelados no desbordan (saldos acotados por `msg.value`); el master on-chain se regeneró con la autorización §3 | Resuelto |
| 6 | `constant` en getters → `view` | Marketplace.sol:407-643 (todos los getters `constant`) | `view` en todos los getters; tipos de retorno con `memory` donde toca (`string memory`, `bytes32[] memory`, `address[] memory`) | Resuelto |
| 7 | Asignación de longitud de arrays (`.length--`) | Marketplace.sol:139, 168, 333, 345, 369, 378 | `.pop()` tras el swap con el último elemento (patrón equivalente, mismo efecto neto); bucles con `uint256 i` declarado en cada uno | Resuelto |
| 8 | `pause()`/`unpause()` | Pausable.sol:37-48 (propias de zeppelin, eventos `Pause()`/`Unpause()`) | Envoltorios `onlyOwner` sobre `_pause()`/`_unpause()` de OZ 5 (eventos `Paused(address)`/`Unpaused(address)`). Cambio de firma de eventos DOCUMENTADO: ningún test congelado decodifica eventos (verificado por búsqueda); el ABI de funciones es idéntico | Resuelto con desviación documentada |
| 9 | **Destructible: NO se retira** | Destructible.sol:19, 23 (`destroy`/`destroyAndSend` con `selfdestruct`) | Portado a 0.8 en `blockchain/contracts/Destructible.sol` con `selfdestruct(payable(...))`. El texto inicial de la tarea T010 decía «retirar (P12)»: **se corrige aquí**. Evidencia: el árbitro c07-emergencia.test.js:135-172 congela el freezer de capacidad (A-34, «HOY existe y se congela»); retirarlo pondría 3 tests en rojo sin decisión que lo autorice. El retiro del freezer queda PENDIENTE de decisión de negocio posterior | Corregido (el árbitro manda) |
| 10 | `selfdestruct` deprecado + EIP-6780 | Semántica histórica (borra código) | Aviso de deprecación del compilador, aceptado. El bytecode se compila con `evmVersion: constantinople` (hardhat.config.ts) y la VM del árbitro corre en `hardfork: constantinople` (harness.js), donde `selfdestruct` borra código: c07 queda en verde. En Hardhat Network el bytecode objetivo también es constantinople | Resuelto con desviación documentada |
| 11 | Optimizador | truffle.js:15-19 (optimizador activo) | `optimizer.enabled: true` en hardhat.config.ts | Resuelto |

## Decisiones de tooling registradas (constitución: micro-decisiones de implementación)

- **Hardhat 2.22.19 + @nomicfoundation/hardhat-ethers 3.0.8** anclados
  exactos: las versiones más recientes exigen Node ≥ 20.17/22.13
  (binding nativo EDR) y este entorno corre Node 20.12.2 (decisión §2
  del stack autoriza Hardhat; §9 fija versiones al implementar).
- **Hardfork de la VM del harness**: constantinople para el portado
  (opcodes SHL/SHR/SAR/CREATE2 son INVALID en byzantium y consumen todo
  el gas); byzantium se conserva para el artefacto histórico
  (harness.js, bloque ARTEFACTO).
- **Nota de gas**: constantinople incluye EIP-1283 (SSTORE net-metered),
  por lo que el gas del master nuevo difiere del histórico. El master
  on-chain (`master-contrato.json`) se regeneró con la autorización §3
  (citada en el commit de esta fase). Las cadenas congeladas del master
  (`descripcion` contiene «Marketplace.sol», `fechaCongelacion`
  «2026-12-01») quedaron intactas porque `escenario.js` no se tocó.
- **Modo por defecto del árbitro**: a partir de la Fase 0, el corredor
  ejecuta por defecto el artefacto portado (el de referencia); el
  histórico sigue ejecutable con
  `ARTEFACTO_011=<raíz>/build/contracts/Marketplace.json` (su master de
  2026-12-01 está en el historial git).

## Validación de salida de la US2

- `cd blockchain && npm run compile` → compila (5 ficheros, constantinople).
- `cd blockchain && npm run deploy` → despliega en Hardhat Network y
  verifica RN-01 (desplegador admin+propietario).
- `node test/caracterizacion/run.js` → 235/235 en verde contra el
  bytecode portado.
